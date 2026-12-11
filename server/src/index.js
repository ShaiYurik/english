// לומדים בכיף: שרת Cloudflare Worker
// שלב א: שלד בלבד. האפליקציה החיה עדיין מדברת עם Apps Script ולא עם השרת הזה.
// בשלב ב יתווספו כאן הפעולות שהאפליקציה משתמשת בהן היום:
// load, saveState, saveSession, requestProcess, pushSub, pushTest.

const ALLOWED_ORIGINS = [
  'https://shaiyurik.github.io',
  'http://localhost:8000',
  'http://127.0.0.1:8000',
];

function cors(req) {
  const origin = req.headers.get('Origin') || '';
  return {
    'Access-Control-Allow-Origin': ALLOWED_ORIGINS.includes(origin) ? origin : ALLOWED_ORIGINS[0],
    'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type, Authorization',
    'Vary': 'Origin',
  };
}

function json(req, body, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json; charset=utf-8', ...cors(req) },
  });
}

// הטוקן מהלינק הסודי נשמר במסד רק כ־hash
export async function hashToken(token) {
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(token));
  return [...new Uint8Array(buf)].map(b => b.toString(16).padStart(2, '0')).join('');
}

// מחזיר {role, parent_id, child_id} או null
export async function whoIs(req, env) {
  const auth = req.headers.get('Authorization') || '';
  const token = auth.startsWith('Bearer ') ? auth.slice(7).trim() : '';
  if (!token) return null;
  const row = await env.DB.prepare(
    'SELECT role, parent_id, child_id FROM access_links WHERE token_hash = ? AND revoked_at IS NULL'
  ).bind(await hashToken(token)).first();
  return row || null;
}

async function logError(env, where, err) {
  try {
    await env.DB.prepare('INSERT INTO error_log (where_, message) VALUES (?, ?)')
      .bind(where, String(err && err.stack || err)).run();
  } catch (_) { /* אין מה לעשות אם גם הרישום נכשל */ }
}

export default {
  async fetch(req, env) {
    if (req.method === 'OPTIONS') return new Response(null, { headers: cors(req) });
    const url = new URL(req.url);
    try {
      if (url.pathname === '/health') {
        const r = await env.DB.prepare('SELECT count(*) AS n FROM children').first();
        return json(req, { ok: true, children: r.n, version: env.SERVER_VERSION });
      }
      if (url.pathname === '/whoami') {
        const me = await whoIs(req, env);
        return me ? json(req, me) : json(req, { error: 'unauthorized' }, 401);
      }
      return json(req, { error: 'not_found' }, 404);
    } catch (err) {
      await logError(env, url.pathname, err);
      return json(req, { error: 'server_error' }, 500);
    }
  },

  // תזמונים (21:00 וכו') יתווספו בשלב ב, במקום הטריגרים של Apps Script
  async scheduled(event, env, ctx) {},
};
