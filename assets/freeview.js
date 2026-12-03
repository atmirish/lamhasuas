/* Lámha Suas: show the current free games (set on the admin page) on the home, school plans and teacher pages.
   Needs /assets/freecat.js (window.LSCAT). The pages already show the default free games if this can't load. */
(function(){
  var CAT = window.LSCAT; if (!CAT) return;
  var esc = function(s){ return String(s).replace(/[&<>"]/g, function(c){ return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]; }); };
  var T = function(s){ return s; };   // Irish mode translates new text by itself
  var GA = function(){ try { return window.LSLANG && LSLANG.get && LSLANG.get() === 'ga'; } catch(e){ return false; } };
  fetch('/api/status', { cache: 'no-store' }).then(function(r){ return r.ok ? r.json() : {}; }).then(function(j){
    var free = j && j.free; if (!free) return;
    var app = {}; CAT.apps.forEach(function(a){ app[a.path] = a; });
    var titles = function(path){ var a = app[path]; if (!a) return [];
      return (free[path] || []).map(function(k){ var g = a.games.filter(function(x){ return x[0] === k; })[0]; return g ? g[1] : k; }); };
    // school plans page: "The free games"
    var fl = document.getElementById('freelist');
    if (fl) fl.innerHTML = CAT.apps.map(function(a){ var t = titles(a.path);
      return '<div><b>' + a.icon + ' ' + esc(a.name) + '</b>' + (t.length ? esc(t.join(', ')) : '<i>None just now</i>') + '</div>'; }).join('');
    // school plans page: total number of free games
    var total = 0; CAT.apps.forEach(function(a){ total += (free[a.path] || []).length; });
    Array.prototype.forEach.call(document.querySelectorAll('.fcount'), function(e){ e.textContent = total; });
    // home page: "N free games · 🔒 M more"
    Array.prototype.forEach.call(document.querySelectorAll('.planline[data-paths]'), function(p){
      var n = +p.dataset.n, f = 0; p.dataset.paths.split(',').forEach(function(x){ f += (free[x] || []).length; });
      var a = p.querySelector('.pfn'), b = p.querySelector('.pmn'); if (a) a.textContent = f; if (b) b.textContent = Math.max(0, n - f);
    });
    // teacher guide: the green "Free" tags in the curriculum tables
    var SEC = { '/english/':'english', '/gaeilge/':'gaeilge', '/maths/':'maths', '/geography/ireland/':'geo', '/geography/europe/':'geo', '/history/ireland/':'history', '/history/rome/':'history', '/science/':'science' };
    if (!GA() && document.getElementById('english') && document.querySelector('.freetag')) {
      Array.prototype.forEach.call(document.querySelectorAll('.freetag'), function(t){ t.remove(); });
      CAT.apps.forEach(function(a){
        var sec = document.getElementById(SEC[a.path]); if (!sec) return;
        titles(a.path).forEach(function(ti){
          var cells = sec.querySelectorAll('td');
          for (var i = 0; i < cells.length; i++) {
            var first = cells[i].firstChild, txt = first && first.nodeType === 3 ? first.textContent.trim() : '';
            if (txt === ti) { var s = document.createElement('span'); s.className = 'freetag'; s.textContent = T('Free');
              first.parentNode.insertBefore(document.createTextNode(' '), first.nextSibling); first.parentNode.insertBefore(s, first.nextSibling.nextSibling); break; }
          }
        });
      });
    }
  }).catch(function(){});
})();
