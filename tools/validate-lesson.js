#!/usr/bin/env node
// בודק קובץ אי (lesson JSON) לפני העלאה.
// שימוש:  node tools/validate-lesson.js lesson1.json [lesson2.json ...]
// יוצא עם קוד 1 אם יש שגיאה. אזהרות לא עוצרות.
// אותה פונקציה (validateLesson) תשמש גם את השרת, לבדיקת איים ש־Claude בונה.

'use strict';

const KNOWN_KINDS = ['mc', 'fill', 'odd', 'pic', 'tf', 'sort', 'pairs', 'order', 'open', 'recite', 'play', 'steps', 'maze', 'form'];
const TOP_KEYS = new Set([
  'id', 'name', 'en', 'subject', 'topic', 'lang', 'simple', 'howto', 'howtoTitle', 'text', 'terms',
  'games', 'words', 'source', 'order', 'exam', 'write', 'track', 'date', 'created',
  // קבצים מיוחדים שאינם אי
  'parentSummary', 'mistakes',
  // קבצים מיוחדים שאינם אי
  'notice', 'who', 'until', 'roundsFor', 'schedule', 'islands', 'dailyStory',
]);

const isStr = v => typeof v === 'string' && v.trim().length > 0;
const isArr = Array.isArray;

function validateLesson(L) {
  const errors = [], warnings = [];
  const err = m => errors.push(m), warn = m => warnings.push(m);

  if (!L || typeof L !== 'object' || isArr(L)) return { errors: ['הקובץ אינו אובייקט JSON'], warnings };

  // קבצים מיוחדים: הודעה / סבבים נוספים לאי קיים
  if (L.notice !== undefined) {
    // הודעה: {id, notice: {text, who: child|viewer|all, until: YYYY-MM-DD}}
    const N = L.notice || {};
    if (!isStr(L.id)) err('id: חסר');
    if (!isStr(N.text)) err('notice.text: חסר');
    if (N.who !== undefined && !['child', 'viewer', 'all'].includes(N.who)) err('notice.who: child / viewer / all');
    if (N.until !== undefined && !/^\d{4}-\d{2}-\d{2}$/.test(N.until)) err('notice.until: תאריך בפורמט YYYY-MM-DD');
    return { errors, warnings, kind: 'notice' };
  }
  if (L.roundsFor !== undefined) {
    if (!isStr(L.roundsFor)) err('roundsFor: צריך id של אי קיים');
    if (!isArr(L.games)) err('games: חסר (מערך של סבבים לכל משחק)');
    return { errors, warnings, kind: 'rounds' };
  }

  for (const k of Object.keys(L)) if (!TOP_KEYS.has(k)) warn(`שדה לא מוכר: ${k}`);

  if (!isStr(L.id)) err('id: חסר');
  else if (!/^[a-z0-9][a-z0-9_-]*$/i.test(L.id)) err(`id: רק אותיות לטיניות, ספרות, - ו־_ (קיבלתי "${L.id}")`);
  if (!isStr(L.name)) err('name: חסר');
  if (L.lang !== undefined && !['he', 'en', 'ar'].includes(L.lang)) err(`lang: he / en / ar (קיבלתי "${L.lang}")`);
  if (L.subject !== undefined && !isStr(L.subject)) err('subject: צריך טקסט');

  if (L.text !== undefined) {
    if (typeof L.text !== 'object' || !isArr(L.text.paras)) err('text: צריך {title, paras: [...]}');
    else if (!L.text.paras.length) warn('text.paras ריק');
  }
  if (L.terms !== undefined && (typeof L.terms !== 'object' || isArr(L.terms))) err('terms: צריך {מונח: הסבר}');

  const games = L.games || [];
  if (!isArr(games)) err('games: צריך מערך');
  const hasWords = isArr(L.words) && L.words.length;
  if (isArr(games) && !games.length && !hasWords && !L.text) err('אין תוכן: אין games, words או text');

  // כלל ההורה: 3–4 כרטיסים לאי (חוץ מאיי מבחן)
  const isExam = L.source === 'מבחן' || !!L.exam;
  if (isArr(games) && !isExam && games.length > 4) warn(`${games.length} משחקים: הכלל הוא 3–4 כרטיסים לאי`);

  let ptsSum = 0, ptsCount = 0;
  (isArr(games) ? games : []).forEach((g, n) => {
    const at = `games[${n}]`;
    if (!g || typeof g !== 'object') return err(`${at}: לא אובייקט`);
    if (!KNOWN_KINDS.includes(g.kind)) return err(`${at}.kind: "${g.kind}" לא מוכר (${KNOWN_KINDS.join(', ')})`);
    if (g.pts !== undefined) { ptsSum += +g.pts || 0; ptsCount++; }

    if (g.kind === 'pairs') {
      if (!isArr(g.pairs) || !g.pairs.length) err(`${at}: pairs חסר`);
      return;
    }
    if (g.kind === 'sort') {
      if (!isArr(g.groups) || g.groups.length < 2) return err(`${at}: צריך לפחות 2 קבוצות ב־groups`);
      g.groups.forEach((gr, j) => {
        if (!gr || !isStr(gr.name)) err(`${at}.groups[${j}].name חסר`);
        if (!isArr(gr && gr.words) || !gr.words.length) err(`${at}.groups[${j}].words ריק`);
      });
      return;
    }
    if (g.kind === 'maze') {
      if (!isArr(g.cells) || !g.cells.length || !isArr(g.start)) err(`${at}: צריך cells ו־start`);
      return;
    }
    const items = g.items || g.sets;
    if (!isArr(items) || !items.length) return err(`${at}: items חסר או ריק`);

    if (g.kind === 'mc' || g.kind === 'odd') {
      items.forEach((it, j) => {
        const p = `${at}.items[${j}]`;
        if (g.kind === 'mc' && !(it && isStr(it.q))) err(`${p}.q חסר`);
        if (!isArr(it && it.o) || it.o.length < 2) err(`${p}.o: צריך לפחות 2 תשובות`);
        else if (!Number.isInteger(it.a) || it.a < 0 || it.a >= it.o.length) err(`${p}.a: מספר התשובה הנכונה (0–${it.o.length - 1})`);
        else if (new Set(it.o).size !== it.o.length) warn(`${p}: יש תשובות כפולות`);
      });
    } else if (g.kind === 'fill') {
      // fill: משפט עם ___ ב־t (או q), והתשובה a היא הטקסט עצמו או מספר האפשרות
      items.forEach((it, j) => {
        const p = `${at}.items[${j}]`;
        if (!it || !isStr(it.t || it.q)) err(`${p}.t (המשפט עם ___) חסר`);
        if (!isArr(it && it.o) || it.o.length < 2) err(`${p}.o: צריך לפחות 2 אפשרויות`);
        else if (typeof it.a === 'string' ? !it.o.includes(it.a) : !(Number.isInteger(it.a) && it.a >= 0 && it.a < it.o.length))
          err(`${p}.a: התשובה חייבת להיות אחת מהאפשרויות ב־o`);
      });
    } else if (g.kind === 'tf') {
      items.forEach((it, j) => {
        const p = `${at}.items[${j}]`;
        if (!it || !isStr(it.s)) err(`${p}.s (המשפט) חסר`);
        if (typeof (it && it.t) !== 'boolean') err(`${p}.t: true או false`);
        if (it && it.t === false && !isStr(it.fix)) warn(`${p}: משפט לא נכון בלי fix (התיקון)`);
      });
    } else if (g.kind === 'form') {
      items.forEach((it, j) => {
        const p = `${at}.items[${j}]`;
        if (!it || !isStr(it.q)) err(`${p}.q חסר`);
        if (!isArr(it && it.fields) || !it.fields.length) return err(`${p}.fields חסר`);
        it.fields.forEach((f, k) => { if (!isStr(f.l) || !isStr(f.he) || !isStr(f.v)) err(`${p}.fields[${k}]: צריך l, he, v`); });
        if (new Set(it.fields.map(f => f.v)).size !== it.fields.length) err(`${p}: ערך שחוזר בשתי שורות`);
      });
    } else if (g.kind === 'steps') {
      items.forEach((it, j) => {
        const p = `${at}.items[${j}]`;
        if (!it || !isStr(it.q)) err(`${p}.q חסר`);
        if (!isArr(it && it.steps) || !it.steps.length) return err(`${p}.steps חסר`);
        it.steps.forEach((s, k) => {
          if (s.ord) { if (!isArr(s.ord) || s.ord.length < 2) err(`${p}.steps[${k}].ord`); }
          else if (s.o) { if (!Number.isInteger(s.a) || s.a < 0 || s.a >= s.o.length) err(`${p}.steps[${k}].a: מספר התשובה הנכונה`); }
          else if (!isStr(s.p) || !/^-?(\d+ )?\d+(\/\d+)?$/.test(s.a)) err(`${p}.steps[${k}]: צריך p ותשובה מספרית a`);
        });
      });
    } else if (g.kind === 'order') {
      items.forEach((it, j) => { if (!isArr(it) || it.length < 2) err(`${at}.items[${j}]: צריך רשימה של לפחות 2 שלבים`); });
    }
  });

  if (isExam) {
    if (!ptsCount) err('אי מבחן: חסרים pts למשחקים');
    else if (Math.round(ptsSum) !== 100) err(`אי מבחן: סכום ה־pts הוא ${ptsSum} ולא 100`);
  }

  return { errors, warnings, kind: isExam ? 'exam' : 'island' };
}

module.exports = { validateLesson, KNOWN_KINDS };

if (require.main === module) {
  const fs = require('fs');
  const files = process.argv.slice(2);
  if (!files.length) { console.error('שימוש: node tools/validate-lesson.js file.json ...'); process.exit(2); }
  let bad = 0;
  for (const f of files) {
    let L;
    try { L = JSON.parse(fs.readFileSync(f, 'utf8')); }
    catch (e) { console.log(`✗ ${f}: JSON לא תקין (${e.message})`); bad++; continue; }
    const r = validateLesson(L);
    console.log(`${r.errors.length ? '✗' : '✓'} ${f} [${r.kind || '?'}]`);
    r.errors.forEach(m => console.log('   שגיאה: ' + m));
    r.warnings.forEach(m => console.log('   אזהרה: ' + m));
    if (r.errors.length) bad++;
  }
  console.log(`\n${files.length - bad}/${files.length} תקינים`);
  process.exit(bad ? 1 : 0);
}
