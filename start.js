// The language is decided before the page is drawn; site.js does the rest.
(function (d) {
  var L = ['nn', 'en', 'de'], l = null, s = null;
  try { s = localStorage.getItem('lang'); } catch (e) {}
  try { l = new URLSearchParams(location.search).get('lang'); } catch (e) {}
  if (L.indexOf(l) < 0) l = L.indexOf(s) < 0 ? null : s;
  if (!l) {
    // Norwegian is the default; only German browsers switch automatically.
    var n = (navigator.languages && navigator.languages.length ? navigator.languages : [navigator.language || ''])
      .map(function (x) { return String(x).slice(0, 2).toLowerCase(); });
    var no = n.some(function (c) { return c === 'nb' || c === 'nn' || c === 'no'; });
    l = !no && n.indexOf('de') >= 0 ? 'de' : 'nn';
  }
  d.setAttribute('data-lang', l);
  if (l !== 'nn') {
    d.lang = l;
    d.classList.add('i18n-wait');
    setTimeout(function () { d.classList.remove('i18n-wait'); }, 2500);
  }
})(document.documentElement);
