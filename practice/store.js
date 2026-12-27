/*
 * 練習室：紀錄的讀寫、驗證和合併。這個檔案不碰畫面。
 *
 *   localStorage['fingerstyle.practice.v1'] = { version: 1, logs: [ … ] }     key 不要改
 *
 * 一筆紀錄：
 *   id          不重複的字串。合併備份時只看 id
 *   skillId     A03 | B04 | C02 | D01
 *   level       1 | 2。B04 的「從起音推」「聽哪裡變了」不分難度，是 0
 *   at          ISO 時間（UTC）。「今天」用裝置的當地日期算
 *   seconds     這一回花了幾秒
 *   result      stuck 卡住 | guided 靠提示完成 | solo 獨立完成 | transfer 換素材也會
 *   usedHint    有沒有看過提示或直接看答案
 *   newMaterial 使用者確認這次換了沒練過的素材
 *   task        當時的題目      A03 {notes:[音,音]}　C02 {string, start, target}　D01 {changeIndex}
 *               B04 推算角色 {mode:'role', target, chords:[名,名]}（舊版紀錄沒有 mode，一樣讀得進來，顯示成「B04 舊版紀錄」）
 *                   從起音推 {mode:'predict', variant, from, to}
 *                   聽哪裡變了 {mode:'compare', type: same|dir|where, layer: 1–3, first:[音高…], second:[音高…], answer}
 *   response    當時的回答      A03 {selfCheck}　C02 {first, correct, fixes, revealed}　D01 {intent, preference, changed}
 *               B04 推算角色 {first:{和弦:角色}, correct, feeling}
 *                   從起音推 {selfCheck: close|dir_only|off, strategy}
 *                   聽哪裡變了 {first, correct, right, unsure}
 *   usedHint    B04：給了中間音、核對前拆開聲部、看了組成音才算。正常播放、重播、自己推算不算
 *   material    曲名／小節（選填）
 *   note        一句發現（選填）
 *
 * 不另外存「目前進度」：最近結果、練習次數、下一步都從 logs 算，才不會有兩份互相矛盾。
 *
 * 原則：讀不懂的資料不覆蓋；寫不進去就留在記憶體（pending）並且讓畫面說出來，不假裝存好了。
 */
