/* IOTA site script. Vanilla JS, no dependencies. Reads window.IOTA_CONFIG from config.js. */
(function () {
  'use strict';
  var CFG = window.IOTA_CONFIG || { metrics: {}, links: {} };
  var reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };

  /* ---------- config: links, email, placeholders ---------- */
  function applyConfig() {
    var L = CFG.links || {};
    $$('[data-link]').forEach(function (a) { var v = L[a.getAttribute('data-link')]; if (v) a.href = v; });
    if (L.email) {
      $$('a[href^="mailto:"]').forEach(function (a) {
        var href = a.getAttribute('href') || '';
        var q = href.indexOf('?') > -1 ? href.slice(href.indexOf('?')) : '';
        var subj = a.getAttribute('data-mail');
        var body = a.getAttribute('data-body');
        if (subj || body) {
          var parts = [];
          if (subj) parts.push('subject=' + encodeURIComponent(subj));
          else {
            var sm = q.match(/[?&]subject=([^&]*)/);
            if (sm) parts.push('subject=' + sm[1]);
          }
          if (body) parts.push('body=' + encodeURIComponent(body.replace(/\\n/g, '\n')));
          else {
            var bm = q.match(/[?&]body=([^&]*)/);
            if (bm) parts.push('body=' + bm[1]);
          }
          q = parts.length ? '?' + parts.join('&') : '';
        }
        a.href = 'mailto:' + L.email + q;
      });
    }
    var M = CFG.metrics || {};
    $$('[data-ph]').forEach(function (el) {
      var key = el.getAttribute('data-ph');
      var v = M[key];
      if (v !== undefined && v !== null && String(v).trim() !== '') el.textContent = String(v);
      var txt = el.textContent.trim();
      var unset = txt === 'X' || /^\[.*\]$/.test(txt);
      el.classList.toggle('unset', unset);
      if (unset) el.setAttribute('title', 'Placeholder: set ' + key + ' in assets/js/config.js');
    });
    $$('[data-cfg]').forEach(function (el) { var v = CFG[el.getAttribute('data-cfg')]; if (typeof v === 'string' && v.trim()) el.textContent = v; });
    var y = $('[data-year]'); if (y) y.textContent = String(new Date().getFullYear());
  }

  /* ---------- count up real numbers once visible ---------- */
  function countUp(root) {
    if (reduce) return;
    $$('.metric .v .ph', root).forEach(function (el) {
      var n = parseFloat(el.textContent);
      if (!isFinite(n) || el.classList.contains('unset')) return;
      var dec = (el.textContent.split('.')[1] || '').length, t0 = null, dur = 1400;
      function step(t) {
        if (!t0) t0 = t;
        var p = Math.min(1, (t - t0) / dur), e = 1 - Math.pow(1 - p, 3);
        el.textContent = (n * e).toFixed(dec);
        if (p < 1) requestAnimationFrame(step);
      }
      requestAnimationFrame(step);
    });
  }

  /* ---------- reveal on scroll ---------- */
  function reveals() {
    var els = $$('.reveal, .alloc');
    if (!('IntersectionObserver' in window) || reduce) { els.forEach(function (e) { e.classList.add('in'); }); return; }
    var io;
    function show(el) {
      if (!el || el.classList.contains('in')) return;
      el.classList.add('in');
      if (el.hasAttribute('data-metrics')) countUp(el);
      if (io) io.unobserve(el);
    }
    function paint() {
      var vh = window.innerHeight || 0;
      els.forEach(function (e) {
        if (e.classList.contains('in')) return;
        var r = e.getBoundingClientRect();
        if (r.bottom > 0 && r.top < vh) show(e);
      });
    }
    io = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (en.isIntersecting) show(en.target);
      });
    }, { rootMargin: '48px 0px 48px 0px', threshold: 0.01 });
    els.forEach(function (e) { io.observe(e); });
    paint();
    window.addEventListener('scroll', paint, { passive: true });
    window.addEventListener('resize', paint);
    window.addEventListener('hashchange', function () {
      paint();
      setTimeout(paint, 80);
    });
  }

  /* ---------- nav menu and dropdowns ---------- */
  function nav() {
    var n = $('.nav'), b = $('.menu-btn');
    if (!n || !b) return;
    var compact = window.matchMedia ? window.matchMedia('(max-width:1099px)') : { matches: false };
    function setOpen(open) {
      n.classList.toggle('open', open);
      b.setAttribute('aria-expanded', open ? 'true' : 'false');
      b.textContent = open ? 'Close' : 'Menu';
      document.body.classList.toggle('nav-lock', open && compact.matches);
      if (!open) closeSubs();
    }
    function closeSubs(except) {
      $$('.has-sub', n).forEach(function (item) {
        if (item === except) return;
        item.classList.remove('is-open');
        var btn = $('.nav-sub', item);
        if (btn) btn.setAttribute('aria-expanded', 'false');
      });
    }
    b.addEventListener('click', function () {
      setOpen(!n.classList.contains('open'));
    });
    $$('.nav-sub', n).forEach(function (btn) {
      btn.addEventListener('click', function (e) {
        e.preventDefault();
        var item = btn.closest('.has-sub');
        var open = !item.classList.contains('is-open');
        closeSubs(item);
        item.classList.toggle('is-open', open);
        btn.setAttribute('aria-expanded', open ? 'true' : 'false');
      });
    });
    $$('#nav-links a').forEach(function (a) { a.addEventListener('click', function () { setOpen(false); }); });
    document.addEventListener('click', function (e) {
      if (!n.contains(e.target)) closeSubs();
    });
    document.addEventListener('keydown', function (e) {
      if (e.key !== 'Escape' && e.key !== 'Esc') return;
      if (n.querySelector('.has-sub.is-open')) {
        closeSubs();
        return;
      }
      if (n.classList.contains('open')) {
        setOpen(false);
        b.focus();
      }
    });
    if (compact.addEventListener) compact.addEventListener('change', function () {
      if (!compact.matches) {
        document.body.classList.remove('nav-lock');
        setOpen(false);
      }
    });
  }

  /* ---------- interactive showcase ---------- */
  var ICONS = {
    core: '',
    chip: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7"><rect x="6" y="6" width="12" height="12" rx="2"/><path d="M9 2v4M15 2v4M9 18v4M15 18v4M2 9h4M2 15h4M18 9h4M18 15h4"/></svg>',
    plug: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7"><path d="M9 2v5M15 2v5M6 7h12v4a6 6 0 0 1-12 0zM12 17v5"/></svg>',
    spark: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7"><path d="M12 3l2.2 6.8L21 12l-6.8 2.2L12 21l-2.2-6.8L3 12l6.8-2.2z"/></svg>',
    book: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7"><path d="M4 5a2 2 0 0 1 2-2h13v16H6a2 2 0 0 0-2 2zM4 21V5"/></svg>',
    flow: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7"><circle cx="5" cy="6" r="2"/><circle cx="19" cy="6" r="2"/><circle cx="12" cy="18" r="2"/><path d="M7 6h10M6 8l5 8M18 8l-5 8"/></svg>',
    brain: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7"><path d="M9 4a3 3 0 0 0-3 3 3 3 0 0 0-2 5 3 3 0 0 0 3 5 3 3 0 0 0 5 1V5a3 3 0 0 0-3-1zM15 4a3 3 0 0 1 3 3 3 3 0 0 1 2 5 3 3 0 0 1-3 5 3 3 0 0 1-5 1"/></svg>',
    chat: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7"><path d="M4 5h16v11H9l-5 4z"/></svg>',
    layers: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7"><path d="M12 3 3 8l9 5 9-5z"/><path d="m3 13 9 5 9-5"/></svg>',
    face: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7"><circle cx="12" cy="12" r="9"/><path d="M8.5 14.5a4.5 4.5 0 0 0 7 0M9 9.5h.01M15 9.5h.01"/></svg>'
  };
  var ORDER = ['core', 'editions', 'chats', 'models', 'mcp', 'skills', 'kb', 'rag', 'memory', 'persona'];

  function showcase() {
    var wrap = $('[data-showcase]'), stage = $('[data-stage]'), panel = $('[data-panel]'), src = $('[data-nodes]');
    if (!wrap || !stage || !panel || !src) return;
    var card = stage.parentNode;
    var arts = {}; $$('article[data-node]', src).forEach(function (a) { arts[a.getAttribute('data-node')] = a; });
    var root = arts.core, rx = +root.getAttribute('data-x'), ry = +root.getAttribute('data-y');
    var NS = 'http://www.w3.org/2000/svg';
    var svg = document.createElementNS(NS, 'svg'); svg.setAttribute('class', 'links'); svg.setAttribute('viewBox', '0 0 100 100'); svg.setAttribute('preserveAspectRatio', 'none'); svg.setAttribute('aria-hidden', 'true');
    stage.appendChild(svg);
    var buttons = {}, lines = {}, pos = {};
    ORDER.forEach(function (key) {
      var a = arts[key]; if (!a) return;
      var x = +a.getAttribute('data-x'), y = +a.getAttribute('data-y');
      pos[key] = [x, y];
      if (key !== 'core') {
        var d = 'M' + rx + ' ' + (ry - 3) + ' C ' + rx + ' ' + (ry - 30) + ', ' + x + ' ' + (y + (ry - y) * 0.55) + ', ' + x + ' ' + y;
        var p1 = document.createElementNS(NS, 'path'); p1.setAttribute('d', d); p1.setAttribute('class', 'lk'); p1.setAttribute('vector-effect', 'non-scaling-stroke');
        var p2 = document.createElementNS(NS, 'path'); p2.setAttribute('d', d); p2.setAttribute('class', 'flow'); p2.setAttribute('vector-effect', 'non-scaling-stroke');
        var p3 = document.createElementNS(NS, 'path'); p3.setAttribute('d', d); p3.setAttribute('class', 'lk hl'); p3.setAttribute('pathLength', '1'); p3.setAttribute('vector-effect', 'non-scaling-stroke'); p3.style.display = 'none';
        svg.appendChild(p1); svg.appendChild(p2); svg.appendChild(p3); lines[key] = [p1, p2, p3];
      }
      var b = document.createElement('button');
      b.type = 'button'; b.className = 'node' + (key === 'core' ? ' root' : '');
      b.style.left = x + '%'; b.style.top = y + '%';
      b.setAttribute('aria-pressed', 'false'); b.setAttribute('aria-controls', 'showcase-panel');
      b.innerHTML = (key === 'core' ? '<img src="assets/img/iota-chevron-sm.png" alt="" width="48" height="32">' : '<span class="ni">' + (ICONS[a.getAttribute('data-icon')] || '') + '</span>') +
        '<span>' + a.getAttribute('data-label') + '</span><span class="pulse"></span>';
      b.addEventListener('click', function () { select(key, true, true); });
      stage.appendChild(b); buttons[key] = b;
    });
    var reset = document.createElement('button');
    reset.type = 'button'; reset.className = 'zoom-reset'; reset.setAttribute('aria-label', 'Show the full tree');
    reset.innerHTML = '&larr; Full tree <kbd>Esc</kbd>';
    reset.addEventListener('click', function () { zoomOut(); });
    card.appendChild(reset);
    panel.id = 'showcase-panel';

    // Camera: view centre (cx, cy) and scale s, in the stage's 0..100 coordinates.
    var cam = { x: 50, y: 50, s: 1 }, anim = null, zoomedKey = null, DUR = 460;
    var fineNode = window.matchMedia('(hover: hover) and (pointer: fine)');
    stage.addEventListener('pointerover', function (e) {
      if (!fineNode.matches) return;
      var b = e.target.closest && e.target.closest('button.node');
      if (!b || !stage.contains(b)) return;
      var key = null;
      Object.keys(buttons).forEach(function (k) { if (buttons[k] === b) key = k; });
      Object.keys(lines).forEach(function (k) { lines[k][0].classList.toggle('hot', key && k === key); });
    });
    stage.addEventListener('pointerleave', function () {
      Object.keys(lines).forEach(function (k) { lines[k][0].classList.remove('hot'); });
    });
    function apply(c) {
      var w = 100 / c.s, vx = c.x - w / 2, vy = c.y - w / 2;
      svg.setAttribute('viewBox', vx + ' ' + vy + ' ' + w + ' ' + w);
      Object.keys(buttons).forEach(function (k) {
        buttons[k].style.left = ((pos[k][0] - vx) * c.s) + '%';
        buttons[k].style.top = ((pos[k][1] - vy) * c.s) + '%';
      });
    }
    function clampCam(c) {
      var h = 50 / c.s;
      c.x = Math.max(h, Math.min(100 - h, c.x)); c.y = Math.max(h, Math.min(100 - h, c.y));
      return c;
    }
    function ease(t) { return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; }
    function moveTo(target) {
      if (anim) cancelAnimationFrame(anim);
      if (reduce) { cam = target; apply(cam); return; }
      var from = { x: cam.x, y: cam.y, s: cam.s }, t0 = performance.now();
      (function step(now) {
        var t = Math.min(1, (now - t0) / DUR), e = ease(t);
        // tween the visible width (1/s) so the zoom speed feels even
        var w0 = 1 / from.s, w1 = 1 / target.s;
        cam = { x: from.x + (target.x - from.x) * e, y: from.y + (target.y - from.y) * e, s: 1 / (w0 + (w1 - w0) * e) };
        apply(cam);
        anim = t < 1 ? requestAnimationFrame(step) : null;
      })(t0);
    }
    function targetFor(key) {
      var p = pos[key], small = stage.clientWidth < 520;
      if (key === 'core') return clampCam({ x: rx, y: ry - 22, s: 1.5 });
      var s = small ? 1.45 : 1.6, k = 0.34;
      return clampCam({ x: p[0] + (rx - p[0]) * k, y: p[1] + (ry - p[1]) * k, s: s });
    }
    function highlight(key) {
      Object.keys(lines).forEach(function (k) {
        var on = k === key, hl = lines[k][2];
        lines[k][0].classList.toggle('on', on); lines[k][1].classList.toggle('on', on);
        hl.classList.remove('draw');
        hl.style.display = on && zoomedKey ? '' : 'none';
      });
      if (zoomedKey && lines[key]) {
        var hl = lines[key][2];
        hl.getBoundingClientRect();
        requestAnimationFrame(function () { hl.classList.add('draw'); });
      }
    }
    function zoomTo(key) {
      zoomedKey = key; card.classList.add('zoomed');
      moveTo(targetFor(key)); highlight(key);
    }
    function zoomOut() {
      if (!zoomedKey) return;
      var cur = zoomedKey; zoomedKey = null; card.classList.remove('zoomed');
      moveTo({ x: 50, y: 50, s: 1 }); highlight(cur);
      if (buttons[cur]) buttons[cur].focus({ preventScroll: true });
    }

    var pipeTimer = null, swapTimer = null, scrollTimer = null, current = null;
    function render(key) {
      var a = arts[key];
      var i = ORDER.indexOf(key), prev = ORDER[(i - 1 + ORDER.length) % ORDER.length], next = ORDER[(i + 1) % ORDER.length];
      var body = a.cloneNode(true);
      panel.innerHTML = '';
      var crumb = document.createElement('p'); crumb.className = 'crumb'; crumb.textContent = 'IOTA for Windows / ' + a.getAttribute('data-label'); panel.appendChild(crumb);
      var div = document.createElement('div'); div.className = 'body'; while (body.firstChild) div.appendChild(body.firstChild); panel.appendChild(div);
      Array.prototype.forEach.call(div.children, function (c, j) { c.style.setProperty('--i', j); });
      var row = document.createElement('div'); row.className = 'nav-row';
      row.innerHTML = '<button type="button" data-go="' + prev + '">&larr; ' + arts[prev].getAttribute('data-label') + '</button><button type="button" data-go="' + next + '">' + arts[next].getAttribute('data-label') + ' &rarr;</button>';
      panel.appendChild(row);
      $$('[data-go]', row).forEach(function (bt) { bt.addEventListener('click', function () { var g = bt.getAttribute('data-go'); select(g, true, true); buttons[g].focus({ preventScroll: true }); }); });
      clearInterval(pipeTimer);
      var steps = $$('.pipe li', panel);
      if (steps.length) {
        var s = 0; steps[0].classList.add('lit');
        if (!reduce) pipeTimer = setInterval(function () { steps.forEach(function (li, j) { li.classList.toggle('lit', j <= s); }); s = (s + 1) % (steps.length + 1); }, 900);
        else steps.forEach(function (li) { li.classList.add('lit'); });
      }
    }
    function select(key, user, zoom) {
      if (!arts[key]) return;
      Object.keys(buttons).forEach(function (k) { buttons[k].setAttribute('aria-pressed', k === key ? 'true' : 'false'); });
      if (zoom) zoomTo(key); else highlight(key);
      if (key !== current) {
        current = key;
        clearTimeout(swapTimer);
        if (reduce || !panel.firstChild) { panel.classList.remove('out'); render(key); }
        else {
          panel.classList.add('out');
          swapTimer = setTimeout(function () { render(key); panel.classList.remove('out'); }, 180);
        }
      }
      clearTimeout(scrollTimer);
      if (user && window.innerWidth < 1020) scrollTimer = setTimeout(function () {
        if (panel.getBoundingClientRect().top > window.innerHeight - 120) panel.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'start' });
      }, reduce ? 0 : DUR + 150);
    }
    // keyboard: arrows move through nodes, Escape zooms out
    stage.addEventListener('keydown', function (e) {
      var cur = ORDER.indexOf((document.activeElement && Object.keys(buttons).filter(function (k) { return buttons[k] === document.activeElement; })[0]) || '');
      if (cur < 0) return;
      var n = null;
      if (e.key === 'ArrowRight' || e.key === 'ArrowDown') n = ORDER[(cur + 1) % ORDER.length];
      if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') n = ORDER[(cur - 1 + ORDER.length) % ORDER.length];
      if (n) { e.preventDefault(); buttons[n].focus(); select(n, false, !!zoomedKey); }
    });
    document.addEventListener('keydown', function (e) {
      if ((e.key === 'Escape' || e.key === 'Esc') && zoomedKey) { e.preventDefault(); zoomOut(); }
    });
    var params = new URLSearchParams(location.search);
    var want = params.get('node');
    if (arts[want]) {
      select(want, false, true);
      setTimeout(function () { var s = $('#showcase'); if (s) s.scrollIntoView({ block: 'start' }); }, 50);
    } else select('core', false, false);
  }

  /* ---------- IOTA Orchestration interactive pipeline ---------- */
  function ragPipe() {
    var box = $('[data-ragpipe]'); if (!box) return;
    var items = $$('[data-rp]', box), detail = $('#rp-detail', box), cur = null, t = null;
    var stages = $$('.rp-item', box);
    var playBtn = $('[data-rp-play]', box);
    var playing = false, stepTimer = null, stepAt = 0;
    box.classList.add('live');
    function show(it) {
      if (!it || it === cur) return;
      cur = it;
      items.forEach(function (x) {
        var on = x === it;
        x.classList.toggle('on', on);
        $('.rp-stage', x).setAttribute('aria-pressed', on ? 'true' : 'false');
      });
      var idx = stages.indexOf(it);
      var expanded = it.getAttribute('data-rp') === 'expanded';
      box.style.setProperty('--prog', expanded || idx < 0 ? 1 : idx / Math.max(1, stages.length - 1));
      box.classList.toggle('xon', expanded);
      var html = $('.rp-desc', it).innerHTML;
      clearTimeout(t);
      if (reduce) { detail.innerHTML = html; return; }
      detail.classList.add('out');
      t = setTimeout(function () { detail.innerHTML = html; detail.classList.remove('out'); }, 120);
    }
    function stopPlay() {
      playing = false;
      clearTimeout(stepTimer);
      if (playBtn) playBtn.textContent = reduce ? 'Next stage' : 'Play sequence';
    }
    function playFrom(i) {
      if (!stages.length) return;
      if (reduce) {
        var next = stages[Math.min(stages.length - 1, (stages.indexOf(cur) + 1) % stages.length)];
        if (stages.indexOf(cur) === stages.length - 1) next = stages[0];
        show(next);
        return;
      }
      playing = true;
      stepAt = i;
      cur = null;
      if (playBtn) playBtn.textContent = 'Stop';
      show(stages[stepAt]);
      stepTimer = setTimeout(function tick() {
        stepAt += 1;
        if (stepAt >= stages.length) { stopPlay(); return; }
        show(stages[stepAt]);
        stepTimer = setTimeout(tick, 720);
      }, 720);
    }
    items.forEach(function (it, i) {
      var b = $('.rp-stage', it);
      b.addEventListener('click', function () { stopPlay(); show(it); });
      b.addEventListener('mouseenter', function () {
        if (playing) return;
        if (window.matchMedia('(hover:hover)').matches) show(it);
      });
      b.addEventListener('focus', function () { if (!playing) show(it); });
      b.addEventListener('keydown', function (e) {
        var n = null;
        if (e.key === 'ArrowRight' || e.key === 'ArrowDown') n = items[(i + 1) % items.length];
        if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') n = items[(i - 1 + items.length) % items.length];
        if (e.key === 'Home') n = items[0];
        if (e.key === 'End') n = items[items.length - 1];
        if (n) { e.preventDefault(); stopPlay(); $('.rp-stage', n).focus(); }
      });
    });
    var track = $('.rp-stages', box);
    if (track) track.addEventListener('pointermove', function (e) {
      if (playing || e.pointerType === 'touch') return;
      if (!window.matchMedia('(hover: hover) and (pointer: fine)').matches) return;
      var r = track.getBoundingClientRect();
      if (!r.width || !r.height) return;
      var vertical = r.height > r.width * 1.2;
      var ratio = vertical ? (e.clientY - r.top) / r.height : (e.clientX - r.left) / r.width;
      var idx = Math.max(0, Math.min(stages.length - 1, Math.floor(ratio * stages.length)));
      show(stages[idx]);
    });
    if (playBtn) {
      playBtn.textContent = reduce ? 'Next stage' : 'Play sequence';
      playBtn.addEventListener('click', function () {
        if (playing) { stopPlay(); return; }
        playFrom(0);
      });
    }
    show(stages[0] || items[0]);
  }

  /* ---------- duration labels from measured tok/s ---------- */
  function formatDuration(sec) {
    if (!isFinite(sec) || sec < 0) return '';
    if (sec === 0) return '0 ms';
    if (sec < 0.001) return 'under 1 ms';
    if (sec < 1) {
      var ms = sec * 1000;
      if (ms < 10) return (Math.round(ms * 10) / 10).toFixed(1) + ' ms';
      return Math.round(ms) + ' ms';
    }
    if (sec < 10) return (Math.round(sec * 100) / 100).toFixed(2) + ' s';
    if (sec < 60) return (Math.round(sec * 10) / 10).toFixed(1) + ' s';
    if (sec < 3600) {
      var m = Math.floor(sec / 60);
      var s = Math.round(sec - m * 60);
      if (s === 60) { m += 1; s = 0; }
      return m + ' min' + (s ? ' ' + s + ' s' : '');
    }
    var h = Math.floor(sec / 3600);
    var min = Math.round((sec - h * 3600) / 60);
    if (min === 60) { h += 1; min = 0; }
    return h + ' h' + (min ? ' ' + min + ' min' : '');
  }
  function formatCount(n) {
    if (!isFinite(n)) return '';
    if (Math.abs(n - Math.round(n)) < 1e-9) return Math.round(n).toLocaleString('en-US');
    var digits = Math.abs(n) < 1 ? 3 : 2;
    return n.toLocaleString('en-US', { maximumFractionDigits: digits });
  }

  /* ---------- live corpus reading race ---------- */
  function speedRace() {
    var root = $('[data-race]');
    if (!root) return;
    var corpus = parseFloat(root.getAttribute('data-corpus'));
    if (!isFinite(corpus) || corpus <= 0) return;
    var CAP = 10;
    var rows = $$('[data-race-row]', root).map(function (el) {
      return {
        el: el,
        name: ($('.read-name', el) || {}).textContent || '',
        tps: parseFloat(el.getAttribute('data-tps')),
        fill: $('.fill', el),
        read: $('[data-read]', el),
        proj: $('[data-proj]', el),
        shown: ''
      };
    }).filter(function (row) { return isFinite(row.tps) && row.tps > 0 && row.fill && row.read && row.proj; });
    if (!rows.length) return;
    var clock = $('[data-race-clock]', root);
    var mode = $('[data-race-mode]', root);
    var btn = $('[data-race-btn]', root);
    var elapsed = 0, last = 0, raf = 0, running = false, started = false, onScreen = false;

    function summarize(t) {
      var sum = $('[data-race-sum]', root);
      if (!sum) return;
      if (t + 1e-9 < CAP) { sum.hidden = true; return; }
      var tuned = null, slow = null;
      rows.forEach(function (row) {
        if (!tuned || row.tps > tuned.tps) tuned = row;
        if (!slow || row.tps < slow.tps) slow = row;
      });
      if (!tuned || !slow) return;
      var slowRead = Math.min(corpus, Math.floor(slow.tps * Math.min(CAP, t) + 1e-6));
      var tunedDoneAt = corpus / tuned.tps;
      sum.hidden = false;
      sum.textContent = tuned.name + (tunedDoneAt <= CAP
        ? ' finished the corpus in ' + formatDuration(tunedDoneAt) + '. '
        : ' has read ' + Math.min(corpus, Math.floor(tuned.tps * CAP)).toLocaleString('en-US') + ' tokens. ')
        + slow.name + ' has read ' + slowRead.toLocaleString('en-US') + ' of ' + corpus.toLocaleString('en-US') + ' tokens.';
    }
    function paint(t) {
      if (clock) clock.textContent = 'Elapsed ' + (Math.round(Math.min(CAP, t) * 10) / 10).toFixed(1) + ' s';
      rows.forEach(function (row) {
        var doneAt = corpus / row.tps;
        var done = t + 1e-9 >= doneAt;
        var readN = done ? corpus : Math.min(corpus, Math.floor(row.tps * t + 1e-6));
        var stamp = (done ? 'd' : 'p') + readN;
        if (stamp !== row.shown) {
          row.shown = stamp;
          row.read.textContent = readN.toLocaleString('en-US') + ' tokens read';
          row.proj.textContent = done ? ('Finished in ' + formatDuration(doneAt)) : ('Projected ' + formatDuration(doneAt));
        }
        row.el.classList.toggle('is-done', done);
        row.fill.style.width = Math.min(100, (readN / corpus) * 100) + '%';
      });
      summarize(t);
    }
    function halt() {
      cancelAnimationFrame(raf);
      running = false;
      last = 0;
    }
    function frame(now) {
      if (!running) return;
      if (!last) last = now;
      var dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      elapsed = Math.min(CAP, elapsed + dt);
      paint(elapsed);
      if (elapsed >= CAP) { halt(); if (btn) btn.textContent = 'Replay'; return; }
      raf = requestAnimationFrame(frame);
    }
    function start() {
      started = true;
      halt();
      elapsed = 0;
      rows.forEach(function (row) { row.shown = ''; });
      if (reduce) {
        if (mode) mode.textContent = '10 second result';
        paint(CAP);
        if (btn) btn.textContent = 'Replay';
        return;
      }
      if (mode) mode.textContent = 'Shown at real speed';
      paint(0);
      if (btn) btn.textContent = 'Replay';
      running = true;
      raf = requestAnimationFrame(frame);
    }
    function resume() {
      if (reduce || !started || elapsed >= CAP || !onScreen || document.hidden || running) return;
      running = true;
      last = 0;
      raf = requestAnimationFrame(frame);
    }
    if (btn) btn.addEventListener('click', start);
    paint(0);
    if (reduce) {
      if (mode) mode.textContent = '10 second result';
      rows.forEach(function (row) { row.shown = ''; });
      paint(CAP);
      if (btn) btn.textContent = 'Replay';
      return;
    }
    if ('IntersectionObserver' in window) {
      new IntersectionObserver(function (ents) {
        onScreen = !!ents[0].isIntersecting;
        if (onScreen && !started) start();
        else if (!onScreen) halt();
        else resume();
      }, { threshold: 0.15 }).observe(root);
    } else {
      onScreen = true;
      start();
    }
    document.addEventListener('visibilitychange', function () {
      if (document.hidden) halt();
      else resume();
    });
  }

  /* ---------- document reading-time calculator ---------- */
  function speedCalc() {
    var root = $('[data-calc]');
    if (!root) return;
    var per = parseFloat(root.getAttribute('data-per-page'));
    if (!isFinite(per) || per <= 0) per = 500;
    var input = $('[data-calc-input]', root);
    var range = $('[data-calc-range]', root);
    var echo = $('[data-calc-echo]', root);
    var msg = $('[data-calc-msg]', root);
    var fast = $('[data-calc-fast]', root);
    var buttons = $$('[data-unit]', root);
    var rows = $$('[data-calc-row]', root);
    if (!input || !rows.length) return;
    var unit = 'pages';
    buttons.forEach(function (b) { if (b.getAttribute('aria-pressed') === 'true') unit = b.getAttribute('data-unit'); });

    function setPressed() {
      buttons.forEach(function (b) {
        b.setAttribute('aria-pressed', b.getAttribute('data-unit') === unit ? 'true' : 'false');
      });
    }
    function word(n, one, many) { return Math.abs(n - 1) < 1e-9 ? one : many; }
    function logWidth(tps) {
      var logs = rows.map(function (row) { return Math.log(parseFloat(row.getAttribute('data-tps'))); }).filter(function (x) { return isFinite(x); });
      var min = Math.min.apply(null, logs), max = Math.max.apply(null, logs), x = Math.log(tps);
      if (!logs.length || !isFinite(x) || max === min) return 0;
      return 8 + 92 * (x - min) / (max - min);
    }
    function syncRange(n) {
      if (!range || !isFinite(n)) return;
      if (unit === 'pages') { range.max = '400'; range.step = '1'; }
      else { range.max = '200000'; range.step = '500'; }
      range.value = String(Math.max(0, Math.min(Number(range.max), n)));
    }
    function render() {
      var raw = input.value.trim();
      var n = raw === '' ? NaN : Number(raw);
      if (raw === '' || !isFinite(n) || n < 0) {
        if (msg) msg.hidden = false;
        if (echo) echo.textContent = '';
        if (fast) fast.textContent = '';
        rows.forEach(function (row) {
          var slot = $('[data-time]', row); if (slot) slot.textContent = '';
          var bar = $('[data-bar]', row); if (bar) bar.style.width = '0%';
        });
        return;
      }
      if (msg) msg.hidden = true;
      syncRange(n);
      var tokens = unit === 'pages' ? n * per : n;
      var pages = tokens / per;
      if (echo) {
        echo.textContent = unit === 'pages'
          ? formatCount(n) + ' ' + word(n, 'page', 'pages') + ' ' + word(n, 'equals', 'equal') + ' ' + formatCount(tokens) + ' tokens.'
          : formatCount(n) + ' ' + word(n, 'token', 'tokens') + ' ' + word(n, 'equals', 'equal') + ' ' + formatCount(pages) + ' ' + word(pages, 'page', 'pages') + '.';
      }
      var best = null;
      rows.forEach(function (row) {
        var tps = parseFloat(row.getAttribute('data-tps'));
        var slot = $('[data-time]', row);
        if (slot) slot.textContent = isFinite(tps) && tps > 0 ? formatDuration(tokens / tps) : '';
        var bar = $('[data-bar]', row);
        if (bar) bar.style.width = (isFinite(tps) ? logWidth(tps) : 0) + '%';
        var name = ($('b', row) || {}).textContent || '';
        if (isFinite(tps) && tps > 0 && (!best || tps > best.tps)) best = { tps: tps, name: name };
      });
      if (fast) fast.textContent = best ? 'Shortest time at this size: ' + best.name + ', ' + formatDuration(tokens / best.tps) + '.' : '';
    }
    buttons.forEach(function (b) {
      b.addEventListener('click', function () {
        var next = b.getAttribute('data-unit');
        if (!next || next === unit) return;
        var n = Number(input.value);
        if (isFinite(n) && n >= 0) {
          if (unit === 'pages' && next === 'tokens') input.value = String(Math.round(n * per));
          if (unit === 'tokens' && next === 'pages') {
            var pages = Math.round((n / per) * 100) / 100;
            input.value = String(pages);
          }
        }
        unit = next;
        setPressed();
        render();
      });
    });
    input.addEventListener('input', render);
    if (range) range.addEventListener('input', function () { input.value = range.value; render(); });
    setPressed();
    render();
  }

  /* ---------- IOTA Mobile 4-tap walkthrough ---------- */
  function walkthrough() {
    var root = $('[data-walk]');
    if (!root) return;
    var tabs = $$('[data-walk-tab]', root);
    var shots = $$('[data-walk-shot]', root);
    var cap = $('[data-walk-cap]', root);
    var captions = [
      'Offline answers stay on the phone, with lists and a comparison table.',
      'Deep Research can search the web and show numbered sources.',
      'Skills such as /units run on the phone.',
      'Eleven personalities, including IOTA, Aegis, Babbage, and Cato.'
    ];
    function show(i) {
      tabs.forEach(function (t, n) {
        var on = n === i;
        t.setAttribute('aria-selected', on ? 'true' : 'false');
        t.tabIndex = on ? 0 : -1;
      });
      shots.forEach(function (s, n) {
        var on = n === i;
        s.classList.toggle('is-on', on);
        s.hidden = !on;
      });
      if (cap) cap.textContent = captions[i] || '';
    }
    tabs.forEach(function (t, i) {
      t.addEventListener('click', function () { show(i); });
      t.addEventListener('keydown', function (e) {
        var n = i;
        if (e.key === 'ArrowRight' || e.key === 'ArrowDown') n = (i + 1) % tabs.length;
        else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') n = (i - 1 + tabs.length) % tabs.length;
        else if (e.key === 'Home') n = 0;
        else if (e.key === 'End') n = tabs.length - 1;
        else return;
        e.preventDefault();
        show(n);
        tabs[n].focus();
      });
    });
    show(0);
  }

  /* ---------- edition compare ---------- */
  function editions() {
    var root = $('[data-editions]');
    if (!root) return;
    var note = $('[data-ed-note]', root);
    var grid = $('.editions');
    var cards = $$('[data-ed-card]');
    var copy = {
      ps: 'PowerShell edition stays offline. It does not connect to the internet, and RAG uses local databases only.',
      exe: 'EXE edition can connect to cloud models and switch between local and cloud hosting with one click.',
      none: 'Both editions run from the USB kit. Pick what you need.'
    };
    function pick(ed) {
      cards.forEach(function (c) { c.classList.toggle('is-match', !!ed && c.getAttribute('data-ed-card') === ed); });
      if (grid) grid.classList.toggle('is-chosen', !!ed);
      $$('[data-ed]', root).forEach(function (b) { b.setAttribute('aria-pressed', b.getAttribute('data-ed') === ed ? 'true' : 'false'); });
      if (note) note.textContent = copy[ed] || copy.none;
    }
    $$('[data-ed]', root).forEach(function (b) {
      b.addEventListener('click', function () {
        var ed = b.getAttribute('data-ed');
        pick(b.getAttribute('aria-pressed') === 'true' ? '' : ed);
      });
    });
  }

  /* ---------- home skills command picker ---------- */
  function skillPick() {
    var root = $('[data-skillpick]');
    if (!root) return;
    var detail = $('[data-skill-detail]', root);
    var copy = {
      '/chart': 'Build a chart from numbers or a table.',
      '/deck': 'Make a slide deck.',
      '/pdf': 'Create a PDF document.',
      '/ocr': 'Read the text in an image or scan.',
      '/transcribe': 'Turn an audio recording into text.',
      '/units': 'Convert units exactly.',
      '/fin': 'Run finance calculations.'
    };
    var buttons = $$('[data-cmd]', root);
    function show(btn) {
      buttons.forEach(function (b) { b.setAttribute('aria-selected', b === btn ? 'true' : 'false'); });
      if (!detail) return;
      var cmd = btn.getAttribute('data-cmd');
      detail.textContent = '';
      var strong = document.createElement('b');
      strong.textContent = cmd + '.';
      detail.appendChild(strong);
      detail.appendChild(document.createTextNode(' ' + (copy[cmd] || '')));
    }
    buttons.forEach(function (b, i) {
      b.addEventListener('click', function () { show(b); });
      b.addEventListener('mouseenter', function () {
        if (window.matchMedia('(hover:hover)').matches) show(b);
      });
      b.addEventListener('keydown', function (e) {
        var n = null;
        if (e.key === 'ArrowRight' || e.key === 'ArrowDown') n = buttons[(i + 1) % buttons.length];
        if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') n = buttons[(i - 1 + buttons.length) % buttons.length];
        if (n) { e.preventDefault(); n.focus(); show(n); }
      });
    });
    if (buttons[0]) show(buttons[0]);
  }

  /* ---------- investment illustration: read the drawn weight ---------- */
  function allocInspect() {
    var card = $('.alloc');
    if (!card) return;
    var rows = $$('.row', card);
    if (!rows.length) return;
    var note = document.createElement('p');
    note.className = 'alloc-note';
    note.setAttribute('aria-live', 'polite');
    var foot = $('.foot', card);
    if (foot) card.insertBefore(note, foot); else card.appendChild(note);
    function weight(row) {
      var fill = $('.fill', row);
      return fill ? (fill.style.getPropertyValue('--w') || '').trim() : '';
    }
    function show(row) {
      rows.forEach(function (r) { r.classList.toggle('is-on', r === row); });
      if (!row) {
        note.textContent = 'Illustration only. Select a row to read the weight drawn on the track.';
        return;
      }
      var name = (row.querySelector('span') || {}).textContent || 'This row';
      note.textContent = name + ' is drawn at ' + weight(row) + ' of the track. This is an illustration, not a portfolio.';
    }
    rows.forEach(function (row) {
      var label = ((row.querySelector('span') || {}).textContent || 'Sector') + ', illustration only';
      row.tabIndex = 0;
      row.setAttribute('role', 'button');
      row.setAttribute('aria-label', label);
      row.addEventListener('pointerenter', function () {
        if (window.matchMedia('(hover:hover)').matches) show(row);
      });
      row.addEventListener('focus', function () { show(row); });
      row.addEventListener('click', function () { show(row); });
      row.addEventListener('keydown', function (e) {
        if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); show(row); }
      });
    });
    card.addEventListener('pointerleave', function (e) {
      if (!window.matchMedia('(hover:hover)').matches) return;
      if (e.relatedTarget && card.contains(e.relatedTarget)) return;
      show(null);
    });
    show(null);
  }

  function sameDoc(a) {
    if (!a.hash) return false;
    try {
      var u = new URL(a.getAttribute('href') || '', location.href);
      return u.pathname === location.pathname && !!document.getElementById(a.hash.slice(1));
    } catch (err) { return false; }
  }
  function markHere(selector) {
    var links = $$(selector).filter(sameDoc);
    if (links.length < 2 || !('IntersectionObserver' in window)) return;
    var map = {};
    links.forEach(function (a) { var id = a.hash.slice(1); if (!map[id]) map[id] = a; });
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        var a = map[en.target.id];
        if (!a || !en.isIntersecting) return;
        links.forEach(function (l) { l.classList.remove('is-here'); });
        a.classList.add('is-here');
      });
    }, { rootMargin: '-18% 0px -68% 0px', threshold: 0 });
    Object.keys(map).forEach(function (id) { io.observe(document.getElementById(id)); });
  }

  function guideSteps() {
    var items = $$('.steps-list > li');
    if (items.length < 2 || !('IntersectionObserver' in window)) return;
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) { en.target.classList.toggle('is-current', en.isIntersecting); });
    }, { rootMargin: '-20% 0px -58% 0px', threshold: 0 });
    items.forEach(function (li) { io.observe(li); });
  }

  applyConfig(); nav(); reveals(); showcase(); ragPipe(); speedRace(); speedCalc(); editions(); skillPick(); allocInspect(); walkthrough(); markHere('#nav-links a'); markHere('.toc a'); guideSteps();
})();
