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

  /* B04 推算角色的兩組和弦。兩個和弦的最高音一樣高；voicing 是實際發聲，由低到高。
     和弦名稱（name）、根音（root）、實際最低音（bass）分開記：C/G 的最低音是 G，但根音還是 C。
     不要把 voicing 的第 1、2、3 個音當成根音、三音、五音 */
  var CHORDS = {
    1: { target: 64, list: [
      { name: 'C', root: 'C', tones: ['C', 'E', 'G'], voicing: [55, 60, 64], bass: 'G', slash: 'C/G', inv: '第二轉位', role: 'third', count: 'C 算第 1，D 第 2，E 第 3。', base: [48, 52] },
      { name: 'Am', root: 'A', tones: ['A', 'C', 'E'], voicing: [57, 60, 64], bass: 'A', slash: '', inv: '', role: 'fifth', count: 'A 算第 1，B 第 2，C 第 3，D 第 4，E 第 5。', base: [45, 52] }],
      baseNote: '這裡的 E 比剛才最高的 E 低一個八度，方便在第 5 弦比較。' },
    2: { target: 60, list: [
      { name: 'C', root: 'C', tones: ['C', 'E', 'G'], voicing: [52, 55, 60], bass: 'E', slash: 'C/E', inv: '第一轉位', role: 'root', count: 'C 算第 1，C 本身就是根音。', base: [48, 60] },
      { name: 'F', root: 'F', tones: ['F', 'A', 'C'], voicing: [53, 57, 60], bass: 'F', slash: '', inv: '', role: 'fifth', count: 'F 算第 1，G 第 2，A 第 3，B 第 4，C 第 5。', base: [53, 60] }],
      baseNote: '高八度的 C 依然是 C 和弦的根音，也依然是 F 的五音。' }
  };

  /* ---------- B04 的三步：一次只練一個 ---------- */
  var B04_STEPS = {
    predict: { name: '從起音推下一個音', short: '從起音推', one: '聽到 C，先試著哼 E', how: '自己和示範音比對' },
    compare: { name: '聽哪裡變了', short: '聽哪裡變了', one: '聽兩次，判斷有沒有變、往哪走、哪個位置變了', how: '依實際發聲的音高核對' },
    role: { name: '推算和弦角色', short: '推算角色', one: '已知和弦和目標音，判斷它是第幾音', how: '依和弦組成音核對' }
  };
  function modeOf(l) { return l.skillId !== 'B04' ? '' : l.task && (l.task.mode === 'predict' || l.task.mode === 'compare' || l.task.mode === 'role') ? l.task.mode : 'legacy'; }

  /* 從起音推：只用 C 大調的音。中間音是起音和目標之間的音階音 */
  var IN_C = [0, 2, 4, 5, 7, 9, 11];
  var PREDICT = { ce: { from: 48, to: 52, label: 'C 到 E' }, cd: { from: 48, to: 50, label: '先試 C 到 D' }, ae: { from: 45, to: 52, label: '從 A 找同一個 E' } };
  function predictTask(variant, up) {
    var v = PREDICT[variant] ? variant : 'ce', sh = up ? 12 : 0;
    return { mode: 'predict', variant: v, from: PREDICT[v].from + sh, to: PREDICT[v].to + sh };
  }
  function between(a, b) { var out = []; for (var m = a + 1; m < b; m++) if (IN_C.indexOf(m % 12) >= 0) out.push(m); return out; }
  /* 第 5 弦空弦到第 7 格（標準調弦）：A2 B2 C3 D3 E3 */
  function onFifth(m) { var f = m - OPEN[4]; return f >= 0 && f <= 12 ? '第 5 弦' + fretName(f) : place(m); }
  var PSELF = { close: '跟示範接近', dir_only: '方向相同，距離不確定', off: '還對不上' };
  var PWAY = { step: '逐音推', board: '想指板', direct: '直接想到', other: '其他' };

  /* 聽哪裡變了：第一聲固定、第二聲只有一個音不同。G3 → A3 這一步一直留著 */
  var LAYERS = { 1: [[55], [57]], 2: [[55, 60], [57, 60]], 3: [[55, 60, 64], [57, 60, 64]] };
  var LAYER_NAMES = { 1: '單音', 2: '兩個音', 3: '三個音' };
  var DEMO = [
    { layer: 1, say: '跟著哼，第二聲往上走了。' },
    { layer: 2, say: '上面的 C 留著，試著跟下面那個音。' },
    { layer: 3, say: '先跟著最上面的 E 哼住，再聽下面哪個音動了。' }];
  var WHERE_BASE = [55, 60, 64], WHERE = { low: [57, 60, 64], mid: [55, 59, 64], top: [55, 60, 62] };
  var CMP = {
    same: { name: '有沒有變', ask: '兩聲一樣，還是不同？', opts: [['same', '一樣'], ['diff', '不同']] },
    dir: { name: '往哪裡走', ask: '只聽最低的那個音：第二聲往上、往下，還是沒變？', opts: [['up', '往上'], ['down', '往下'], ['none', '沒變']] },
    where: { name: '哪個位置變了', ask: '三個音裡，哪個位置的音變了？', opts: [['low', '最下面'], ['mid', '中間'], ['top', '最上面'], ['none', '都沒變']] }
  };
  function any(list) { return list[Math.floor(Math.random() * list.length)]; }
  /* 先抽答案，再抽符合的配對；不固定先低後高 */
  function drawCompare(type, layer) {
    var t = CMP[type] ? type : 'same', cats = CMP[t].opts.map(function (o) { return o[0]; }), ans = any(cats), lv = t === 'where' ? 3 : (LAYERS[layer] ? layer : 1);
    var A = LAYERS[lv][0], B = LAYERS[lv][1], pair;
    if (t === 'where') {
      if (ans === 'none') { var x = any([WHERE_BASE, WHERE.low, WHERE.mid, WHERE.top]); pair = [x, x]; }
      else pair = any([[WHERE_BASE, WHERE[ans]], [WHERE[ans], WHERE_BASE]]);
    } else if (ans === 'same' || ans === 'none') pair = any([[A, A], [B, B]]);
    else if (ans === 'diff') pair = any([[A, B], [B, A]]);
    else pair = ans === 'up' ? [A, B] : [B, A];
    return { mode: 'compare', type: t, layer: lv, first: pair[0].slice(), second: pair[1].slice(), answer: ans };
  }
  function voiceNames(n) { return n === 1 ? ['這個音'] : n === 2 ? ['下面', '上面'] : ['最下面', '中間', '最上面']; }
  /* 核對後的一句話，例如「最下面從 G 走到 A，中間的 C 和上面的 E 都留著。」 */
  function explain(t) {
    var pos = voiceNames(t.first.length), moved = [], kept = [];
    t.first.forEach(function (m, i) {
      if (m !== t.second[i]) moved.push(pos[i] + '從 ' + letter(m) + ' 走到 ' + letter(t.second[i]));
      else kept.push((pos[i] === '最上面' ? '上面' : pos[i]) + '的 ' + letter(m));
    });
    if (!moved.length) return '兩聲完全一樣，沒有音移動。';
    return moved.join('，') + (kept.length ? '，' + kept.join(' 和') + (kept.length > 1 ? ' 都留著。' : ' 留著。') : '。');
  }
  function changedVoice(t) { for (var i = 0; i < t.first.length; i++) if (t.first[i] !== t.second[i]) return i; return -1; }
  function cmpLabel(type, v) { if (v === 'unsure') return '還不確定'; var o = (CMP[type] || CMP.same).opts.filter(function (x) { return x[0] === v; })[0]; return o ? o[1] : ''; }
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
    if (id === 'B04' && task.mode === 'predict') return 'p:' + task.from + '>' + task.to;
    if (id === 'B04' && task.mode === 'compare') return 'c:' + task.type + ':' + task.layer;      /* 左右對調、隨機換一組都算同一種素材 */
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
    var mode = id === 'B04' ? modeOf({ skillId: id, task: task }) : '';
    var mine = logs.filter(function (l) { return l.skillId === id && (!mode || (modeOf(l) === 'legacy' ? 'role' : modeOf(l)) === mode); });
    var name = material.trim().toLowerCase();
    if (!mine.some(function (l) { return l.result !== 'stuck'; })) return '第一次練這一項，還沒有「換素材」可以比。';
    var usedName = !!name && mine.some(function (l) { return l.material.trim().toLowerCase() === name; });
    if (id === 'D01') return usedName ? '這個素材之前練過了，換一句再勾。' : '';
    if (!mine.some(function (l) { return sign(id, l.task) === sign(id, task); })) return '';
    if (id === 'B04' && mode !== 'role') return name && !usedName ? '' : '同一種題目之前練過了。重播、對調或換一組不算換素材；如果是拿另一首歌的段落練的，先填曲名再勾。';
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
      levels: [{ name: 'C 和 Am', task: '先聽兩個和弦，跟著最高音哼（兩個都是 E）。接著看和弦名稱，從根音開始數。可以慢慢推。' },
               { name: 'C 和 F', task: '先聽兩個和弦，跟著最高音哼（兩個都是 C）。接著看和弦名稱，從根音開始數。可以慢慢推。' }],
      stuck: '先看和弦名稱找根音。C 的根音是 C，Am 的根音是 A，F 的根音是 F。吉他上最低的音有時會換位置，數角色時仍然從根音開始。',
      stuckFor: {
        predict: '先只聽起音，跟著它哼住。再在心裡一個音一個音往上走，慢慢數也可以。還是太遠，就先試「C 到 D」。',
        compare: '先少一個音再聽。也可以先跟著最上面的音哼住，再注意下面有沒有動。'
      },
      guitar: {
        predict: '標準調弦、不夾 capo。第 5 弦：空弦是 A，2 格 B，3 格 C，5 格 D，7 格 E。E 也可以用第 4 弦第 2 格。同一條弦每一格是半音：B 到 C 走一格，C 到 D、D 到 E 各走兩格。',
        compare: '同時撥第 3、2、1 弦。第 2 弦固定按第 1 格，第 1 弦空弦，第 3 弦從空弦改按第 2 格。旋律的 E 保留，只改下面一個音。',
        role: 'Lv.1：第 3 弦空弦、第 2 弦第 1 格、第 1 弦空弦是 C/G；第 3 弦改按第 2 格就是 Am。'
      },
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

  function nextStep(id, level, result) { var n = BY[id].next[result]; return Array.isArray(n) ? n[Math.max(0, level - 1)] : n; }
  /* B04 新的三步，各自一句建議；其他練習照原本的 */
  function nextFor(l) {
    var m = modeOf(l), t = l.task, r = l.response || {};
    if (!m || m === 'legacy') return nextStep(l.skillId, l.level || 1, l.result);
    if (m === 'predict') {
      if (l.result === 'stuck') return t.to - t.from > 2 ? '先試「C 到 D」，相鄰的兩個音比較好接。' : '先跟著起音哼住，再往上走一步。';
      if (l.usedHint) return '下次先不按「給我中間那個音」，自己在心裡推一次。';
      if (r.selfCheck === 'close') return t.variant === 'ae' ? '可以換到「聽哪裡變了」，從單音開始。' : '可以試「從 A 找同一個 E」，或換到「聽哪裡變了」。';
      return '再聽一次起音，在心裡經過中間的音再哼。';
    }
    if (m === 'compare') {
      if (r.unsure || r.right === false || l.result === 'stuck') return t.layer > 1 ? '先少一個音再聽：跟著下面那個音就好。' : '先跟著第一聲哼住，再聽第二聲有沒有離開。';
      if (l.usedHint) return '下次先不拆開，兩聲連著聽幾次再選。';
      if (t.type !== 'where' && t.layer < 3) return '加一個音再試，一樣只跟著最低的那個音。';
      if (t.type !== 'where') return '試試「哪個位置變了」。';
      return '回到推算角色，聽聽 E 在 C 和 Am 裡各是第幾音。';
    }
    var top = letter(t.target);
    if (l.result === 'stuck') return '一次只看一個和弦，從和弦名稱的根音開始數。';
    if (l.usedHint) return '下次用同一組和弦，先不看組成音再選一次。';
    if (r.correct === 2) return '你已經能算出 ' + top + ' 的兩個角色。下一題只聽 G 和 A，試試看能不能跟著哼。';
    return '先找根音，再用音名一個一個數到 ' + top + '。';
  }
  /* 卡片和紀錄上的小標：Lv.1，或 B04 的哪一步 */
  function levelTag(l) {
    var m = modeOf(l);
    if (m === 'predict' || m === 'compare') return B04_STEPS[m].short;
    if (m === 'role') return '推算角色 Lv.' + l.level;
    if (m === 'legacy') return '舊版紀錄';
    return 'Lv.' + l.level;
  }
  function titleOf(l) {
    var m = modeOf(l);
    if (m === 'legacy') return 'B04 舊版紀錄';
    if (m === 'predict' || m === 'compare') return BY.B04.name + '・' + B04_STEPS[m].name;
    if (m === 'role') return BY.B04.name + '・推算角色 Lv.' + l.level;
    return BY[l.skillId].name + ' Lv.' + l.level;
  }
  function hrefOf(l) {
    var m = modeOf(l);
    if (m === 'predict' || m === 'compare') return '#/b04/' + m;
    return '#/' + l.skillId.toLowerCase() + '/' + (l.level || 1);
  }
  /* 紀錄頁的小結：獨立答對、靠提示、首次答錯、還不確定分開；預聽只看自評 */
  function outcome(l) {
    var m = modeOf(l), r = l.response || {};
    if (m === 'predict') return PSELF[r.selfCheck] ? '自評：' + PSELF[r.selfCheck] + (l.usedHint ? '（聽了中間音）' : '') : '卡住，沒有自評';
    if (m === 'compare') { if (r.first == null) return '卡住'; if (r.unsure) return '還不確定'; if (l.usedHint) return '靠提示'; return r.right ? '獨立答對' : '首次答錯'; }
    if (m === 'role') { if (typeof r.correct !== 'number') return '卡住'; if (l.usedHint) return '靠提示 ' + r.correct + ' / 2'; return r.correct === 2 ? '獨立答對 2 / 2' : '首次答錯（對 ' + r.correct + ' / 2）'; }
    return RESULTS[l.result] || '';
  }

  /* 把一筆紀錄的題目和回答寫成幾行字。備份檔可能是別處做的，欄位缺了就不寫 */
  function describe(l) {
    var t = l.task, r = l.response, q = '', a = [];
    if (l.skillId === 'A03') {
      q = pitch(t.notes[0]) + ' → ' + pitch(t.notes[1]) + (t.notes[1] > t.notes[0] ? '（上行）' : t.notes[1] < t.notes[0] ? '（下行）' : '');
      if (SELF[r.selfCheck]) a.push('自評：' + SELF[r.selfCheck]);
    } else if (l.skillId === 'B04' && t.mode === 'predict') {
      q = '從 ' + pitch(t.from) + ' 推到 ' + pitch(t.to);
      if (PSELF[r.selfCheck]) a.push('自評：' + PSELF[r.selfCheck]);
      if (PWAY[r.strategy]) a.push('怎麼找到的：' + PWAY[r.strategy]);
      if (l.usedHint) a.push('聽了中間的音');
    } else if (l.skillId === 'B04' && t.mode === 'compare') {
      q = (CMP[t.type] ? CMP[t.type].name : '') + '・' + (LAYER_NAMES[t.layer] || '') + '：' + (Array.isArray(t.first) ? t.first.map(pitch).join(' ') : '') + ' → ' + (Array.isArray(t.second) ? t.second.map(pitch).join(' ') : '');
      if (r.first != null) a.push('第一次選：' + cmpLabel(t.type, r.first) + '，正解：' + cmpLabel(t.type, t.answer));
      if (l.usedHint) a.push('核對前拆開聽了聲部');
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
    B04_STEPS: B04_STEPS, PREDICT: PREDICT, PSELF: PSELF, PWAY: PWAY, LAYERS: LAYERS, LAYER_NAMES: LAYER_NAMES, DEMO: DEMO, CMP: CMP,
    modeOf: modeOf, predictTask: predictTask, between: between, onFifth: onFifth, drawCompare: drawCompare, explain: explain,
    changedVoice: changedVoice, voiceNames: voiceNames, cmpLabel: cmpLabel, nextFor: nextFor, levelTag: levelTag, titleOf: titleOf, hrefOf: hrefOf, outcome: outcome,
    pitch: pitch, letter: letter, place: place, onString: onString, fretName: fretName,
    pool: pool, draw: draw, sameMaterial: sameMaterial, nextStep: nextStep, describe: describe
  };
})();
