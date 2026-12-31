(function () {
  var scriptSrc = document.currentScript && document.currentScript.src;
  var root = document.documentElement;
  var media = window.matchMedia('(prefers-color-scheme: dark)');
  function current() {
    var t = root.getAttribute('data-theme');
    if (t === 'light' || t === 'dark') return t;
    return media.matches ? 'dark' : 'light';
  }
  function label() {
    var b = document.querySelector('[data-theme-toggle]');
    if (b) b.setAttribute('aria-label', current() === 'dark' ? 'Switch to light theme' : 'Switch to dark theme');
  }
  var toggle = document.querySelector('[data-theme-toggle]');
  if (toggle) {
    toggle.addEventListener('click', function () {
      var next = current() === 'dark' ? 'light' : 'dark';
      root.setAttribute('data-theme', next);
      try { localStorage.setItem('eg-theme', next); } catch (e) {}
      label();
    });
  }
  media.addEventListener('change', label);
  label();
  var toast = document.querySelector('[data-toast]');
  var timer;
  function say(msg) {
    if (!toast) return;
    toast.textContent = msg;
    toast.classList.add('show');
    clearTimeout(timer);
    timer = setTimeout(function () { toast.classList.remove('show'); }, 1800);
  }
  function copyText(text, msg) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(function () { say(msg); }, function () { say('Copy failed, select and copy by hand'); });
    } else {
      say('Copy is not available here');
    }
  }
  document.addEventListener('click', function (e) {
    var c = e.target.closest('[data-copy]');
    if (c) { copyText(c.getAttribute('data-copy'), 'Copied ' + c.getAttribute('data-copy')); }
  });
  var grid = document.querySelector('[data-icons]');
  if (!grid) return;
  var data = null;
  function load() {
    if (data) return Promise.resolve(data);
    return fetch(new URL('../icons/icons.json', scriptSrc || location.href)).then(function (r) { return r.json(); }).then(function (j) {
      data = {};
      j.icons.forEach(function (i) { data[i.name] = i; });
      return data;
    });
  }
  grid.addEventListener('click', function (e) {
    var b = e.target.closest('button[data-name]');
    if (!b) return;
    var name = b.getAttribute('data-name');
    var size = grid.getAttribute('data-size');
    load().then(function (d) {
      var i = d[name];
      var svg = size === '16' && i.svg16 ? i.svg16 : i.svg;
      copyText(svg, 'Copied ' + name + ' (' + size + ' px SVG)');
    });
  });
  var q = document.querySelector('[data-icon-search]');
  var count = document.querySelector('[data-icon-count]');
  function filter() {
    var term = (q.value || '').trim().toLowerCase();
    var shown = 0;
    grid.querySelectorAll('button[data-name]').forEach(function (b) {
      var hit = !term || b.getAttribute('data-name').indexOf(term) !== -1 || b.getAttribute('data-cat').toLowerCase().indexOf(term) !== -1;
      b.hidden = !hit;
      if (hit && !(grid.getAttribute('data-size') === '16' && b.classList.contains('no16'))) shown++;
    });
    grid.querySelectorAll('.cat-h').forEach(function (h) {
      var any = grid.querySelector('button[data-cat="' + h.getAttribute('data-cat') + '"]:not([hidden])');
      h.hidden = !any || (grid.getAttribute('data-size') === '16' && !grid.querySelector('button[data-cat="' + h.getAttribute('data-cat') + '"]:not([hidden]):not(.no16)'));
    });
    if (count) count.textContent = shown + ' icons';
  }
  if (q) q.addEventListener('input', filter);
  document.querySelectorAll('[data-size-btn]').forEach(function (btn) {
    btn.addEventListener('click', function () {
      grid.setAttribute('data-size', btn.getAttribute('data-size-btn'));
      document.querySelectorAll('[data-size-btn]').forEach(function (o) { o.setAttribute('aria-pressed', String(o === btn)); });
      filter();
    });
  });
  filter();
})();
