# לומדים בכיף — rules for any session that changes this app

This repo is the live app (GitHub Pages: https://shaiyurik.github.io/english/). Two daughters use it every day.
More than one conversation may work on it, so **never overwrite someone else's work**.

## Deploying (mandatory)
1. `git pull --rebase` **before** editing and again before pushing. Never upload files through the GitHub web UI
   (that replaces whole files and silently drops other sessions' changes — this already deleted Gil's math world once).
2. Make the change. Bump the version in **three** places together: `APP_VERSION` in index.html, `CACHE` in sw.js,
   and `"version"` in status.json.
3. Run the local tests, then `NODE_PATH=$(npm root -g) node tools/smoke.js http://localhost:PORT/` against a local copy.
4. Commit with a clear message, add a line to CHANGES.md, `git push`.
5. ~1 minute later check the live site: `node tools/smoke.js` (if this machine can reach github.io), otherwise fetch
   index.html / sw.js / status.json through the browser and compare their SHA-256 with the committed files.
   If anything is wrong, `git revert` and push immediately.
6. If the change needs the Apps Script server too: first push status.json with `"updating": true`
   (the app shows "האפליקציה מתעדכנת"), deploy the server, then push the client with `"updating": false`.

## Per-child settings (since v94)
Never add `child==='…'` checks. Child-specific behavior lives in the `KIDS` table at the top of index.html; read it with `KID()` (current child) or `KID(id)`. To add a child: add a `KIDS` entry (skin, short, manifest + flags), its manifest/icons, and its `EXPECT` line in tools/smoke.js. Lesson files can be checked with `node tools/validate-lesson.js file.json` before upload.

## What must always exist (tools/smoke.js checks it)
- yuvik: worlds `en` (sea theme), `ar` (desert theme, Arabic) and `math` (since v74 a normal island map: track `ymx` = queue of client-side Hebrew islands `YMX` (`ymx-1..6`, from her test-prep sheets), one open at a time. The old `YM_STAGES` path is retired by the parent's request — code still in index.html but not shown).
- gil: worlds `en` (tennis theme) and `math`. Since v93 (parent 8/12) her math world shows Drive lessons with `subject` מתמטיקה/חשבון/גיאומטריה (`isGM`/`gilMath`, Hebrew islands, track per island, exam last); the old `mathFixedIslands` are not shown for her. To replace her math topic: trash the old `gil-*` math lessons and upload new ones.
- ariel: world `en` (shop theme: fashion mall, wallet ₪ from station scores, ₪50 coupon per great island, closet; state in `progress.mall`). Her Drive folders are created by the server on first use (`provision_`).
- ariel, from 12/12 (parent's request): **every new island gets `subject:'כללי'`**, whatever the school subject (write the real subject at the start of `topic`, e.g. 'ספרות · …'). `general:true` in `KIDS` hides the empty English tab; a lesson without `subject` would bring that tab back. Old islands are archived in her Drive lessons folder, subfolder 'ארכיון'.
- shaili: world `en` (dance theme: studio stage, 10 dance levels to 'סופר רקדנית', one outfit item per great island; state in `progress.danceLv`). Server entry `auto:true` like ariel. All subjects, not only English: each lesson JSON for her needs `subject` (e.g. 'אנגלית', 'מדעים', 'היסטוריה'; taken from the upload tag `class-new subject:X`); non-English subjects are Hebrew islands (use `games`). Each subject is its own track on her map. For a general subject build: `text` {title, paras} = summary (read aloud in Hebrew), and `games`: `mc` (questions), `tf`, `pairs` (memory game), `order`. mc/tf items may carry a `hint` (shown by the 💡 button before answering; otherwise the app picks the matching summary paragraph). Add a lesson-level `terms` {term: short kid-friendly explanation} for hard words; the hint explains terms that appear in the question.
  When processing her uploads: same topic as an existing island → add the material to that island (more games/rounds), different topic → new island. Never create duplicate islands; identical uploads (same file/link) are processed once and the extra copies trashed.
- yonatan (boy, from 28/11): world `en`, theme `city` (GTA-style, original art only: no game logos/assets/fonts). Garage = fleet mechanism (`CITYV`, 10 min per step, starts at vehicle 0). Masculine UI via `MALE()`/`genderFix` (add words to `GENDER_W` when new feminine text appears). His lessons: word lists with `write:true` (✍️ finger-writing station, handwriting via inputtools.google.com) + an mc translation game; max 3–4 cards. Parent report app = viewer key (server `VIEW_KEY`).
- noam (boy, grade 9, from 12/12): world `en`, theme `football` (career levels `FOOT_LV`, 1 step per great island). Masculine UI (`male:true`). His lessons folder got exact copies of Ariel's 8 chemistry islands (subject 'כימיה וביולוגיה'). Parent report = Shai-Li's mom's viewer key (server: same `VIEW_KEY` as shaili; kid switch in the report).
- omer (boy, grade 6, from 14/12): world `en`, theme `football` (like Noam, `icon:'noam'`), masculine UI, `oneMap:true` like Shai-Li: all subjects on one map. His lessons folder got copies of Shai-Li's islands (same rules as hers: `subject` on every lesson). Parent report = his own viewer key (his parents see only him).
If you add or remove a world on purpose, update `EXPECT` in tools/smoke.js in the same commit.

- Lesson options: `howto` (HTML rules box) + `howtoTitle`, `simple:true` (no auto read-aloud stations), `source:'אנסין'` + `order` = queued unseens track. Yuval (from 25/11): old English islands archived in Drive (subfolder 'ארכיון'); new: Present Simple + 11 queued unseens.
- Exam retake islands: lesson `source:'מבחן'`, `exam:{orig:<class score>}`, each game `pts` (sum 100) → grade card. Items can have `why2` (shown when she taps 'לא הבנתי'). Tap-to-translate uses `dict-en-he.json` (add words there when new texts need them).
- Subjects for any child (v75): a lesson with `subject` (not English/Hebrew) → own track per subject in a separate world tab `subj` (v76; client-only, shares the `en` data; tab appears once such lessons exist; not for Shai-Li), same Hebrew-island features as Shai-Li (summary read-aloud, hints, `terms`, highlighter). Yuval: track 'תנ"ך' (lessons `yuval-tanakh-N`).
- Yuval (parent 27/11): no memory game (`pairs` hidden via `YUV()`), answers/corrections are read aloud only when she taps. Don't add `pairs` games to her lessons.
- Fleet (Yuval's boat/caravan, v80): progress by total practice minutes (`progress.useMin`, `fleetBase`, `fleetStep`), 10 min per step, never resets; don't go back to island-based upgrades.
- Notices (v84): to message a child and/or the parent report app, upload `notice-*.json` {id, notice:{title,text (\n = new paragraph),until:'YYYY-MM-DD',who:'child'|'viewer'|'all'}} to the child's lessons folder. Shown as a 📣 card until dismissed or `until`.
- Oral memorization (v85): game `{kind:'recite',items:[{pre,q,a}]}` — child answers aloud, compared word by word with `a` exactly as in the source (never rephrase the answers). Items stay in the source order. Yuval: subject 'עברית' (`yuval-lashon-*`).
- Subjects tabs (v87): every subject is its own tab in the world switch (id `subj:<name>`, still WORLD 'subj' + `SUBJ`); the map shows only that subject's islands.
- Piano game (v87): `{kind:'play',items:[{name,notes:['D4','F#4','A4'],f,tip}]}` plays the example (WebAudio) and listens through the mic (`plDetect`: FFT note detection) and says which key to fix. Yuval: subject 'נגינה' (`yuval-music-*`). v88: every play game has modes live/practice, voice commands and a 3-2-1 countdown (generic, works for any `play` lesson).
- Open questions (v91): game `{kind:'open',items:[{q,hint,keys:[{t,k:['alt','a+b']}],model}]}`; score = key points hit (child can self-mark a point written differently). Test each `model` hits all its own keys. v92: `sets:[[…],[…]]` instead of `items` = one question per topic, a new set each time the card is finished (LS `opR:`).
- Gil: everything outside the English world is Hebrew, incl. speech (math islands `lang:'he'`).
- Conversation lessons (Talking Kids summaries etc.): lesson `source: 'שיחה'` → own track '🗣️ שיחה באנגלית' (all profiles).
- Parent report app: role `viewer` (server `VIEW_KEY` on a child entry; now only shaili). Read-only: client treats it as parent-like (no writes) and shows only `viewParent` via `viewerTopHTML`. 21:00 daily push to viewer devices (`dailyReminder` → `pushSentV:`), text from server `viewerToday_` via sw.js `todayInfo`.

- **Card limit (parent's rule, 26/11): every new island has at most 3–4 cards**, with a big focus box on top (`howto`) listing 1/2/3 what to practice from the last lesson. Use `words:[]` + `terms` (tap-to-translate still works) and `simple:true` to avoid automatic word/read-aloud cards. Exception: exam-retake islands.

## Architecture (short)
- index.html: the whole client. sw.js: network-first cache + push notifications. status.json: update flag/version.
- Backend: Google Apps Script web app (not in this repo; it holds the keys). Lesson content = JSON files in Drive.
- Extra rounds: lesson files with `roundsFor` add more rounds to an island's games (shown after 100%).
- Do not commit keys, Drive IDs of private folders, or the VAPID private key.

## Pitfall
Never write a file with `open(f,'w').write(open(f).read()...)` — the write truncates first and leaves an empty file (this emptied sw.js from v36 to v46). Read into a variable, then write.
