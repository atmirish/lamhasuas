/* Lámha Suas: Irish-language mode.
   Device choice (ls_lang) wins; otherwise the school default (ls_lang_school) set by the principal.
   Text is swapped on the page from the LSGA dictionary (exact text, number templates, and patterns). */
(function(){
  var W=window, KEY='ls_lang', SKEY='ls_lang_school';
  function rd(k){ try{ return localStorage.getItem(k); }catch(e){ return null; } }
  function wr(k,v){ try{ if(v==null) localStorage.removeItem(k); else localStorage.setItem(k,v); }catch(e){} }
  function get(){ return rd(KEY) || rd(SKEY) || 'en'; }
  var lang=get(), collect=!!W.LSCOLLECT;
  W.LSLANG={ get:get, set:function(l){ wr(KEY,l); location.reload(); },
    school:function(l){ var before=get(); wr(SKEY,l||null); if(get()!==before) location.reload(); } };

  /* ---- switch button in the header (every page) ---- */
  function addSwitch(){
    if(document.getElementById('lsLang')) return;
    var anchor=document.getElementById('homeTop') || document.querySelector('.lskey') || document.querySelector('header nav .pill, .top .pill');
    if(!anchor) return;
    var b=document.createElement(anchor.tagName==='A'?'a':'button');
    b.id='lsLang'; b.className='pill lslang'+(anchor.tagName==='A'?'':''); if(b.tagName==='A') b.href='#';
    var ga=lang==='ga';
    b.setAttribute('lang', ga?'en':'ga');
    b.title=ga?'Switch to English':'Athraigh go Gaeilge';
    b.setAttribute('aria-label', b.title);
    b.setAttribute('data-noi18n','');
    b.innerHTML='<span aria-hidden="true">🌐</span><span class="lsll">'+(ga?'English':'Gaeilge')+'</span><span class="lsls">'+(ga?'EN':'GA')+'</span>';
    b.onclick=function(e){ e.preventDefault(); W.LSLANG.set(ga?'en':'ga'); };
    var parent=anchor.parentNode, last=null, kids=parent.children;
    for(var i=0;i<kids.length;i++) if(kids[i].classList.contains('pill')) last=kids[i];
    parent.insertBefore(b, last ? last.nextSibling : null);
    if(!document.getElementById('lsLangCss')){
      var st=document.createElement('style'); st.id='lsLangCss';
      st.textContent='.pill.lslang{display:inline-flex;align-items:center;gap:6px}.pill.lslang .lsls{display:none}'+
        '@media (max-width:760px){.pill.lslang .lsll{display:none}.pill.lslang .lsls{display:inline;font-weight:800}}'+
        '@media (max-width:560px){.pill.lslang{padding-left:8px;padding-right:8px;min-width:0}.pill.lslang>span[aria-hidden]{display:none}#homeBtn .t{display:none}}'+
        '@media (max-width:430px){#homeTop,#ppBtn{font-size:0;gap:0}#homeTop svg,#ppBtn svg{margin:0}}'+
        '@media (max-width:380px){header .pill{padding-left:8px;padding-right:8px}}';
      document.head.appendChild(st);
    }
  }
  if(document.readyState==='loading') document.addEventListener('DOMContentLoaded',addSwitch); else addSwitch();
  setTimeout(addSwitch,400);

  if(lang!=='ga' && !collect) return;

  /* ---- translation ---- */
  var D=W.LSGA||{}, P=[], SEEN=collect?(W.LSSEEN=W.LSSEEN||{}):null;
  (W.LSGA_RE||[]).forEach(function(r){ P.push([new RegExp(r[0]), r[1]]); });
  var MAP=W.LSGA_MAP||{};
  /* English number words -> number -> Irish counting words (a haon, fiche a trí, trí chéad caoga a dó) */
  var EW={zero:0,one:1,two:2,three:3,four:4,five:5,six:6,seven:7,eight:8,nine:9,ten:10,eleven:11,twelve:12,thirteen:13,fourteen:14,fifteen:15,sixteen:16,seventeen:17,eighteen:18,nineteen:19,twenty:20,thirty:30,forty:40,fifty:50,sixty:60,seventy:70,eighty:80,ninety:90};
  function enNum(t){
    var w=String(t).toLowerCase().replace(/-/g,' ').replace(/ and /g,' ').trim().split(/\s+/), tot=0, cur=0, any=false;
    if(!w.length || w.length>12) return null;
    for(var i=0;i<w.length;i++){ var x=w[i];
      if(x in EW){ cur+=EW[x]; any=true; }
      else if(x==='hundred'){ if(!any) return null; cur*=100; }
      else if(x==='thousand'){ if(!any) return null; tot+=cur*1000; cur=0; }
      else return null; }
    return any ? tot+cur : null;
  }
  var GU=['náid','a haon','a dó','a trí','a ceathair','a cúig','a sé','a seacht','a hocht','a naoi','a deich'];
  var GT={20:'fiche',30:'tríocha',40:'daichead',50:'caoga',60:'seasca',70:'seachtó',80:'ochtó',90:'nócha'};
  var GH=['','céad','dhá chéad','trí chéad','ceithre chéad','cúig chéad','sé chéad','seacht gcéad','ocht gcéad','naoi gcéad'];
  var GM=['','míle','dhá mhíle','trí mhíle','ceithre mhíle','cúig mhíle','sé mhíle','seacht míle','ocht míle','naoi míle'];
  function g99(n){ if(n<=10) return GU[n]; if(n<20) return GU[n-10]+(n===12?' dhéag':' déag'); var t=Math.floor(n/10)*10, u=n%10; return GT[t]+(u?' '+GU[u]:''); }
  function gaNum(n){
    if(n<0||n>9999) return String(n); if(n<100) return g99(n);
    var out=[], th=Math.floor(n/1000), h=Math.floor(n%1000/100), r=n%100;
    if(th) out.push(GM[th]); if(h) out.push(GH[h]); if(r) out.push(g99(r));
    return out.join(' ');
  }
  W.LSGANUM=gaNum;
  var SCOPE=W.LSI18N_SCOPE||null;
  var LET=/[A-Za-zÁÉÍÓÚáéíóú]/, NUM=/\d+(?:[.,]\d+)?/g;
  var LOW=null;
  function lowIdx(){ LOW={}; for(var k in D) if(Object.prototype.hasOwnProperty.call(D,k)){ var l=k.toLowerCase(); if(!(l in LOW)) LOW[l]=D[k]; } }
  function look(t){
    if(Object.prototype.hasOwnProperty.call(D,t)) return D[t];
    if(!LOW) lowIdx(); var lt=t.toLowerCase(); if(Object.prototype.hasOwnProperty.call(LOW,lt)){ var r=LOW[lt]; return (t===t.toUpperCase() && /[A-Z]/.test(t)) ? r.toUpperCase() : r; }
    var k=t.replace(NUM,'{n}');
    if(k!==t && Object.prototype.hasOwnProperty.call(D,k)){ var ns=t.match(NUM), i=0; return D[k].replace(/\{n\}/g,function(){ return ns[i++]; }); }
    for(var j=0;j<P.length;j++){ var m=t.match(P[j][0]);
      if(m) return P[j][1].replace(/\$([A-Z]?)(\d)/g,function(_,mp,d){ var g=m[+d]||'';
        if(mp==='R') return g;
        if(mp){ var M=MAP[mp]||{}; var v=M[g.toLowerCase()]; if(v==null && mp==='N'){ var n=enNum(g); if(n!=null) v=gaNum(n); } return v==null?g:v; }
        var x=g.trim()?look(g.trim()):null; return x==null?g:x; }); }
    var nn=enNum(t); if(nn!=null) return gaNum(nn);
    return null;
  }
  function tr(s){
    if(!s || !LET.test(s)) return null;
    var t=s.replace(/\s+/g,' ').trim(); if(!t) return null;
    if(collect){ SEEN[t]=(SEEN[t]||0)+1; }
    var x=look(t); if(x==null){ if(collect){ (W.LSMISS=W.LSMISS||{})[t]=1; } return null; }
    var lead=/^\s/.test(s)?' ':'', tail=/\s$/.test(s)?' ':'';
    return lead+x+tail;
  }
  W.LSTR=function(s){ var x=tr(s); return x==null?s:x; };
  var SPLIT={'Atlantic Ocean':['An tAigéan','Atlantach'],'Irish Sea':['Muir','Éireann'],'North Channel':['Sruth na','Maoile'],'Celtic Sea':['An Mhuir','Cheilteach']};
  var SKIP={SCRIPT:1,STYLE:1,TEXTAREA:1,CODE:1,NOSCRIPT:1};
  var done=new WeakMap();
  function okEl(el){
    if(!el || SKIP[el.nodeName]) return false;
    if(el.closest && el.closest('[data-noi18n],.noga,svg text.noga')) return false;
    if(SCOPE && el.closest && !el.closest(SCOPE)) return false;
    return true;
  }
  function doText(n){
    var v=n.nodeValue; if(done.get(n)===v) return;
    if(!okEl(n.parentNode)) return;
    var pp=n.parentNode;
    if(pp && pp.nodeName==='tspan' && pp.parentNode && pp.parentNode.classList && pp.parentNode.classList.contains('sea-lbl')){
      var ts=pp.parentNode.querySelectorAll('tspan'), full=[].map.call(ts,function(t){ return t.textContent.trim(); }).join(' ');
      var sp=SPLIT[full];
      if(sp && ts.length===sp.length){ for(var q=0;q<ts.length;q++){ var tn=ts[q].firstChild; if(tn){ tn.nodeValue=sp[q]; done.set(tn,sp[q]); } } return; }
    }
    var x=tr(v); if(x!=null && x!==v){
      var p=n.parentNode, svgT=p && p.namespaceURI==='http://www.w3.org/2000/svg' && (p.nodeName==='text'||p.nodeName==='tspan');
      var before=0; if(svgT && x.length>v.length+2){ try{ before=p.getComputedTextLength(); }catch(e){} }
      n.nodeValue=x;
      if(before>0){ try{ var after=p.getComputedTextLength(); if(after>before*1.08 && !p.hasAttribute('textLength')){ var w=Math.max(before*1.08, after*0.62); p.setAttribute('textLength',w.toFixed(1)); p.setAttribute('lengthAdjust','spacingAndGlyphs'); } }catch(e){} }
    }
    done.set(n,n.nodeValue);
  }
  var ATTR=['title','aria-label','placeholder','alt'];
  function doAttrs(el){
    if(!okEl(el)) return;
    for(var i=0;i<ATTR.length;i++){ var a=el.getAttribute(ATTR[i]); if(a){ var x=tr(a); if(x!=null && x!==a) el.setAttribute(ATTR[i],x); } }
    if(el.nodeName==='INPUT' && /^(button|submit)$/i.test(el.type) && el.value){ var y=tr(el.value); if(y!=null) el.value=y; }
  }
  function walk(root){
    if(root.nodeType===3){ doText(root); return; }
    if(root.nodeType!==1 && root.nodeType!==9 && root.nodeType!==11) return;
    if(root.nodeType===1){ if(SKIP[root.nodeName]) return; doAttrs(root); }
    var it=document.createTreeWalker(root, 5 /*element+text*/, null), n;
    while((n=it.nextNode())){ if(n.nodeType===3) doText(n); else if(!SKIP[n.nodeName]) doAttrs(n); }
  }
  W.LSWALK=walk;
  var busy=false;
  var mo=new MutationObserver(function(list){
    if(busy) return; busy=true;
    try{
      for(var i=0;i<list.length;i++){ var m=list[i];
        if(m.type==='childList'){ for(var j=0;j<m.addedNodes.length;j++) walk(m.addedNodes[j]); }
        else if(m.type==='characterData') doText(m.target);
        else if(m.type==='attributes') doAttrs(m.target);
      }
    } finally { busy=false; }
  });
  mo.observe(document,{childList:true,subtree:true,characterData:true,attributes:true,attributeFilter:ATTR});
  if(lang==='ga'){
    document.documentElement.setAttribute('lang','ga');
    var hide=document.createElement('style'); hide.textContent='html.lsga-wait body{visibility:hidden}';
    hide.textContent+='.prov .pname small{display:none}@media (max-width:400px){.age button{padding-left:7px!important;padding-right:7px!important;font-size:14px!important}.age button small{font-size:11px!important}}';
    document.head.appendChild(hide); document.documentElement.classList.add('lsga-wait');
    var show=function(){ document.documentElement.classList.remove('lsga-wait'); };
    setTimeout(show,1200);
    var full=function(){ try{ walk(document.body); var t=tr(document.title); if(t) document.title=t; } finally { show(); } };
    if(document.readyState==='loading') document.addEventListener('DOMContentLoaded',full); else full();
  } else if(collect){
    document.addEventListener('DOMContentLoaded',function(){ walk(document.body); tr(document.title); });
  }
})();
