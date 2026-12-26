/*
 * 練習室：四個練習的內容。只有題目、文案和判斷，不碰畫面（畫面在 app.js）。
 *
 * 加新練習：在 LIST 加一項、在 app.js 的 STAGES 加畫面、在 store.js 的 SKILLS 和 taskError 加驗證。
 * skillId（A03…）用了就不要改，使用者的紀錄是用它對應的。
 */
(function () {
  'use strict';

  var NAMES = ['C', 'C♯', 'D', 'D♯', 'E', 'F', 'F♯', 'G', 'G♯', 'A', 'A♯', 'B'];
  var OPEN = [64, 59, 55, 50, 45, 40];                    /* 第 1 弦到第 6 弦的空弦音，標準調弦 */
  var C_SCALE = [60, 62, 64, 65, 67, 69, 71, 72];         /* C4 到 C5 的 C 大調音階 */

  function pitch(m) { return NAMES[m % 12] + (Math.floor(m / 12) - 1); }
  function letter(m) { return NAMES[m % 12]; }
  function onString(string, fret) { return OPEN[string - 1] + fret; }
  function fretName(f) { return f === 0 ? '空弦' : '第 ' + f + ' 格'; }
  /* 一個音在指板上最靠近琴頭的位置（A03 核對時給使用者找得到的格子） */
  function place(m) {
    for (var s = 1; s <= 6; s++) if (m >= OPEN[s - 1]) return '第 ' + s + ' 弦' + fretName(m - OPEN[s - 1]);
    return '';
  }

  /* 兩個和弦的最高音一樣高；voicing 由低到高，最後一個就是最高音 */
  var CHORDS = {
    1: { target: 64, list: [
      { name: 'C', tones: ['C', 'E', 'G'], voicing: [48, 52, 55, 60, 64], role: 'third' },
      { name: 'Am', tones: ['A', 'C', 'E'], voicing: [45, 52, 57, 60, 64], role: 'fifth' }] },
    2: { target: 60, list: [
      { name: 'C', tones: ['C', 'E', 'G'], voicing: [48, 52, 55, 60], role: 'root' },
      { name: 'F', tones: ['F', 'A', 'C'], voicing: [41, 53, 57, 60], role: 'fifth' }] }
  };
  var ROLES = { root: '根音', third: '三音', fifth: '五音' };
  var RESULTS = { stuck: '卡住', guided: '靠提示完成', solo: '獨立完成', transfer: '換素材也會' };
  var SELF = { unsure: '方向還不確定', direction_only: '方向對，距離不確定', both: '兩音都能重現' };
  var PREF = { original: '原版較接近', changed: '改版較接近', both: '兩版都可以', unsure: '還聽不太出來' };

  /* ---------- 出題 ---------- */
  function pool(id, level) {
    var out = [], i, j;
    if (id === 'A03') {
      for (i = 0; i + level < C_SCALE.length; i++) {
        out.push({ notes: [C_SCALE[i], C_SCALE[i + level]] }, { notes: [C_SCALE[i + level], C_SCALE[i]] });
      }
    } else if (id === 'C02') {
      var fr = [0, 1, 3, 5];                               /* 第 1、2 弦空弦到第 5 格的 C 大調音，兩條弦剛好同樣格數 */
      for (i = 0; i < 4; i++) for (j = 0; j < 4; j++) if (i !== j) out.push({ string: level === 1 ? 2 : 1, start: fr[i], target: fr[j] });
    } else if (id === 'B04') {
      out.push({ target: CHORDS[level].target, chords: CHORDS[level].list.map(function (c) { return c.name; }) });
    } else {
      out.push({ changeIndex: level === 1 ? 2 : 1 });
    }
    return out;
  }
  function sign(id, task) {
    if (id === 'A03') return task.notes.join('>');
    if (id === 'B04') return task.target + ':' + task.chords.join('/');
    if (id === 'C02') return [task.string, task.start, task.target].join('-');
    return 'own';                                          /* D01 用自己的素材，題目本身都一樣 */
  }
  function dir(id, t) { return id === 'A03' ? Math.sign(t.notes[1] - t.notes[0]) : id === 'C02' ? Math.sign(t.target - t.start) : 0; }
  /* logs 新的在前；avoid 是剛剛看過的題目（新的在前）。
     優先出沒練過的；連續兩題同方向就換方向，上行下行都會出現 */
  function draw(id, level, logs, avoid) {
    var all = pool(id, level);
    if (all.length === 1) return all[0];
    var past = avoid.concat(logs.filter(function (l) { return l.skillId === id && l.level === level; }).map(function (l) { return l.task; }));
    var seen = {}; past.forEach(function (t) { seen[sign(id, t)] = 1; });
    var last = past[0] ? sign(id, past[0]) : '';
    var same = past.length > 1 && dir(id, past[0]) === dir(id, past[1]) ? dir(id, past[0]) : 0;
    function keep(list, f) { var x = list.filter(f); return x.length ? x : list; }
    var c = keep(all, function (t) { return sign(id, t) !== last; });
    c = keep(c, function (t) { return !same || dir(id, t) !== same; });
    c = keep(c, function (t) { return !seen[sign(id, t)]; });
    return c[Math.floor(Math.random() * c.length)];
  }

  /* 這一回能不能算「換了沒練過的素材」。回傳空字串 = 可以，否則是不行的原因 */
  function sameMaterial(id, task, material, logs) {
    var mine = logs.filter(function (l) { return l.skillId === id; });
    var name = material.trim().toLowerCase();
    if (!mine.some(function (l) { return l.result !== 'stuck'; })) return '第一次練這一項，還沒有「換素材」可以比。';
    var usedName = !!name && mine.some(function (l) { return l.material.trim().toLowerCase() === name; });
    if (id === 'D01') return usedName ? '這個素材之前練過了，換一句再勾。' : '';
    if (!mine.some(function (l) { return sign(id, l.task) === sign(id, task); })) return '';
    if (id === 'B04') return name && !usedName ? '' : '這組和弦之前練過了。如果是拿另一首歌的和弦練的，先填曲名再勾。';
    return '這一題之前練過了，換一題再試。';
  }

  /* ---------- 四個練習 ---------- */
  var LIST = [
    { id: 'A03', kind: 'A', kindName: '聽覺訓練', name: '旋律聽唱', slogan: '聽兩個音，哼回來', minutes: 3,
      purpose: '短暫記住兩個音的方向與距離。',
      why: '離開指板的提示，只靠耳朵記住兩個音往哪裡走、走多遠。之後聽到一句旋律，手才知道要往哪裡找。',
      check: '哼完按核對，看音名和方向，再對照重播一次，自己判斷像不像。',
      levels: [{ name: '相鄰兩音', task: '放下吉他。聽完停兩秒，再用「嗯」哼出來。' },
               { name: '隔一個音的三度', task: '放下吉他。這次兩個音隔得比較遠，聽完停兩秒再哼。' }],
      stuck: '先不管準不準，只判斷第二個音是上升還是下降。再播一次，跟著原音一起哼。音太高或太低，就換到舒服的八度。',
      hint: function (t) { return '第二個音比第一個音' + (t.notes[1] > t.notes[0] ? '高，是上升。' : '低，是下降。') + '再播一次，跟著原音哼。'; },
      next: { stuck: '先只分辨上升或下降，不用哼準。需要時點開本題提示。',
              guided: '下次用同一題，先不看提示再哼一次。',
              solo: '同難度換一組音再哼。',
              transfer: ['可以試 Lv.2：兩個音隔得更遠一點。', '從一首熟歌裡挑兩個音，聽完哼回來。'] } },

    { id: 'B04', kind: 'B', kindName: '樂理理解', name: '和弦音的角色', slogan: '同一個音，換了和弦', minutes: 4,
      purpose: '聽出同一個音在不同和弦裡的角色。',
      why: '旋律停在同一個音，底下的和弦一換，感覺就變了。知道它是根音、三音還是五音，編曲時才能選你要的感覺。',
      check: '兩個和弦都選好才核對，會列出和弦的組成音和這個音的位置。',
      levels: [{ name: 'C 和 Am', task: '兩個和弦的最高音都是 E。聽完再選：E 是它的根音、三音還是五音？' },
               { name: 'C 和 F', task: '兩個和弦的最高音都是 C。聽完再選：C 是它的根音、三音還是五音？' }],
      stuck: '一次只處理一個和弦。先跟著最高音哼，再聽底下最低的那個音，從它開始往上數：根音、三音、五音。',
      hint: function (t, level) { return CHORDS[level].list.map(function (c) { return c.name + ' 的組成音是 ' + c.tones.join('、'); }).join('；') + '。'; },
      next: { stuck: '一次只聽一個和弦，先跟著最高音哼。需要時點開本題提示。',
              guided: '下次用同一組和弦，先不看組成音再選一次。',
              solo: '同難度換素材：在熟歌裡找兩個含有同一個音的和弦，說出它的角色。',
              transfer: ['可以試 Lv.2：換成 C 和 F。', '換到另一首歌，找旋律停在同一個音、和弦換了的地方。'] } },

    { id: 'C02', kind: 'C', kindName: '指板與演奏', name: '單弦找音', slogan: '先哼出來，再找位置', minutes: 4,
      purpose: '先哼出目標音，再用耳朵引導手指。',
      why: '先在心裡聽到，再讓手指去找，而不是一格一格試。只用一條弦，距離看得見也聽得見。',
      check: '先用自己的琴找，再點格子核對。選錯可以比較兩個音，差在哪裡聽得出來。',
      levels: [{ name: '第 2 弦', task: '標準調弦，不夾 capo。先哼出目標音，再到第 2 弦上找到它。' },
               { name: '第 1 弦', task: '標準調弦，不夾 capo。換到第 1 弦，一樣先哼再找。' }],
      stuck: '從起音開始，先只判斷目標比較高還是比較低，再往那個方向一格一格哼過去。',
      hint: function (t) { return t.target > t.start ? '目標音比起音高，往琴身的方向找。' : '目標音比起音低，往琴頭的方向找。'; },
      next: { stuck: '先只判斷目標比起音高還是低。需要時點開本題提示。',
              guided: '下次用同一題，先不看提示，哼出來再找。',
              solo: '同一條弦換一組音再找。',
              transfer: ['可以試 Lv.2：換到第 1 弦。', '拿熟曲的一小句，只用一條弦把它找出來。'] } },

    { id: 'D01', kind: 'D', kindName: '音樂表達', name: '改一個音', slogan: '只改一個音，聽聽差別', minutes: 5,
      purpose: '先想好要什麼感覺，再改一個音試試。',
      why: '先說出想要的效果，再只動一個地方，回頭聽有沒有做到。這就是編曲最小的一步。',
      check: '原版、改版各彈一次再比較。沒有標準答案，原版比較好也算完成。',
      levels: [{ name: '只改最後一音', task: '挑熟曲的三個音，或自己的三音短句。只改最後一音，其他音、節奏和力度都不動。' },
               { name: '只改中間一音', task: '挑熟曲的三個音，或自己的三音短句。只改中間一音，其他音、節奏和力度都不動。' }],
      stuck: '還不知道想要什麼感覺，就先彈原版，問自己：這句像說完了，還是話還沒講完？然後選相反的那個。',
      hint: function (t) { return '把' + (t.changeIndex === 2 ? '最後' : '中間') + '那個音往上或往下移一個音級。例如原本是 E，就試 F 或 D。'; },
      next: { stuck: '只彈要改的那一個音就好，先聽它高一點、低一點各是什麼感覺。需要時點開本題提示。',
              guided: '下次用同一句，先不看提示，自己決定換成哪個音。',
              solo: '同難度換一句三音短句再改。',
              transfer: ['可以試 Lv.2：改中間那個音。', '換到另一首歌，挑一句改中間的音。'] } }
  ];
  var BY = {}; LIST.forEach(function (s) { BY[s.id] = s; });

  function nextStep(id, level, result) { var n = BY[id].next[result]; return Array.isArray(n) ? n[level - 1] : n; }

  /* 把一筆紀錄的題目和回答寫成幾行字。備份檔可能是別處做的，欄位缺了就不寫 */
  function describe(l) {
    var t = l.task, r = l.response, q = '', a = [];
    if (l.skillId === 'A03') {
      q = pitch(t.notes[0]) + ' → ' + pitch(t.notes[1]) + (t.notes[1] > t.notes[0] ? '（上行）' : t.notes[1] < t.notes[0] ? '（下行）' : '');
      if (SELF[r.selfCheck]) a.push('自評：' + SELF[r.selfCheck]);
    } else if (l.skillId === 'B04') {
      q = letter(t.target) + ' 在 ' + t.chords.join('、') + ' 裡的角色';
      var first = r.first && typeof r.first === 'object' ? r.first : {};
      t.chords.forEach(function (c) { if (Object.prototype.hasOwnProperty.call(first, c) && ROLES[first[c]]) a.push(c + ' 選了' + ROLES[first[c]]); });
      if (typeof r.correct === 'number') a.push('答對 ' + r.correct + ' / 2');
      if (r.feeling && typeof r.feeling === 'string') a.push('聽起來：' + r.feeling);
    } else if (l.skillId === 'C02') {
      q = '第 ' + t.string + ' 弦，' + fretName(t.start) + '（' + pitch(onString(t.string, t.start)) + '）→ ' + fretName(t.target) + '（' + pitch(onString(t.string, t.target)) + '）';
      if (typeof r.first === 'number') a.push('第一次選' + fretName(r.first) + (r.correct ? '，答對' : '，沒對'));
      if (Array.isArray(r.fixes) && r.fixes.length) a.push('訂正：' + r.fixes.map(function (f) { return fretName(Number(f)); }).join('、'));
      if (r.revealed === true) a.push('看了答案');
    } else {
      q = '三個音裡改' + ['第一音', '中間一音', '最後一音'][t.changeIndex];
      if (r.intent && typeof r.intent === 'string') a.push('想要：' + r.intent);
      if (PREF[r.preference]) a.push('回聽：' + PREF[r.preference]);
      if (r.changed && typeof r.changed === 'string') a.push('實際改了：' + r.changed);
    }
    return { q: q, a: a };
  }

  window.PracticeSkills = {
    LIST: LIST, BY: BY, CHORDS: CHORDS, ROLES: ROLES, RESULTS: RESULTS, SELF: SELF, PREF: PREF,
    pitch: pitch, letter: letter, place: place, onString: onString, fretName: fretName,
    pool: pool, draw: draw, sameMaterial: sameMaterial, nextStep: nextStep, describe: describe
  };
})();