(function () {
  'use strict';

  var KEY = 'fingerstyle.practice.v1';
  var VERSION = 1;
  var SKILLS = ['A03', 'B04', 'C02', 'D01'];
  var RESULTS = ['stuck', 'guided', 'solo', 'transfer'];
  var pending = [];

  function isObj(x) { return !!x && typeof x === 'object' && !Array.isArray(x); }
  function notes(x) { return Array.isArray(x) && x.length >= 1 && x.length <= 6 && x.every(function (n) { return isInt(n, 0, 127); }); }
  function isInt(x, lo, hi) { return typeof x === 'number' && isFinite(x) && Math.floor(x) === x && x >= lo && x <= hi; }

  /* ---------- 驗證一筆紀錄：回傳錯在哪，沒錯就是空字串 ---------- */
  function taskError(skillId, t) {
    if (skillId === 'A03') return Array.isArray(t.notes) && t.notes.length === 2 && t.notes.every(function (n) { return isInt(n, 0, 127); }) ? '' : 'task.notes 應該是兩個音高數字';
    if (skillId === 'B04') {
      if (t.mode === 'predict') return isInt(t.from, 0, 127) && isInt(t.to, 0, 127) ? '' : 'task 應該有 from 和 to';
      if (t.mode === 'compare') return ['same', 'dir', 'where'].indexOf(t.type) >= 0 && isInt(t.layer, 1, 3) && notes(t.first) && notes(t.second) && t.first.length === t.second.length && typeof t.answer === 'string' ? '' : 'task 應該有 type、layer、first、second 和 answer';
      if (t.mode != null && t.mode !== 'role') return 'task.mode 不是認得的練法';
      return isInt(t.target, 0, 127) && Array.isArray(t.chords) && t.chords.length === 2 && t.chords.every(function (c) { return typeof c === 'string'; }) ? '' : 'task 應該有 target 和兩個 chords';
    }
    if (skillId === 'C02') return isInt(t.string, 1, 6) && isInt(t.start, 0, 24) && isInt(t.target, 0, 24) ? '' : 'task 應該有 string、start、target';
    return isInt(t.changeIndex, 0, 2) ? '' : 'task.changeIndex 應該是 0 到 2';
  }
  function logError(l) {
    if (!isObj(l)) return '不是一筆紀錄';
    if (typeof l.id !== 'string' || !l.id || l.id.length > 200) return 'id 應該是一段文字';
    if (SKILLS.indexOf(l.skillId) < 0) return 'skillId 不是這裡的練習';
    var free = l.skillId === 'B04' && isObj(l.task) && (l.task.mode === 'predict' || l.task.mode === 'compare');
    if (free ? l.level !== 0 : l.level !== 1 && l.level !== 2) return free ? 'B04 的這一步不分難度，level 應該是 0' : 'level 應該是 1 或 2';
    if (typeof l.at !== 'string' || !/^\d{4}-\d\d-\d\dT\d\d:\d\d/.test(l.at) || isNaN(Date.parse(l.at))) return 'at 應該是 ISO 時間';
    if (typeof l.seconds !== 'number' || !isFinite(l.seconds) || l.seconds < 0) return 'seconds 應該是不小於 0 的數字';
    if (RESULTS.indexOf(l.result) < 0) return 'result 不是認得的結果';
    if (typeof l.usedHint !== 'boolean') return 'usedHint 應該是 true 或 false';
    if (typeof l.newMaterial !== 'boolean') return 'newMaterial 應該是 true 或 false';
    if (l.usedHint && (l.result === 'solo' || l.result === 'transfer')) return '看過提示的紀錄不能是獨立完成';
    if (!isObj(l.task)) return 'task 應該是一個物件';
    if (!isObj(l.response)) return 'response 應該是一個物件';
    if (typeof l.material !== 'string') return 'material 應該是文字';
    if (typeof l.note !== 'string') return 'note 應該是文字';
    return taskError(l.skillId, l.task);
  }

  /* ---------- 讀寫 ---------- */
  /* state：ok｜unavailable 瀏覽器不給用｜unreadable 有東西但看不懂（原封不動留著） */
  function readDisk() {
    var raw, d;
    try { raw = window.localStorage.getItem(KEY); } catch (e) { return { state: 'unavailable', logs: [], doc: {} }; }
    if (raw == null) return { state: 'ok', logs: [], doc: {} };
    try { d = JSON.parse(raw); } catch (e) { d = null; }
    if (!isObj(d) || d.version !== VERSION || !Array.isArray(d.logs)) return { state: 'unreadable', logs: [], doc: {}, raw: raw };
    return { state: 'ok', logs: d.logs, doc: d };
  }
  function writeDisk(disk, logs) {
    if (disk.state !== 'ok') return false;
    var doc = {}, k;
    for (k in disk.doc) doc[k] = disk.doc[k];
    doc.version = VERSION; doc.logs = logs;
    var text = JSON.stringify(doc);
    try {
      window.localStorage.setItem(KEY, text);          /* 空間不夠會丟錯，原本的資料還在 */
      return window.localStorage.getItem(KEY) === text;
    } catch (e) { return false; }
  }
  function idsOf(logs) { var m = Object.create(null); logs.forEach(function (l) { if (isObj(l)) m[l.id] = 1; }); return m; }

  /* 全部紀錄，新的在前 */
  function load() {
    var disk = readDisk(), have = idsOf(disk.logs);
    var logs = disk.logs.filter(function (l) { return !logError(l); });
    var extra = pending.filter(function (l) { return !have[l.id]; });
    logs = logs.concat(extra).map(function (l, i) { return { l: l, i: i, t: Date.parse(l.at) }; })
      .sort(function (a, b) { return b.t - a.t || b.i - a.i; })
      .map(function (x) { return x.l; });
    return { logs: logs, state: disk.state, unsaved: extra.length, raw: disk.raw };
  }
  /* 存一筆。回傳 true 才是真的寫進去了；false 時留在記憶體，畫面要說「尚未永久儲存」 */
  function add(log) {
    if (!pending.some(function (l) { return l.id === log.id; })) pending.push(log);
    return flush();
  }
  function flush() {
    if (!pending.length) return true;
    var disk = readDisk(), have = idsOf(disk.logs);
    var fresh = pending.filter(function (l) { return !have[l.id]; });
    if (fresh.length && !writeDisk(disk, disk.logs.concat(fresh))) return false;
    pending = [];
    if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(function () {});
    return true;
  }
  function remove(id) {
    if (pending.some(function (l) { return l.id === id; })) { pending = pending.filter(function (l) { return l.id !== id; }); return true; }
    var disk = readDisk();
    return writeDisk(disk, disk.logs.filter(function (l) { return !(isObj(l) && l.id === id); }));
  }

  /* ---------- 備份 ---------- */
  function exportText() {
    var disk = readDisk(), have = idsOf(disk.logs);
    return JSON.stringify({ version: VERSION, logs: disk.logs.concat(pending.filter(function (l) { return !have[l.id]; })) }, null, 2);
  }
  /* 只檢查、不寫入。{ error } 或 { add: [新的], dup: 重複幾筆 } */
  function plan(text) {
    var d, i, err;
    try { d = JSON.parse(String(text).replace(/^\uFEFF/, '')); } catch (e) { return { error: '這不是完整的 JSON 檔，可能壞掉或選錯了。' }; }
    if (!isObj(d) || !('version' in d) || !('logs' in d)) return { error: '這不是練習室的備份檔：找不到 version 和 logs。' };
    if (d.version !== VERSION) return { error: '備份的版本是 ' + String(d.version).slice(0, 20) + '，這裡只讀得懂版本 ' + VERSION + '。' };
    if (!Array.isArray(d.logs)) return { error: '備份裡的 logs 不是清單。' };
    for (i = 0; i < d.logs.length; i++) { err = logError(d.logs[i]); if (err) return { error: '第 ' + (i + 1) + ' 筆有問題：' + err + '。' }; }
    return split(d.logs);
  }
  function split(list) {
    var have = idsOf(readDisk().logs.concat(pending)), out = [], dup = 0;
    list.forEach(function (l) { if (have[l.id]) { dup++; return; } have[l.id] = 1; out.push(l); });
    return { add: out, dup: dup };
  }
  /* 真的合併。已經有的 id 一律保留原本那筆 */
  function merge(list) {
    var p = split(list), disk = readDisk();
    if (!p.add.length) return { ok: true, added: 0, dup: p.dup };
    var ok = writeDisk(disk, disk.logs.concat(p.add));
    return { ok: ok, added: ok ? p.add.length : 0, dup: p.dup };
  }

  window.PracticeStore = { KEY: KEY, load: load, add: add, flush: flush, remove: remove, exportText: exportText, plan: plan, merge: merge };
})();
