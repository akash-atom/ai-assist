/*
 * @aw-webflow/ai-assist — interactions for the AI Assist page (Webflow).
 *
 * ES5 only (var, function, no arrows / template literals) so it can be served
 * straight from jsDelivr without a build step.
 *
 * Hooks: native Webflow elements are found by their `aiast-*` classes or
 * `data-aiast` attributes; HtmlEmbed widgets use `aiast-x-*` classes (see style.css).
 */
(function () {
  'use strict';

  var X = 'aiast-x-';
  var docEl = document.documentElement;
  docEl.className += ' aiast-js';

  function $(sel, root) { return (root || document).querySelector(sel); }
  function $$(sel, root) { return [].slice.call((root || document).querySelectorAll(sel)); }
  function toggleClass(el, cls, on) {
    if (on) { el.classList.add(cls); } else { el.classList.remove(cls); }
  }
  function clamp01(v) { return Math.max(0, Math.min(1, v)); }
  // replace an element's text with one <span class="cls"> per word (DOM nodes, never innerHTML)
  function wrapWords(el, cls) {
    var words = el.textContent.replace(/^\s+|\s+$/g, '').split(/\s+/);
    while (el.firstChild) { el.removeChild(el.firstChild); }
    words.forEach(function (w, i) {
      if (i) { el.appendChild(document.createTextNode(' ')); }
      var s = document.createElement('span'); s.className = cls; s.textContent = w; el.appendChild(s);
    });
    return $$('.' + cls, el);
  }

  var reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  function init() {
    var hero = $('[data-aiast="hero"]');
    if (!hero) { return; }
    initHero(hero);
    initDither();
    initShift();
    initSurfaces();
    initTiles();
    initCapsToggle();
    // 7 FAQ uses the site's "FAQ dropdown" component (native Webflow dropdown) — no script needed
  }

  /* ---------- 1 hero: intro, film, headline softens behind the film ---------- */
  function initHero(hero) {
    var copy = $('.aiast-hero-copy', hero);
    var video = $('[data-aiast="video"]', hero);
    var h1 = $('[data-aiast="hero-h1"] h1', hero) || $('h1', hero); // "website headings" component

    // wrap headline words so they can blur in one by one
    if (h1 && !$('.aiast-w', h1)) { wrapWords(h1, 'aiast-w'); }

    // intro waits for the font and the hero image (max 2s)
    var started = false;
    function go() { if (!started) { started = true; hero.classList.add('aiast-go'); } }
    var waits = [];
    var src = heroImageSrc();
    if (src && window.Promise) {
      waits.push(new Promise(function (r) { var im = new Image(); im.onload = im.onerror = r; im.src = src; }));
    }
    if (document.fonts && document.fonts.load) {
      waits.push(document.fonts.load('500 64px "Geist Variablefont"').catch(function () {}));
    }
    if (window.Promise && waits.length) {
      Promise.all(waits).then(function () { requestAnimationFrame(go); });
    }
    setTimeout(go, 2000);

    if (video) { initFilm(video); }

    // the film rises over the pinned headline, which softens behind it
    if (copy && video) {
      var onScroll = function () {
        var c = copy.getBoundingClientRect(), v = video.getBoundingClientRect();
        var o = clamp01((c.bottom - v.top) / (c.height * 0.9));
        copy.style.filter = o > 0 ? 'blur(' + (o * 10).toFixed(2) + 'px)' : '';
        copy.style.opacity = String(1 - o * 0.55);
      };
      window.addEventListener('scroll', onScroll, { passive: true });
      window.addEventListener('resize', onScroll);
      onScroll();
    }
  }

  // plays muted on its own once on screen; the play button only matters if autoplay is blocked
  function initFilm(box) {
    var v = $('video', box), pl = $('[data-aiast="vplay"]', box), snd = $('[data-aiast="vsound"]', box);
    if (!v) { return; }
    function play() { var pr = v.play(); if (pr && pr.catch) { pr.catch(function () {}); } }
    v.addEventListener('playing', function () { box.classList.add(X + 'playing'); });
    v.addEventListener('pause', function () { box.classList.remove(X + 'playing'); });
    if (pl) { pl.addEventListener('click', play); }
    if (snd) {
      snd.addEventListener('click', function () {
        v.muted = !v.muted;
        snd.textContent = v.muted ? 'Sound off' : 'Sound on';
        snd.setAttribute('aria-pressed', v.muted ? 'false' : 'true');
        snd.setAttribute('aria-label', v.muted ? 'Turn sound on' : 'Turn sound off');
        if (v.paused) { play(); }
      });
    }
    if (!reduce && 'IntersectionObserver' in window) {
      new IntersectionObserver(function (e) {
        if (e[0].isIntersecting) { play(); } else { v.pause(); }
      }, { threshold: 0.25 }).observe(box);
    }
  }

  function heroImageSrc() {
    var m = $('.' + X + 'hero-media');
    if (!m) { return ''; }
    var bg = getComputedStyle(m).backgroundImage || '';
    var match = bg.match(/url\(["']?(.*?)["']?\)/);
    return match ? match[1] : '';
  }

  /* ---------- dither (8x8 Bayer, wave front) shared by hero and final CTA ---------- */
  var FS = [
    'precision highp float;',
    'uniform sampler2D img;uniform vec2 res;uniform vec2 imgSize;uniform float px;uniform float t;uniform float front;uniform float soft;uniform float bot;uniform float flip;uniform float topAnchor;',
    'float b2(vec2 a){a=floor(a);return fract(a.x/2.+a.y*a.y*.75);}',
    'float b4(vec2 a){return b2(.5*a)*.25+b2(a);}',
    'float b8(vec2 a){return b4(.5*a)*.25+b2(a);}',
    'void main(){',
    ' vec2 frag=vec2(gl_FragCoord.x,res.y-gl_FragCoord.y);vec2 cell=floor(frag/px);vec2 c=(cell+.5)*px/res;',
    ' float cy=flip>.5?1.-c.y:c.y;',
    ' float w=.055*sin(c.x*5.2+t*1.1)+.035*sin(c.x*11.-t*1.6+1.7)+.02*sin(c.x*2.3-t*.7);',
    ' float d=clamp((front-(cy+w))/soft+.5,0.,1.);d=d*d*(3.-2.*d);',
    ' d*=smoothstep(1.,1.-bot,cy+w*.3);',
    ' bool on=d>b8(cell)+.0001;',
    ' vec2 uv=frag/res;float sR=res.x/res.y,sI=imgSize.x/imgSize.y;vec2 s=sR>sI?vec2(1.,sI/sR):vec2(sR/sI,1.);',
    ' vec2 tuv=vec2((uv.x-.5)*s.x+.5,topAnchor>.5?uv.y*s.y:(uv.y-.5)*s.y+.5);',
    ' gl_FragColor=vec4(on?texture2D(img,tuv).rgb:vec3(1.),1.);}'
  ].join('\n');

  function dither(cv, sec, src, o) {
    var gl = cv.getContext('webgl', { antialias: false });
    if (!gl) { cv.parentNode.removeChild(cv); return; }
    function sh(type, s) { var x = gl.createShader(type); gl.shaderSource(x, s); gl.compileShader(x); return x; }
    var pr = gl.createProgram();
    gl.attachShader(pr, sh(gl.VERTEX_SHADER, 'attribute vec2 p;void main(){gl_Position=vec4(p,0.,1.);}'));
    gl.attachShader(pr, sh(gl.FRAGMENT_SHADER, FS));
    gl.linkProgram(pr); gl.useProgram(pr);
    var b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
    var l = gl.getAttribLocation(pr, 'p'); gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, 2, gl.FLOAT, false, 0, 0);
    var U = {};
    ['img', 'res', 'imgSize', 'px', 't', 'front', 'soft', 'bot', 'flip', 'topAnchor'].forEach(function (n) { U[n] = gl.getUniformLocation(pr, n); });
    var ready = false, iw = 1, ih = 1, dpr = 1, t0 = performance.now(), raf = 0, vis = false;
    var im = new Image();
    im.crossOrigin = 'anonymous'; // Webflow CDN sends Access-Control-Allow-Origin: *
    im.onload = function () {
      var tx = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, tx);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      try { gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, im); } catch (err) { cv.style.display = 'none'; return; }
      iw = im.naturalWidth; ih = im.naturalHeight; ready = true; size(); kick();
    };
    im.src = src;
    function size() {
      dpr = window.devicePixelRatio || 1;
      cv.width = Math.round(sec.clientWidth * dpr); cv.height = Math.round(sec.clientHeight * dpr);
      gl.viewport(0, 0, cv.width, cv.height);
    }
    function frame() {
      raf = 0; if (!ready) { return; }
      var vh = window.innerHeight, H = sec.clientHeight, r = sec.getBoundingClientRect(); var st = o.state(r, vh, H);
      gl.uniform2f(U.res, cv.width, cv.height); gl.uniform2f(U.imgSize, iw, ih); gl.uniform1f(U.px, Math.max(1, Math.round(3 * dpr)));
      gl.uniform1f(U.t, (reduce || o.still) ? 0 : (performance.now() - t0) / 1000 * 0.6);
      gl.uniform1f(U.front, st.front); gl.uniform1f(U.soft, st.soft); gl.uniform1f(U.bot, st.bot);
      gl.uniform1f(U.flip, o.flip ? 1 : 0); gl.uniform1f(U.topAnchor, o.flip ? 0 : 1);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      if (vis && !reduce && !o.still) { raf = requestAnimationFrame(frame); }
    }
    function kick() { if (!raf) { raf = requestAnimationFrame(frame); } }
    if ('IntersectionObserver' in window) {
      new IntersectionObserver(function (e) { vis = e[0].isIntersecting; if (vis) { kick(); } }).observe(sec);
    } else { vis = true; }
    window.addEventListener('scroll', kick, { passive: true });
    window.addEventListener('resize', function () { size(); kick(); });
  }

  function initDither() {
    var src = heroImageSrc();
    if (!src) { return; }
    var heroMedia = $('.' + X + 'hero-media'), heroCv = $('[data-aiast="gl-hero"]');
    // hero: band sits on the bottom edge, rises once the bottom of the hero is on screen
    if (heroMedia && heroCv) {
      dither(heroCv, heroMedia, src, { flip: false, state: function (r, vh, H) {
        // phones: the whole hero fits on screen, so a rising band would sit on the copy.
        // keep a slimmer band waving on the bottom edge instead
        if (window.innerWidth < 768) {
          var s = Math.min(0.26 * vh, 0.28 * H) / H;
          return { soft: s, bot: Math.min(0.2 * vh, 0.18 * H) / H, front: 1 - s * 0.3 };
        }
        var soft = 0.26 * vh / H, bot = 0.2 * vh / H; var p = clamp01((vh - r.bottom - vh * 0.04) / vh);
        return { soft: soft, bot: bot, front: (1 - soft * 0.3) - p * 0.84 * vh / H };
      } });
    }
    // final CTA: same dither, flipped and static; the image builds up from the white
    var ctaMedia = $('.' + X + 'cta-media'), ctaCv = $('[data-aiast="gl-cta"]');
    if (ctaMedia && ctaCv) {
      dither(ctaCv, ctaMedia, src, { flip: true, still: true, state: function (r, vh, H) {
        var soft = 150 / H, bot = 120 / H;
        return { soft: soft, bot: bot, front: (1 - soft * 0.3) };
      } });
    }
  }

  /* ---------- 2 the shift: words light up as you read ---------- */
  function initShift() {
    var p = $('[data-aiast="shift"]');
    if (!p) { return; }
    var els = wrapWords(p, 'aiast-wd');
    if (reduce) { els.forEach(function (w) { w.classList.add('aiast-lit'); }); return; }
    function upd() {
      var r = p.getBoundingClientRect(), vh = window.innerHeight;
      var k = clamp01((vh * 0.85 - r.top) / (r.height + vh * 0.35));
      var n = Math.round(k * els.length);
      els.forEach(function (w, i) { toggleClass(w, 'aiast-lit', i < n); });
    }
    window.addEventListener('scroll', upd, { passive: true });
    upd();
  }

  /* ---------- 3 sticky animated screenshot that follows the feature row nearest the middle of the screen ----------
     For each row: the page shows full width, pulls its content left ("narrow"), then Service Assist slides in
     and answers about that page. Rows and dots are native ("aiast-on" combo classes styled in Webflow);
     the page layers and chats are HtmlEmbed markup (aiast-x-*) inside .aiast-shot-in, a fixed 676x633 layer. */
  function initSurfaces() {
    var pts = $$('.aiast-pt');
    var stage = $('[data-aiast="stage"]');
    if (!pts.length || !stage) { return; }
    var shot = $('.aiast-shot', stage), inner = $('.aiast-shot-in', stage);
    var pgs = $$('.' + X + 'xpg', stage), chats = $$('.' + X + 'chat', stage), dots = $$('.aiast-dot', stage);
    var ON = X + 'on', CLOSED = 'aiast-closed';
    var cur = -1, started = false, timers = [];
    // which screen (page layer + chat, in markup order) each row shows: data-aiast-screen on the row, else its position.
    // Rows can be reordered in Webflow without touching the embeds.
    var scr = pts.map(function (p, k) {
      var v = parseInt(p.getAttribute('data-aiast-screen'), 10);
      return isNaN(v) ? k : v;
    });
    // each chat's own classes from the markup (e.g. aiast-x-live4), kept when its state classes are reset
    var base = chats.map(function (c) {
      return c.className.replace(/\baiast-x-(on|talk|done|press|added)\b/g, '').replace(/\s+/g, ' ').trim();
    });
    function state(k, s) { chats[k].className = base[k] + (s ? ' ' + s : ''); }

    function fit() { if (shot && inner) { inner.style.transform = 'scale(' + (shot.clientWidth / 676) + ')'; } }
    fit();
    window.addEventListener('resize', fit);

    function later(fn, ms) { timers.push(setTimeout(fn, ms)); }
    function clear() { timers.forEach(clearTimeout); timers = []; }
    function copy(i) {
      pts.forEach(function (p, k) { toggleClass(p, 'aiast-on', k === i); });
      dots.forEach(function (d, k) { toggleClass(d, 'aiast-on', k === i); });
    }
    // show page i at full width, chats tucked away
    function page(i) {
      pgs.forEach(function (p, k) { toggleClass(p, ON, k === i); });
      var p = pgs[i];
      if (p) {
        p.classList.add(X + 'nt'); p.classList.remove(X + 'narrow'); p.classList.remove(X + 'sin');
        void p.offsetWidth; p.classList.remove(X + 'nt');
      }
      chats.forEach(function (c, k) { state(k, k === i ? ON : ''); });
    }
    function narrow(i) { if (pgs[i]) { pgs[i].classList.add(X + 'narrow'); } }
    // screens (markup order: queue, incident, workflows, dashboard) whose highlighted card / widget swaps in once the answer lands
    var SIN = { 0: 3500, 2: 4250, 3: 7900 };
    // dashboard screen: "Add to Weekly review" gets pressed, then shows as added
    var PRESS = { 3: 7400 };
    function open(i) {
      stage.classList.remove(CLOSED);
      if (chats[i]) { state(i, ON + ' ' + X + 'talk'); }
      if (PRESS[i] && chats[i]) {
        later(function () { chats[i].classList.add(X + 'press'); }, PRESS[i]);
        later(function () { chats[i].classList.remove(X + 'press'); chats[i].classList.add(X + 'added'); }, PRESS[i] + 250);
      }
      if (SIN[i] && pgs[i]) { later(function () { pgs[i].classList.add(X + 'sin'); }, SIN[i]); }
    }
    function run(i, first) {
      clear();
      if (reduce) {
        page(i); narrow(i); stage.classList.remove(CLOSED);
        if (chats[i]) { state(i, ON + ' ' + X + 'done' + (PRESS[i] ? ' ' + X + 'added' : '')); }
        if (SIN[i] && pgs[i]) { pgs[i].classList.add(X + 'sin'); }
        return;
      }
      stage.classList.add(CLOSED);
      var t = first ? 0 : 420;
      later(function () { page(i); }, t);
      later(function () { narrow(i); }, t + 1000);
      later(function () { open(i); }, t + 1450);
    }
    function set(i) {
      if (i === cur) { return; }
      cur = i; copy(i);
      if (started) { run(scr[i], false); } else { page(scr[i]); }
    }
    function upd() {
      if (!stage.offsetParent) { return; } // stage hidden on tablet / mobile
      var mid = window.innerHeight / 2, best = 0, bd = 1e9;
      pts.forEach(function (p, k) {
        var r = p.getBoundingClientRect(); var d = Math.abs(r.top + r.height / 2 - mid);
        if (d < bd) { bd = d; best = k; }
      });
      set(best);
    }
    set(0);
    if ('IntersectionObserver' in window) {
      if (!reduce) { stage.classList.add('aiast-wait'); }
      new IntersectionObserver(function (e) {
        if (e[0].isIntersecting) {
          // first view: let the screenshot rise in before the page starts reflowing
          var first = stage.classList.contains('aiast-wait');
          stage.classList.remove('aiast-wait'); started = true; fit();
          if (first) { later(function () { run(scr[cur], true); }, 650); } else { run(scr[cur], true); }
        }
        else { started = false; clear(); stage.classList.add(CLOSED); }
      }, { threshold: 0.5 }).observe(stage);
    } else { started = true; run(scr[cur], true); }
    window.addEventListener('scroll', upd, { passive: true });
    upd();
    initComposer(chats);
  }

  // suggestion pills fill the composer; typing works, sending is off in this preview
  function initComposer(chats) {
    chats.forEach(function (c) {
      var inp = $('.' + X + 'cin', c), ui = $('.' + X + 'ui', c), send = $('.' + X + 'csend', c);
      if (!inp || !ui) { return; }
      function live() { toggleClass(ui, X + 'live', document.activeElement === inp || inp.value.length > 0); }
      function nope() {
        if (!send) { return; }
        send.classList.remove(X + 'nope'); void send.offsetWidth; send.classList.add(X + 'nope');
      }
      inp.addEventListener('focus', live); inp.addEventListener('blur', live); inp.addEventListener('input', live);
      $$('.' + X + 'pillbtn', c).forEach(function (b) {
        b.addEventListener('click', function () {
          inp.value = b.getAttribute('data-t') || ''; inp.focus();
          var n = inp.value.length; inp.setSelectionRange(n, n);
        });
      });
      inp.addEventListener('keydown', function (e) { if (e.key === 'Enter') { e.preventDefault(); nope(); } });
      if (send) { send.addEventListener('click', function () { nope(); inp.focus(); }); }
    });
  }

  /* ---------- 4 tiny loops only while each graphic is on screen ---------- */
  function initTiles() {
    var tiles = $$('[data-aiast="tile"]');
    if (!tiles.length || !('IntersectionObserver' in window)) { return; }
    var io = new IntersectionObserver(function (es) {
      es.forEach(function (e) { toggleClass(e.target, X + 'mm', e.isIntersecting); });
    }, { threshold: 0.4 });
    tiles.forEach(function (t) { io.observe(t); });
  }

  // Webflow renders <button>s from the design as links without href; make them behave like buttons
  function asButton(el, onPress) {
    el.setAttribute('role', 'button');
    if (!el.hasAttribute('tabindex')) { el.setAttribute('tabindex', '0'); }
    el.addEventListener('click', function (e) { e.preventDefault(); onPress(); });
    el.addEventListener('keydown', function (e) {
      if (e.key === 'Enter' || e.key === ' ' || e.key === 'Spacebar') { e.preventDefault(); onPress(); }
    });
  }

  /* ---------- 3.5 "See what each one covers" ---------- */
  function initCapsToggle() {
    var tg = $('[data-aiast="caps-toggle"]'), all = $('[data-aiast="caps"]');
    if (!tg || !all) { return; }
    var label = $('.aiast-toggle-label', tg);
    tg.setAttribute('aria-expanded', 'false');
    if (!all.id) { all.id = 'aiast-caps'; }
    tg.setAttribute('aria-controls', all.id);
    asButton(tg, function () {
      var open = tg.getAttribute('aria-expanded') === 'true';
      tg.setAttribute('aria-expanded', open ? 'false' : 'true');
      toggleClass(all, 'aiast-open', !open);
      if (label) { label.textContent = open ? 'See what each one covers' : 'Hide details'; }
    });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
