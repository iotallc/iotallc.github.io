/* IOTA site: Opening Chevron hero.
   Copy is visible on first paint. The machined silver gate starts closed, a bevel
   light travels the ridge, then the wings pivot open to frame IOTA Mobile and
   Bit Keep. Reduced motion shows the open gate as a still frame. No libraries. */
(function () {
  'use strict';
  var hero = document.querySelector('[data-chevron-hero]');
  if (!hero) return;

  var stage = hero.querySelector('[data-chevron-stage]');
  var cv = hero.querySelector('#chevron-light');
  var reduceMq = window.matchMedia ? window.matchMedia('(prefers-reduced-motion: reduce)') : { matches: false };
  var OPEN_AT = 0.72;
  var END = 1.55;

  function openGate() {
    hero.classList.add('is-ready', 'is-open');
  }

  if (!stage) { openGate(); return; }

  var ctx = cv && cv.getContext ? cv.getContext('2d') : null;
  var W = 0, H = 0, dpr = 1;
  var t = 0, last = 0, raf = 0, inView = true;
  var ptr = { x: 0.5, y: 0.5, on: false };

  function layout() {
    if (!cv || !ctx) return;
    var r = stage.getBoundingClientRect();
    W = Math.max(1, r.width);
    H = Math.max(1, r.height);
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    cv.width = Math.round(W * dpr);
    cv.height = Math.round(H * dpr);
  }

  function ridge() {
    return {
      peakX: W * 0.5,
      peakY: H * 0.054,
      leftX: W * 0.184,
      rightX: W * 0.816,
      baseY: H * 0.916
    };
  }

  function drawBevel(time, still) {
    if (!ctx) return;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, W, H);
    var g = ridge();
    var open = still ? 1 : Math.max(0, Math.min(1, (time - OPEN_AT) / 0.7));
    var sweep = still ? 1 : Math.max(0, Math.min(1, time / OPEN_AT));
    var tilt = ptr.on && !still ? (ptr.x - 0.5) * 10 : 0;

    function edge(x0, y0, x1, y1, travel) {
      ctx.beginPath();
      ctx.moveTo(x0, y0);
      ctx.lineTo(x1, y1);
      ctx.strokeStyle = 'rgba(214,216,222,0.28)';
      ctx.lineWidth = 1.1;
      ctx.stroke();

      var hx = x0 + (x1 - x0) * travel;
      var hy = y0 + (y1 - y0) * travel;
      var band = ctx.createLinearGradient(hx - 28, hy - 28, hx + 28, hy + 28);
      band.addColorStop(0, 'rgba(255,255,255,0)');
      band.addColorStop(0.5, 'rgba(247,247,248,0.92)');
      band.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.beginPath();
      ctx.moveTo(x0, y0);
      ctx.lineTo(x1, y1);
      ctx.strokeStyle = band;
      ctx.lineWidth = 2.2;
      ctx.stroke();
    }

    var leftTravel = still ? 0.62 : (sweep * 0.92);
    var rightTravel = still ? 0.38 : Math.max(0, sweep * 0.92 - 0.08);
    var fade = 1 - open;
    ctx.globalAlpha = fade;
    edge(g.leftX + tilt, g.baseY, g.peakX + tilt * 0.2, g.peakY, leftTravel);
    edge(g.peakX + tilt * 0.2, g.peakY, g.rightX + tilt, g.baseY, rightTravel);

    // Inner bevel, slightly inset, so the plates read as machined metal.
    ctx.globalAlpha = fade * 0.7;
    edge(g.leftX + W * 0.045, g.baseY - 2, g.peakX - W * 0.018, g.peakY + H * 0.07, leftTravel);
    edge(g.peakX + W * 0.018, g.peakY + H * 0.07, g.rightX - W * 0.045, g.baseY - 2, rightTravel);
    ctx.globalAlpha = 1;

    if (!still && time > END && open < 1) {
      var idle = ((time - END) % 5.4) / 5.4;
      ctx.globalAlpha = 0.35;
      edge(g.leftX, g.baseY, g.peakX, g.peakY, idle);
      edge(g.peakX, g.peakY, g.rightX, g.baseY, (idle + 0.18) % 1);
      ctx.globalAlpha = 1;
    }
  }

  function running() { return inView && !document.hidden && !reduceMq.matches; }

  function frame(now) {
    raf = 0;
    if (!running()) return;
    var dt = last ? Math.min((now - last) / 1000, 0.05) : 0;
    last = now;
    t += dt;
    if (t >= OPEN_AT) hero.classList.add('is-open');
    drawBevel(t, false);
    raf = requestAnimationFrame(frame);
  }

  function drawStill() {
    t = Math.max(t, END);
    openGate();
    drawBevel(END, true);
  }

  function kick() {
    if (reduceMq.matches) { drawStill(); return; }
    if (running() && !raf) { last = 0; raf = requestAnimationFrame(frame); }
  }

  function start() {
    hero.classList.add('is-ready');
    if (reduceMq.matches) {
      layout();
      drawStill();
    } else {
      layout();
      drawBevel(0, false);
      kick();
    }

    if ('IntersectionObserver' in window) {
      new IntersectionObserver(function (en) {
        inView = en[0].isIntersecting;
        kick();
      }, { threshold: 0 }).observe(hero);
    }
    document.addEventListener('visibilitychange', kick);
    if (reduceMq.addEventListener) reduceMq.addEventListener('change', kick);

    var rt = 0;
    window.addEventListener('resize', function () {
      clearTimeout(rt);
      rt = setTimeout(function () {
        layout();
        if (reduceMq.matches || !running()) drawBevel(Math.max(t, END), reduceMq.matches);
      }, 150);
    });

    hero.addEventListener('pointermove', function (e) {
      var r = stage.getBoundingClientRect();
      ptr.x = (e.clientX - r.left) / Math.max(1, r.width);
      ptr.y = (e.clientY - r.top) / Math.max(1, r.height);
      ptr.on = true;
      if (!reduceMq.matches) {
        stage.style.setProperty('--tilt-x', ((ptr.y - 0.5) * -4).toFixed(2) + 'deg');
        stage.style.setProperty('--tilt-y', ((ptr.x - 0.5) * 6).toFixed(2) + 'deg');
      }
    }, { passive: true });
    hero.addEventListener('pointerleave', function () {
      ptr.on = false;
      stage.style.setProperty('--tilt-x', '0deg');
      stage.style.setProperty('--tilt-y', '0deg');
    });
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start);
  else start();
})();
