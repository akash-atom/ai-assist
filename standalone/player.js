(function () {
  var X = 'aiast-x-';
  var reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  // timing (ms) from the AI Assist page: page reflows, chat opens, answer card swaps in, then hold and replay
  var NARROW = 1000, OPEN = 1450, SIN = 4250, LOOP = 14500;
  function init(stage) {
    if (stage.getAttribute('data-ready')) { return; }
    stage.setAttribute('data-ready', '1');
    var shot = stage.querySelector('.aiast-shot'), inner = stage.querySelector('.aiast-shot-in');
    var pg = stage.querySelector('.' + X + 'xpg'), chat = stage.querySelector('.' + X + 'chat');
    var base = chat.className, timers = [], first = true;
    // table rows 2-15 of the page behind the chat: [line 1 width, narrow width, line 2 width, narrow width]
    var ROWS = /*ROWS*/[];
    function f(v) { return String(Math.round(v * 10) / 10); }
    function i(s) { return '<i style="' + s + '"></i>'; }
    var h = '';
    ROWS.forEach(function (w, k) {
      var y = 35 * (k + 1), b = f(80.5 + y), t = f(83.3 + y);
      h += i('--wl:13px;--wt:' + f(99.5 + y) + 'px;--ww:546px;--wh:1px;--nw:198.6px;background:#E6EDF3;') +
        i('--wl:13.5px;--wt:' + b + 'px;--ww:10px;--wh:10px;background:#E3EAF0;border-radius:3px;') +
        i('--wl:29.5px;--wt:' + f(79.2 + y) + 'px;--ww:' + w[0] + 'px;--wh:4.5px;--nw:' + w[1] + 'px;background:#DDE4EC;border-radius:2.2px;') +
        i('--wl:29.5px;--wt:' + f(87.2 + y) + 'px;--ww:' + w[2] + 'px;--wh:4.5px;--nw:' + w[3] + 'px;background:#E4EBF1;border-radius:2.2px;') +
        i('--wl:279px;--wt:' + b + 'px;--ww:54px;--wh:10px;--nl:178px;--nw:34px;background:#E5ECF2;border-radius:4px;') +
        i('--wl:345px;--wt:' + b + 'px;--ww:46px;--wh:10px;--no:0;--nl:323px;background:#EBE3DE;border-radius:4px;') +
        i('--wl:409px;--wt:' + f(79.5 + y) + 'px;--ww:12px;--wh:12px;--no:0;--nl:387px;background:#E8DCCB;border-radius:6px;') +
        i('--wl:435px;--wt:' + t + 'px;--ww:44px;--wh:4.5px;--no:0;--nl:413px;background:#E4EBF1;border-radius:2.2px;') +
        i('--wl:499px;--wt:' + t + 'px;--ww:40px;--wh:4.5px;--no:0;--nl:477px;background:#E4EBF1;border-radius:2.2px;');
    });
    pg.querySelector('.' + X + 'xser').insertAdjacentHTML('beforebegin', h);
    function fit() { inner.style.transform = 'scale(' + (shot.clientWidth / 676) + ')'; }
    fit();
    if (window.ResizeObserver) { new ResizeObserver(fit).observe(shot); } else { window.addEventListener('resize', fit); }
    function later(fn, ms) { timers.push(setTimeout(fn, ms)); }
    function clear() { timers.forEach(clearTimeout); timers = []; }
    function state(s) { chat.className = base + (s ? ' ' + s : ''); }
    function reset() {
      pg.classList.add(X + 'nt'); pg.classList.remove(X + 'narrow'); pg.classList.remove(X + 'sin');
      void pg.offsetWidth; pg.classList.remove(X + 'nt');
      state(X + 'on');
    }
    function run() {
      clear();
      if (reduce) {
        pg.classList.add(X + 'narrow'); pg.classList.add(X + 'sin');
        stage.classList.remove('aiast-closed'); state(X + 'on ' + X + 'done');
        return;
      }
      stage.classList.add('aiast-closed');
      var t = first ? 0 : 420;
      first = false;
      later(reset, t);
      later(function () { pg.classList.add(X + 'narrow'); }, t + NARROW);
      later(function () { stage.classList.remove('aiast-closed'); state(X + 'on ' + X + 'talk'); }, t + OPEN);
      later(function () { pg.classList.add(X + 'sin'); }, t + OPEN + SIN);
      later(run, t + LOOP);
    }
    // composer: typing works, sending is off in this preview
    var inp = chat.querySelector('.' + X + 'cin'), ui = chat.querySelector('.' + X + 'ui'), send = chat.querySelector('.' + X + 'csend');
    if (inp && ui) {
      var live = function () { ui.classList.toggle(X + 'live', document.activeElement === inp || inp.value.length > 0); };
      var nope = function () { if (send) { send.classList.remove(X + 'nope'); void send.offsetWidth; send.classList.add(X + 'nope'); } };
      inp.addEventListener('focus', live); inp.addEventListener('blur', live); inp.addEventListener('input', live);
      inp.addEventListener('keydown', function (e) { if (e.key === 'Enter') { e.preventDefault(); nope(); } });
      if (send) { send.addEventListener('click', function () { nope(); inp.focus(); }); }
    }
    if ('IntersectionObserver' in window) {
      if (!reduce) { stage.classList.add('aiast-wait'); }
      new IntersectionObserver(function (e) {
        if (e[0].isIntersecting) {
          var w = stage.classList.contains('aiast-wait');
          stage.classList.remove('aiast-wait'); fit();
          if (w) { first = true; clear(); later(run, 650); } else { first = true; run(); }
        } else { clear(); stage.classList.add('aiast-closed'); }
      }, { threshold: 0.4 }).observe(stage);
    } else { run(); }
  }
  function boot() {
    var s = document.querySelectorAll('[data-aiast="wf-stage"]');
    for (var i = 0; i < s.length; i++) { init(s[i]); }
  }
  if (document.readyState === 'loading') { document.addEventListener('DOMContentLoaded', boot); } else { boot(); }
})();
