/* IOTA Stage 3 interactives. Vanilla JS, no libraries.
   Hosting lanes, Hold the Gate, Mobile switchboard, query sandbox,
   command palette, and slash commands. */
(function () {
  'use strict';

  var reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };

  function el(tag, cls, text) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text != null) n.textContent = text;
    return n;
  }

  /* ---------- slash commands ---------- */
  var UNIT = {
    f: { dim: 'temp' }, c: { dim: 'temp' },
    km: { dim: 'len', m: 1000 }, mi: { dim: 'len', m: 1609.344 },
    m: { dim: 'len', m: 1 }, ft: { dim: 'len', m: 0.3048 },
    kg: { dim: 'mass', g: 1000 }, lb: { dim: 'mass', g: 453.59237 },
    g: { dim: 'mass', g: 1 }, oz: { dim: 'mass', g: 28.349523125 }
  };
  var UNIT_ALIAS = {
    f: 'f', fahrenheit: 'f', c: 'c', celsius: 'c',
    km: 'km', kilometer: 'km', kilometers: 'km', kilometre: 'km', kilometres: 'km',
    mi: 'mi', mile: 'mi', miles: 'mi',
    m: 'm', meter: 'm', meters: 'm', metre: 'm', metres: 'm',
    ft: 'ft', foot: 'ft', feet: 'ft',
    kg: 'kg', kilogram: 'kg', kilograms: 'kg',
    lb: 'lb', lbs: 'lb', pound: 'lb', pounds: 'lb',
    g: 'g', gram: 'g', grams: 'g',
    oz: 'oz', ounce: 'oz', ounces: 'oz'
  };

  function fmt(n, d) {
    if (!isFinite(n)) return 'n/a';
    var s = n.toFixed(d == null ? 4 : d);
    return s.replace(/\.?0+$/, '');
  }

  function convertTemp(v, from, to) {
    var c = from === 'c' ? v : (v - 32) * 5 / 9;
    return to === 'c' ? c : c * 9 / 5 + 32;
  }

  function runUnits(raw) {
    var m = raw.replace(/^\/units\s*/i, '').trim().match(/^(-?\d+(?:\.\d+)?)\s*([a-zA-Z]+)\s+(?:to|in)\s+([a-zA-Z]+)$/i);
    if (!m) return { ok: false, title: '/units', text: 'Use a form like /units 100 F to C, /units 50 km to mi, or /units 12 kg to lb.' };
    var value = parseFloat(m[1]);
    var from = UNIT_ALIAS[m[2].toLowerCase()];
    var to = UNIT_ALIAS[m[3].toLowerCase()];
    if (!from || !to || !UNIT[from] || !UNIT[to]) return { ok: false, title: '/units', text: 'Those units are not in this playground. Try F, C, km, mi, m, ft, kg, lb, g, or oz.' };
    if (UNIT[from].dim !== UNIT[to].dim) return { ok: false, title: '/units', text: 'Those units measure different things, so they cannot convert.' };
    var out, factor;
    if (UNIT[from].dim === 'temp') {
      out = convertTemp(value, from, to);
      factor = from === to ? 'same scale' : (from === 'f' ? '(F - 32) x 5/9' : 'C x 9/5 + 32');
    } else if (UNIT[from].dim === 'len') {
      var meters = value * UNIT[from].m;
      out = meters / UNIT[to].m;
      factor = fmt(UNIT[from].m / UNIT[to].m, 8) + ' ' + to + ' per ' + from;
    } else {
      var grams = value * UNIT[from].g;
      out = grams / UNIT[to].g;
      factor = fmt(UNIT[from].g / UNIT[to].g, 8) + ' ' + to + ' per ' + from;
    }
    return {
      ok: true,
      title: '/units',
      text: fmt(value, 4) + ' ' + from.toUpperCase() + ' = ' + fmt(out, 4) + ' ' + to.toUpperCase() + '. Factor: ' + factor + '.'
    };
  }

  function runChart(raw) {
    var body = raw.replace(/^\/chart\s*/i, '').trim();
    if (!body) return { ok: false, title: '/chart', text: 'Use a form like /chart 12, 28, 45, 38, 64.' };
    var parts = body.split(/[,\s]+/).filter(Boolean);
    var nums = [];
    for (var i = 0; i < parts.length; i++) {
      var n = Number(parts[i]);
      if (!isFinite(n)) return { ok: false, title: '/chart', text: 'Every value must be a number. Example: /chart 12, 28, 45, 38, 64.' };
      nums.push(n);
    }
    if (nums.length < 2) return { ok: false, title: '/chart', text: 'Enter at least two numbers.' };
    if (nums.length > 16) return { ok: false, title: '/chart', text: 'This playground draws up to 16 values.' };
    var min = Math.min.apply(null, nums);
    var max = Math.max.apply(null, nums);
    var span = max - min || 1;
    var w = 320, h = 148, padL = 28, padR = 12, padT = 16, padB = 28;
    var innerW = w - padL - padR, innerH = h - padT - padB;
    var gap = 6;
    var barW = Math.max(8, (innerW - gap * (nums.length - 1)) / nums.length);
    var svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('viewBox', '0 0 ' + w + ' ' + h);
    svg.setAttribute('role', 'img');
    svg.setAttribute('aria-label', 'Bar chart of ' + nums.join(', '));
    svg.setAttribute('class', 'slash-chart');
    var base = document.createElementNS('http://www.w3.org/2000/svg', 'line');
    base.setAttribute('x1', padL); base.setAttribute('x2', w - padR);
    base.setAttribute('y1', padT + innerH); base.setAttribute('y2', padT + innerH);
    base.setAttribute('stroke', '#3A3A3A');
    svg.appendChild(base);
    var pts = [];
    nums.forEach(function (n, idx) {
      var bh = ((n - min) / span) * (innerH - 8) + 8;
      var x = padL + idx * (barW + gap);
      var y = padT + innerH - bh;
      var rect = document.createElementNS('http://www.w3.org/2000/svg', 'rect');
      rect.setAttribute('x', x.toFixed(1));
      rect.setAttribute('y', y.toFixed(1));
      rect.setAttribute('width', barW.toFixed(1));
      rect.setAttribute('height', bh.toFixed(1));
      rect.setAttribute('rx', '2');
      rect.setAttribute('fill', idx === nums.length - 1 ? '#D4B86A' : '#8EB8D4');
      svg.appendChild(rect);
      var lab = document.createElementNS('http://www.w3.org/2000/svg', 'text');
      lab.setAttribute('x', (x + barW / 2).toFixed(1));
      lab.setAttribute('y', (h - 8).toFixed(1));
      lab.setAttribute('text-anchor', 'middle');
      lab.setAttribute('fill', '#CBCBCB');
      lab.setAttribute('font-size', '10');
      lab.setAttribute('font-family', 'Geist Mono, ui-monospace, monospace');
      lab.textContent = String(n);
      svg.appendChild(lab);
      pts.push((x + barW / 2).toFixed(1) + ',' + y.toFixed(1));
    });
    var poly = document.createElementNS('http://www.w3.org/2000/svg', 'polyline');
    poly.setAttribute('fill', 'none');
    poly.setAttribute('stroke', '#E0E0E0');
    poly.setAttribute('stroke-width', '1.6');
    poly.setAttribute('points', pts.join(' '));
    svg.appendChild(poly);
    return {
      ok: true,
      title: '/chart',
      text: nums.length + ' values. Low ' + fmt(min, 2) + ', high ' + fmt(max, 2) + '.',
      node: svg
    };
  }

  function runFin(raw) {
    var body = raw.replace(/^\/fin\s*/i, '').trim();
    var pmt = body.match(/^(?:pmt|payment|loan)\s+\$?([\d,]+(?:\.\d+)?)\s+(\d+(?:\.\d+)?)\s*%\s+(\d+(?:\.\d+)?)\s*(y|yr|yrs|years|m|mo|months)?$/i);
    if (pmt) {
      var principal = parseFloat(pmt[1].replace(/,/g, ''));
      var annual = parseFloat(pmt[2]) / 100;
      var term = parseFloat(pmt[3]);
      var unit = (pmt[4] || 'y').toLowerCase();
      var months = /^m/.test(unit) && unit !== 'y' ? term : term * 12;
      if (!(principal > 0) || !(months > 0)) return { ok: false, title: '/fin', text: 'Principal and term must be greater than zero.' };
      var r = annual / 12;
      var pay = r === 0 ? principal / months : principal * r * Math.pow(1 + r, months) / (Math.pow(1 + r, months) - 1);
      return {
        ok: true,
        title: '/fin',
        text: 'Monthly payment on ' + fmt(principal, 2) + ' at ' + fmt(annual * 100, 3) + '% for ' + fmt(months, 0) + ' months is ' + fmt(pay, 2) + '. Illustration of the formula. Not investment advice.'
      };
    }
    var grow = body.match(/^\$?([\d,]+(?:\.\d+)?)\s+(\d+(?:\.\d+)?)\s*%\s+(\d+(?:\.\d+)?)\s*(y|yr|yrs|years)?$/i);
    if (!grow) return { ok: false, title: '/fin', text: 'Use /fin 10000 7% 10y for compound growth, or /fin pmt 250000 6.5% 30y for a monthly payment.' };
    var pv = parseFloat(grow[1].replace(/,/g, ''));
    var rate = parseFloat(grow[2]) / 100;
    var years = parseFloat(grow[3]);
    if (!(pv >= 0) || !(years >= 0)) return { ok: false, title: '/fin', text: 'Amount and years must be zero or more.' };
    var fv = pv * Math.pow(1 + rate, years);
    return {
      ok: true,
      title: '/fin',
      text: fmt(pv, 2) + ' growing at ' + fmt(rate * 100, 3) + '% for ' + fmt(years, 2) + ' years compounds to ' + fmt(fv, 2) + '. Gain ' + fmt(fv - pv, 2) + '. Illustration of the formula. Not investment advice.'
    };
  }

  function runSlash(raw) {
    var q = String(raw || '').trim();
    if (/^\/units\b/i.test(q)) return runUnits(q);
    if (/^\/chart\b/i.test(q)) return runChart(q);
    if (/^\/fin\b/i.test(q)) return runFin(q);
    if (q.charAt(0) === '/') return { ok: false, title: 'Slash command', text: 'This playground runs /units, /chart, and /fin.' };
    return null;
  }

  function paintSlash(target, result) {
    if (!target) return;
    target.hidden = false;
    target.textContent = '';
    if (!result) return;
    var h = el('b', '', result.title);
    var p = el('p', result.ok ? '' : 'slash-err', result.text);
    target.appendChild(h);
    target.appendChild(p);
    if (result.node) target.appendChild(result.node);
  }

  /* ---------- hosting lanes ---------- */
  function hostingLanes() {
    var root = $('.arch');
    if (!root) return;
    var lanes = $$('.arch-lane', root);
    if (lanes.length < 2) return;
    var note = $('[data-arch-note]');
    function select(lane) {
      root.classList.toggle('is-picking', !!lane);
      lanes.forEach(function (item) {
        var on = item === lane;
        item.classList.toggle('is-selected', on);
        item.setAttribute('aria-pressed', on ? 'true' : 'false');
      });
      if (!note) return;
      if (!lane) {
        note.textContent = 'Select a hosting lane to highlight where documents, embeddings, and models live. The facts stay the same.';
        return;
      }
      var title = (lane.querySelector('h4') || {}).textContent || 'This lane';
      note.textContent = 'Selected: ' + title + '. The stack below is the same verified path, shown with this boundary highlighted.';
    }
    lanes.forEach(function (lane) {
      lane.tabIndex = 0;
      lane.setAttribute('role', 'button');
      lane.setAttribute('aria-pressed', 'false');
      lane.addEventListener('click', function () { select(lane); });
      lane.addEventListener('keydown', function (e) {
        if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); select(lane); }
      });
    });
    select(null);
  }

  /* ---------- Hold the Gate ---------- */
  function keepGame() {
    var root = $('[data-keep]');
    if (!root) return;
    var COLS = 4, ROWS = 3, GATE_MAX = 12, ROUND = 30;
    var TYPES = [
      { id: 'pike', name: 'Pike', mark: 'Pk' },
      { id: 'bow', name: 'Bow', mark: 'Bw' },
      { id: 'ward', name: 'Ward', mark: 'Wd' }
    ];
    var lanesEl = $('[data-k-lanes]', root);
    var gridEl = $('[data-k-grid]', root);
    var handEl = $('[data-k-hand]', root);
    var msgEl = $('[data-k-msg]', root);
    var timeEl = $('[data-k-time]', root);
    var waveEl = $('[data-k-wave]', root);
    var tierEl = $('[data-k-tier]', root);
    var hpEl = $('[data-k-hp]', root);
    var gateBar = $('[data-k-gatebar]', root);
    var startBtn = $('[data-k-start]', root);
    var restartBtn = $('[data-k-restart]', root);
    var state, raf = 0, last = 0, uid = 1;

    function troop(type, tier) { return { id: uid++, type: type, tier: tier || 1 }; }
    function randType() { return TYPES[Math.floor(Math.random() * TYPES.length)].id; }
    function typeInfo(id) {
      for (var i = 0; i < TYPES.length; i++) if (TYPES[i].id === id) return TYPES[i];
      return TYPES[0];
    }
    function emptyGrid() {
      var g = [];
      for (var r = 0; r < ROWS; r++) {
        g[r] = [];
        for (var c = 0; c < COLS; c++) g[r][c] = null;
      }
      return g;
    }
    function reset() {
      state = {
        grid: emptyGrid(),
        hand: [troop(randType()), troop(randType()), troop(randType())],
        enemies: [],
        hp: GATE_MAX,
        time: ROUND,
        wave: 1,
        running: false,
        over: false,
        won: false,
        selHand: 0,
        selCell: null,
        spawnAt: 0.6,
        cool: {},
        flash: null
      };
      last = 0;
      say('Select a troop, then tap an empty cell. Tap two matching troops to merge.');
      paint();
    }
    function say(t) { if (msgEl) msgEl.textContent = t; }
    function highest() {
      var n = 1;
      state.grid.forEach(function (row) {
        row.forEach(function (cell) { if (cell && cell.tier > n) n = cell.tier; });
      });
      return n;
    }
    function paint() {
      if (timeEl) timeEl.textContent = String(Math.max(0, Math.ceil(state.time)));
      if (waveEl) waveEl.textContent = String(state.wave);
      if (tierEl) tierEl.textContent = String(highest());
      if (hpEl) hpEl.textContent = String(state.hp);
      if (gateBar) gateBar.style.width = Math.max(0, (state.hp / GATE_MAX) * 100) + '%';
      root.classList.toggle('is-hurt', state.hp <= 4 && state.running);
      root.classList.toggle('is-over', state.over);
      root.classList.toggle('is-won', state.won);
      if (lanesEl) {
        lanesEl.textContent = '';
        for (var c = 0; c < COLS; c++) {
          var lane = el('div', 'keep-lane');
          lane.setAttribute('data-lane', String(c));
          state.enemies.forEach(function (en) {
            if (en.lane !== c) return;
            var pip = el('span', 'keep-foe' + (en.hit ? ' is-hit' : ''), en.kind);
            pip.style.top = (en.y * 100) + '%';
            lane.appendChild(pip);
          });
          lanesEl.appendChild(lane);
        }
      }
      if (gridEl) {
        gridEl.textContent = '';
        for (var r = 0; r < ROWS; r++) {
          for (var col = 0; col < COLS; col++) {
            var cell = state.grid[r][col];
            var btn = el('button', 'keep-cell' + (cell ? ' has-troop t' + cell.tier : ''));
            btn.type = 'button';
            btn.setAttribute('data-r', String(r));
            btn.setAttribute('data-c', String(col));
            if (state.selCell && state.selCell.r === r && state.selCell.c === col) btn.classList.add('is-sel');
            if (state.flash && state.flash.r === r && state.flash.c === col) btn.classList.add('is-flash');
            if (cell) {
              var info = typeInfo(cell.type);
              btn.innerHTML = '';
              btn.appendChild(el('b', '', info.mark));
              btn.appendChild(el('span', '', 'T' + cell.tier));
              btn.setAttribute('aria-label', info.name + ' tier ' + cell.tier + ', row ' + (r + 1) + ', lane ' + (col + 1));
            } else {
              btn.textContent = '';
              btn.setAttribute('aria-label', 'Empty cell, row ' + (r + 1) + ', lane ' + (col + 1));
            }
            gridEl.appendChild(btn);
          }
        }
      }
      if (handEl) {
        handEl.textContent = '';
        state.hand.forEach(function (card, i) {
          var info = typeInfo(card.type);
          var b = el('button', 'keep-card t' + card.tier + (state.selHand === i ? ' is-sel' : ''));
          b.type = 'button';
          b.setAttribute('data-hand', String(i));
          b.appendChild(el('b', '', info.mark));
          b.appendChild(el('span', '', info.name + ' T' + card.tier));
          b.setAttribute('aria-label', info.name + ' tier ' + card.tier);
          b.setAttribute('aria-pressed', state.selHand === i ? 'true' : 'false');
          handEl.appendChild(b);
        });
      }
      if (startBtn) startBtn.disabled = state.running || state.over;
    }
    function place(r, c) {
      if (state.over) return;
      if (state.grid[r][c]) return;
      if (state.selHand == null) { say('Select a troop from the hand first.'); return; }
      var card = state.hand[state.selHand];
      state.grid[r][c] = troop(card.type, card.tier);
      state.hand[state.selHand] = troop(randType());
      state.flash = { r: r, c: c };
      say(typeInfo(card.type).name + ' placed in lane ' + (c + 1) + '.');
      paint();
    }
    function merge(a, b) {
      var A = state.grid[a.r][a.c], B = state.grid[b.r][b.c];
      if (!A || !B) return false;
      if (A.type !== B.type || A.tier !== B.tier) {
        say('Merge needs two matching troops of the same type and tier.');
        return false;
      }
      if (A.tier >= 5) {
        say('Tier 5 is the top of this drill.');
        return false;
      }
      state.grid[b.r][b.c] = troop(A.type, A.tier + 1);
      state.grid[a.r][a.c] = null;
      state.flash = { r: b.r, c: b.c };
      state.selCell = null;
      say(typeInfo(A.type).name + ' merged to Tier ' + (A.tier + 1) + '.');
      paint();
      return true;
    }
    function onGrid(r, c) {
      if (state.over) return;
      var cell = state.grid[r][c];
      if (!cell) { place(r, c); return; }
      if (state.selCell && (state.selCell.r !== r || state.selCell.c !== c)) {
        if (merge(state.selCell, { r: r, c: c })) return;
      }
      state.selCell = { r: r, c: c };
      state.selHand = null;
      say(typeInfo(cell.type).name + ' Tier ' + cell.tier + ' selected. Tap a match to merge, or tap an empty cell after picking a hand troop.');
      paint();
    }
    function spawn() {
      var count = state.wave >= 4 ? 2 : 1;
      for (var i = 0; i < count; i++) {
        var lane = Math.floor(Math.random() * COLS);
        var kind = state.wave >= 3 && Math.random() > 0.55 ? 'Brute' : (state.wave >= 2 ? 'Raider' : 'Scout');
        var hp = kind === 'Brute' ? 5 + state.wave : kind === 'Raider' ? 3 + state.wave : 2 + state.wave;
        state.enemies.push({
          id: uid++,
          lane: lane,
          y: 0,
          hp: hp,
          max: hp,
          speed: 0.11 + state.wave * 0.018 + (kind === 'Scout' ? 0.03 : 0),
          kind: kind,
          hit: 0
        });
      }
    }
    function attack(dt) {
      for (var c = 0; c < COLS; c++) {
        var best = null;
        for (var r = 0; r < ROWS; r++) {
          var t = state.grid[r][c];
          if (t && (!best || t.tier > best.tier)) best = t;
        }
        if (!best) continue;
        var key = 'c' + c;
        state.cool[key] = (state.cool[key] || 0) - dt;
        if (state.cool[key] > 0) continue;
        var target = null;
        state.enemies.forEach(function (en) {
          if (en.lane === c && (!target || en.y > target.y)) target = en;
        });
        if (!target) continue;
        target.hp -= best.tier;
        target.hit = 0.18;
        state.cool[key] = Math.max(0.28, 0.82 - best.tier * 0.08);
        if (target.hp <= 0) {
          state.enemies = state.enemies.filter(function (en) { return en !== target; });
        }
      }
    }
    function tick(now) {
      raf = 0;
      if (!state.running) return;
      if (!last) last = now;
      var dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      if (document.hidden) { raf = requestAnimationFrame(tick); return; }
      state.time -= dt;
      var elapsed = ROUND - state.time;
      var nextWave = Math.min(5, 1 + Math.floor(elapsed / 6));
      if (nextWave !== state.wave) {
        state.wave = nextWave;
        say('Wave ' + state.wave + '. Hold the gate.');
      }
      state.spawnAt -= dt;
      if (state.spawnAt <= 0) {
        spawn();
        state.spawnAt = Math.max(0.7, 1.55 - state.wave * 0.14);
      }
      state.enemies.forEach(function (en) {
        en.y += en.speed * dt;
        if (en.hit) en.hit = Math.max(0, en.hit - dt);
      });
      var leaked = [];
      state.enemies.forEach(function (en) { if (en.y >= 1) leaked.push(en); });
      if (leaked.length) {
        state.hp = Math.max(0, state.hp - leaked.length);
        state.enemies = state.enemies.filter(function (en) { return en.y < 1; });
        root.classList.add('is-shake');
        setTimeout(function () { root.classList.remove('is-shake'); }, 220);
        say('An adventurer reached the gate.');
      }
      attack(dt);
      if (state.hp <= 0) {
        state.running = false;
        state.over = true;
        state.won = false;
        say('The gate broke. Restart and merge faster.');
        paint();
        return;
      }
      if (state.time <= 0) {
        state.running = false;
        state.over = true;
        state.won = true;
        state.time = 0;
        say('Gate held. The full campaign is 50 floors on Google Play.');
        paint();
        return;
      }
      paint();
      raf = requestAnimationFrame(tick);
    }
    function start() {
      if (state.over) reset();
      state.running = true;
      state.over = false;
      last = 0;
      say('Wave 1. Place troops and merge matches.');
      paint();
      if (!raf) raf = requestAnimationFrame(tick);
    }
    if (gridEl) gridEl.addEventListener('click', function (e) {
      var btn = e.target.closest('.keep-cell');
      if (!btn) return;
      onGrid(+btn.getAttribute('data-r'), +btn.getAttribute('data-c'));
    });
    if (handEl) handEl.addEventListener('click', function (e) {
      var btn = e.target.closest('.keep-card');
      if (!btn || state.over) return;
      state.selHand = +btn.getAttribute('data-hand');
      state.selCell = null;
      var card = state.hand[state.selHand];
      say(typeInfo(card.type).name + ' ready. Tap an empty cell.');
      paint();
    });
    if (startBtn) startBtn.addEventListener('click', start);
    if (restartBtn) restartBtn.addEventListener('click', function () {
      state.running = false;
      reset();
    });
    reset();
  }

  /* ---------- Mobile switchboard ---------- */
  function switchboard() {
    var root = $('[data-switch]');
    if (!root) return;
    var air = $('[data-air]', root);
    var send = $('[data-sw-send]', root);
    var cloudLane = $('[data-lane="cloud"]', root);
    var cloudStatus = $('[data-cloud-status]', root);
    var cloudReply = $('[data-cloud-reply]', root);
    var cloudNet = $('[data-cloud-net]', root);
    var cloudBytes = $('[data-cloud-bytes]', root);
    var localStatus = $('[data-local-status]', root);
    var localReply = $('[data-local-reply]', root);
    var busy = false;
    function airplane() { return air && air.getAttribute('aria-checked') === 'true'; }
    function setAir(on) {
      if (!air) return;
      air.setAttribute('aria-checked', on ? 'true' : 'false');
      root.classList.toggle('is-air', on);
      if (cloudLane) cloudLane.classList.toggle('is-cut', on);
      if (cloudNet) cloudNet.textContent = on ? 'No connection' : 'Online';
      if (cloudBytes) cloudBytes.textContent = on ? '0' : (cloudBytes.getAttribute('data-sent') || '0');
      if (cloudStatus) cloudStatus.textContent = on ? 'No connection' : 'Ready. A cloud assistant needs a connection.';
      if (on && cloudReply) cloudReply.textContent = '';
      if (localStatus && !busy) localStatus.textContent = on ? 'Still ready. Chat stays on the phone.' : 'Ready. Chat stays on the phone.';
    }
    if (air) air.addEventListener('click', function () { setAir(!airplane()); });
    if (send) send.addEventListener('click', function () {
      if (busy) return;
      busy = true;
      var q = 'Convert 100 F to C, and keep this chat on the device.';
      if (localStatus) localStatus.textContent = 'Answering on the phone...';
      if (localReply) localReply.textContent = '';
      if (!airplane()) {
        if (cloudStatus) cloudStatus.textContent = 'Sending the prompt off the device...';
        if (cloudReply) cloudReply.textContent = '';
        if (cloudBytes) { cloudBytes.textContent = '0'; cloudBytes.setAttribute('data-sent', '0'); }
      } else {
        if (cloudStatus) cloudStatus.textContent = 'No connection';
        if (cloudReply) cloudReply.textContent = '';
      }
      var localWait = reduce ? 0 : 220;
      var cloudWait = reduce ? 0 : 900;
      setTimeout(function () {
        if (localStatus) localStatus.textContent = 'Answered locally.';
        if (localReply) localReply.textContent = '100 F is 37.7778 C. This reply used the on-device model. 0 bytes sent. 100% offline. $0/mo.';
      }, localWait);
      setTimeout(function () {
        if (!airplane()) {
          if (cloudStatus) cloudStatus.textContent = 'Answered from a remote server.';
          if (cloudReply) cloudReply.textContent = '100 F is 37.7778 C. This demonstration sent the prompt to a cloud service.';
          if (cloudBytes) { cloudBytes.textContent = 'about 2.4 KB'; cloudBytes.setAttribute('data-sent', 'about 2.4 KB'); }
          if (cloudNet) cloudNet.textContent = 'Online';
        } else {
          if (cloudStatus) cloudStatus.textContent = 'No connection';
          if (cloudReply) cloudReply.textContent = '';
        }
        busy = false;
      }, cloudWait);
      void q;
    });
    setAir(false);
  }

  /* ---------- query sandbox ---------- */
  var CORPUS = [
    { id: 'maint-42', source: 'Sample maintenance note, section 4.2', text: 'Tighten the pump housing bolts to 18 N m. Use a star pattern. Recheck after the first heat cycle.' },
    { id: 'maint-43', source: 'Sample maintenance note, section 4.3', text: 'Do not exceed 20 N m. If a bolt turns past the mark, stop and inspect the housing face.' },
    { id: 'hr-leave', source: 'Sample staff handbook, leave', text: 'Staff may carry over up to 5 unused leave days into the next calendar year. Carryover days expire on March 31.' },
    { id: 'it-access', source: 'Sample IT access policy', text: 'After-hours server access needs approval from the on-call lead. Access is logged and expires at 06:00.' },
    { id: 'badge', source: 'Sample safety bulletin', text: 'Three failed badge scans lock the door for 10 minutes. Report a lockout to the floor warden.' },
    { id: 'shift', source: 'Sample operations note', text: 'The night shift starts at 22:00. The pump room stays staffed until the morning handover at 06:30.' }
  ];
  var PRESETS = [
    'What torque should the pump housing bolts use, and in what pattern?',
    'How many unused leave days can staff carry over?',
    'Who can approve after-hours server access?',
    'What happens after three failed badge scans?'
  ];

  function tokens(s) {
    return (String(s).toLowerCase().match(/[a-z0-9]+/g) || []).filter(function (w) {
      return w.length > 2 && ['the', 'and', 'for', 'what', 'who', 'how', 'can', 'should', 'use', 'does', 'with', 'from'].indexOf(w) < 0;
    });
  }

  function scoreChunk(query, chunk) {
    var q = tokens(query);
    var t = tokens(chunk.text + ' ' + chunk.source);
    if (!q.length) return 0;
    var hit = 0;
    q.forEach(function (w) { if (t.indexOf(w) > -1) hit += 1; });
    var phrase = chunk.text.toLowerCase().indexOf(query.toLowerCase().slice(0, 18)) > -1 ? 0.15 : 0;
    return Math.min(0.99, hit / q.length + phrase);
  }

  function highlight(text, query) {
    var frag = document.createDocumentFragment();
    var words = tokens(query);
    if (!words.length) { frag.appendChild(document.createTextNode(text)); return frag; }
    var re = new RegExp('\\b(' + words.map(function (w) { return w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'); }).join('|') + ')\\b', 'ig');
    var last = 0, m;
    while ((m = re.exec(text))) {
      if (m.index > last) frag.appendChild(document.createTextNode(text.slice(last, m.index)));
      var mark = el('mark', '', m[0]);
      frag.appendChild(mark);
      last = m.index + m[0].length;
    }
    if (last < text.length) frag.appendChild(document.createTextNode(text.slice(last)));
    return frag;
  }

  function sandbox() {
    var root = $('[data-sandbox]');
    if (!root) return;
    var form = $('[data-sb-form]', root);
    var input = $('[data-sb-input]', root);
    var presets = $('[data-sb-presets]', root);
    var corpusEl = $('[data-sb-corpus]', root);
    var stepsEl = $('[data-sb-steps]', root);
    var hitsEl = $('[data-sb-hits]', root);
    var answerEl = $('[data-sb-answer]', root);
    var statusEl = $('[data-sb-status]', root);
    var runId = 0;

    if (presets) {
      PRESETS.forEach(function (q) {
        var b = el('button', 'sb-chip', q);
        b.type = 'button';
        b.addEventListener('click', function () {
          if (input) input.value = q;
          ask(q);
        });
        presets.appendChild(b);
      });
    }
    if (corpusEl) {
      CORPUS.forEach(function (chunk) {
        var art = el('article', 'sb-chunk');
        art.id = 'chunk-' + chunk.id;
        art.tabIndex = -1;
        art.appendChild(el('cite', '', chunk.source));
        art.appendChild(el('p', '', chunk.text));
        corpusEl.appendChild(art);
      });
    }

    function setStep(name, on) {
      $$('[data-sb-step]', root).forEach(function (s) {
        if (s.getAttribute('data-sb-step') === name) s.classList.toggle('is-on', on);
      });
    }
    function clearRun() {
      $$('[data-sb-step]', root).forEach(function (s) { s.classList.remove('is-on'); });
      if (hitsEl) hitsEl.textContent = '';
      if (answerEl) answerEl.textContent = '';
      $$('.sb-chunk', root).forEach(function (c) { c.classList.remove('is-hit'); });
    }

    function ask(query) {
      query = String(query || '').trim();
      if (!query) {
        if (statusEl) statusEl.textContent = 'Enter a question about the sample corpus.';
        return;
      }
      var id = ++runId;
      clearRun();
      if (statusEl) statusEl.textContent = 'Matching chunks in the sample corpus.';
      var ranked = CORPUS.map(function (chunk) {
        return { chunk: chunk, score: scoreChunk(query, chunk) };
      }).sort(function (a, b) { return b.score - a.score; });
      var hits = ranked.filter(function (r) { return r.score >= 0.28; }).slice(0, 3);
      var wait = reduce ? 0 : 280;

      function later(ms, fn) { setTimeout(function () { if (id === runId) fn(); }, reduce ? 0 : ms); }

      later(wait, function () {
        setStep('chunk', true);
        if (statusEl) statusEl.textContent = 'Scoring passage relevance.';
      });
      later(wait * 2, function () {
        setStep('score', true);
        if (hitsEl) {
          hitsEl.textContent = '';
          if (!hits.length) {
            hitsEl.appendChild(el('p', 'muted', 'No sample passage cleared the match threshold.'));
          }
          hits.forEach(function (hit) {
            var row = el('div', 'sb-hit');
            var top = el('div', 'sb-hit-top');
            top.appendChild(el('b', '', hit.chunk.source));
            top.appendChild(el('span', '', 'Relevance ' + hit.score.toFixed(2)));
            row.appendChild(top);
            var p = el('p');
            p.appendChild(highlight(hit.chunk.text, query));
            row.appendChild(p);
            hitsEl.appendChild(row);
            var src = document.getElementById('chunk-' + hit.chunk.id);
            if (src) src.classList.add('is-hit');
          });
        }
      });
      later(wait * 3, function () {
        setStep('ground', true);
        if (statusEl) statusEl.textContent = 'Grounding the answer in the retrieved passages.';
      });
      later(wait * 4, function () {
        setStep('answer', true);
        if (!answerEl) return;
        answerEl.textContent = '';
        if (!hits.length) {
          answerEl.appendChild(el('p', '', 'The sample corpus does not contain a grounded answer for that question. Try a preset, or ask about bolts, leave, server access, or badge scans.'));
          if (statusEl) statusEl.textContent = 'No grounded match.';
          return;
        }
        var text = hits.map(function (h) { return h.chunk.text; }).join(' ');
        var p = el('p');
        p.appendChild(document.createTextNode(text + ' '));
        hits.forEach(function (h) {
          var a = el('a', 'cite', '[' + h.chunk.source + ']');
          a.href = '#chunk-' + h.chunk.id;
          a.addEventListener('click', function (e) {
            e.preventDefault();
            var src = document.getElementById('chunk-' + h.chunk.id);
            if (src) {
              src.classList.add('is-hit');
              src.scrollIntoView({ block: 'nearest', behavior: reduce ? 'auto' : 'smooth' });
              src.focus();
            }
          });
          p.appendChild(a);
          p.appendChild(document.createTextNode(' '));
        });
        answerEl.appendChild(p);
        if (statusEl) statusEl.textContent = 'Grounded answer ready. Citations jump to the sample passages.';
      });
    }

    if (form) form.addEventListener('submit', function (e) {
      e.preventDefault();
      ask(input ? input.value : '');
    });
    if (stepsEl) stepsEl.hidden = false;
    ask(PRESETS[0]);
  }

  /* ---------- slash playground ---------- */
  function playground() {
    var root = $('[data-slashplay]');
    if (!root) return;
    var form = $('[data-sp-form]', root);
    var input = $('[data-sp-input]', root);
    var out = $('[data-sp-out]', root);
    $$('[data-sp-chip]', root).forEach(function (btn) {
      btn.addEventListener('click', function () {
        var cmd = btn.getAttribute('data-sp-chip');
        if (input) input.value = cmd;
        paintSlash(out, runSlash(cmd));
      });
    });
    if (form) form.addEventListener('submit', function (e) {
      e.preventDefault();
      paintSlash(out, runSlash(input ? input.value : '') || { ok: false, title: 'Slash command', text: 'Start with /units, /chart, or /fin.' });
    });
  }

  /* ---------- command palette ---------- */
  var JUMPS = [
    { label: 'IOTA Mobile', href: '#mobile', hint: 'Section' },
    { label: 'Info Banks', href: '/infobanks/', hint: 'Page' },
    { label: 'Privacy switchboard', href: '#switchboard', hint: 'Section' },
    { label: 'Bit Keep: Dungeon Defense', href: '#games', hint: 'Section' },
    { label: 'Hold the Gate', href: '#hold-gate', hint: 'Play' },
    { label: 'Side games', href: '#side-games', hint: 'Section' },
    { label: 'Enterprise AI', href: '#enterprise', hint: 'Section' },
    { label: 'Hosting lanes', href: '#proof', hint: 'Section' },
    { label: 'IOTA for Windows', href: '#windows', hint: 'Section' },
    { label: 'Skills', href: '#skills', hint: 'Section' },
    { label: 'IOTA Orchestration', href: '#rag', hint: 'Section' },
    { label: 'Query sandbox', href: '#sandbox', hint: 'Section' },
    { label: 'Tutorials', href: '#tutorials', hint: 'Section' },
    { label: 'Downloads', href: '#downloads', hint: 'Section' },
    { label: 'About', href: '#about', hint: 'Section' },
    { label: 'Contact', href: '#contact', hint: 'Section' },
    { label: 'Investment Management', href: '/investment.html', hint: 'Page' },
    { label: 'Skills Library', href: '/skills/', hint: 'Page' },
    { label: 'Tutorials library', href: '/tutorials/', hint: 'Page' }
  ];

  function palette() {
    var box = $('#cmd-palette');
    if (!box) {
      box = el('div', 'cmd-palette');
      box.id = 'cmd-palette';
      box.hidden = true;
      box.innerHTML = '<div class="cmd-back" data-cmd-close></div>' +
        '<div class="cmd-dialog" role="dialog" aria-modal="true" aria-labelledby="cmd-title">' +
        '<h2 id="cmd-title">Jump or run a slash command</h2>' +
        '<label class="sr-only" for="cmd-input">Search sections or type a slash command</label>' +
        '<input id="cmd-input" type="text" autocomplete="off" spellcheck="false" placeholder="Jump to a section, or type /units, /chart, /fin">' +
        '<div class="cmd-slash" data-cmd-slash hidden></div>' +
        '<ul class="cmd-list" id="cmd-list" role="listbox" aria-label="Jump targets"></ul>' +
        '<p class="cmd-help">Ctrl K or Cmd K opens this palette. Slash commands run in the browser.</p>' +
        '</div>';
      document.body.appendChild(box);
    }
    var input = $('#cmd-input', box);
    var list = $('#cmd-list', box);
    var slashOut = $('[data-cmd-slash]', box);
    var active = 0;
    var lastFocus = null;
    var isMac = /Mac|iPhone|iPad/.test(navigator.platform || '');
    $$('.jump-key').forEach(function (k) { k.textContent = isMac ? 'Cmd K' : 'Ctrl K'; });

    function items() { return $$('[role="option"]', list); }
    function close() {
      box.hidden = true;
      document.body.classList.remove('cmd-open');
      if (lastFocus && lastFocus.focus) lastFocus.focus();
    }
    function open() {
      lastFocus = document.activeElement;
      box.hidden = false;
      document.body.classList.add('cmd-open');
      if (input) { input.value = ''; input.focus(); }
      render('');
    }
    function go(href) {
      close();
      if (!href) return;
      if (href.charAt(0) === '#') {
        var t = document.getElementById(href.slice(1));
        if (t) {
          t.scrollIntoView({ block: 'start', behavior: reduce ? 'auto' : 'smooth' });
          if (history.replaceState) history.replaceState(null, '', href);
          return;
        }
        location.href = '/' + href;
        return;
      }
      location.href = href;
    }
    function render(q) {
      q = String(q || '').trim();
      var slash = q.charAt(0) === '/';
      if (slashOut) {
        if (slash) {
          var result = runSlash(q);
          if (!result && q.length < 4) {
            paintSlash(slashOut, { ok: true, title: 'Slash commands', text: 'Try /units 100 F to C, /chart 12, 28, 45, 38, 64, or /fin 10000 7% 10y.' });
          } else {
            paintSlash(slashOut, result || { ok: false, title: 'Slash command', text: 'Keep typing the command.' });
          }
        } else {
          slashOut.hidden = true;
          slashOut.textContent = '';
        }
      }
      if (!list) return;
      list.textContent = '';
      var needle = q.toLowerCase();
      var shown = JUMPS.filter(function (j) {
        return !needle || slash || j.label.toLowerCase().indexOf(needle) > -1 || j.href.toLowerCase().indexOf(needle) > -1;
      });
      if (slash) shown = [];
      shown.forEach(function (j, i) {
        var li = el('li');
        var btn = el('button', 'cmd-item');
        btn.type = 'button';
        btn.setAttribute('role', 'option');
        btn.setAttribute('data-href', j.href);
        btn.appendChild(el('b', '', j.label));
        btn.appendChild(el('span', '', j.hint));
        btn.addEventListener('click', function () { go(j.href); });
        li.appendChild(btn);
        list.appendChild(li);
      });
      active = 0;
      mark();
      if (!shown.length && !slash) list.appendChild(el('li', 'cmd-empty', 'No matching section.'));
    }
    function mark() {
      items().forEach(function (btn, i) {
        btn.classList.toggle('is-active', i === active);
        btn.setAttribute('aria-selected', i === active ? 'true' : 'false');
      });
    }

    $$('[data-open-palette]').forEach(function (btn) {
      btn.addEventListener('click', open);
    });
    box.addEventListener('click', function (e) {
      if (e.target.hasAttribute('data-cmd-close')) close();
    });
    if (input) {
      input.addEventListener('input', function () { render(input.value); });
      input.addEventListener('keydown', function (e) {
        var opts = items();
        if (e.key === 'ArrowDown') { e.preventDefault(); active = Math.min(opts.length - 1, active + 1); mark(); }
        else if (e.key === 'ArrowUp') { e.preventDefault(); active = Math.max(0, active - 1); mark(); }
        else if (e.key === 'Enter') {
          e.preventDefault();
          if (input.value.trim().charAt(0) === '/') {
            paintSlash(slashOut, runSlash(input.value));
            return;
          }
          if (opts[active]) go(opts[active].getAttribute('data-href'));
        } else if (e.key === 'Escape') { e.preventDefault(); close(); }
      });
    }
    document.addEventListener('keydown', function (e) {
      var key = e.key && e.key.toLowerCase();
      if ((e.ctrlKey || e.metaKey) && key === 'k') {
        e.preventDefault();
        if (box.hidden) open(); else close();
      } else if (e.key === 'Escape' && !box.hidden) {
        close();
      } else if (!box.hidden && e.key === 'Tab') {
        var focusable = $$('button, input, a', box).filter(function (n) { return !n.disabled && n.offsetParent !== null; });
        if (!focusable.length) return;
        var first = focusable[0], last = focusable[focusable.length - 1];
        if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
        else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
      }
    });
  }

  function start() {
    hostingLanes();
    keepGame();
    switchboard();
    sandbox();
    playground();
    palette();
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start);
  else start();
})();
