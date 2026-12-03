/* Lámha Suas: free games and the school plan.
   Some games in each app are free (two by default; set on the admin page). Every other game opens in Learn as a preview;
   Play needs a class code. Cloudflare checks the class code (/api/status). */
(function(){
  var FREE = {
    '/english/':           ['read','spell'],
    '/science/':           ['magnets','floatsink'],
    '/gaeilge/':           ['focail','uimhreacha'],
    '/maths/':             ['tables','clock'],
    '/geography/ireland/': ['find','hunt'],
    '/geography/europe/':  ['finder','flags'],
    '/history/ireland/':   ['legends','thennow'],
    '/history/rome/':      ['life','army']
  };
  var path = location.pathname.replace(/index\.html$/,'');
  var free = FREE[path];
  if (!free || typeof window.openGame !== 'function') return;

  var LS = window.LSPLAN = { free: free, unlocked: false, cur: null };
  var ready = fetch('/api/status', { cache: 'no-store', credentials: 'same-origin' })
    .then(function(r){ return r.ok ? r.json() : { unlocked: false }; })
    .then(function(j){ if (j.free && Array.isArray(j.free[path])) { free = j.free[path]; LS.free = free; }  // free games set on the admin page
      LS.unlocked = !!j.unlocked; LS.school = j.school || ''; if (window.LSLANG) LSLANG.school(j.unlocked ? j.lang : null); decorate(); })
    .catch(function(){ LS.unlocked = false; });

  function locked(key){ return !LS.unlocked && free.indexOf(key) < 0 && key !== 'passport'; }
  var TITLES = {};
  function title(key){
    try { if (typeof GAMES !== 'undefined' && GAMES[key] && GAMES[key].title) return GAMES[key].title; } catch(e){}
    var h = document.querySelector('[data-go="' + key + '"] h3');
    if (h) TITLES[key] = h.textContent.trim();
    return TITLES[key] || key.charAt(0).toUpperCase() + key.slice(1);
  }

  // style
  var css = document.createElement('style');
  css.textContent =
    '.lsbadge{position:absolute;bottom:10px;right:10px;z-index:2;font-family:var(--display,inherit);font-size:15px;line-height:1;padding:6px 10px;border:3px solid var(--ink,#16324f);border-radius:999px;box-shadow:0 3px 0 var(--ink,#16324f)}' +
    '.lsbadge.free{background:#bfe8c4;color:#14522a}.lsbadge.lock{background:#fff;color:var(--ink,#16324f)}' +
    '[data-go]{position:relative}[data-go] .art{position:relative}' +
    '.lsbox h2{font-family:var(--display,inherit);font-weight:400;font-size:28px;margin:6px 0 8px;line-height:1.1}' +
    '.lsbox p{font-size:17px;line-height:1.45;margin:0 0 12px}.lsbox .lsbig{font-size:46px;line-height:1}' +
    '.lsbox .lsrow{display:flex;flex-wrap:wrap;gap:8px;justify-content:center;margin:10px 0}' +
    '.lsbox .btn{font-size:17px;padding:9px 14px}.lsbox .lsfree{font-size:15px}' +
    '.lsbox .lsteach{margin-top:14px;border-top:3px dashed rgba(22,50,79,.25);padding-top:12px}' +
    '.lsbox .lsteach summary{cursor:pointer;font-weight:700;font-size:16px;list-style:none}.lsbox .lsteach summary::-webkit-details-marker{display:none}' +
    '.lsbox form{display:flex;gap:8px;justify-content:center;flex-wrap:wrap;margin:10px 0 4px}' +
    '.lsbox input{font:700 19px/1 inherit;letter-spacing:.08em;text-transform:uppercase;text-align:center;width:170px;padding:9px;border:3px solid var(--ink,#16324f);border-radius:12px}' +
    '.lsbox .lsmsg{min-height:22px;font-weight:700;font-size:15px;margin:4px 0 0}.lsbox .lsmsg.no{color:#b3261e}.lsbox .lsmsg.ok{color:#1e7b34}' +
    '.lsbox a.lsprice{display:inline-block;margin-top:6px;font-weight:700;color:var(--ink,#16324f)}' +
    '.lsschool{position:fixed;left:12px;bottom:12px;z-index:40;background:#fff;color:var(--ink,#16324f);border:3px solid var(--ink,#16324f);border-radius:999px;box-shadow:0 3px 0 var(--ink,#16324f);padding:6px 12px;font-weight:700;font-size:14px;max-width:calc(100vw - 24px);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;pointer-events:none}' +
    '@media print{.lsschool{display:none}}' +
    (/\.pages\.dev$/.test(location.hostname) ? '.lsschool{bottom:44px}' : '') +
    'a.pill.lskey{text-decoration:none;color:var(--ink,#16324f);font-size:20px;line-height:1;min-width:0;justify-content:center;gap:6px}a.pill.lskey[data-st=on]{background:#bfe8c4}a.pill.lskey .lskt{font-size:15px;font-weight:700;max-width:190px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}@media (max-width:900px){a.pill.lskey .lskt{max-width:110px}}@media (max-width:760px){a.pill.lskey .lskt{display:none}}' +
    '.modeswitch button.lslocked::after,#ready.lslocked::after,#playNow.lslocked::after{content:" \\1F512";font-size:.8em}';
  document.head.appendChild(css);

  // the lock box
  function lockBox(key){
    var others = free.map(function(k){ return '<button class="btn lsfree" data-lsgo="'+k+'">'+title(k)+'</button>'; }).join('');
    modal('<div class="lsbox"><div class="lsbig" aria-hidden="true">🔒</div>' +
      '<h2>Play is for schools</h2>' +
      '<p>You can explore <b>'+title(key)+'</b> in Learn. To play it, ask your teacher to unlock the games for your class.</p>' +
      '<div class="lsrow"><button class="btn primary" id="lsLearn">📖 Keep learning</button></div>' +
      (others ? '<p style="margin:12px 0 2px;font-size:15px">These games are free to play:</p><div class="lsrow">'+others+'</div>' : '') +
      '<details class="lsteach"><summary>🍎 Teachers: unlock with a class code</summary>' +
      '<form id="lsForm" autocomplete="off"><label for="lsCode" style="position:absolute;left:-9999px">Class code</label>' +
      '<input id="lsCode" placeholder="ABCD-1234" maxlength="12" autocapitalize="characters" spellcheck="false" required>' +
      '<button class="btn primary" id="lsGo" type="submit">Unlock</button></form>' +
      '<p class="lsmsg" id="lsMsg" role="status" aria-live="polite"></p>' +
      '<a class="lsprice" href="/schools/">See teacher and school plans</a></details></div>');
    var box = document.getElementById('modalBox');
    box.querySelector('#lsLearn').onclick = function(){ closeModal(); };
    box.querySelectorAll('[data-lsgo]').forEach(function(b){ b.onclick = function(){ closeModal(); window.openGame(b.dataset.lsgo); }; });
    var f = box.querySelector('#lsForm'), c = box.querySelector('#lsCode'), g = box.querySelector('#lsGo'), m = box.querySelector('#lsMsg');
    f.addEventListener('submit', function(e){
      e.preventDefault(); g.disabled = true; m.className = 'lsmsg'; m.textContent = 'Checking…';
      fetch('/api/unlock', { method:'POST', headers:{'content-type':'application/json'}, body: JSON.stringify({ code: c.value }) })
        .then(function(r){ return r.json(); })
        .then(function(j){
          if (j.ok) { LS.unlocked = true; LS.school = j.school || ''; m.className = 'lsmsg ok'; m.textContent = 'Unlocked! Every game is open on this device.'; decorate();
                      setTimeout(function(){ closeModal(); window.openGame(key, 'play'); }, 900); }
          else { m.className = 'lsmsg no'; m.textContent = ({
                   full: 'This code is already on as many devices as its plan allows. Ask your school to contact Lámha Suas.',
                   expired: 'This code has expired. Ask your school to renew its plan.',
                   off: 'This code has been switched off. Ask your school to contact Lámha Suas.'
                 })[j.reason] || "That code didn't work. Check it and try again."; g.disabled = false; c.select(); }
        })
        .catch(function(){ m.className = 'lsmsg no'; m.textContent = 'Something went wrong. Check the internet connection and try again.'; g.disabled = false; });
    });
  }

  // gate Play
  var orig = window.openGame;
  window.openGame = function(key, mode){
    LS.cur = key;
    if (mode === 'play' && locked(key)) {
      var learnOpen = document.querySelector('.modeswitch');
      if (!learnOpen) orig(key, 'learn');
      ready.then(function(){ if (locked(key)) lockBox(key); else orig(key, 'play'); });
      return;
    }
    var r = orig(key, mode);
    decorate();
    return r;
  };

  // badges on game tiles, lock marks on Play buttons
  function decorate(){
    document.querySelectorAll('[data-go]').forEach(function(b){
      var k = b.dataset.go; if (k === 'passport') return;
      var h3 = b.querySelector('h3'); if (h3 && !TITLES[k]) TITLES[k] = h3.textContent.trim();
      var host = b.querySelector('.art') || b, old = host.querySelector('.lsbadge');
      var want = LS.unlocked ? '' : (free.indexOf(k) >= 0 ? 'free' : 'lock');
      if (old && old.dataset.k === want) return;
      if (old) old.remove();
      if (!want) return;
      var s = document.createElement('span'); s.className = 'lsbadge ' + want; s.dataset.k = want;
      s.textContent = want === 'free' ? 'Free' : '🔒 School plan';
      host.appendChild(s);
    });
    var lab = document.querySelector('.lsschool'); if (lab) lab.remove();
    var home = document.getElementById('homeTop'), key = document.querySelector('.lskey');
    if (home && !key) {
      key = document.createElement('a'); key.className = 'pill lskey';
      key.href = '/unlock/?back=' + encodeURIComponent(location.pathname);
      var pills = home.parentNode.querySelectorAll(':scope > .pill'); home.parentNode.insertBefore(key, pills[0] || home);
    }
    if (key) {
      var st = LS.unlocked ? 'on' : 'off';
      if (key.dataset.st !== st) {
        key.dataset.st = st;
        key.innerHTML = '<span aria-hidden="true">' + (LS.unlocked ? '🔓' : '🔒') + '</span>' + (LS.unlocked && LS.school ? '<span class="lskt"></span>' : '');
        var kt = key.querySelector('.lskt'); if (kt) kt.textContent = LS.school;
        var lbl = LS.unlocked ? ('Unlocked' + (LS.school ? ' for ' + LS.school : '')) : 'Unlock with a class code';
        key.setAttribute('aria-label', lbl); key.title = lbl;
      }
    }
    var lk = LS.cur && locked(LS.cur);
    document.querySelectorAll('.modeswitch [data-m="play"],#ready,#playNow').forEach(function(b){ b.classList.toggle('lslocked', !!lk); });
  }
  new MutationObserver(function(){ decorate(); }).observe(document.body, { childList: true, subtree: true });
  decorate();
})();
