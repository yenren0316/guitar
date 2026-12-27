/*
 * 練習室：畫面。
 *   網址：#/ 首頁　#/a03 或 #/a03/2 練習　#/log 或 #/log/a03 紀錄　#/data 備份
 *
 * 一「回合」（R）從打開練習頁到按下儲存。重播不換題、不算新回合；換題、換級、離開都會先收掉聲音、計時和延遲的動作。
 * 使用者打的字一律用 textContent／value 放進畫面，不組 HTML 字串。
 */
(function () {
  'use strict';

  var S = window.PracticeSkills, DB = window.PracticeStore, SND = window.Guitar.sound;
  var app = document.getElementById('app'), banner = document.getElementById('banner');
  var R = null;                 /* 進行中的回合 */
  var here = '';                /* 目前畫面的網址 */

  /* ================= 小工具 ================= */
  function h(tag, attrs) {
    var e = document.createElement(tag), k, i;
    for (k in attrs || {}) {
      var v = attrs[k];
      if (v == null || v === false) continue;
      if (k === 'on') { for (var n in v) e.addEventListener(n, v[n]); }
      else if (k === 'cls') e.className = v;
      else if (k === 'value') e.value = v;
      else e.setAttribute(k, v === true ? '' : v);
    }
    for (i = 2; i < arguments.length; i++) put(e, arguments[i]);
    return e;
  }
  function put(e, c) {
    if (c == null || c === false) return;
    if (Array.isArray(c)) c.forEach(function (x) { put(e, x); });
    else e.appendChild(c.nodeType ? c : document.createTextNode(String(c)));
  }
  function fill(e) { e.textContent = ''; for (var i = 1; i < arguments.length; i++) put(e, arguments[i]); return e; }
  function svg(markup, cls) { var s = h('span', { cls: cls || 'ic', 'aria-hidden': 'true' }); s.innerHTML = markup; return s; }   /* 只放這個檔案裡寫死的圖 */
  function btn(text, cls, fn, more) { var a = { type: 'button', cls: 'btn ' + (cls || ''), on: { click: fn } }; for (var k in more || {}) a[k] = more[k]; return h('button', a, text); }
  function link(text, cls, href) { return h('a', { cls: 'btn ' + (cls || ''), href: href }, text); }
  function pad(n) { return (n < 10 ? '0' : '') + n; }
  function dayKey(d) { return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); }
  function dayGap(iso) { var a = new Date(iso), b = new Date(); return Math.round((new Date(b.getFullYear(), b.getMonth(), b.getDate()) - new Date(a.getFullYear(), a.getMonth(), a.getDate())) / 864e5); }
  function ago(iso) { var n = dayGap(iso); return n <= 0 ? '今天' : n === 1 ? '昨天' : n + ' 天前'; }
  function when(iso) { var d = new Date(iso); return (d.getFullYear() === new Date().getFullYear() ? '' : d.getFullYear() + '/') + (d.getMonth() + 1) + '/' + d.getDate() + ' ' + pad(d.getHours()) + ':' + pad(d.getMinutes()); }
  function spent(sec) { sec = Math.round(sec); return sec < 60 ? sec + ' 秒' : Math.floor(sec / 60) + ' 分' + (sec % 60 ? ' ' + sec % 60 + ' 秒' : ''); }
  function clock(ms) { var s = Math.floor(ms / 1000); return Math.floor(s / 60) + ':' + pad(s % 60); }
  function hashOf(id, level) { return '#/' + id.toLowerCase() + (level ? '/' + level : ''); }
  function lastOf(logs, id, level) { return logs.filter(function (l) { return l.skillId === id && (!level || l.level === level); })[0] || null; }

  /* 四類的圖示，旁邊一定有文字 */
  var ICONS = {
    A: '<svg viewBox="0 0 24 24"><path d="M3 10v4M7.5 6.5v11M12 3.5v17M16.5 7.5v9M21 10v4"/></svg>',
    B: '<svg viewBox="0 0 24 24"><path d="M9.5 17.5V5l10-2v12.5"/><ellipse cx="6.8" cy="17.7" rx="2.8" ry="2.3" class="f"/><ellipse cx="16.8" cy="15.7" rx="2.8" ry="2.3" class="f"/></svg>',
    C: '<svg viewBox="0 0 24 24"><path d="M3 6h18M3 12h18M3 18h18M8 3.5v17M16 3.5v17"/><circle cx="12" cy="12" r="2.6" class="f"/></svg>',
    D: '<svg viewBox="0 0 24 24"><path d="M3 17h5.5L15 7h6M8.5 17H21"/><circle cx="8.5" cy="17" r="2.4" class="f"/><path d="M18.5 4.5L21 7l-2.5 2.5"/></svg>'
  };
  /* 主視覺：遠山、琴弦和一把木吉他 */
  var SCENE = '<svg viewBox="0 0 480 300" preserveAspectRatio="xMidYMid slice">' +
    '<circle cx="372" cy="70" r="30" fill="#F6D9A8"/>' +
    '<path d="M0 214l78-70 52 40 74-86 86 92 58-46 132 104v52H0z" fill="#C4DDCE"/>' +
    '<path d="M0 250l96-52 88 40 96-58 92 50 108-34v104H0z" fill="#A3C9B4"/>' +
    '<g transform="translate(226 166) rotate(-28)">' +
      '<rect x="60" y="-9" width="172" height="18" rx="3" fill="#6B4430"/>' +
      '<path d="M228-12h40q8 0 8 7v10q0 7-8 7h-40z" fill="#8A5638"/>' +
      '<g fill="#F2E3CB"><circle cx="238" cy="-17" r="4"/><circle cx="252" cy="-17" r="4"/><circle cx="266" cy="-17" r="4"/><circle cx="238" cy="17" r="4"/><circle cx="252" cy="17" r="4"/><circle cx="266" cy="17" r="4"/></g>' +
      '<path d="M-112 0c0-42 28-66 64-66 28 0 38 14 58 14 16 0 24-8 42-8 28 0 44 26 44 60s-16 60-44 60c-18 0-26-8-42-8-20 0-30 14-58 14-36 0-64-24-64-66z" fill="#E08F4F"/>' +
      '<path d="M-103 0c0-36 24-57 55-57 26 0 36 14 58 14 17 0 25-8 42-8 23 0 35 22 35 51s-12 51-35 51c-17 0-25-8-42-8-22 0-32 14-58 14-31 0-55-21-55-57z" fill="#EDA766"/>' +
      '<rect x="44" y="-9" width="60" height="18" fill="#6B4430"/>' +
      '<circle cx="28" cy="0" r="24" fill="#B9673A"/><circle cx="28" cy="0" r="19" fill="#4A2E22"/>' +
      '<rect x="-62" y="-19" width="12" height="38" rx="3" fill="#6B4430"/>' +
      '<path d="M96-9v18M122-9v18M147-9v18M170-9v18M191-9v18M210-9v18" stroke="#C9A98A" stroke-width="1.6"/>' +
      '<path d="M-56-7H268M-56-4.2H268M-56-1.4H268M-56 1.4H268M-56 4.2H268M-56 7H268" stroke="#F7EBD8" stroke-width=".9"/>' +
    '</g></svg>';

  /* ================= 對話框 ================= */
  var dlg = document.getElementById('ask'), dlgDone = null;
  function ask(title, body, yes, no) {
    if (dlgDone) dlgDone(false);
    document.getElementById('ask-t').textContent = title;
    document.getElementById('ask-p').textContent = body;
    document.getElementById('ask-yes').textContent = yes;
    document.getElementById('ask-no').textContent = no;
    if (!dlg.open) dlg.showModal();
    return new Promise(function (ok) { dlgDone = function (v) { dlgDone = null; if (dlg.open) dlg.close(); ok(v); }; });
  }
  document.getElementById('ask-yes').addEventListener('click', function () { if (dlgDone) dlgDone(true); });
  document.getElementById('ask-no').addEventListener('click', function () { if (dlgDone) dlgDone(false); });
  dlg.addEventListener('cancel', function (e) { e.preventDefault(); if (dlgDone) dlgDone(false); });

  /* ================= 聲音 ================= */
  /* 一次只有一段在播。play() 先停掉上一段；每一段有自己的號碼，過期的回呼不會動到畫面 */
  var run = { no: 0, timers: [] };
  function hush() { run.no++; run.timers.forEach(clearTimeout); run.timers = []; SND.stop(); }
  function later(sec, fn) { var no = run.no; run.timers.push(setTimeout(function () { if (no === run.no) fn(); }, sec * 1000)); }
  /* notes：[[音高, 幾秒後], …]。started 在聲音真的開始時呼叫，failed 在播不出來時呼叫 */
  function play(notes, started, failed) {
    hush();
    var no = run.no, wait = new Promise(function (ok) { setTimeout(ok, 2500); });
    var ready;
    try { ready = SND.ready(); } catch (e) { ready = Promise.resolve(); }
    Promise.race([ready, wait]).catch(function () {}).then(function () {
      if (no !== run.no) return;
      if (!SND.running()) { failed(); return; }
      try { notes.forEach(function (n) { SND.pluck(n[0], n[1] + 0.05, 0.8); }); } catch (e) { hush(); failed(); return; }
      if (started) started();
    });
  }
  function failBox(retry) {
    return h('div', { cls: 'fail', role: 'alert' },
      h('p', null, '聲音沒有播出來。先確認音量有開、iPhone 沒有切到靜音，再按一次。'),
      btn('重新播放', '', retry));
  }

  /* ================= 回合 ================= */
  function elapsed() { return R.ms + (R.from ? Date.now() - R.from : 0); }
  function clockRun(on) {
    if (!R) return;
    if (on && !R.from && !R.saved && !document.hidden) R.from = Date.now();
    if (!on && R.from) { R.ms += Date.now() - R.from; R.from = 0; }
  }
  setInterval(function () { if (R && R.el.clock) R.el.clock.textContent = clock(elapsed()); }, 500);
  function endRound() { hush(); R = null; }
  function dirty() {
    if (!R || R.saved || R.drop) return false;
    return R.touched || !!R.note.trim() || R.material !== R.material0;
  }
  function newRound(id, level, avoid) {
    endRound();
    var logs = DB.load().logs, last = lastOf(logs, id, level);
    /* 上次卡住或靠提示完成，就用同一題再來一次；按「換一題」才換 */
    var again = !avoid && !!last && (last.result === 'stuck' || last.result === 'guided');
    var own = again && id === 'D01' ? last.material : '';
    R = { id: id, level: level, skill: S.BY[id], again: again,
      task: again ? JSON.parse(JSON.stringify(last.task)) : S.draw(id, level, logs, avoid || []),
      avoid: avoid || [], a: {}, step: 'start', done: false, flaw: '', hint: false, stuck: false,
      pick: '', fresh: false, material: own, material0: own, note: '', touched: false, saved: false,
      ms: 0, from: 0, el: {},
      logId: id.toLowerCase() + '-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 8) };
    clockRun(true);
  }
  function touch() { R.touched = true; }

  /* 看過提示、或第一次核對沒對，就不能記成獨立完成 */
  function allowed() {
    if (!R.done) return ['stuck'];
    return R.hint || R.flaw ? ['guided', 'stuck'] : ['solo', 'guided', 'stuck'];
  }

  /* ================= 練習頁 ================= */
  function practiceView(id, level) {
    var sk = S.BY[id], el = R.el;
    el.clock = h('span', { cls: 'clock', 'aria-label': '已用時間' }, '0:00');
    el.stage = h('section', { cls: 'card stage', 'aria-label': '練習' });
    el.after = h('div', { cls: 'after' });
    el.help = h('div', { cls: 'help' });
    fill(app,
      h('div', { cls: 'pr k-' + sk.kind },
        h('div', { cls: 'pr-top' }, h('a', { cls: 'back', href: '#/' }, '‹ 練習室'), h('span', { cls: 'time' }, '已用 ', el.clock)),
        h('div', { cls: 'pr-h' }, h('h1', { tabindex: '-1' }, sk.name), h('p', { cls: 'kind' }, svg(ICONS[sk.kind]), id + ' ' + sk.kindName)),
        h('div', { cls: 'lv', role: 'group', 'aria-label': '難度' }, sk.levels.map(function (lv, i) {
          return h('a', { href: hashOf(id, i + 1), 'aria-current': i + 1 === level ? 'true' : null, 'data-lv': i + 1 }, h('small', null, 'Lv.' + (i + 1)), lv.name);
        })),
        h('p', { cls: 'task' }, sk.levels[level - 1].task),
        R.again ? h('p', { cls: 'again' }, id === 'D01' ? '和上次用同一句，先不看提示試一次。' : '和上次同一題，先不看提示試一次。') : null,
        el.stage, el.after, el.help));
    paint();
  }
  /* 使用者按了東西就全部重畫；聲音播到某個時間點只重畫練習區，才不會打斷下面正在輸入的欄位 */
  function paint() { keepFocus(function () { STAGES[R.id](R.el.stage); paintAfter(); paintHelp(); }); }
  function paintStage() { keepFocus(function () { STAGES[R.id](R.el.stage); }); }
  /* 重畫後鍵盤焦點回到同一個按鈕；那個按鈕不在了就到練習區的主要按鈕 */
  function keepFocus(fn) {
    var was = document.activeElement, act = was && was !== document.body && app.contains(was) ? was.getAttribute('data-act') || '-' : '';
    fn();
    if (!act || app.contains(was)) return;
    var to = (act !== '-' && app.querySelector('[data-act="' + act + '"]')) || R.el.stage.querySelector('.solid:not([disabled])') || R.el.stage.querySelector('.btn,input');
    if (to) to.focus({ preventScroll: true });
  }
  function paintHelp() {
    var sk = R.skill, open = {};
    R.el.help.querySelectorAll('details').forEach(function (d) { open[d.dataset.k] = d.open; });
    var single = S.pool(R.id, R.level).length === 1;
    fill(R.el.help,
      h('div', { cls: 'row' },
        R.done ? null : btn('卡住了，先記下來', 'quiet', function () { hush(); if (R.step === 'play') R.step = 'start'; R.stuck = !R.stuck; paint(); if (R.stuck) show(R.el.after); }, { 'aria-expanded': R.stuck ? 'true' : 'false', 'data-act': 'stuck' }),
        single ? null : btn('換一題', 'quiet', function () { leaveOk(true).then(function (ok) { if (ok) restart([R.task].concat(R.avoid)); }); }, { 'data-act': 'swap' })),
      h('details', { 'data-k': 'why', open: open.why }, h('summary', null, '為什麼要練'), h('p', null, sk.why), h('p', null, '怎麼核對：' + sk.check)),
      h('details', { 'data-k': 'stuck', open: open.stuck }, h('summary', null, '卡住時怎麼辦'),
        h('p', null, sk.stuck),
        R.id === 'D01' ? null : h('p', { cls: 'sub' }, '聽不到聲音：把 iPhone 的靜音關掉，再按一次播放。'),
        R.hint ? h('p', { cls: 'clue', role: 'status' }, h('b', null, '提示　'), sk.hint(R.task, R.level))
          : R.done ? null
          : h('div', null, btn('看本題提示', '', function () { R.hint = true; paint(); }, { 'data-act': 'hint' }), h('p', { cls: 'sub' }, '看了提示，這一回會記成「靠提示完成」。'))));
  }
  function show(e) { e.scrollIntoView({ block: 'nearest', behavior: matchMedia('(prefers-reduced-motion:reduce)').matches ? 'auto' : 'smooth' }); }
  function finish(flaw) { R.done = true; R.stuck = false; R.flaw = flaw || ''; R.pick = ''; }

  function radios(name, opts, value, fn) {
    return h('div', { cls: 'opts', role: 'radiogroup', 'aria-label': name }, opts.map(function (o) {
      return h('label', { cls: 'opt' }, h('input', { type: 'radio', name: name, value: o[0], checked: value === o[0], on: { change: function () { fn(o[0]); } } }), h('span', null, o[1]));
    }));
  }
  var fid = 0;
  function field(label, value, max, fn, ph) {
    var id = 'f' + (++fid);
    return h('div', { cls: 'field' }, h('label', { for: id }, label),
      h('input', { id: id, type: 'text', maxlength: max, value: value, placeholder: ph, autocomplete: 'off', enterkeyhint: 'done', on: { input: function (e) { fn(e.target.value); }, keydown: function (e) { if (e.key === 'Enter' && !e.isComposing) e.target.blur(); } } }));
  }

  /* 儲存這一回：完成後，或按了「卡住了」才出現 */
  function paintAfter() {
    var box = R.el.after;
    if (!R.done && !R.stuck) { fill(box); return; }
    var ok = allowed();
    if (ok.indexOf(R.pick) < 0) R.pick = ok[0];
    var why = !R.done ? '還沒完成，會記成「卡住」。' : R.hint ? '這一回看過提示，所以不算獨立完成。' : R.flaw;
    var newBox = h('div', { cls: 'fresh' });
    function paintFresh() {
      if (R.pick !== 'solo') { R.fresh = false; fill(newBox); return; }
      var no = S.sameMaterial(R.id, R.task, R.material, DB.load().logs);
      if (no) R.fresh = false;
      fill(newBox, h('label', { cls: 'chk' + (no ? ' off' : '') },
        h('input', { type: 'checkbox', checked: R.fresh, disabled: !!no, on: { change: function (e) { R.fresh = e.target.checked; } } }),
        h('span', null, '這次換了沒練過的素材', h('small', null, no || '勾起來會記成「換素材也會」。'))));
    }
    var save = btn('儲存這一回', 'solid wide', saveRound, { 'data-act': 'save' });
    fill(box, h('section', { cls: 'card save', 'aria-label': '儲存這一回' },
      h('h2', null, '這一回的結果'),
      ok.length > 1 ? radios('結果', ok.map(function (r) { return [r, S.RESULTS[r]]; }), R.pick, function (v) { R.pick = v; paintFresh(); }) : null,
      why ? h('p', { cls: 'sub' }, why) : null,
      newBox,
      field('曲名／小節或秒數（選填）', R.material, 120, function (v) { R.material = v; paintFresh(); }),
      field('一句發現（選填）', R.note, 300, function (v) { R.note = v; }, '例如：知道往下，但第二個音哼得太低'),
      save));
    R.el.fresh = paintFresh;
    paintFresh();
  }
  function saveRound() {
    if (!R || R.saved) return;                             /* 連點只算一次 */
    hush(); clockRun(false);
    var stuck = R.pick === 'stuck', result = R.pick === 'solo' && R.fresh ? 'transfer' : R.pick;
    R.saved = true;
    R.log = { id: R.logId, skillId: R.id, level: R.level, at: new Date().toISOString(), seconds: Math.round(R.ms / 1000),
      result: result, usedHint: R.hint, newMaterial: !stuck && result === 'transfer',
      task: R.task, response: ANSWERS[R.id](R.a), material: R.material.trim(), note: R.note.trim() };
    R.kept = DB.add(R.log);
    paintSaved(); paintBanner();
    window.scrollTo(0, 0);
    var t = R.el.stage.querySelector('h2'); if (t) t.focus({ preventScroll: true });
  }
  function paintSaved() {
    var l = R.log, up = l.result === 'transfer' && l.level === 1;
    fill(R.el.after); fill(R.el.help);
    var oldAgain = app.querySelector('.again'); if (oldAgain) oldAgain.remove();
    fill(R.el.stage, h('div', { cls: 'saved' },
      h('h2', { tabindex: '-1' }, R.kept ? '存好了' : '尚未永久儲存'),
      R.kept ? null : h('p', { cls: 'warn' }, '這個瀏覽器現在存不了資料，這一回只留在這個畫面。關掉之前先下載備份。'),
      h('p', null, S.RESULTS[l.result] + '，花了 ' + spent(l.seconds) + '。'),
      h('p', { cls: 'next' }, h('b', null, '下一步　'), S.nextStep(l.skillId, l.level, l.result)),
      h('div', { cls: 'acts' },
        up ? link('試 Lv.2', 'solid', hashOf(l.skillId, 2)) : btn('再練一回', 'solid', function () { restart(); }, { 'data-act': 'again' }),
        up ? btn('再練一回', '', function () { restart(); }, { 'data-act': 'again' }) : null,
        link('回練習室', '', '#/'), link('查看紀錄', '', '#/log'))));
  }
  function restart(avoid) { var id = R.id, lv = R.level; newRound(id, lv, avoid); practiceView(id, lv); window.scrollTo(0, 0); }

  /* 存進紀錄的回答 */
  var ANSWERS = {
    A03: function (a) { return a.self ? { selfCheck: a.self } : {}; },
    B04: function (a) { var o = {}; if (a.first) { o.first = a.first; o.correct = a.correct; } if ((a.feeling || '').trim()) o.feeling = a.feeling.trim(); return o; },
    C02: function (a) { var o = {}; if (a.first != null) { o.first = a.first; o.correct = a.right; o.fixes = a.fixes; o.revealed = !!a.revealed; } return o; },
    D01: function (a) { var o = {}; if ((a.intent || '').trim()) o.intent = a.intent.trim(); if (a.pref) o.preference = a.pref; if ((a.changed || '').trim()) o.changed = a.changed.trim(); return o; }
  };

  /* ================= 四個練習的畫面 ================= */
  var STAGES = {

    /* ---- A03 旋律聽唱 ---- step：start → play → hum → answer */
    A03: function (box) {
      var a = R.a, t = R.task, open = R.step === 'answer';
      var say = h('p', { cls: 'say', role: 'status' }), dots = [0, 1].map(function (i) {
        return h('span', { cls: 'dot' + (open ? ' open' : '') }, open ? h('b', null, S.pitch(t.notes[i])) : h('b', { 'aria-hidden': 'true' }, i + 1), open ? h('small', null, S.place(t.notes[i])) : null);
      });
      var acts = h('div', { cls: 'acts' });
      function listen() {
        a.fail = false;
        var was = R.step;
        if (was !== 'answer') R.step = 'play';
        play([[t.notes[0], 0], [t.notes[1], 1.2]], function () {
          a.heard = true;
          lit(0, '聽第一個音');
          later(1.25, function () { lit(1, '聽第二個音'); });
          later(2.8, function () { lit(-1, open ? '' : '停兩秒，在心裡留住它'); });
          if (was !== 'answer') later(4.8, function () { R.step = 'hum'; paintStage(); });
        }, function () { a.fail = true; if (was !== 'answer') R.step = 'start'; paintStage(); });
        if (was !== 'answer' && !a.fail) paint();
      }
      function lit(i, text) {
        var d = R.el.stage.querySelectorAll('.dot'), s = R.el.stage.querySelector('.say');
        d.forEach(function (x, k) { x.classList.toggle('lit', k === i); });
        if (s && !open) s.textContent = text;
      }
      if (open) {
        say.textContent = t.notes[1] > t.notes[0] ? '上行：第二個音比較高' : '下行：第二個音比較低';
        put(acts, btn('對照重播', '', listen, { 'data-act': 'play' }));
      } else if (R.step === 'hum') {
        say.textContent = '換你哼';
        put(acts, [btn('哼完了，核對', 'solid', function () { hush(); touch(); R.step = 'answer'; paint(); }, { 'data-act': 'check' }), btn('重播兩音', '', listen, { 'data-act': 'play' })]);
      } else if (R.step === 'play') {
        say.textContent = '準備播放';
        put(acts, btn('從頭再播', 'solid', listen, { 'data-act': 'play' }));
      } else {
        say.textContent = '先聽，不看音名';
        put(acts, btn('播放兩音', 'solid', listen, { 'data-act': 'play' }));
      }
      fill(box, h('div', { cls: 'dots' }, dots[0], svg(open ? (t.notes[1] > t.notes[0] ? '<svg viewBox="0 0 24 24"><path d="M4 18L19 6M11 5.5h8.5V14"/></svg>' : '<svg viewBox="0 0 24 24"><path d="M4 6l15 12M11 18.500h8.500V10"/></svg>') : '<svg viewBox="0 0 24 24"><path d="M3 12h17M14 6l6 6-6 6"/></svg>', 'arr'), dots[1]),
        say, a.fail ? failBox(listen) : null, acts,
        open ? h('div', { cls: 'q' }, h('h2', null, '你剛剛哼的'), radios('自評', Object.keys(S.SELF).map(function (k) { return [k, S.SELF[k]]; }), a.self, function (v) {
          var first = !a.self; a.self = v; finish(v === 'both' ? '' : '核對後才確定，所以不算獨立完成。');
          paintAfter(); paintHelp(); if (first) show(R.el.after);
        })) : null);
    },

    /* ---- B04 和弦音的角色 ---- step：start → answer */
    B04: function (box) {
      var a = R.a, set = S.CHORDS[R.level], open = R.step === 'answer';
      a.heard = a.heard || {}; a.pick = a.pick || {};
      var both = set.list.every(function (c) { return a.heard[c.name]; });
      var next = set.list.filter(function (c) { return !a.heard[c.name]; })[0];
      function listen(c) {
        a.fail = '';
        /* 由低到高很快地撥下去；最高音每次都是同樣的音高、力度、長度和位置 */
        play(c.voicing.map(function (m, i, v) { return [m, i === v.length - 1 ? 0.12 : i * 0.12 / (v.length - 1)]; }),
          function () { a.heard[c.name] = 1; mark(c.name); later(1.6, function () { mark(''); }); },
          function () { a.fail = c.name; a.heard[c.name] = 1; paintStage(); });
      }
      function mark(name) {
        if (!open && name) paintStage();
        R.el.stage.querySelectorAll('.chord').forEach(function (x) { x.classList.toggle('lit', x.dataset.c === name); });
      }
      var top = S.letter(set.target);
      fill(box, h('div', { cls: 'chords' }, set.list.map(function (c) {
        var picked = open ? a.first[c.name] : a.pick[c.name], right = picked === c.role;
        return h('div', { cls: 'chord', 'data-c': c.name },
          h('div', { cls: 'ch-h' }, h('b', null, c.name), btn((a.heard[c.name] ? '重播 ' : '播放 ') + c.name, next === c ? 'solid' : '', function () { listen(c); }, { 'data-act': 'play-' + c.name })),
          open
            ? h('div', { cls: 'ans' },
                h('p', { cls: 'tones' }, c.tones.map(function (n, i) { return h('span', { cls: n === top ? 'hit' : null }, h('b', null, n), h('small', null, ['根音', '三音', '五音'][i])); })),
                h('p', { cls: right ? 'yes' : 'no' }, right ? '答對：' + top + ' 是 ' + c.name + ' 的' + S.ROLES[c.role] : '你選了' + S.ROLES[picked] + '，' + top + ' 是 ' + c.name + ' 的' + S.ROLES[c.role]))
            : h('div', null, h('p', { cls: 'sub' }, top + ' 是 ' + c.name + ' 的'),
                h('div', { cls: 'seg', role: 'group', 'aria-label': top + ' 是 ' + c.name + ' 的' }, Object.keys(S.ROLES).map(function (r) {
                  return h('button', { type: 'button', disabled: !both, 'aria-pressed': picked === r ? 'true' : 'false', 'data-r': r, on: { click: function () { a.pick[c.name] = r; touch(); paint(); } } }, S.ROLES[r]);
                }))));
      })),
        a.fail ? failBox(function () { listen(set.list.filter(function (c) { return c.name === a.fail; })[0]); }) : null,
        open
          ? h('div', { cls: 'q' }, field('同一個音，換了和弦後聽起來如何？（選填，不計分）', a.feeling || '', 200, function (v) { a.feeling = v; }, '例如：在 Am 裡比較暗'))
          : h('div', { cls: 'acts' }, both ? null : h('p', { cls: 'sub' }, '兩個和弦都聽過，就可以選。'),
              both ? btn('核對', 'solid', function () {
                if (!set.list.every(function (c) { return a.pick[c.name]; })) return;
                hush(); a.first = a.pick; a.correct = set.list.filter(function (c) { return a.first[c.name] === c.role; }).length;
                R.step = 'answer'; finish(a.correct === 2 ? '' : '第一次答對 ' + a.correct + ' / 2，所以不算獨立完成。'); paint();
              }, { 'data-act': 'check', disabled: !set.list.every(function (c) { return a.pick[c.name]; }) }) : null));
    },

    /* ---- C02 單弦找音 ---- step：start → fix（第一次沒對）→ answer */
    C02: function (box) {
      var a = R.a, t = R.task, open = R.step === 'answer';
      a.fixes = a.fixes || [];
      function note(f) { return S.onString(t.string, f); }
      function listen() { a.fail = null; play([[note(t.start), 0], [note(t.target), 1.2]], function () { a.heard = true; paintStage(); }, function () { a.fail = listen; paintStage(); }); }
      function one(f) { return function again() { a.fail = null; play([[note(f), 0]], null, function () { a.fail = again; paintStage(); }); }; }
      function check() {
        if (a.sel == null) return;
        hush();
        var right = a.sel === t.target;
        if (a.first == null) { a.first = a.sel; a.right = right; } else a.fixes.push(a.sel);
        if (right) { R.step = 'answer'; finish(a.right ? '' : '第一次沒選對，訂正後才找到，所以不算獨立完成。'); }
        else { R.step = 'fix'; a.wrong = a.sel; a.sel = null; }
        paint();
      }
      var frets = h('div', { cls: 'neck', role: 'group', 'aria-label': '第 ' + t.string + ' 弦' }, [0, 1, 2, 3, 4, 5].map(function (f) {
        var tag = open && f === t.target ? '目標' : f === t.start ? '起音' : open && f === a.first ? '第一次' : R.step === 'fix' && f === a.wrong ? '剛才' : '';
        return h('button', { type: 'button', 'data-f': f, cls: (f === 0 ? 'nut ' : '') + (f === t.start ? 'from ' : '') + (open && f === t.target ? 'goal ' : '') + ((R.step === 'fix' && f === a.wrong) || (open && !a.right && f === a.first) ? 'miss' : ''),
          disabled: open, 'aria-pressed': a.sel === f ? 'true' : 'false', 'aria-label': S.fretName(f) + (tag ? '，' + tag : ''),
          on: { click: function () { a.sel = f; touch(); paint(); var b = box.querySelector('[data-f="' + f + '"]'); if (b) b.focus({ preventScroll: true }); } } },
          h('span', { cls: 'dotf' }, open && f === t.target ? S.letter(note(f)) : ''), h('span', { cls: 'fn' }, f === 0 ? '空弦' : f), h('span', { cls: 'tg' }, tag));
      }));
      var say = open ? '目標是 ' + S.pitch(note(t.target)) + '，第 ' + t.string + ' 弦' + S.fretName(t.target)
        : R.step === 'fix' ? S.fretName(a.wrong) + '不是目標音。比較兩個音，再找一次。'
        : a.sel != null ? '選了' + S.fretName(a.sel) + '。按核對才會知道對不對。'
        : a.heard ? '先哼出目標音，用琴找到後點格子。' : '起音是第 ' + t.string + ' 弦' + S.fretName(t.start) + '，先聽兩個音。';
      var miss = open ? (a.right ? null : a.first) : a.wrong;
      fill(box, h('p', { cls: 'say', role: 'status' }, say), frets, a.fail ? failBox(a.fail) : null,
        open ? h('p', { cls: a.right ? 'yes' : 'no' }, a.right ? '第一次就選對了' : '第一次選了' + S.fretName(a.first) + '（' + S.pitch(note(a.first)) + '）' + (a.revealed ? '，後來看了答案' : '，後來訂正對了')) : null,
        h('div', { cls: 'acts' },
          !open && a.sel != null ? btn(R.step === 'fix' ? '再核對一次' : '核對', 'solid', check, { 'data-act': 'check' }) : null,
          btn(a.heard ? '重播起音和目標音' : '播放起音和目標音', !a.heard && a.sel == null ? 'solid' : '', listen, { 'data-act': 'play' })),
        miss != null ? h('div', { cls: 'cmp' }, btn('聽' + S.fretName(miss), '', one(miss), { 'data-act': 'cmp-wrong' }), btn('聽目標音', '', one(t.target), { 'data-act': 'cmp-goal' })) : null,
        R.step === 'fix' ? btn('直接看答案', 'quiet', function () { hush(); a.revealed = true; a.sel = null; R.hint = true; R.step = 'answer'; finish('第一次沒選對，也看了答案，所以不算獨立完成。'); paint(); }, { 'data-act': 'reveal' }) : null);
    },

    /* ---- D01 改一個音 ---- step：start（寫意圖）→ go（彈兩版、回聽） */
    D01: function (box) {
      var a = R.a, t = R.task, go = R.step === 'go';
      var intent = field('想要的效果', a.intent || '', 200, function (v) { a.intent = v; touch(); a.need = false; }, '例如：我想讓這句聽起來還有下文');
      function ready() { if (!(a.intent || '').trim()) { a.need = true; paint(); box.querySelector('input').focus(); return; } R.step = 'go'; paint(); }
      function did(k, label) { return h('button', { type: 'button', cls: 'did', 'aria-pressed': a[k] ? 'true' : 'false', 'data-act': k, on: { click: function () { a[k] = !a[k]; if (!a[k]) { a.pref = ''; R.done = false; } touch(); paint(); } } }, label); }
      fill(box, h('ol', { cls: 'three' }, [0, 1, 2].map(function (i) {
        var c = i === t.changeIndex;
        return h('li', { cls: c ? 'chg' : null }, h('b', null, i + 1), h('span', null, c ? '改音高' : '保留'));
      })),
        go ? h('div', { cls: 'want' }, h('p', null, h('b', null, '想要　'), a.intent.trim()), btn('修改', 'quiet', function () { R.step = 'start'; paint(); }, { 'data-act': 'edit' })) : [
          intent,
          h('div', { cls: 'chips', role: 'group', 'aria-label': '常用的效果' }, ['還有下文', '像說完了', '亮一點', '沉一點'].map(function (x) {
            return h('button', { type: 'button', cls: 'chip', on: { click: function () { a.intent = '我想讓這句聽起來' + x; touch(); a.need = false; paint(); } } }, x);
          })),
          a.need ? h('p', { cls: 'warn', role: 'alert' }, '先寫一句想要的效果，或點上面的詞。') : null,
          h('div', { cls: 'acts' }, btn('寫好了，拿琴彈', 'solid', ready, { 'data-act': 'go' }))],
        go ? h('div', { cls: 'q' }, h('h2', null, '用你的琴，各彈一次'), h('div', { cls: 'acts' }, did('played0', '原版彈過了'), did('played1', '改版彈過了'))) : null,
        go && a.played0 && a.played1 ? h('div', { cls: 'q' }, h('h2', null, '哪一版比較接近你想要的？'),
          radios('回聽', Object.keys(S.PREF).map(function (k) { return [k, S.PREF[k]]; }), a.pref, function (v) { var first = !a.pref; a.pref = v; finish(''); paintAfter(); paintHelp(); if (first) show(R.el.after); }),
          field('實際改了什麼（選填）', a.changed || '', 200, function (v) { a.changed = v; touch(); }, '例如：最後的 E 改成 D')) : null);
    }
  };

  /* ================= 首頁 ================= */
  var swap = 0;                 /* 「換一項」按了幾次，不寫紀錄 */
  /* 沒練過的先，再來是最久沒練的；同分照 A03、B04、C02、D01 */
  function ranked(logs) {
    return S.LIST.map(function (s, i) { var l = lastOf(logs, s.id); return { s: s, i: i, last: l, t: l ? Date.parse(l.at) : -Infinity }; })
      .sort(function (a, b) { return a.t === b.t ? a.i - b.i : a.t < b.t ? -1 : 1; });
  }
  function homeView() {
    var logs = DB.load().logs, now = new Date(), today = dayKey(now);
    var n = logs.filter(function (l) { return dayKey(new Date(l.at)) === today; }).length;
    var hero = h('section', { cls: 'hero', 'aria-label': '今日推薦' });
    function paintHero() {
      var list = ranked(logs), r = list[swap % list.length], s = r.s, l = r.last;
      fill(hero, h('div', { cls: 'hero-t' },
        h('p', { cls: 'kind k-' + s.kind }, svg(ICONS[s.kind]), s.id + ' ' + s.name),
        h('h2', null, s.slogan),
        h('p', null, s.purpose),
        h('p', { cls: 'sub' }, '約 ' + s.minutes + ' 分鐘　' + (l ? '上次是' + ago(l.at) : '還沒練過')),
        l ? h('p', { cls: 'next' }, h('b', null, '下一步　'), S.nextStep(l.skillId, l.level, l.result)) : null,
        h('div', { cls: 'acts' }, link('開始練習', 'solid', hashOf(s.id)), btn('換一項', '', function () { swap++; paintHero(); hero.querySelector('[data-act="swap"]').focus({ preventScroll: true }); }, { 'data-act': 'swap' }))),
        svg(SCENE, 'scene'));
    }
    paintHero();
    fill(app,
      h('p', { cls: 'tier drill' }, h('b', null, '單項練習'), '隨時挑一個，3～5 分鐘'),
      h('div', { cls: 'home-h' }, h('h1', { tabindex: '-1' }, '練習室'), h('p', null, (now.getMonth() + 1) + ' 月 ' + now.getDate() + ' 日 週' + '日一二三四五六'.charAt(now.getDay()) + '，今天練了 ', h('b', null, n), ' 回')),
      hero,
      h('h2', { cls: 'sec' }, '自己選一項'),
      h('div', { cls: 'cards' }, S.LIST.map(function (s) {
        var l = lastOf(logs, s.id);
        return h('a', { cls: 'card sk k-' + s.kind, href: hashOf(s.id) },
          h('p', { cls: 'kind' }, svg(ICONS[s.kind]), s.id + ' ' + s.kindName), h('h3', null, s.name), h('p', { cls: 'pur' }, s.purpose),
          h('p', { cls: 'st' }, l ? ['Lv.' + l.level + ' ', h('b', null, S.RESULTS[l.result])] : '尚未練習'));
      })),
      h('div', { cls: 'sec-r' }, h('h2', { cls: 'sec' }, '最近的紀錄'), logs.length ? h('a', { cls: 'more', href: '#/log' }, '查看全部') : null),
      logs.length ? h('div', { cls: 'list' }, logs.slice(0, 3).map(function (l) { return logCard(l); }))
        : h('p', { cls: 'empty' }, '還沒有紀錄。練完一回按「儲存這一回」，就會出現在這裡。'));
  }

  /* ================= 紀錄 ================= */
  function logCard(l) {
    var s = S.BY[l.skillId], d = S.describe(l);
    return h('details', { cls: 'card log k-' + s.kind, 'data-id': l.id },
      h('summary', null, h('span', { cls: 'lg-t' }, h('b', null, s.name + ' Lv.' + l.level), h('span', { cls: 'res r-' + l.result }, S.RESULTS[l.result])),
        h('span', { cls: 'lg-s' }, when(l.at) + '　' + d.q)),
      h('dl', null,
        row('回答', d.a.length ? d.a.map(function (x) { return h('div', null, x); }) : '還沒作答'),
        row('提示', l.usedHint ? '看過提示' : '沒看提示'),
        l.newMaterial ? row('素材', '換了沒練過的素材') : null,
        l.material ? row('曲名', l.material) : null,
        l.note ? row('發現', l.note) : null,
        row('時間', spent(l.seconds)),
        row('下一步', S.nextStep(l.skillId, l.level, l.result))),
      h('div', { cls: 'row' }, h('a', { cls: 'btn quiet', href: hashOf(l.skillId, l.level) }, '再練這一項'), btn('刪除這一筆', 'quiet del', function () {
        ask('刪除這一筆紀錄？', s.name + ' Lv.' + l.level + '，' + when(l.at) + '。刪掉就找不回來了。', '刪除', '取消').then(function (yes) {
          if (!yes) return;
          if (!DB.remove(l.id)) { ask('沒有刪掉', '這個瀏覽器現在不能更改資料，紀錄還在。', '知道了', '關閉'); return; }
          route(true);
        });
      }, { 'data-act': 'del' })));
  }
  function row(k, v) { return h('div', null, h('dt', null, k), h('dd', null, v)); }
  function logView(id) {
    var all = DB.load().logs, logs = id ? all.filter(function (l) { return l.skillId === id; }) : all;
    var rows = [];
    S.LIST.forEach(function (s) {
      if (id && s.id !== id) return;
      [1, 2].forEach(function (lv) {
        var g = all.filter(function (l) { return l.skillId === s.id && l.level === lv; });
        if (!g.length && !id) return;
        rows.push(h('a', { cls: 'card sum k-' + s.kind, href: hashOf(s.id, lv), 'data-sum': s.id + '-' + lv },
          h('p', { cls: 'sm-h' }, h('b', null, s.id + ' ' + s.name + ' Lv.' + lv), g.length ? h('span', { cls: 'res r-' + g[0].result }, S.RESULTS[g[0].result]) : h('span', { cls: 'res' }, '尚未練習')),
          g.length ? h('p', { cls: 'sub' }, '練過 ' + g.length + ' 回，看過提示 ' + g.filter(function (l) { return l.usedHint; }).length + ' 回') : h('p', { cls: 'sub' }, s.levels[lv - 1].name),
          g.length ? h('p', null, h('b', null, '下一步　'), S.nextStep(s.id, lv, g[0].result)) : null));
      });
    });
    fill(app, h('div', { cls: 'sec-r' }, h('h1', { tabindex: '-1' }, '練習紀錄'), h('a', { cls: 'more', href: '#/data' }, '資料與備份')),
      h('nav', { cls: 'chips filt', 'aria-label': '依能力篩選' }, [['', '全部']].concat(S.LIST.map(function (s) { return [s.id, s.name]; })).map(function (f) {
        return h('a', { cls: 'chip', href: '#/log' + (f[0] ? '/' + f[0].toLowerCase() : ''), 'aria-current': (id || '') === f[0] ? 'true' : null }, f[1]);
      })),
      rows.length ? [h('h2', { cls: 'sec' }, '各難度最近的狀況'), h('div', { cls: 'sums' }, rows)] : null,
      h('h2', { cls: 'sec' }, logs.length ? '每一回（' + logs.length + '）' : '每一回'),
      logs.length ? h('div', { cls: 'list' }, logs.map(logCard)) : h('p', { cls: 'empty' }, id ? '這一項還沒有紀錄。' : '還沒有紀錄。練完一回按「儲存這一回」，就會出現在這裡。'));
  }

  /* ================= 備份 ================= */
  function download(text, name) {
    var blob = new Blob([text], { type: 'application/json' }), file = null;
    try { file = new File([blob], name, { type: 'application/json' }); } catch (e) {}
    /* 手機：跳出分享選單（存到檔案、AirDrop…）；電腦直接下載 */
    if (file && matchMedia('(pointer: coarse)').matches && navigator.canShare && navigator.canShare({ files: [file] })) {
      return navigator.share({ files: [file] }).then(function () { return '已交給分享選單。'; }, function (e) { if (e && e.name === 'AbortError') return '取消了，沒有存出去。'; return saveAs(blob, name); });
    }
    return Promise.resolve(saveAs(blob, name));
  }
  function saveAs(blob, name) {
    var a = h('a', { href: URL.createObjectURL(blob), download: name }); document.body.appendChild(a); a.click(); a.remove();
    setTimeout(function () { URL.revokeObjectURL(a.href); }, 10000);
    return '已下載 ' + name + '。';
  }
  function backup() { return download(DB.exportText(), 'guitar-practice-' + dayKey(new Date()) + '.json'); }
  function dataView() {
    var d = DB.load(), msg = h('p', { cls: 'msg', role: 'status' }), box = h('div');
    var pick = h('input', { type: 'file', id: 'file', cls: 'vh', accept: '.json,application/json', on: { change: function () {
      var f = pick.files[0]; if (!f) return;
      msg.textContent = '';
      f.text().then(function (t) { preview(f.name, DB.plan(t)); }, function () { preview(f.name, { error: '這個檔案讀不出來。' }); });
      pick.value = '';
    } } });
    function preview(name, p) {
      if (p.error) { fill(box, h('div', { cls: 'fail', role: 'alert' }, h('p', null, '沒有匯入 ' + name + '。' + p.error + '原本的紀錄沒有變動。'))); return; }
      fill(box, h('div', { cls: 'plan' }, h('p', null, name), h('p', null, '新增 ', h('b', null, p.add.length), ' 筆，重複 ', h('b', null, p.dup), ' 筆。'),
        p.dup ? h('p', { cls: 'sub' }, '重複的會保留這裡原本的內容。') : null,
        h('div', { cls: 'acts' },
          p.add.length ? btn('確認匯入', 'solid', function () {
            var r = DB.merge(p.add); fill(box);
            if (!r.ok) { fill(box, h('div', { cls: 'fail', role: 'alert' }, h('p', null, '沒有匯入：這個瀏覽器現在存不了資料。原本的紀錄沒有變動。'))); return; }
            dataView(); app.querySelector('.msg').textContent = '已匯入 ' + r.added + ' 筆。';
          }, { 'data-act': 'import' }) : null,
          btn(p.add.length ? '取消' : '關閉', '', function () { fill(box); msg.textContent = p.add.length ? '取消了，紀錄沒有變動。' : ''; }, { 'data-act': 'import-no' }))));
    }
    fill(app, h('h1', { tabindex: '-1' }, '資料與備份'),
      h('section', { cls: 'card' },
        h('p', null, '這裡有 ', h('b', null, d.logs.length), ' 筆練習紀錄' + (d.logs.length ? '，最近一筆是 ' + when(d.logs[0].at) : '') + '。'),
        h('p', null, '紀錄只存在目前這個瀏覽器，不會上傳。換手機、換瀏覽器或清除瀏覽資料之前，先下載備份。'),
        h('p', { cls: 'sub' }, 'iPhone 主畫面上的 App 和 Safari 各存各的，要搬過去就用備份檔。'),
        h('div', { cls: 'acts' }, pick, btn('下載備份', 'solid', function () { backup().then(function (t) { msg.textContent = t; }); }, { 'data-act': 'export' }), h('label', { cls: 'btn', for: 'file' }, '匯入備份')),
        msg, box),
      h('p', { cls: 'sub out' }, '「即興 28 天」的過關和筆記是另一份資料，在', h('a', { href: '../' }, '筆記本封面'), '備份。'));
  }
  function paintBanner() {
    var d = DB.load();
    if (d.state === 'unreadable') {
      fill(banner, h('div', { cls: 'banner' }, h('p', null, '這個瀏覽器裡的練習紀錄讀不出來。原始資料沒有動到，新的紀錄暫時存不進去。'),
        btn('下載原始資料', '', function () { download(d.raw, 'guitar-practice-raw.txt'); })));
    } else if (d.unsaved || d.state === 'unavailable') {
      fill(banner, h('div', { cls: 'banner' }, h('p', null, h('b', null, '尚未永久儲存　'), '這個瀏覽器現在存不了資料。' + (d.unsaved ? '有 ' + d.unsaved + ' 筆只留在這個畫面，關掉就會消失。' : '練習可以做，但關掉後紀錄會消失。')),
        d.unsaved ? h('div', { cls: 'acts' }, btn('下載備份', '', function () { backup(); }, { 'data-act': 'banner-export' }), btn('再存一次', '', function () { if (DB.flush() && R && R.saved && !R.kept) { R.kept = true; paintSaved(); } paintBanner(); }, { 'data-act': 'flush' })) : null));
    } else fill(banner);
  }

  /* ================= 切換畫面 ================= */
  function leaveOk(swapping) {
    if (!dirty()) return Promise.resolve(true);
    return ask('這一回還沒儲存', (swapping ? '換題' : '離開') + '的話，剛剛的答案和筆記不會留下來。', swapping ? '不儲存，換題' : '不儲存，離開', '留在這裡');
  }
  function route(stay) {
    var p = location.hash.replace(/^#\/?/, '').toUpperCase().split('/'), wasPractice = R && !stay ? R.id : '';
    endRound(); here = location.hash;
    var id = S.BY[p[0]] ? p[0] : '', name = '練習室';
    if (id) {
      var last = lastOf(DB.load().logs, id), level = p[1] === '1' || p[1] === '2' ? Number(p[1]) : last ? last.level : 1;
      newRound(id, level); practiceView(id, level); name = S.BY[id].name;
    } else if (p[0] === 'LOG') { logView(S.BY[p[1]] ? p[1] : ''); name = '練習紀錄'; }
    else if (p[0] === 'DATA') { dataView(); name = '資料與備份'; }
    else homeView();
    document.title = name + ' ｜ 指彈筆記';
    document.body.classList.toggle('in-practice', !!id);
    var tab = id ? '' : p[0] === 'LOG' || p[0] === 'DATA' ? 'log' : 'home';
    document.querySelectorAll('[data-nav]').forEach(function (a) { if (a.dataset.nav === tab) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current'); });
    paintBanner();
    if (stay) return;
    var f = wasPractice && wasPractice === id ? app.querySelector('.lv [aria-current]') : app.querySelector('h1');   /* 只是換級就留在難度那裡 */
    if (!(wasPractice && wasPractice === id)) window.scrollTo(0, 0);
    if (f) f.focus({ preventScroll: true });
  }
  window.addEventListener('hashchange', function () {
    if (location.hash === here) return;
    if (!dirty()) { route(); return; }
    var to = location.hash;                                /* 先退回原本的網址，問過再走 */
    history.pushState(null, '', here || '#/');
    here = location.hash;
    hush(); settle();
    leaveOk().then(function (ok) { if (ok) { R.drop = true; location.hash = to || '#/'; } });
  });
  /* 離開到別頁（筆記本、即興 28 天） */
  document.addEventListener('click', function (e) {
    var a = e.target.closest && e.target.closest('a[href]');
    if (!a || a.getAttribute('href').charAt(0) === '#' || a.hasAttribute('download') || !dirty()) return;
    e.preventDefault();
    leaveOk().then(function (ok) { if (ok) { R.drop = true; location.href = a.href; } });
  });
  window.addEventListener('beforeunload', function (e) { if (dirty() || DB.load().unsaved) { e.preventDefault(); e.returnValue = ''; } });
  /* 切到別的 App 或分頁：收掉聲音和計時。播到一半的回到可以重播的狀態 */
  function settle() { if (R && !R.saved && R.step === 'play') { R.step = 'start'; paint(); } }
  document.addEventListener('visibilitychange', function () {
    if (!R) return;
    if (document.hidden) { hush(); clockRun(false); settle(); } else clockRun(true);
  });
  window.addEventListener('pagehide', function () { hush(); });
  window.addEventListener('pageshow', function (e) { if (e.persisted && R) R.drop = false; });   /* 按返回鍵回來，畫面還在 */
  /* 別的分頁改了紀錄 */
  window.addEventListener('storage', function (e) { if (e.key === DB.KEY && !R) route(true); });

  route(true);
})();
