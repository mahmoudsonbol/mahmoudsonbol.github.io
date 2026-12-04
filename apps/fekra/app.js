
(function(){
  "use strict";

  var KEY = "fekra.v2", OLDKEY = "fekra.v1";
  var COLORS = ["#73a89a","#6aa9ff","#b18cff","#e6b455","#7ad17a","#ff9f6b","#ff7ba8","#7fd4e0"];
  var STATUS = { "new":"جديدة", doing:"شغال عليها", done:"خلصت" };
  var PRIO = { 1:"مهم", 2:"عاجل" };
  var EFFORT = { 1:"خفيف", 2:"متوسط", 3:"كبير" };
  var THEMES = [
    { id:"brass",   name:"جرافيت وذهبي", sub:"غامق دافي", dots:["#0c0c0e","#141518","#c9a86a"], bg:"#0c0c0e" },
    { id:"navy",    name:"أزرق ليلي",    sub:"غامق بارد", dots:["#0a0e14","#111823","#5b8def"], bg:"#0a0e14" },
    { id:"ivory",   name:"عاجي فاتح",    sub:"نهاري",     dots:["#f5f3ee","#ffffff","#2c5fb8"], bg:"#f5f3ee" },
    { id:"emerald", name:"أخضر زمردي",   sub:"غامق هادي", dots:["#08110e","#0f1a16","#3f9c7c"], bg:"#08110e" }
  ];
  var TEMPLATES = [
    { id:"app",  name:"فكرة تطبيق",  hint:"اسم، مشكلة، أول نسخة", text:"التطبيق: \nالمشكلة اللي بيحلها: \nأول نسخة فيها: " },
    { id:"site", name:"ملاحظة موقع", hint:"مكان، ملاحظة، مقاسات", text:"المكان: \nالملاحظة: \nالمقاسات: " },
    { id:"prob", name:"مشكلة وحل",   hint:"المشكلة والحل المقترح", text:"المشكلة: \nالحل المقترح: \nاللي محتاجه: " },
    { id:"task", name:"مهمة سريعة",  hint:"مطلوب وميعاده", text:"المطلوب: \nميعاده: " }
  ];
  function svg(paths, extra){
    return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"' + (extra || '') + '>' + paths + '</svg>';
  }
  var ICO = {
    archive: svg('<rect x="3" y="4.5" width="18" height="4" rx="1.2"/><path d="M5 8.5V19h14V8.5M10 12.5h4"/>'),
    trash:   svg('<path d="M4 7h16M10 7V4h4v3M6.5 7l1 12.5h9L17.5 7"/><path d="M10 10.5v5.5M14 10.5v5.5"/>'),
    stats:   svg('<path d="M5 20v-7M12 20V4M19 20v-11"/>'),
    tags:    svg('<path d="M20 13.6L13.6 20 4 10.4V4h6.4L20 13.6z"/><circle cx="8.2" cy="8.2" r="1.4" fill="currentColor" stroke="none"/>'),
    tpl:     svg('<path d="M4 20h16"/><path d="M7 16.5L16 7.5l2.5 2.5-9 9H7v-2.5z"/>'),
    themes:  svg('<circle cx="12" cy="12" r="8.5"/><circle cx="9.4" cy="9.6" r="1.15" fill="currentColor" stroke="none"/><circle cx="14.4" cy="8.8" r="1.15" fill="currentColor" stroke="none"/><circle cx="15.2" cy="13.8" r="1.15" fill="currentColor" stroke="none"/>'),
    imp:     svg('<path d="M12 4v10M8 11l4 4 4-4M5 19h14"/>'),
    pin:     svg('<path d="M12 21s6.5-5.9 6.5-10.6a6.5 6.5 0 10-13 0C5.5 15.1 12 21 12 21z"/><circle cx="12" cy="10.2" r="2.2"/>'),
    flag:    '<svg viewBox="0 0 24 24" fill="currentColor" stroke="none"><path d="M5.4 3.2v17.6" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" fill="none"/><path d="M6.6 4.2h11.2l-2.7 4.3 2.7 4.3H6.6z"/></svg>',
    phone:   svg('<rect x="6.5" y="3" width="11" height="18" rx="2.2"/><path d="M10.5 18.2h3"/>'),
    doc:     svg('<path d="M6.5 3h7l4.5 4.5V21h-11.5z"/><path d="M13.5 3v4.5H18M9.5 12h5M9.5 15.5h5"/>'),
    puzzle:  svg('<rect x="4.5" y="4.5" width="6" height="6" rx="1"/><rect x="13.5" y="4.5" width="6" height="6" rx="1"/><rect x="4.5" y="13.5" width="6" height="6" rx="1"/><path d="M16.5 13.5v6M13.5 16.5h6"/>'),
    task:    svg('<path d="M4 7h9M4 12h9M4 17h5"/><path d="M15 15l2.2 2.2L21 13.4"/>'),
    cam:     svg('<path d="M3.5 8.5h3l1.6-2.2h7.8L17.5 8.5h3v10.5h-17z"/><circle cx="12" cy="13.5" r="3.4"/>'),
    pen:     svg('<path d="M4 20h4L20 8l-4-4L4 16z"/><path d="M14.5 5.5L18.5 9.5"/>'),
    folder:  svg('<path d="M3.5 6.5h6l1.8 2.2h9.2v10.3h-17z"/>'),
    cal:     svg('<rect x="3.5" y="5" width="17" height="15.5" rx="2"/><path d="M8 3v4M16 3v4M3.5 10h17"/>'),
    brief:   svg('<rect x="3.5" y="7.5" width="17" height="12" rx="2"/><path d="M9 7.5V5.5h6v2M3.5 12.5h17"/>'),
    lock:    svg('<rect x="5" y="10.5" width="14" height="9.5" rx="2"/><path d="M8.5 10.5V8a3.5 3.5 0 0 1 7 0v2.5"/><circle cx="12" cy="15.2" r="1.2" fill="currentColor" stroke="none"/>'),
    bell:    svg('<path d="M6 16.5V11a6 6 0 0 1 12 0v5.5l1.5 2h-15z"/><path d="M10 20.5a2 2 0 0 0 4 0"/>'),
    print:   svg('<path d="M7 8V3.5h10V8"/><rect x="4" y="8" width="16" height="8" rx="2"/><path d="M7 14h10v6.5H7z"/>'),
    sync:    svg('<path d="M20 12a8 8 0 0 1-13.6 5.7M4 12a8 8 0 0 1 13.6-5.7"/><path d="M17.5 3.5v3.2h-3.2M6.5 20.5v-3.2h3.2"/>')
  };
  var TICO = { app: ICO.phone, site: ICO.doc, prob: ICO.puzzle, task: ICO.task };
  var DEFAULT_CATS = [
    { id:"c1", name:"شخصي",   color:"#73a89a" },
    { id:"c2", name:"شغل",    color:"#6aa9ff" },
    { id:"c3", name:"مشاريع", color:"#b18cff" },
    { id:"c4", name:"تعلّم",  color:"#e6b455" },
    { id:"c5", name:"فلوس",   color:"#7ad17a" }
  ];

  var storageOK = true;
  var state = load();
  var ui = { cat:"all", q:"", status:"all", draftCat:null, view:"list" };
  var lastDeleted = null;

  // ---------- storage ----------
  function blank(){
    return { v:4, theme:"brass", cats:DEFAULT_CATS.slice(), ideas:[], projects:[], lastCat:null, syncAt:null };
  }
  function normalize(it){
    if(!it || !it.text) return null;
    return {
      id: it.id || uid(),
      text: String(it.text),
      cat: it.cat || null,
      tags: Array.isArray(it.tags) ? it.tags : tagsOf(String(it.text)),
      status: STATUS[it.status] ? it.status : "new",
      pinned: !!it.pinned,
      prio: (it.prio === 1 || it.prio === 2) ? it.prio : 0,
      effort: (it.effort >= 1 && it.effort <= 3) ? it.effort : 0,
      archived: !!it.archived,
      deletedAt: it.deletedAt || null,
      place: (it.place && typeof it.place.lat === "number") ? it.place : null,
      project: it.project || null,
      img: !!it.img,
      doneAt: it.doneAt || null,
      remindAt: it.remindAt || null,
      notified: !!it.notified,
      created: it.created || new Date().toISOString(),
      updated: it.updated || it.created || new Date().toISOString()
    };
  }
  function readStore(key){
    try{
      var raw = localStorage.getItem(key);
      if(!raw) return null;
      var p = JSON.parse(raw);
      return (p && typeof p === "object") ? p : null;
    }catch(e){ return null; }
  }
  function absorb(s, p){
    if(!p) return;
    if(Array.isArray(p.cats)){
      p.cats.forEach(function(c){
        if(!c || !c.name) return;
        var has = s.cats.some(function(x){ return x.id === c.id || x.name === c.name; });
        if(!has) s.cats.push({ id: c.id || ("c"+Date.now().toString(36)), name:String(c.name), color:c.color || COLORS[s.cats.length % COLORS.length] });
      });
    }
    if(Array.isArray(p.ideas)){
      p.ideas.forEach(function(raw){
        var it = normalize(raw);
        if(!it) return;
        var dup = s.ideas.some(function(x){ return x.id === it.id || (x.text === it.text && x.created === it.created); });
        if(!dup) s.ideas.push(it);
      });
    }
    if(Array.isArray(p.projects)){
      p.projects.forEach(function(pr){
        if(!pr || !pr.name) return;
        if(!s.projects.some(function(x){ return x.id === pr.id || x.name === pr.name; }))
          s.projects.push({ id: pr.id || ("p"+Date.now().toString(36)+Math.random().toString(36).slice(2,4)), name:String(pr.name), color: pr.color || COLORS[s.projects.length % COLORS.length] });
      });
    }
    if(p.syncAt && (!s.syncAt || new Date(p.syncAt) > new Date(s.syncAt))) s.syncAt = p.syncAt;
    if(p.lastCat && !s.lastCat) s.lastCat = p.lastCat;
    if(p.theme && THEMES.some(function(t){ return t.id === p.theme; })) s.theme = p.theme;
  }
  function load(){
    var s = blank();
    var main = readStore(KEY);
    var oldStore = readStore(OLDKEY);
    try{ localStorage.getItem(KEY); }catch(e){ storageOK = false; }
    if(main){
      // new store wins, but nothing from the old one is ever dropped
      absorb(s, oldStore);
      absorb(s, main);
      s.ideas.sort(function(a,b){ return new Date(a.created) - new Date(b.created); });
      return s;
    }
    absorb(s, oldStore);
    return s;
  }
  function save(){
    state.syncAt = new Date().toISOString();
    try{ localStorage.setItem(KEY, JSON.stringify(state)); }
    catch(e){
      storageOK = false;
      showBanner("المتصفح مش مسامح بالحفظ هنا، فأفكارك مش هتتحفظ بعد ما تقفل الصفحة. افتح الملف في Chrome وكل حاجة هتتحفظ عادي.");
    }
    queueSync();
  }
  // ---------- images (localStorage, one key per idea) ----------
  var IMGPRE = "fekra.img.";
  function getImg(id){ try{ return localStorage.getItem(IMGPRE + id); }catch(e){ return null; } }
  function setImg(id, url){
    try{ localStorage.setItem(IMGPRE + id, url); return true; }
    catch(e){ toast("مساحة التخزين اتملّت، امسح صورة قديمة الأول"); return false; }
  }
  function delImg(id){ try{ localStorage.removeItem(IMGPRE + id); }catch(e){} }
  function shrink(file, max, q){
    return new Promise(function(res, rej){
      var url = URL.createObjectURL(file), im = new Image();
      im.onload = function(){
        var sc = Math.min(1, max / Math.max(im.width, im.height));
        var c = document.createElement("canvas");
        c.width = Math.max(1, Math.round(im.width * sc));
        c.height = Math.max(1, Math.round(im.height * sc));
        c.getContext("2d").drawImage(im, 0, 0, c.width, c.height);
        URL.revokeObjectURL(url);
        res(c.toDataURL("image/jpeg", q));
      };
      im.onerror = function(){ URL.revokeObjectURL(url); rej(new Error("img")); };
      im.src = url;
    });
  }

  // ---------- pin lock ----------
  var PINK = "fekra.pin", pinBuf = "";
  function pinHash(p){ var h = 5381; for(var i=0;i<p.length;i++){ h = ((h<<5) + h + p.charCodeAt(i)) | 0; } return (h >>> 0).toString(36); }
  function getPin(){ try{ return localStorage.getItem(PINK); }catch(e){ return null; } }
  function setPin(v){ try{ if(v) localStorage.setItem(PINK, pinHash(v)); else localStorage.removeItem(PINK); }catch(e){} }
  function paintDots(){
    var d = $("lock-dots").children;
    for(var i=0;i<d.length;i++) d[i].className = i < pinBuf.length ? "on" : "";
  }
  function buildPad(){
    var pad = $("lock-pad");
    if(pad.children.length) return;
    var html = "";
    for(var n=1;n<=9;n++) html += '<button data-pin="' + n + '">' + n + '</button>';
    html += '<button class="wide" data-pinback="1">رجوع</button><button data-pin="0">0</button><button class="wide" data-pinclear="1">امسح</button>';
    pad.innerHTML = html;
  }
  function showLock(){
    $("lock").hidden = false;
    document.documentElement.style.overflow = "hidden";
    pinBuf = ""; paintDots(); buildPad();
  }
  function hideLock(){
    $("lock").hidden = true;
    document.documentElement.style.overflow = "";
    pinBuf = "";
  }
  function pinPush(d){
    if(pinBuf.length >= 4) return;
    pinBuf += String(d); paintDots();
    if(pinBuf.length === 4){
      if(pinHash(pinBuf) === getPin()){ hideLock(); toast("أهلاً بيك"); }
      else {
        $("lock-msg").textContent = "الرقم غلط، جرب تاني";
        pinBuf = "";
        setTimeout(paintDots, 260);
      }
    }
  }

  function showBanner(msg){
    var b = $("banner");
    b.className = "banner"; b.textContent = msg; b.hidden = false;
  }

  // ---------- helpers ----------
  function $(id){ return document.getElementById(id); }
  function uid(){ return "i" + Date.now().toString(36) + Math.random().toString(36).slice(2,6); }
  function esc(s){ return String(s == null ? "" : s).replace(/[&<>"']/g, function(c){ return ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"})[c]; }); }
  function norm(s){
    return String(s || "")
      .replace(/[\u0617-\u061A\u064B-\u0652\u0670\u0640]/g,"")
      .replace(/[أإآٱ]/g,"ا").replace(/ى/g,"ي").replace(/ة/g,"ه")
      .replace(/\s+/g," ").trim().toLowerCase();
  }
  function tagsOf(text){
    var out = [], m, re = /#([^\s#]{1,30})/g;
    while((m = re.exec(text))) out.push(m[1]);
    return out.filter(function(t,i){ return out.indexOf(t) === i; });
  }
  function catOf(id){ for(var i=0;i<state.cats.length;i++) if(state.cats[i].id===id) return state.cats[i]; return null; }
  function byId(id){ for(var i=0;i<state.ideas.length;i++) if(state.ideas[i].id === id) return state.ideas[i]; return null; }
  function fmtDate(iso){
    var d = new Date(iso), now = new Date(), day = 86400000;
    var a = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
    var b = new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
    var diff = Math.round((a-b)/day);
    if(diff === 0) return "النهاردة";
    if(diff === 1) return "امبارح";
    if(diff > 1 && diff < 7) return "من " + diff + " أيام";
    var months = ["يناير","فبراير","مارس","أبريل","مايو","يونيو","يوليو","أغسطس","سبتمبر","أكتوبر","نوفمبر","ديسمبر"];
    return d.getDate() + " " + months[d.getMonth()] + (d.getFullYear() !== now.getFullYear() ? " " + d.getFullYear() : "");
  }
  function countLabel(n){
    if(n === 0) return "مفيش أفكار لسه";
    if(n === 1) return "فكرة واحدة";
    if(n === 2) return "فكرتين";
    if(n <= 10) return n + " أفكار";
    return n + " فكرة";
  }
  function resultLabel(n){
    if(n === 0) return "مفيش نتايج";
    if(n === 1) return "نتيجة واحدة";
    if(n === 2) return "نتيجتين";
    if(n <= 10) return n + " نتايج";
    return n + " نتيجة";
  }
  function draftCat(){
    var id = ui.draftCat || state.lastCat || (state.cats[0] && state.cats[0].id) || null;
    return catOf(id);
  }
  function whenLabel(iso){
    if(!iso) return "";
    var d = new Date(iso), diff = d.getTime() - Date.now();
    var abs = Math.abs(diff), mins = Math.round(abs / 60000);
    var txt;
    if(mins < 1) txt = "دلوقتي";
    else if(mins < 60) txt = mins + " دقيقة";
    else if(mins < 60 * 24) txt = Math.round(mins / 60) + " ساعة";
    else txt = Math.round(mins / 1440) + " يوم";
    var stamp = d.getDate() + "/" + (d.getMonth() + 1) + " " + String(d.getHours()).padStart(2, "0") + ":" + String(d.getMinutes()).padStart(2, "0");
    return (diff >= 0 ? "بعد " + txt : "فات " + txt) + " — " + stamp;
  }
  function projOf(id){ for(var i=0;i<state.projects.length;i++){ if(state.projects[i].id === id) return state.projects[i]; } return null; }
  function activeIdeas(){ return state.ideas.filter(function(i){ return !i.deletedAt && !i.archived; }); }
  function archivedIdeas(){ return state.ideas.filter(function(i){ return !i.deletedAt && i.archived; }); }
  function trashedIdeas(){ return state.ideas.filter(function(i){ return !!i.deletedAt; }).sort(function(a,b){ return new Date(b.deletedAt) - new Date(a.deletedAt); }); }

  // ---------- theme ----------
  function applyTheme(){
    var t = state.theme || "brass";
    document.documentElement.dataset.theme = t;
    var meta = document.querySelector('meta[name="theme-color"]');
    if(meta){
      for(var i=0;i<THEMES.length;i++) if(THEMES[i].id === t) meta.setAttribute("content", THEMES[i].bg);
    }
  }

  // ---------- rendering ----------
  function syncFades(){
    Array.prototype.forEach.call(document.querySelectorAll(".cats"), function(el){
      el.classList.toggle("fade", el.scrollWidth - el.clientWidth > 2);
    });
  }

  function render(){
    renderCatPick();
    renderFilters();
    renderViewBar();
    renderView();
    $("count").textContent = countLabel(activeIdeas().length);
    $("btn-add").disabled = $("text").value.trim().length === 0;
    syncFades();
  }

  function renderCatPick(){
    var c = draftCat();
    var el = $("cat-pick");
    el.querySelector(".dot").style.background = c ? c.color : "var(--ink3)";
    el.querySelector(".cat-name").textContent = c ? c.name : "بدون بند";
    el.setAttribute("aria-label", "البند: " + (c ? c.name : "بدون بند"));
  }

  function renderFilters(){
    var show = ui.view === "list";
    $("tools").hidden = !show;
    $("filter-cats").hidden = !show;
    if(!show) return;
    var html = '<button class="chip" data-fcat="all" aria-pressed="' + (ui.cat==="all") + '">الكل</button>';
    html += '<button class="chip" data-fcat="__pin" aria-pressed="' + (ui.cat==="__pin") + '">★ المثبتة</button>';
    html += '<button class="chip" data-fcat="__prio" aria-pressed="' + (ui.cat==="__prio") + '">' + ICO.flag + ' المهمة</button>';
    html += state.cats.map(function(c){
      var n = activeIdeas().filter(function(i){ return i.cat === c.id; }).length;
      return '<button class="chip" data-fcat="' + esc(c.id) + '" aria-pressed="' + (ui.cat===c.id) + '">' +
             '<span class="dot" style="background:' + esc(c.color) + '"></span>' + esc(c.name) +
             (n ? ' <span style="color:var(--ink3)">' + n + '</span>' : '') + '</button>';
    }).join("");
    $("filter-cats").innerHTML = html;
    $("btn-reset").hidden = (ui.cat === "all" && ui.status === "all" && !ui.q);
  }

  function renderViewBar(){
    var bar = $("viewbar");
    if(ui.view === "list"){ bar.hidden = true; bar.innerHTML = ""; return; }
    var titles = { archive:"الأرشيف", trash:"سلة المحذوفات", stats:"إحصائيات", week:"ملخص الأسبوع", projects:"المشاريع", project:(projOf(ui.project) || {}).name || "مشروع", reminders:"التذكيرات" };
    var counts = { archive: archivedIdeas().length, trash: trashedIdeas().length, stats: activeIdeas().length, week: weekIdeas().length, projects: state.projects.length, project: activeIdeas().filter(function(i){ return i.project === ui.project; }).length, reminders: reminderIdeas().length };
    bar.hidden = false;
    bar.innerHTML = '<button class="back" data-back="1">' +
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 6l6 6-6 6"/></svg> رجوع</button>' +
      '<span class="vtitle">' + titles[ui.view] + '</span>' +
      (ui.view === "project" ? '<button class="linkbtn" data-editproj="1">تعديل</button><button class="linkbtn" data-printproj="1">طبع / PDF</button>' : '') +
      '<span class="grow"></span>' +
      (ui.view === "stats" ? "" : '<span class="vcount">' + counts[ui.view] + '</span>');
  }

  function filtered(){
    var q = norm(ui.q);
    return activeIdeas().filter(function(it){
      if(ui.cat === "__pin"){ if(!it.pinned) return false; }
      else if(ui.cat === "__prio"){ if(!it.prio) return false; }
      else if(ui.cat !== "all" && it.cat !== ui.cat) return false;
      if(ui.status !== "all" && it.status !== ui.status) return false;
      if(q){
        var hay = norm(it.text + " " + (it.tags||[]).join(" ") + " " + ((catOf(it.cat)||{}).name || ""));
        if(hay.indexOf(q) === -1) return false;
      }
      return true;
    }).sort(function(a,b){
      if(!!b.pinned !== !!a.pinned) return b.pinned ? 1 : -1;
      if(b.prio !== a.prio) return b.prio - a.prio;
      return new Date(b.created) - new Date(a.created);
    });
  }

  function cardHTML(it, opts){
    opts = opts || {};
    var c = catOf(it.cat);
    var tags = (it.tags && it.tags.length) ? it.tags.map(function(t){ return '<span class="tag">#' + esc(t) + '</span>'; }).join("") : "";
    var extras = "";
    if(it.effort) extras += '<span class="meta">جهد: ' + EFFORT[it.effort] + '</span>';
    if(it.place) extras += '<span class="meta" title="متربط بمكان">' + ICO.pin + '</span>';
    if(it.remindAt) extras += '<span class="meta" title="' + esc(whenLabel(it.remindAt)) + '">' + ICO.bell + '</span>';
    if(opts.archived) extras += '<span class="pill arch">مؤرشف</span>';
    if(it.project){ var _p = projOf(it.project); if(_p) extras += '<span class="tag" style="color:' + esc(_p.color) + '">' + esc(_p.name) + '</span>'; }
    var shot = it.img ? getImg(it.id) : null;
    return '<article class="card' + (it.pinned ? " pinned" : "") + '" data-id="' + esc(it.id) + '">' +
      '<div class="card-body">' +
        '<p class="card-text' + (it.status === "done" ? " done" : "") + '" data-open="' + esc(it.id) + '">' + esc(it.text) + '</p>' +
        '<button class="pin" data-pin="' + esc(it.id) + '" aria-pressed="' + !!it.pinned + '" title="' + (it.pinned ? "شيل التثبيت" : "ثبّتها") + '" aria-label="تثبيت">' +
          '<svg viewBox="0 0 24 24" fill="' + (it.pinned ? "currentColor" : "none") + '" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"><path d="M12 3.5l2.6 5.3 5.9.9-4.3 4.1 1 5.8-5.2-2.8-5.2 2.8 1-5.8L3.5 9.7l5.9-.9z"/></svg>' +
        '</button>' +
      '</div>' +
      (shot ? '<div class="thumb" data-shot="' + esc(it.id) + '"><img alt="" src="' + shot + '" /></div>' : '') +
      '<div class="card-foot">' +
        (c ? '<span class="tag-cat"><span class="dot" style="background:' + esc(c.color) + '"></span>' + esc(c.name) + '</span>' : "") +
        tags +
        '<button class="pill ' + esc(it.status) + '" data-status="' + esc(it.id) + '">' + STATUS[it.status] + '</button>' +
        (it.prio ? '<button class="tag prio lvl' + it.prio + '" data-prio="' + esc(it.id) + '" title="' + PRIO[it.prio] + '">' + ICO.flag + PRIO[it.prio] + '</button>' : "") +
        extras +
        '<span class="when">' + esc(fmtDate(it.created)) + '</span>' +
      '</div>' +
    '</article>';
  }

  function renderView(){
    var box = $("list");
    if(ui.view === "stats"){ box.innerHTML = statsHTML(); return; }
    if(ui.view === "trash"){ box.innerHTML = trashHTML(); return; }
    if(ui.view === "week"){ box.innerHTML = weekHTML(); return; }
    if(ui.view === "reminders"){ box.innerHTML = remindersView(); return; }
    if(ui.view === "projects"){ box.innerHTML = projectsView(); return; }
    if(ui.view === "project"){
      var pj = activeIdeas().filter(function(i){ return i.project === ui.project; });
      box.innerHTML = pj.length ? pj.map(function(i){ return cardHTML(i); }).join("") : emptyHTML("المشروع ده لسه فاضي. افتح أي فكرة واختار المشروع.");
      return;
    }
    if(ui.view === "archive"){
      var a = archivedIdeas();
      box.innerHTML = a.length ? a.map(function(it){ return cardHTML(it, { archived:true }); }).join("")
        : emptyHTML("مفيش أفكار مؤرشفة. لو حبيت تخبّي فكرة من غير ما تمسحها، افتحها واختار أرشيف.");
      return;
    }
    var items = filtered();
    var pinned = items.filter(function(i){ return i.pinned; });
    var rest = items.filter(function(i){ return !i.pinned; });
    var html = "";
    if(!items.length){
      html = emptyHTML((ui.q || ui.cat !== "all" || ui.status !== "all")
        ? "مفيش حاجة مطابقة للفلتر ده."
        : "لسه مفيش أفكار. أول فكرة تيجي في بالك اكتبها فوق وسجّلها.");
    } else {
      if(pinned.length && ui.cat !== "__pin"){
        html += '<div class="section-title"><svg viewBox="0 0 24 24" fill="currentColor"><path d="M12 3.5l2.6 5.3 5.9.9-4.3 4.1 1 5.8-5.2-2.8-5.2 2.8 1-5.8L3.5 9.7l5.9-.9z"/></svg> مثبتة</div>';
        html += pinned.map(function(i){ return cardHTML(i); }).join("");
        if(rest.length) html += '<div class="section-title">الباقي</div>';
      }
      html += rest.map(function(i){ return cardHTML(i); }).join("");
    }
    box.innerHTML = html;
    var filtering = !!ui.q || ui.cat !== "all" || ui.status !== "all";
    $("result-count").textContent = filtering ? resultLabel(items.length) : "";
  }

  function emptyHTML(msg){
    return '<div class="empty"><div class="big">✦</div><p>' + esc(msg) + '</p></div>';
  }

  function trashHTML(){
    var rows = trashedIdeas();
    if(!rows.length) return emptyHTML("السلة فاضية. أي فكرة تمسحها هتستنى هنا لحد ما ترجّعها أو تفضّي السلة.");
    return '<p class="hint" style="margin:0 2px 10px">أفكارك هنا لسه موجودة. رجّعها أو امسحها نهائي.</p>' +
      rows.map(function(it){
        return '<article class="card trow" data-id="' + esc(it.id) + '">' +
          '<p class="card-text">' + esc(it.text) + '</p>' +
          '<div class="card-foot"><span class="meta">اتحذفت ' + esc(fmtDate(it.deletedAt)) + '</span>' +
          '<span class="when"></span></div>' +
          '<div class="tbtns"><button class="btn ghost sm" data-restore="' + esc(it.id) + '">رجّعها</button>' +
          '<button class="btn danger sm" data-purge="' + esc(it.id) + '">امسح نهائي</button></div>' +
        '</article>';
      }).join("") +
      '<button class="btn danger wide" data-emptytrash="1">فضّي السلة كلها</button>';
  }

  function bar(name, n, max, color){
    var pct = (max && n) ? Math.max(5, Math.round(n * 100 / max)) : 0;
    return '<div class="barrow"><span class="bname">' + esc(name) + '</span>' +
      '<span class="bar"><i style="width:' + pct + '%;background:' + (color || "var(--accent)") + '"></i></span>' +
      '<span class="bval">' + n + '</span></div>';
  }

  function statsHTML(){
    var all = state.ideas;
    var act = activeIdeas(), arch = archivedIdeas(), trash = trashedIdeas();
    var week = act.filter(function(i){ return (Date.now() - new Date(i.created).getTime()) < 7*86400000; }).length;
    var byStatus = { "new":0, doing:0, done:0 };
    act.forEach(function(i){ byStatus[i.status]++; });
    var maxStatus = Math.max(byStatus["new"], byStatus.doing, byStatus.done, 1);
    var cats = state.cats.map(function(c){
      return { name:c.name, color:c.color, n: act.filter(function(i){ return i.cat === c.id; }).length };
    }).sort(function(a,b){ return b.n - a.n; });
    var maxCat = Math.max.apply(null, cats.map(function(c){ return c.n; }).concat([1]));
    var noCat = act.filter(function(i){ return !i.cat; }).length;
    var pinned = act.filter(function(i){ return i.pinned; }).length;
    var urgent = act.filter(function(i){ return i.prio === 2; }).length;
    return '<div class="stat-grid">' +
        '<div class="stat"><b>' + act.length + '</b><span>أفكار شغالة</span></div>' +
        '<div class="stat"><b>' + byStatus.done + '</b><span>خلصت</span></div>' +
        '<div class="stat"><b>' + week + '</b><span>آخر 7 أيام</span></div>' +
        '<div class="stat"><b>' + pinned + '</b><span>مثبتة</span></div>' +
      '</div>' +
      '<h3 class="panel-h">بالحالة</h3>' +
      bar("جديدة", byStatus["new"], maxStatus) +
      bar("شغال عليها", byStatus.doing, maxStatus, "var(--amber)") +
      bar("خلصت", byStatus.done, maxStatus, "var(--green)") +
      '<h3 class="panel-h">بالبند</h3>' +
      cats.map(function(c){ return bar(c.name, c.n, maxCat, c.color); }).join("") +
      (noCat ? bar("بدون بند", noCat, maxCat, "var(--ink3)") : "") +
      '<h3 class="panel-h">حاجات تانية</h3>' +
      '<div class="facts">' +
        '<div><span>مؤرشفة</span><b>' + arch.length + '</b></div>' +
        '<div><span>في السلة</span><b>' + trash.length + '</b></div>' +
        '<div><span>عاجلة</span><b>' + urgent + '</b></div>' +
        '<div><span>كل الأفكار من الأول</span><b>' + all.length + '</b></div>' +
      '</div>';
  }

  // ---------- actions ----------
  function addIdea(){
    var ta = $("text");
    var text = ta.value.trim();
    if(!text) return;
    var cat = ui.draftCat || state.lastCat || (state.cats[0] && state.cats[0].id) || null;
    state.lastCat = cat;
    state.ideas.unshift({
      id: uid(), text: text, cat: cat, tags: tagsOf(text),
      status: "new", pinned: false, prio: 0, effort: 0,
      archived: false, deletedAt: null, place: null,
      created: new Date().toISOString(), updated: new Date().toISOString()
    });
    ta.value = ""; autoGrow(ta);
    save(); render();
    toast("اتسجلت ✓");
    ta.focus();
  }

  function togglePin(id){
    var it = byId(id); if(!it) return;
    it.pinned = !it.pinned; it.updated = new Date().toISOString();
    save(); render();
    toast(it.pinned ? "اتثبتت ★" : "شيلنا التثبيت");
  }
  function cycleStatus(id){
    var it = byId(id); if(!it) return;
    it.status = it.status === "new" ? "doing" : it.status === "doing" ? "done" : "new";
    it.doneAt = it.status === "done" ? new Date().toISOString() : null;
    it.updated = new Date().toISOString();
    save(); render();
  }
  function cyclePrio(id){
    var it = byId(id); if(!it) return;
    it.prio = it.prio === 0 ? 1 : it.prio === 1 ? 2 : 0;
    it.updated = new Date().toISOString();
    save(); render();
    toast(it.prio ? ("أولوية: " + PRIO[it.prio]) : "شيلنا الأولوية");
  }
  function deleteIdea(id){
    var it = byId(id); if(!it) return;
    it.deletedAt = new Date().toISOString();
    it.pinned = false;
    save(); render(); closeSheet();
    toast("اتحذفت، في السلة", { label:"رجّعها", fn: function(){ restoreIdea(id); } });
  }
  function restoreIdea(id){
    var it = byId(id); if(!it) return;
    it.deletedAt = null;
    save(); render(); closeSheet();
    toast("رجعت ✓");
  }
  function purgeIdea(id){
    delImg(id);
    state.ideas = state.ideas.filter(function(i){ return i.id !== id; });
    save(); render(); closeSheet();
    toast("اتمسحت نهائي");
  }
  function emptyTrash(){
    var n = trashedIdeas().length;
    trashedIdeas().forEach(function(i){ delImg(i.id); });
    state.ideas = state.ideas.filter(function(i){ return !i.deletedAt; });
    save(); render(); closeSheet();
    toast("اتمسحت " + n + " فكرة نهائي");
  }
  function toggleArchive(id){
    var it = byId(id); if(!it) return;
    it.archived = !it.archived;
    it.updated = new Date().toISOString();
    save(); render(); closeSheet();
    toast(it.archived ? "اتأرشفت" : "رجعت للأفكار");
  }

  function randomIdea(){
    var pool = activeIdeas();
    if(!pool.length){ toast("لسه مفيش أفكار في الأرشيف"); return; }
    ui.view = "list"; ui.cat = "all"; ui.status = "all"; ui.q = "";
    $("q").value = ""; $("q-clear").hidden = true; $("status-filter").value = "all";
    render();
    var pick = pool[Math.floor(Math.random()*pool.length)];
    var el = document.querySelector('[data-id="' + pick.id + '"]');
    if(el){
      el.scrollIntoView({ behavior:"smooth", block:"center" });
      el.classList.add("flash");
      setTimeout(function(){ el.classList.remove("flash"); }, 2200);
    }
    toast("دي فكرة من الأرشيف");
  }

  function backup(){
    var data = JSON.stringify({ app:"fekra", v:2, exported:new Date().toISOString(), theme:state.theme, cats:state.cats, ideas:state.ideas }, null, 2);
    var d = new Date();
    var name = "fekra-backup-" + d.getFullYear() + "-" + ("0"+(d.getMonth()+1)).slice(-2) + "-" + ("0"+d.getDate()).slice(-2) + ".json";
    if(window.FekraNative && window.FekraNative.saveFile){
      try{ window.FekraNative.saveFile(name, data); toast("بتتحفظ في Downloads/Fekra"); return; }
      catch(e){}
    }
    try{
      var blob = new Blob([data], { type:"application/json" });
      var url = URL.createObjectURL(blob);
      var a = document.createElement("a");
      a.href = url; a.download = name;
      document.body.appendChild(a); a.click(); a.remove();
      setTimeout(function(){ URL.revokeObjectURL(url); }, 4000);
      toast("نزلت النسخة الاحتياطية");
    }catch(e){ sheetText(data, name); }
  }

  function importFile(file){
    var reader = new FileReader();
    reader.onload = function(){
      var p;
      try{ p = JSON.parse(String(reader.result)); }catch(e){ toast("الملف مش مقروء"); return; }
      var ideas = Array.isArray(p.ideas) ? p.ideas : (Array.isArray(p) ? p : null);
      if(!ideas){ toast("الملف مش نسخة من فكرة"); return; }
      var added = 0;
      ideas.forEach(function(raw){
        var it = normalize(raw);
        if(!it) return;
        var exists = state.ideas.some(function(x){ return x.id === it.id || (x.text === it.text && x.created === it.created); });
        if(exists) return;
        state.ideas.push(it); added++;
      });
      if(Array.isArray(p.cats)){
        p.cats.forEach(function(c){
          if(!c || !c.name) return;
          if(!state.cats.some(function(x){ return x.id === c.id || x.name === c.name; }))
            state.cats.push({ id: c.id || ("c"+Date.now().toString(36)), name:String(c.name), color:c.color || COLORS[state.cats.length % COLORS.length] });
        });
      }
      save(); render();
      toast(added ? ("اتضافت " + added + " فكرة") : "كل الأفكار دي موجودة عندك بالفعل");
    };
    reader.readAsText(file);
  }

  function copyText(t){
    var ta = document.createElement("textarea");
    ta.value = t; ta.setAttribute("readonly","");
    ta.style.position = "fixed"; ta.style.opacity = "0"; ta.style.top = "0";
    document.body.appendChild(ta);
    ta.select();
    var ok = false;
    try{ ok = document.execCommand("copy"); }catch(e){ ok = false; }
    ta.remove();
    return ok;
  }

  function shareIdea(it){
    var c = catOf(it.cat);
    var txt = it.text + (c ? "\n— " + c.name : "") + "\n#فكرة";
    if(navigator.share){
      navigator.share({ title:"فكرة", text: txt }).catch(function(){});
      return;
    }
    if(window.FekraNative && window.FekraNative.shareText){
      try{ window.FekraNative.shareText(txt); return; }catch(e){}
    }
    if(copyText(txt)) toast("اتنسخت، الصقها في أي مكان");
    else toast("المشاركة مش متاحة هنا");
  }

  function attachPlace(id){
    if(!navigator.geolocation){ toast("المتصفح مش بيدعم تحديد المكان"); return; }
    toast("بحدد مكانك…");
    navigator.geolocation.getCurrentPosition(function(pos){
      var it = byId(id); if(!it) return;
      it.place = {
        lat: +pos.coords.latitude.toFixed(5),
        lon: +pos.coords.longitude.toFixed(5),
        acc: Math.round(pos.coords.accuracy || 0),
        at: new Date().toISOString()
      };
      it.updated = new Date().toISOString();
      save(); render(); editSheet(id);
      toast("اتربط المكان ✓");
    }, function(){ toast("معرفتش أجيب المكان، اتأكد إن الموقع مفتوح للمتصفح"); },
    { enableHighAccuracy:true, timeout:12000, maximumAge:60000 });
  }
  function removePlace(id){
    var it = byId(id); if(!it) return;
    it.place = null; it.updated = new Date().toISOString();
    save(); render(); editSheet(id);
    toast("شيلنا المكان");
  }

  // ---------- sheets ----------
  var scrim = $("scrim"), sheet = $("sheet");
  var S = { mode:null, id:null, cat:null, status:null, prio:null, effort:null, color:null };

  function openSheet(html){
    clearToast();
    sheet.innerHTML = html;
    scrim.hidden = false;
    document.body.classList.add("sheet-open");
    document.body.style.overflow = "hidden";
    var first = sheet.querySelector("textarea,input");
    if(first) setTimeout(function(){ first.focus(); }, 60);
  }
  function closeSheet(){
    scrim.hidden = true; sheet.innerHTML = "";
    document.body.classList.remove("sheet-open");
    document.body.style.overflow = "";
    S.mode = null; S.id = null;
  }
  scrim.addEventListener("click", function(e){ if(e.target === scrim) closeSheet(); });
  document.addEventListener("keydown", function(e){ if(e.key === "Escape" && !scrim.hidden) closeSheet(); });

  function setPressed(nodes, active){
    Array.prototype.forEach.call(nodes, function(n){ n.setAttribute("aria-pressed", String(n === active)); });
  }

  sheet.addEventListener("click", function(e){
    if(e.target.closest("[data-close]")){ closeSheet(); return; }
    if(S.mode === "edit") onEditClick(e);
    else if(S.mode === "cats") onCatsClick(e);
    else if(S.mode === "pick") onPickClick(e);
    else if(S.mode === "menu") onMenuClick(e);
    else if(S.mode === "themes") onThemesClick(e);
    else if(S.mode === "templates") onTemplatesClick(e);
    else if(S.mode === "sketch") onSketchClick(e);
    else if(S.mode === "pin") onPinClick(e);
    else if(S.mode === "work") onWorkClick(e);
    else if(S.mode === "proj") onProjClick(e);
    else if(S.mode === "sync") onSyncClick(e);
  });
  sheet.addEventListener("change", function(e){
    if(S.mode !== "cats") return;
    var n = e.target.closest("[data-catname]");
    if(!n) return;
    var c = catOf(n.getAttribute("data-catname"));
    var v = n.value.trim();
    if(c && v){ c.name = v; save(); render(); }
  });

  function editSheet(id){
    var it = byId(id); if(!it) return;
    S.mode = "edit"; S.id = id; S.cat = it.cat; S.status = it.status; S.prio = it.prio; S.effort = it.effort; S.project = it.project;
    var cats = state.cats.map(function(c){
      return '<button class="chip" data-ecat="' + esc(c.id) + '" aria-pressed="' + (it.cat===c.id) + '">' +
             '<span class="dot" style="background:' + esc(c.color) + '"></span>' + esc(c.name) + '</button>';
    }).join("") + '<button class="chip" data-ecat="" aria-pressed="' + (!it.cat) + '">بدون بند</button>';
    var sts = ["new","doing","done"].map(function(st){
      return '<button class="chip" data-estatus="' + st + '" aria-pressed="' + (it.status===st) + '">' + STATUS[st] + '</button>';
    }).join("");
    var prios = '<button class="chip" data-eprio="0" aria-pressed="' + (it.prio===0) + '">عادي</button>' +
      '<button class="chip" data-eprio="1" aria-pressed="' + (it.prio===1) + '">مهم</button>' +
      '<button class="chip" data-eprio="2" aria-pressed="' + (it.prio===2) + '">عاجل</button>';
    var efforts = '<button class="chip" data-eeffort="0" aria-pressed="' + (it.effort===0) + '">مش محدد</button>' +
      [1,2,3].map(function(n){
        return '<button class="chip" data-eeffort="' + n + '" aria-pressed="' + (it.effort===n) + '">' + EFFORT[n] + '</button>';
      }).join("");
    var projects = state.projects.map(function(pr){
      return '<button class="chip" data-eproject="' + esc(pr.id) + '" aria-pressed="' + (it.project===pr.id) + '"><span class="dot" style="background:' + esc(pr.color) + '"></span>' + esc(pr.name) + '</button>';
    }).join("") + '<button class="chip" data-eproject="" aria-pressed="' + (!it.project) + '">بدون مشروع</button>';
    var imgUrl = it.img ? getImg(it.id) : null;
    var media = imgUrl
      ? '<div class="media-row"><div class="thumb" data-shot="' + esc(it.id) + '"><img alt="" src="' + imgUrl + '" /></div>' +
        '<button class="chip" data-cam="1">' + ICO.cam + ' صورة تانية</button><button class="chip" data-sketch="1">' + ICO.pen + ' رسمة</button>' +
        '<button class="chip" data-imgdel="1">شيل الصورة</button></div>'
      : '<div class="media-row"><button class="chip" data-cam="1">' + ICO.cam + ' صورة</button><button class="chip" data-sketch="1">' + ICO.pen + ' رسمة</button></div>';
    var remChips = '<div class="row-chips">' +
      '<button class="chip" data-rem="60">بعد ساعة</button>' +
      '<button class="chip" data-rem="180">بعد 3 ساعات</button>' +
      '<button class="chip" data-rem="tomorrow">بكرة الصبح</button>' +
      '<button class="chip" data-rem="week">الأسبوع الجاي</button></div>';
    var remNow = it.remindAt
      ? '<div class="placerow" style="margin-top:8px"><span>' + ICO.bell + ' ' + esc(whenLabel(it.remindAt)) + '</span>' +
        '<button class="linkbtn" data-remoff="1">شيل التذكير</button></div>'
      : '';
    var place = it.place
      ? '<div class="placerow"><span>' + ICO.pin + ' متسجل' + (it.place.acc ? ' (دقة ~' + it.place.acc + 'م)' : '') + '</span>' +
        '<a href="https://www.google.com/maps/search/?api=1&query=' + it.place.lat + ',' + it.place.lon + '" target="_blank" rel="noopener">افتح الخريطة</a>' +
        '<button class="linkbtn" data-placeoff="1">شيل</button></div>'
      : '<button class="chip" data-placeon="1">' + ICO.pin + ' اربط المكان الحالي</button>';
    openSheet(
      '<div class="sheet-head"><h2 id="sheet-title">تعديل الفكرة</h2><button class="x" data-close="1" aria-label="قفل">✕</button></div>' +
      '<textarea id="edit-text" aria-label="نص الفكرة">' + esc(it.text) + '</textarea>' +
      '<label class="lbl">البند</label><div class="row-chips">' + cats + '</div>' +
      '<label class="lbl">الحالة</label><div class="row-chips">' + sts + '</div>' +
      '<label class="lbl">الأولوية</label><div class="row-chips">' + prios + '</div>' +
      '<label class="lbl">الصعوبة</label><div class="row-chips">' + efforts + '</div>' +
      '<label class="lbl">المشروع</label><div class="row-chips">' + projects + '</div>' +
      '<label class="lbl">المكان</label><div class="row-chips">' + place + '</div>' +
      '<label class="lbl">صورة أو رسمة</label>' + media +
      '<label class="lbl">تذكير</label>' + remChips + remNow +
      '<p class="hint">حط #وسم جوه النص لو عايز تلاقيها بالبحث بعدين.</p>' +
      '<div class="btns"><button class="btn danger" data-del="' + esc(it.id) + '">حذف</button>' +
      '<button class="btn ghost" data-share="' + esc(it.id) + '">مشاركة</button>' +
      '<button class="btn primary" data-save="1">حفظ</button></div>' +
      '<div class="btns"><button class="btn ghost" data-archive="' + esc(it.id) + '">' + (it.archived ? "رجّع من الأرشيف" : "أرشفة") + '</button></div>'
    );
  }

  function onEditClick(e){
    var c = e.target.closest("[data-ecat]");
    if(c){ S.cat = c.getAttribute("data-ecat") || null; setPressed(sheet.querySelectorAll("[data-ecat]"), c); return; }
    var st = e.target.closest("[data-estatus]");
    if(st){ S.status = st.getAttribute("data-estatus"); setPressed(sheet.querySelectorAll("[data-estatus]"), st); return; }
    var pr = e.target.closest("[data-eprio]");
    if(pr){ S.prio = +pr.getAttribute("data-eprio"); setPressed(sheet.querySelectorAll("[data-eprio]"), pr); return; }
    var ef = e.target.closest("[data-eeffort]");
    if(ef){ S.effort = +ef.getAttribute("data-eeffort"); setPressed(sheet.querySelectorAll("[data-eeffort]"), ef); return; }
    var pj = e.target.closest("[data-eproject]");
    if(pj){ S.project = pj.getAttribute("data-eproject") || null; setPressed(sheet.querySelectorAll("[data-eproject]"), pj); return; }
    var rm = e.target.closest("[data-rem]");
    if(rm){
      var kind = rm.getAttribute("data-rem"), when = new Date();
      if(kind === "tomorrow"){ when.setDate(when.getDate() + 1); when.setHours(9, 0, 0, 0); }
      else if(kind === "week"){ when.setDate(when.getDate() + 7); when.setHours(9, 0, 0, 0); }
      else { when = new Date(Date.now() + (+kind) * 60000); }
      S.remindAt = when.toISOString();
      var itr = byId(S.id);
      if(itr){ itr.remindAt = S.remindAt; itr.notified = false; save(); render(); }
      editSheet(S.id); toast("التذكير اتظبط: " + whenLabel(S.remindAt));
      return;
    }
    if(e.target.closest("[data-remoff]")){
      var ito = byId(S.id); if(!ito) return;
      ito.remindAt = null; ito.notified = false; save(); render(); editSheet(S.id); toast("شيلنا التذكير");
      return;
    }
    if(e.target.closest("[data-cam]")){ $("cam-in").click(); return; }
    if(e.target.closest("[data-sketch]")){ sketchSheet(S.id); return; }
    if(e.target.closest("[data-imgdel]")){
      var itm = byId(S.id); if(!itm) return;
      delImg(itm.id); itm.img = false; itm.updated = new Date().toISOString();
      save(); render(); editSheet(itm.id); toast("شيلنا الصورة");
      return;
    }
    if(e.target.closest("[data-placeon]")){ attachPlace(S.id); return; }
    if(e.target.closest("[data-placeoff]")){ removePlace(S.id); return; }
    if(e.target.closest("[data-share]")){ var sh = byId(S.id); if(sh) shareIdea(sh); return; }
    if(e.target.closest("[data-archive]")){ toggleArchive(S.id); return; }
    if(e.target.closest("[data-save]")){
      var it = byId(S.id); if(!it) return;
      var t = sheet.querySelector("#edit-text").value.trim();
      if(!t){ toast("النص فاضي"); return; }
      it.text = t; it.tags = tagsOf(t); it.cat = S.cat; it.status = S.status; it.prio = S.prio; it.effort = S.effort; it.project = S.project;
      it.doneAt = it.status === "done" ? (it.doneAt || new Date().toISOString()) : null;
      it.updated = new Date().toISOString();
      save(); render(); closeSheet(); toast("اتحفظت ✓");
      return;
    }
    var d = e.target.closest("[data-del]");
    if(d){ deleteIdea(d.getAttribute("data-del")); }
  }

  function pickSheet(){
    var cur = draftCat();
    S.mode = "pick";
    openSheet(
      '<div class="sheet-head"><h2 id="sheet-title">الفكرة دي تحت بند إيه؟</h2><button class="x" data-close="1" aria-label="قفل">✕</button></div>' +
      '<div class="row-chips">' + state.cats.map(function(c){
        return '<button class="chip" data-pick="' + esc(c.id) + '" aria-pressed="' + (!!cur && cur.id===c.id) + '">' +
               '<span class="dot" style="background:' + esc(c.color) + '"></span>' + esc(c.name) + '</button>';
      }).join("") +
      '<button class="chip" data-pick="" aria-pressed="' + (!cur) + '">بدون بند</button>' +
      '<button class="chip add" id="pick-new">+ بند جديد</button></div>'
    );
  }
  function onPickClick(e){
    var p = e.target.closest("[data-pick]");
    if(p){
      var id = p.getAttribute("data-pick") || null;
      ui.draftCat = id; state.lastCat = id;
      save(); renderCatPick(); closeSheet();
      return;
    }
    if(e.target.closest("#pick-new")) catsSheet();
  }

  function catsSheet(){
    S.mode = "cats"; S.color = COLORS[0];
    var rows = state.cats.map(function(c){
      return '<div class="cat-row" data-catrow="' + esc(c.id) + '">' +
        '<input value="' + esc(c.name) + '" data-catname="' + esc(c.id) + '" aria-label="اسم البند" />' +
        '<button class="btn danger" style="height:42px;flex:0 0 auto;padding:0 12px" data-catdel="' + esc(c.id) + '" title="حذف البند">✕</button>' +
      '</div>';
    }).join("");
    openSheet(
      '<div class="sheet-head"><h2 id="sheet-title">البنود</h2><button class="x" data-close="1" aria-label="قفل">✕</button></div>' +
      '<p class="hint" style="margin-top:0">غيّر الاسم براحتك. لو حذفت بند، أفكاره هتفضل موجودة من غير بند.</p>' +
      rows +
      '<label class="lbl">بند جديد</label>' +
      '<div class="cat-row"><input id="new-cat" placeholder="اسم البند…" aria-label="اسم البند الجديد" /></div>' +
      '<div class="swatches">' + COLORS.map(function(c,i){
        return '<button class="sw" data-color="' + c + '" style="background:' + c + '" aria-pressed="' + (i===0) + '" aria-label="لون"></button>';
      }).join("") + '</div>' +
      '<div class="btns"><button class="btn primary" id="add-cat">ضيف البند</button></div>'
    );
  }
  function onCatsClick(e){
    var sw = e.target.closest("[data-color]");
    if(sw){ S.color = sw.getAttribute("data-color"); setPressed(sheet.querySelectorAll("[data-color]"), sw); return; }
    var del = e.target.closest("[data-catdel]");
    if(del){
      var id = del.getAttribute("data-catdel");
      state.cats = state.cats.filter(function(c){ return c.id !== id; });
      state.ideas.forEach(function(i){ if(i.cat === id) i.cat = null; });
      if(ui.cat === id) ui.cat = "all";
      if(ui.draftCat === id) ui.draftCat = null;
      if(state.lastCat === id) state.lastCat = null;
      save(); render(); catsSheet(); toast("اتحذف البند");
      return;
    }
    if(e.target.closest("#add-cat")){
      var inp = sheet.querySelector("#new-cat");
      var name = inp.value.trim();
      if(!name){ toast("اكتب اسم البند"); return; }
      state.cats.push({ id: "c" + Date.now().toString(36), name: name, color: S.color });
      save(); render(); catsSheet(); toast("اتضاف البند ✓");
    }
  }


  // ---------- v3 sheets ----------
  function sketchSheet(id){
    S.mode = "sketch"; S.id = id;
    openSheet(
      '<div class="sheet-head"><h2 id="sheet-title">رسمة سريعة</h2><button class="x" data-close="1" aria-label="قفل">✕</button></div>' +
      '<p class="hint" style="margin-top:0">ارسم بإصبعك، والرسمة بتتحفظ مع الفكرة.</p>' +
      '<canvas id="sketch" width="720" height="720"></canvas>' +
      '<div class="btns"><button class="btn ghost" data-sketchclear="1">امسح الكل</button><button class="btn primary" data-sketchsave="1">حفظ الرسمة</button></div>'
    );
    initSketch();
  }
  function initSketch(){
    var cv = sheet.querySelector("#sketch"); if(!cv) return;
    var ctx = cv.getContext("2d");
    ctx.fillStyle = "#15181d"; ctx.fillRect(0, 0, cv.width, cv.height);
    ctx.lineWidth = 7; ctx.lineCap = "round"; ctx.lineJoin = "round"; ctx.strokeStyle = "#efe7d6"; ctx.fillStyle = "#efe7d6";
    var on = false, lx = 0, ly = 0;
    function pt(e){ var r = cv.getBoundingClientRect(); return { x: (e.clientX - r.left) * cv.width / r.width, y: (e.clientY - r.top) * cv.height / r.height }; }
    cv.addEventListener("pointerdown", function(e){
      e.preventDefault(); on = true; var q = pt(e); lx = q.x; ly = q.y;
      ctx.beginPath(); ctx.arc(q.x, q.y, 3.6, 0, 7); ctx.fill();
    });
    cv.addEventListener("pointermove", function(e){
      if(!on) return; e.preventDefault(); var q = pt(e);
      ctx.beginPath(); ctx.moveTo(lx, ly); ctx.lineTo(q.x, q.y); ctx.stroke(); lx = q.x; ly = q.y;
    });
    cv.addEventListener("pointerup", function(){ on = false; });
    cv.addEventListener("pointercancel", function(){ on = false; });
  }
  function onSketchClick(e){
    var cv = sheet.querySelector("#sketch"); if(!cv) return;
    if(e.target.closest("[data-sketchclear]")){
      var ctx = cv.getContext("2d"); ctx.fillStyle = "#15181d"; ctx.fillRect(0, 0, cv.width, cv.height);
      return;
    }
    if(e.target.closest("[data-sketchsave]")){
      var it = byId(S.id); if(!it) return;
      var url = cv.toDataURL("image/jpeg", 0.8);
      if(!setImg(it.id, url)) return;
      it.img = true; it.updated = new Date().toISOString();
      save(); render(); closeSheet(); toast("اتحفظت الرسمة ✓");
    }
  }

  function pinSheet(){
    S.mode = "pin";
    var on = !!getPin();
    openSheet(
      '<div class="sheet-head"><h2 id="sheet-title">قفل بـ PIN</h2><button class="x" data-close="1" aria-label="قفل">✕</button></div>' +
      (on
        ? '<p class="hint" style="margin-top:0">القفل شغال. ده قفل بسيط على المتصفح ده: بيمنع حد يفتح التطبيق من غير الرقم، بس مش تشفير للبيانات.</p>' +
          '<div class="btns"><button class="btn danger" data-pinoff="1">شيل القفل</button><button class="btn primary" data-pinchange="1">تغيير الرقم</button></div>'
        : '<p class="hint" style="margin-top:0">اختار 4 أرقام. القفل بسيط وبيمنع حد يفتح التطبيق من غير الرقم، ومش تشفير للبيانات.</p>' +
          '<div class="cat-row"><input id="pin-new" inputmode="numeric" maxlength="4" placeholder="4 أرقام" aria-label="الرقم السري" /></div>' +
          '<div class="btns"><button class="btn primary wide" data-pinset="1">فعّل القفل</button></div>')
    );
  }
  function onPinClick(e){
    if(e.target.closest("[data-pinoff]")){ setPin(null); closeSheet(); toast("اتشال القفل"); return; }
    if(e.target.closest("[data-pinchange]")){
      var n1 = prompt("الرقم الجديد (4 أرقام)");
      if(n1 == null) return;
      n1 = String(n1).trim();
      if(!/^\d{4}$/.test(n1)){ toast("لازم 4 أرقام"); return; }
      setPin(n1); closeSheet(); toast("اتغير الرقم");
      return;
    }
    if(e.target.closest("[data-pinset]")){
      var el = sheet.querySelector("#pin-new");
      var v = el ? String(el.value).trim() : "";
      if(!/^\d{4}$/.test(v)){ toast("لازم 4 أرقام"); return; }
      setPin(v); closeSheet(); toast("القفل اتفعّل");
    }
  }

  function projectSheet(id){
    S.mode = "proj"; S.projId = id || null;
    var p = id ? projOf(id) : null;
    openSheet(
      '<div class="sheet-head"><h2 id="sheet-title">' + (p ? "تعديل المشروع" : "مشروع جديد") + '</h2><button class="x" data-close="1" aria-label="قفل">✕</button></div>' +
      '<div class="cat-row"><input id="new-proj" placeholder="اسم المشروع…" aria-label="اسم المشروع" value="' + (p ? esc(p.name) : "") + '" /></div>' +
      '<p class="hint">المشروع بيجمع أفكار تحت بعض، وبيوريك كام فكرة خلصت من الإجمالي.</p>' +
      '<div class="btns"><button class="btn primary wide" data-projsave="1">' + (p ? "احفظ الاسم" : "اعمل المشروع") + '</button></div>' +
      (p ? '<div class="btns"><button class="btn danger wide" data-projdel="1">امسح المشروع</button></div>' : '')
    );
  }
  function onProjClick(e){
    if(e.target.closest("[data-projdel]")){
      var pid = S.projId; if(!pid) return;
      var pj = projOf(pid);
      if(!confirm("هتمسح مشروع " + (pj ? pj.name : "") + "؟ الأفكار نفسها مش هتتمسح.")) return;
      state.projects = state.projects.filter(function(x){ return x.id !== pid; });
      state.ideas.forEach(function(i){ if(i.project === pid) i.project = null; });
      if(ui.view === "project" && ui.project === pid){ ui.view = "projects"; ui.project = null; }
      save(); render(); closeSheet(); toast("اتمسح المشروع، والأفكار لسه موجودة");
      return;
    }
    if(!e.target.closest("[data-projsave]")) return;
    var el = sheet.querySelector("#new-proj");
    var name = el ? el.value.trim() : "";
    if(!name){ toast("اكتب اسم المشروع"); return; }
    if(S.projId){
      var p = projOf(S.projId);
      if(p){ p.name = name; save(); render(); closeSheet(); toast("اتحفظ الاسم"); }
      return;
    }
    var id = "p" + Date.now().toString(36);
    state.projects.push({ id: id, name: name, color: COLORS[state.projects.length % COLORS.length] });
    save(); render(); closeSheet(); toast("اتعمل المشروع");
  }

  function workSheet(){
    S.mode = "work";
    openSheet(
      '<div class="sheet-head"><h2 id="sheet-title">وضع الشغل — محضر سريع</h2><button class="x" data-close="1" aria-label="قفل">✕</button></div>' +
      '<label class="lbl">الاجتماع أو الموضوع</label><div class="cat-row"><input id="w-title" placeholder="مثال: اجتماع المشروع" /></div>' +
      '<label class="lbl">الحضور</label><div class="cat-row"><input id="w-people" placeholder="الأسماء" /></div>' +
      '<label class="lbl">النقط المهمة</label><textarea id="w-points" placeholder="كل نقطة في سطر"></textarea>' +
      '<label class="lbl">القرارات</label><textarea id="w-dec" placeholder="اللي اتقرر"></textarea>' +
      '<label class="lbl">المطلوب مني</label><textarea id="w-todo" placeholder="مهام وميعادها"></textarea>' +
      '<div class="btns"><button class="btn primary wide" data-worksave="1">احفظ المحضر</button></div>'
    );
  }
  function onWorkClick(e){
    if(!e.target.closest("[data-worksave]")) return;
    function val(id){ var el = sheet.querySelector(id); return el ? el.value.trim() : ""; }
    var title = val("#w-title"), people = val("#w-people"), points = val("#w-points"), dec = val("#w-dec"), todo = val("#w-todo");
    if(!title && !points && !dec && !todo){ toast("اكتب حاجة الأول"); return; }
    function bullets(v){ return v.split("\n").map(function(l){ return l.trim(); }).filter(Boolean).map(function(l){ return "• " + l; }).join("\n"); }
    var lines = ["محضر: " + (title || "اجتماع")];
    if(people) lines.push("الحضور: " + people);
    if(points) lines.push("النقط:\n" + bullets(points));
    if(dec) lines.push("القرارات:\n" + bullets(dec));
    if(todo) lines.push("المطلوب:\n" + bullets(todo));
    var text = lines.join("\n") + " #اجتماع";
    var wc = state.cats.filter(function(c){ return c.name === "شغل"; })[0] || null;
    var it = normalize({ text: text, cat: wc ? wc.id : null, status: "doing", created: new Date().toISOString() });
    if(!it) return;
    it.tags = tagsOf(text);
    state.ideas.push(it);
    save(); render(); closeSheet(); toast("اتحفظ المحضر ✓");
  }

  // ---------- v3 views ----------
  function weekIdeas(){
    var cut = Date.now() - 7 * 86400000;
    return state.ideas.filter(function(i){ return !i.deletedAt && new Date(i.created).getTime() >= cut; });
  }
  function weekHTML(){
    var cut = Date.now() - 7 * 86400000;
    var act = activeIdeas();
    var added = weekIdeas();
    var done = state.ideas.filter(function(i){ return i.doneAt && new Date(i.doneAt).getTime() >= cut; });
    var urgent = act.filter(function(i){ return i.prio === 2; });
    var counts = {};
    added.forEach(function(i){ var k = i.cat || "none"; counts[k] = (counts[k] || 0) + 1; });
    var top = Object.keys(counts).sort(function(a,b){ return counts[b] - counts[a]; })[0];
    var topName = (top && top !== "none") ? ((catOf(top) || {}).name || "بدون بند") : "بدون بند";
    return '<div class="stat-grid">' +
        '<div class="stat"><b>' + added.length + '</b><span>فكرة جديدة الأسبوع ده</span></div>' +
        '<div class="stat"><b>' + done.length + '</b><span>خلصتها الأسبوع ده</span></div>' +
        '<div class="stat"><b>' + urgent.length + '</b><span>عاجلة لسه مفتوحة</span></div>' +
        '<div class="stat"><b>' + act.length + '</b><span>شغالة عندك دلوقتي</span></div>' +
      '</div>' +
      '<h3 class="panel-h">أكتر بند اشتغلت عليه</h3>' +
      '<div class="facts"><div><span>البند</span><b>' + esc(topName) + '</b></div>' +
      '<div><span>أفكار جديدة</span><b>' + ((top && top !== "none") ? counts[top] : 0) + '</b></div></div>' +
      '<h3 class="panel-h">أفكار الأسبوع</h3>' +
      (added.length ? added.slice().sort(function(a,b){ return new Date(b.created) - new Date(a.created); }).map(function(i){ return cardHTML(i); }).join("")
                    : emptyHTML("مفيش أفكار جديدة الأسبوع ده. ابدأ بواحدة فوق."));
  }
  function projectsView(){
    if(!state.projects.length) return emptyHTML("لسه مفيش مشاريع. اعمل مشروع واجمع فيه الأفكار.") +
      '<div class="btns"><button class="btn primary wide" data-newproject="1">مشروع جديد</button></div>';
    var rows = state.projects.map(function(pr){
      var all = activeIdeas().filter(function(i){ return i.project === pr.id; });
      var dn = all.filter(function(i){ return i.status === "done"; }).length;
      var pct = all.length ? Math.round(dn * 100 / all.length) : 0;
      return '<button class="mrow" data-project="' + esc(pr.id) + '">' +
        '<span class="mico"><span style="display:block;width:10px;height:10px;border-radius:50%;background:' + esc(pr.color) + '"></span></span>' +
        '<span class="mtxt"><b>' + esc(pr.name) + '</b><small>' + dn + ' من ' + all.length + ' خلصوا</small></span>' +
        '<span class="pbar"><i style="width:' + pct + '%"></i></span></button>';
    }).join("");
    return '<div class="menu">' + rows + '</div>' +
      '<div class="btns"><button class="btn ghost wide" data-newproject="1">مشروع جديد</button></div>';
  }
  function openViewer(url){
    $("viewer-img").src = url;
    $("viewer").hidden = false;
    document.documentElement.style.overflow = "hidden";
  }
  function closeViewer(){
    $("viewer").hidden = true;
    document.documentElement.style.overflow = "";
  }


  // ---------- v4: reminders ----------
  function reminderIdeas(){
    return state.ideas.filter(function(i){ return !!i.remindAt && !i.deletedAt && !i.archived; })
      .sort(function(a,b){ return new Date(a.remindAt) - new Date(b.remindAt); });
  }
  function remindersView(){
    var all = reminderIdeas(), now = Date.now();
    var late = all.filter(function(i){ return new Date(i.remindAt).getTime() <= now; });
    var soon = all.filter(function(i){ return new Date(i.remindAt).getTime() > now; });
    function row(i){
      return '<button class="mrow" data-open="' + esc(i.id) + '"><span class="mico">' + ICO.bell + '</span>' +
        '<span class="mtxt"><b>' + esc(i.text.split("\n")[0].slice(0, 60)) + '</b><small>' + esc(whenLabel(i.remindAt)) + '</small></span></button>';
    }
    if(!all.length) return emptyHTML("مفيش تذكيرات. افتح أي فكرة واختار تذكير.");
    return (late.length ? '<h3 class="panel-h">فايتة</h3><div class="menu">' + late.map(row).join("") + '</div>' : '') +
      (soon.length ? '<h3 class="panel-h">جاية</h3><div class="menu">' + soon.map(row).join("") + '</div>' : '');
  }
  function checkReminders(){
    var now = Date.now();
    var due = state.ideas.filter(function(i){ return i.remindAt && !i.notified && !i.deletedAt && new Date(i.remindAt).getTime() <= now; });
    if(!due.length) return;
    due.forEach(function(i){ i.notified = true; });
    save();
    var first = due[0];
    toast("تذكير: " + first.text.split("\n")[0].slice(0, 44), { label: "افتح", fn: function(){ editSheet(first.id); } });
  }

  // ---------- v4: project print / pdf ----------
  function projectPrint(id){
    var p = projOf(id); if(!p) return;
    var items = activeIdeas().filter(function(i){ return i.project === id; });
    var groups = [["new", "لسه جديدة"], ["doing", "شغال عليها"], ["done", "خلصت"]];
    var body = groups.map(function(g){
      var list = items.filter(function(i){ return i.status === g[0]; });
      if(!list.length) return "";
      return '<h2>' + g[1] + ' (' + list.length + ')</h2><ul>' + list.map(function(i){
        var meta = [];
        if(i.prio) meta.push(PRIO[i.prio]);
        if(i.effort) meta.push("جهد: " + EFFORT[i.effort]);
        var c = catOf(i.cat); if(c) meta.push(c.name);
        if(i.remindAt) meta.push("تذكير: " + whenLabel(i.remindAt));
        return '<li><div class="t">' + esc(i.text).replace(/\n/g, "<br>") + '</div>' +
          (meta.length ? '<div class="m">' + esc(meta.join(" - ")) + '</div>' : '') + '</li>';
      }).join("") + '</ul>';
    }).join("");
    var today = new Date();
    var stamp = today.getDate() + "/" + (today.getMonth() + 1) + "/" + today.getFullYear();
    var doc = '<!doctype html><html lang="ar" dir="rtl"><head><meta charset="utf-8">' +
      '<meta name="viewport" content="width=device-width,initial-scale=1"><title>' + esc(p.name) + '</title><style>' +
      'body{font-family:system-ui,-apple-system,"Segoe UI",Tahoma,sans-serif;color:#111;padding:26px;line-height:1.55}' +
      'h1{font-size:22px;margin:0 0 4px}h2{font-size:15px;margin:20px 0 8px;border-bottom:1px solid #ddd;padding-bottom:4px}' +
      '.top{border-bottom:2px solid #111;padding-bottom:10px;margin-bottom:6px}.sub{color:#666;font-size:12px}' +
      'ul{list-style:none;padding:0;margin:0}li{padding:8px 0;border-bottom:1px dashed #e3e3e3;page-break-inside:avoid}' +
      '.t{font-size:13.5px;white-space:pre-wrap}.m{font-size:11px;color:#777;margin-top:3px}' +
      '.sig{margin-top:26px;font-size:11px;color:#888;text-align:center}' +
      '@media print{body{padding:0}h2{page-break-after:avoid}}</style></head><body>' +
      '<div class="top"><h1>' + esc(p.name) + '</h1><div class="sub">' + items.length + ' فكرة - ' + stamp + '</div></div>' +
      (body || '<p class="sub">المشروع لسه فاضي.</p>') +
      '<div class="sig">Fekra - Eng/Mahmoud Sonbol</div></body></html>';
    var w = window.open("", "_blank");
    if(!w){ toast("المتصفح منع نافذة الطباعة، جرب تاني"); return; }
    w.document.open(); w.document.write(doc); w.document.close();
    setTimeout(function(){ try{ w.focus(); w.print(); }catch(e){} }, 500);
  }


  // ---------- v4: optional Supabase sync ----------
  var SYNCK = "fekra.sync", syncTimer = null, syncing = false;
  function syncCfg(){
    try{ var r = localStorage.getItem(SYNCK); return r ? JSON.parse(r) : null; }catch(e){ return null; }
  }
  function saveCfg(c){
    try{ if(c) localStorage.setItem(SYNCK, JSON.stringify(c)); else localStorage.removeItem(SYNCK); }catch(e){}
  }
  function syncReady(){ var c = syncCfg(); return !!(c && c.url && c.key); }
  function syncTokenOK(){ var c = syncCfg(); return !!(c && c.token && c.exp && Date.now() < c.exp - 60000); }
  function syncLabel(){
    var c = syncCfg();
    if(!c || !c.url || !c.key) return "مش مظبوطة";
    if(syncTokenOK()) return "متصل";
    return c.refresh ? "محتاج تجديد" : "محتاج تسجيل دخول";
  }
  function api(path, opts){
    var c = syncCfg();
    if(!c) return Promise.reject(new Error("مفيش إعدادات"));
    opts = opts || {};
    var headers = opts.headers || {};
    headers.apikey = c.key;
    headers.Authorization = "Bearer " + (opts.token || c.token || c.key);
    opts.headers = headers;
    return fetch(String(c.url).replace(/\/+$/, "") + path, opts).then(function(r){
      return r.text().then(function(t){
        var body = null;
        try{ body = t ? JSON.parse(t) : null; }catch(e){}
        if(!r.ok){
          var msg = (body && (body.message || body.error_description || body.msg || body.hint)) || ("HTTP " + r.status);
          throw new Error(msg);
        }
        return body;
      });
    });
  }
  function syncSignIn(email, pass){
    var c = syncCfg();
    return api("/auth/v1/token?grant_type=password", {
      method: "POST", token: c.key,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email: email, password: pass })
    }).then(function(d){
      c.email = email;
      c.token = d.access_token;
      c.refresh = d.refresh_token;
      c.uid = d.user && d.user.id;
      c.exp = Date.now() + ((d.expires_in || 3600) * 1000);
      saveCfg(c);
      return d;
    });
  }
  function syncRefresh(){
    var c = syncCfg();
    if(!c || !c.refresh) return Promise.reject(new Error("محتاج تسجيل دخول"));
    return api("/auth/v1/token?grant_type=refresh_token", {
      method: "POST", token: c.key,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ refresh_token: c.refresh })
    }).then(function(d){
      c.token = d.access_token;
      c.refresh = d.refresh_token || c.refresh;
      c.exp = Date.now() + ((d.expires_in || 3600) * 1000);
      saveCfg(c);
      return d;
    });
  }
  function withAuth(fn){
    if(syncTokenOK()) return fn();
    var c = syncCfg();
    if(c && c.refresh) return syncRefresh().then(fn);
    return Promise.reject(new Error("محتاج تسجيل دخول"));
  }
  function syncPayload(){
    return { v:4, theme:state.theme, cats:state.cats, ideas:state.ideas, projects:state.projects, lastCat:state.lastCat, syncAt:state.syncAt };
  }
  function syncPush(){
    if(!syncReady() || syncing) return Promise.resolve(false);
    syncing = true;
    return withAuth(function(){
      var c = syncCfg();
      if(!c.uid) return Promise.reject(new Error("محتاج تسجيل دخول"));
      return api("/rest/v1/fekra_state?on_conflict=user_id", {
        method: "POST",
        headers: { "Content-Type": "application/json", Prefer: "resolution=merge-duplicates,return=minimal" },
        body: JSON.stringify([{ user_id: c.uid, data: syncPayload(), updated_at: new Date().toISOString() }])
      }).then(function(){ return true; });
    }).then(function(v){ syncing = false; return v; }, function(e){ syncing = false; throw e; });
  }
  function syncPull(){
    if(!syncReady()) return Promise.resolve(false);
    return withAuth(function(){
      return api("/rest/v1/fekra_state?select=data,updated_at").then(function(rows){
        if(!rows || !rows.length) return false;
        var row = rows[0], data = row.data || {};
        var remoteNewer = !state.syncAt || new Date(row.updated_at || 0) > new Date(state.syncAt);
        mergeRemote(data, remoteNewer);
        return true;
      });
    });
  }
  function mergeRemote(data, remoteNewer){
    var changed = false;
    if(Array.isArray(data.cats)){
      data.cats.forEach(function(c){
        if(!c || !c.name) return;
        if(!state.cats.some(function(x){ return x.id === c.id || x.name === c.name; })){ state.cats.push(c); changed = true; }
      });
    }
    if(Array.isArray(data.projects)){
      data.projects.forEach(function(pr){
        if(!pr || !pr.name) return;
        if(!state.projects.some(function(x){ return x.id === pr.id || x.name === pr.name; })){ state.projects.push(pr); changed = true; }
      });
    }
    if(Array.isArray(data.ideas)){
      data.ideas.forEach(function(raw){
        var it = normalize(raw);
        if(!it) return;
        var cur = null;
        for(var i=0;i<state.ideas.length;i++){ if(state.ideas[i].id === it.id){ cur = state.ideas[i]; break; } }
        if(!cur){ state.ideas.push(it); changed = true; return; }
        var a = new Date(cur.updated || cur.created || 0).getTime();
        var b = new Date(it.updated || it.created || 0).getTime();
        if(b > a){
          for(var k in it){ if(Object.prototype.hasOwnProperty.call(it, k)) cur[k] = it[k]; }
          changed = true;
        }
      });
    }
    if(remoteNewer){
      if(data.theme && THEMES.some(function(t){ return t.id === data.theme; })) state.theme = data.theme;
      if(data.lastCat) state.lastCat = data.lastCat;
      if(data.syncAt) state.syncAt = data.syncAt;
      changed = true;
    }
    if(changed){
      try{ localStorage.setItem(KEY, JSON.stringify(state)); }catch(e){}
      applyTheme(); render();
    }
  }
  function queueSync(){
    if(!syncReady() || !syncTokenOK()) return;
    clearTimeout(syncTimer);
    syncTimer = setTimeout(function(){ syncPush().catch(function(){}); }, 2500);
  }
  function syncNow(silent){
    if(!syncReady()){ if(!silent) toast("ظبط رابط Supabase والمفتاح الأول"); return Promise.resolve(false); }
    return syncPull().then(function(){ return syncPush(); }).then(function(){
      if(!silent) toast("المزامنة تمت");
      return true;
    }).catch(function(e){
      if(!silent) toast("المزامنة وقفت: " + e.message);
      return false;
    });
  }

  function syncSheet(){
    S.mode = "sync";
    var c = syncCfg() || {};
    var st = syncLabel();
    openSheet(
      '<div class="sheet-head"><h2 id="sheet-title">المزامنة بين الأجهزة</h2><button class="x" data-close="1" aria-label="قفل">✕</button></div>' +
      '<div class="syncstat ' + (st === "متصل" ? "on" : (st === "مش مظبوطة" ? "" : "warn")) + '"><i></i><span id="sync-state">' + esc(st) + (c.email ? " — " + esc(c.email) : "") + '</span></div>' +
      '<div class="syncbox">المزامنة اختيارية. من غيرها التطبيق شغال عادي وكل حاجة على جهازك.<br>' +
      'لو عايز تفتح أفكارك على أكتر من جهاز: اعمل مشروع على Supabase، شغّل ملف <b>supabase-setup.sql</b> اللي معاك في SQL Editor، وقفل التسجيل (Disable signups)، وبعدين حط هنا <b>Project URL</b> و<b>anon key</b> وسجل دخول بإيميلك.</div>' +
      '<label class="lbl">Project URL</label><div class="cat-row"><input id="sy-url" placeholder="https://xxxx.supabase.co" value="' + esc(c.url || "") + '" /></div>' +
      '<label class="lbl">anon / publishable key</label><div class="cat-row"><input id="sy-key" placeholder="eyJ..." value="' + esc(c.key || "") + '" /></div>' +
      '<label class="lbl">الإيميل</label><div class="cat-row"><input id="sy-mail" placeholder="you@mail.com" value="' + esc(c.email || "") + '" /></div>' +
      '<label class="lbl">الباسورد (مش بيتحفظ)</label><div class="cat-row"><input id="sy-pass" type="password" placeholder="••••••" /></div>' +
      '<div class="btns"><button class="btn ghost" data-sy-test="1">اختبر</button><button class="btn primary" data-sy-connect="1">اتصل وسجّل دخول</button></div>' +
      '<div class="btns"><button class="btn ghost" data-sy-now="1">زامن دلوقتي</button><button class="btn danger" data-sy-out="1">خروج</button></div>' +
      '<p class="hint">الصور والرسمات بتفضل على الجهاز ومش بتتزامن. الأفكار والبنود والمشاريع والتذكيرات هي اللي بتتزامن.</p>'
    );
  }
  function onSyncClick(e){
    function val(id){ var el = sheet.querySelector(id); return el ? el.value.trim() : ""; }
    function readCfg(){
      var c = syncCfg() || {};
      c.url = val("#sy-url"); c.key = val("#sy-key"); c.email = val("#sy-mail") || c.email || "";
      saveCfg(c);
      return c;
    }
    if(e.target.closest("[data-sy-test]")){
      var t = readCfg();
      if(!t.url || !t.key){ toast("حط الرابط والمفتاح الأول"); return; }
      api("/rest/v1/fekra_state?select=user_id&limit=1").then(function(){
        toast("الرابط والمفتاح شغالين");
      }).catch(function(err){ toast("مش عارف أوصل: " + err.message); });
      return;
    }
    if(e.target.closest("[data-sy-connect]")){
      var c = readCfg();
      var pass = val("#sy-pass");
      if(!c.url || !c.key){ toast("حط الرابط والمفتاح الأول"); return; }
      if(!c.email || !pass){ toast("اكتب الإيميل والباسورد"); return; }
      toast("بجرب أسجل دخول…");
      syncSignIn(c.email, pass).then(function(){
        return syncNow(true);
      }).then(function(){
        syncSheet();
        toast("متصل، والمزامنة اشتغلت");
      }).catch(function(err){
        toast("فشل الاتصال: " + err.message);
      });
      return;
    }
    if(e.target.closest("[data-sy-now]")){
      readCfg();
      toast("بزامن…");
      syncNow(true).then(function(ok){ if(ok){ syncSheet(); toast("المزامنة تمت"); } else toast("المزامنة محتاجة تسجيل دخول"); });
      return;
    }
    if(e.target.closest("[data-sy-out]")){
      var cc = syncCfg();
      if(cc){ cc.token = null; cc.refresh = null; cc.exp = 0; saveCfg(cc); }
      syncSheet(); toast("خرجت من المزامنة");
      return;
    }
  }

  function menuSheet(){
    S.mode = "menu";
    var items = [
      { k:"archive", ico:ICO.archive, name:"الأرشيف", sub: archivedIdeas().length + " فكرة" },
      { k:"trash", ico:ICO.trash, name:"سلة المحذوفات", sub: trashedIdeas().length + " فكرة" },
      { k:"stats", ico:ICO.stats, name:"إحصائيات", sub:"أرقامك" },
      { k:"week", ico:ICO.cal, name:"ملخص الأسبوع", sub:"إيه اللي عملته" },
      { k:"reminders", ico:ICO.bell, name:"التذكيرات", sub: reminderIdeas().length + " تذكير" },
      { k:"projects", ico:ICO.folder, name:"المشاريع", sub: state.projects.length + " مشروع" },
      { k:"work", ico:ICO.brief, name:"وضع الشغل", sub:"محضر اجتماع سريع" },
      { k:"pin", ico:ICO.lock, name:"قفل بـ PIN", sub: getPin() ? "مفعّل" : "مش مفعّل" },
      { k:"sync", ico:ICO.sync, name:"المزامنة", sub: syncLabel() },
      { k:"cats", ico:ICO.tags, name:"البنود", sub: state.cats.length + " بند" },
      { k:"templates", ico:ICO.tpl, name:"قوالب", sub:"تبدأ منها بسرعة" },
      { k:"themes", ico:ICO.themes, name:"الشكل", sub: THEMES.filter(function(t){ return t.id === state.theme; })[0].name },
      { k:"import", ico:ICO.imp, name:"استيراد نسخة", sub:"من ملف JSON" }
    ];
    openSheet(
      '<div class="sheet-head"><h2 id="sheet-title">المزيد</h2><button class="x" data-close="1" aria-label="قفل">✕</button></div>' +
      '<div class="menu">' + items.map(function(it){
        return '<button class="mrow" data-menu="' + it.k + '"><span class="mico">' + it.ico + '</span>' +
          '<span class="mtxt"><b>' + esc(it.name) + '</b><small>' + esc(it.sub) + '</small></span>' +
          '<span class="mchev">›</span></button>';
      }).join("") + '</div>'
    );
  }
  function onMenuClick(e){
    var b = e.target.closest("[data-menu]");
    if(!b) return;
    var k = b.getAttribute("data-menu");
    closeSheet();
    setTimeout(function(){
      if(k === "cats") catsSheet();
      else if(k === "templates") templatesSheet();
      else if(k === "work") workSheet();
      else if(k === "pin") pinSheet();
      else if(k === "sync") syncSheet();
      else if(k === "themes") themesSheet();
      else if(k === "import") $("file-in").click();
      else { ui.view = k; render(); window.scrollTo(0,0); }
    }, 120);
  }

  function themesSheet(){
    S.mode = "themes";
    openSheet(
      '<div class="sheet-head"><h2 id="sheet-title">شكل التطبيق</h2><button class="x" data-close="1" aria-label="قفل">✕</button></div>' +
      '<div class="menu">' + THEMES.map(function(t){
        return '<button class="mrow theme" data-theme-opt="' + t.id + '" aria-pressed="' + (state.theme===t.id) + '">' +
          '<span class="tswatch">' + t.dots.map(function(d){ return '<i style="background:' + d + '"></i>'; }).join("") + '</span>' +
          '<span class="mtxt"><b>' + esc(t.name) + '</b><small>' + esc(t.sub) + '</small></span>' +
          '<span class="tick">✓</span></button>';
      }).join("") + '</div>'
    );
  }
  function onThemesClick(e){
    var b = e.target.closest("[data-theme-opt]");
    if(!b) return;
    state.theme = b.getAttribute("data-theme-opt");
    applyTheme(); save(); themesSheet();
    toast("اتغير الشكل");
  }

  function templatesSheet(){
    S.mode = "templates";
    openSheet(
      '<div class="sheet-head"><h2 id="sheet-title">قوالب</h2><button class="x" data-close="1" aria-label="قفل">✕</button></div>' +
      '<p class="hint" style="margin-top:0">اختار قالب وهتلاقي الخطوط جاهزة في مكان الكتابة، كمّلها واحفظ.</p>' +
      '<div class="menu">' + TEMPLATES.map(function(t){
        return '<button class="mrow" data-tpl="' + t.id + '"><span class="mico">' + (TICO[t.id] || ICO.tpl) + '</span>' +
          '<span class="mtxt"><b>' + esc(t.name) + '</b><small>' + esc(t.hint) + '</small></span><span class="mchev">+</span></button>';
      }).join("") + '</div>'
    );
  }
  function onTemplatesClick(e){
    var b = e.target.closest("[data-tpl]");
    if(!b) return;
    var id = b.getAttribute("data-tpl");
    var tpl = null;
    TEMPLATES.forEach(function(t){ if(t.id === id) tpl = t; });
    if(!tpl) return;
    closeSheet();
    var ta = $("text");
    ta.value = (ta.value.trim() ? ta.value.trim() + "\n" : "") + tpl.text;
    autoGrow(ta);
    $("btn-add").disabled = false;
    setTimeout(function(){
      ta.focus();
      ta.setSelectionRange(ta.value.length, ta.value.length);
    }, 120);
    toast("القالب جاهز، كمّله واحفظ");
  }

  function sheetText(data, name){
    S.mode = "text";
    openSheet(
      '<div class="sheet-head"><h2 id="sheet-title">نسخة احتياطية</h2><button class="x" data-close="1" aria-label="قفل">✕</button></div>' +
      '<p class="hint" style="margin-top:0">التنزيل مش مسموح هنا. انسخ النص ده في ملف اسمه ' + esc(name) + '، وتقدر ترجّعه من زر الاستيراد.</p>' +
      '<textarea id="backup-text" style="min-height:180px" readonly>' + esc(data) + '</textarea>' +
      '<div class="btns"><button class="btn primary" data-close="1">تمام</button></div>'
    );
  }

  // ---------- toast ----------
  var toastTimer = null;
  function clearToast(){
    clearTimeout(toastTimer);
    $("toast").innerHTML = "";
  }
  function toast(msg, action){
    var box = $("toast");
    box.innerHTML = '<div class="t"><span>' + esc(msg) + '</span>' +
      (action ? '<button type="button">' + esc(action.label) + '</button>' : '') + '</div>';
    var t = box.firstChild;
    requestAnimationFrame(function(){ t.classList.add("show"); });
    if(action) t.querySelector("button").addEventListener("click", function(){ action.fn(); });
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function(){ t.classList.remove("show"); }, action ? 6000 : 2200);
  }

  // ---------- composer ----------
  function autoGrow(ta){
    ta.style.height = "auto";
    ta.style.height = Math.min(ta.scrollHeight, 180) + "px";
  }
  var ta = $("text");
  ta.addEventListener("input", function(){ autoGrow(ta); $("btn-add").disabled = ta.value.trim().length === 0; });
  ta.addEventListener("keydown", function(e){
    if(e.key === "Enter" && !e.shiftKey){ e.preventDefault(); addIdea(); }
  });
  $("btn-add").addEventListener("click", addIdea);
  $("cat-pick").addEventListener("click", pickSheet);

  $("filter-cats").addEventListener("click", function(e){
    var c = e.target.closest("[data-fcat]");
    if(c){ ui.cat = c.getAttribute("data-fcat"); render(); }
  });
  $("q").addEventListener("input", function(e){
    ui.q = e.target.value; $("q-clear").hidden = !ui.q; renderView();
    $("btn-reset").hidden = (ui.cat === "all" && ui.status === "all" && !ui.q);
  });
  $("q-clear").addEventListener("click", function(){ $("q").value = ""; ui.q = ""; $("q-clear").hidden = true; render(); });
  $("status-filter").addEventListener("change", function(e){ ui.status = e.target.value; render(); });
  $("btn-reset").addEventListener("click", function(){
    ui.cat = "all"; ui.status = "all"; ui.q = "";
    $("q").value = ""; $("q-clear").hidden = true; $("status-filter").value = "all"; render();
  });

  $("list").addEventListener("click", function(e){
    var p = e.target.closest("[data-pin]");
    if(p){ togglePin(p.getAttribute("data-pin")); return; }
    var pr = e.target.closest("[data-prio]");
    if(pr){ cyclePrio(pr.getAttribute("data-prio")); return; }
    var s = e.target.closest("[data-status]");
    if(s){ cycleStatus(s.getAttribute("data-status")); return; }
    var r = e.target.closest("[data-restore]");
    if(r){ restoreIdea(r.getAttribute("data-restore")); return; }
    var pg = e.target.closest("[data-purge]");
    if(pg){ purgeIdea(pg.getAttribute("data-purge")); return; }
    if(e.target.closest("[data-emptytrash]")){ emptyTrash(); return; }
    var sh = e.target.closest("[data-shot]");
    if(sh){ var u = getImg(sh.getAttribute("data-shot")); if(u) openViewer(u); return; }
    var pjv = e.target.closest("[data-project]");
    if(pjv){ ui.project = pjv.getAttribute("data-project"); ui.view = "project"; render(); window.scrollTo(0,0); return; }
    if(e.target.closest("[data-newproject]")){ projectSheet(); return; }
    var o = e.target.closest("[data-open]");
    if(o){ editSheet(o.getAttribute("data-open")); }
  });

  $("viewbar").addEventListener("click", function(e){
    if(e.target.closest("[data-back]")){ ui.view = "list"; render(); window.scrollTo(0,0); return; }
    if(e.target.closest("[data-editproj]")){ projectSheet(ui.project); return; }
    if(e.target.closest("[data-printproj]")){ projectPrint(ui.project); return; }
  });

  $("btn-random").addEventListener("click", randomIdea);
  $("btn-backup").addEventListener("click", backup);
  $("btn-menu").addEventListener("click", menuSheet);
  $("file-in").addEventListener("change", function(e){
    var f = e.target.files && e.target.files[0];
    if(f) importFile(f);
    e.target.value = "";
  });

  // ---------- voice ----------
  var SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  if(SR){
    var mic = $("btn-mic");
    mic.hidden = false;
    var rec = null, base = "";
    mic.addEventListener("click", function(){
      if(rec){ rec.stop(); return; }
      try{
        rec = new SR();
        rec.lang = "ar-EG";
        rec.interimResults = true;
        rec.continuous = false;
        base = ta.value ? ta.value.trim() + " " : "";
        mic.classList.add("rec");
        rec.onresult = function(ev){
          var txt = "";
          for(var i=0;i<ev.results.length;i++) txt += ev.results[i][0].transcript;
          ta.value = base + txt;
          autoGrow(ta); $("btn-add").disabled = false;
        };
        rec.onerror = function(){ toast("مش عارف أسمع، جرب تاني"); };
        rec.onend = function(){ mic.classList.remove("rec"); rec = null; };
        rec.start();
      }catch(err){ toast("التسجيل بالصوت مش شغال هنا"); rec = null; mic.classList.remove("rec"); }
    });
  }

  // ---------- v3 wiring ----------
  $("cam-in").addEventListener("change", function(e){
    var f = e.target.files && e.target.files[0];
    e.target.value = "";
    if(!f) return;
    toast("بجهز الصورة…");
    shrink(f, 1100, 0.72).then(function(url){
      var it = byId(S.id);
      if(!it){ toast("افتح الفكرة الأول"); return; }
      if(!setImg(it.id, url)) return;
      it.img = true; it.updated = new Date().toISOString();
      save(); render();
      if(S.mode === "edit") editSheet(it.id);
      toast("اتحفظت الصورة ✓");
    }).catch(function(){ toast("مش عارف أقرأ الصورة دي"); });
  });

  $("viewer").addEventListener("click", function(e){
    if(e.target.id === "viewer" || e.target.id === "viewer-x") closeViewer();
  });

  $("lock-pad").addEventListener("click", function(e){
    var b = e.target.closest("button"); if(!b) return;
    if(b.hasAttribute("data-pinback")){ pinBuf = pinBuf.slice(0, -1); paintDots(); return; }
    if(b.hasAttribute("data-pinclear")){ pinBuf = ""; paintDots(); return; }
    var d = b.getAttribute("data-pin");
    if(d !== null) pinPush(d);
  });
  $("lock-forgot").addEventListener("click", function(){
    if(!confirm("لو شلت القفل، أي حد يفتح التطبيق. أفكارك مش هتتمسح. نكمل؟")) return;
    setPin(null); hideLock(); toast("اتشال القفل");
  });

  $("btn-paste").addEventListener("click", function(){
    if(!navigator.clipboard || !navigator.clipboard.readText){ toast("الصق بإيدك في مكان الكتابة"); return; }
    navigator.clipboard.readText().then(function(t){
      if(!t){ toast("الكليبورد فاضي"); return; }
      var box = $("text");
      box.value = (box.value.trim() ? box.value.trim() + " " : "") + t;
      autoGrow(box); $("btn-add").disabled = false;
      toast("لصقت النص");
    }).catch(function(){ toast("المتصفح مش سامح باللصق، الصق بإيدك"); });
  });

  (function shareIn(){
    try{
      var m = /[?&#]text=([^&]+)/.exec(location.href);
      if(!m) return;
      var t = decodeURIComponent(m[1].replace(/\+/g, " "));
      if(!t) return;
      var box = $("text");
      box.value = (box.value ? box.value + " " : "") + t;
      autoGrow(box); $("btn-add").disabled = false;
      toast("جهزت النص، راجعه وسجّله");
    }catch(e){}
  })();

  window.__fekraShareIn = function(t){
    if(!t) return;
    var box = $("text");
    box.value = (box.value ? box.value + " " : "") + t;
    autoGrow(box); $("btn-add").disabled = false;
    toast("جهزت النص الجاي من بره، راجعه وسجّله");
  };

  // ---------- boot ----------
  applyTheme();
  render();
  if(getPin()) showLock();
  checkReminders();
  setInterval(checkReminders, 30000);
  if(syncReady() && syncTokenOK()){ syncPull().then(function(){ queueSync(); }).catch(function(){}); }
  document.addEventListener("visibilitychange", function(){ if(!document.hidden) checkReminders(); });
  if(!storageOK) showBanner("المتصفح مش مسامح بالحفظ هنا، فأفكارك مش هتتحفظ بعد ما تقفل الصفحة. افتح الملف في Chrome.");
  window.addEventListener("beforeunload", function(){ save(); });
})();

