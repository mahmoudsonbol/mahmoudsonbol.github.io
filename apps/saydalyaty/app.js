/* صيدليتي — app logic (offline, all local) */
const S={custom:[],products:[],cards:{},usesAr:{},pairs:[],syms:[],drugFood:{},ready:false,mine:[],inter:new Set(),view:'search',cur:null};
const DATA_DATE='أكتوبر 2026';
const $=s=>document.querySelector(s), $$=s=>Array.from(document.querySelectorAll(s));
const el=(t,c,h)=>{const e=document.createElement(t);if(c)e.className=c;if(h!=null)e.innerHTML=h;return e};
const esc=s=>String(s==null?'':s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const SRC={
 product:{n:'eg-drugs (CC BY 4.0) — آخر تحديث للملف 30 أكتوبر 2026',u:'https://github.com/mahmoudfalous/eg-drugs'},
 product2:{n:'Egyptian Drug Database (CC0) — يونيو 2026 (أدوية إضافية)',u:'https://github.com/karem505/egyptian-drug-database'},
 openfda:{n:'openFDA — نشرات الأدوية (للبحث على النت)',u:'https://open.fda.gov/apis/drug/label/'},
 prices:{n:'أسعار استرشادية — تمت مراجعة عيّنة منها على dwaprice.com و dawaagate.com (ديسمبر 2026)',u:'https://dwaprice.com/'},
 dailymed:{n:'DailyMed (مكتبة الأدوية الأمريكية NLM) — نشرة الدواء',u:'https://dailymed.nlm.nih.gov/dailymed/'},
 fda:{n:'FDA — ملصقات الأدوية الرسمية',u:'https://www.fda.gov/drugs/drug-approvals-and-databases'},
 nhs:{n:'NHS — إرشادات الأعراض والعلامات الخطرة',u:'https://www.nhs.uk/conditions/'},
 amb:{n:'السفارة الأمريكية في مصر — رقم الإسعاف المصري 123',u:'https://eg.usembassy.gov/services/medical-assistance/'},
 amb2:{n:'محافظة الجيزة — خدمات الإسعاف 123',u:'http://www.giza.gov.eg/moderyat/Health%20Affairs/DisServices.aspx?ID=9'}
};
function normAr(s){return String(s||'').replace(/[\u064B-\u0652\u0670\u0640\u06D6-\u06ED]/g,'').replace(/[أإآٱ]/g,'ا').replace(/ى/g,'ي').replace(/ة/g,'ه').replace(/[ؤئ]/g,'ء').replace(/[^\u0600-\u06FF0-9a-zA-Z ]/g,' ').replace(/\s+/g,' ').trim().toLowerCase()}
function normEn(s){return String(s||'').toLowerCase().replace(/[^a-z0-9]+/g,' ').replace(/\s+/g,' ').trim()}
function toast(msg){const t=$('#toast');t.textContent=msg;t.hidden=false;clearTimeout(t._h);t._h=setTimeout(()=>t.hidden=true,2600)}
function dailymedUrl(key){const c=S.cards[key]||{};const q=(c.us||key).toLowerCase();return 'https://dailymed.nlm.nih.gov/dailymed/search.cfm?labeltype=all&query='+encodeURIComponent(q)}
function ingLabel(k){return k.replace(/\//g,' + ')}

async function boot(){
  const names=['products','cards','uses_ar','interactions','symptoms','drugfood','dose'];
  const data=await Promise.all(names.map(n=>fetch('data/'+n+'.json').then(r=>r.json())));
  S.products=data[0];S.cards=data[1];S.usesAr=data[2];S.pairs=data[3];S.syms=data[4];S.drugFood=data[5]||{};S.dose=data[6]||{};
  for(const d of S.products){
    d._ar=normAr(d.ar||'');d._e=normEn(d.en||'');d._a=(d._ar+' '+d._e).trim();
    d._i=normEn((d.k||[]).map(ingLabel).join(' '));d._s=normEn(d.st||'');
    d._cls=(d.k||[]).map(k=>S.cards[k]?S.cards[k].cls:'').join(' ').toLowerCase();
  }
  S.syms.forEach(s=>{s._a=normAr(s.n+' '+(s.al||[]).join(' '))});
  const pop={};for(const d of S.products){(d.k||[]).forEach(k=>{pop[k]=(pop[k]||0)+1})}
  for(const d of S.products){d._pop=Math.max(0,...((d.k||[]).map(k=>pop[k]||0)))}
  loadCustom();loadOnlineCache();initBig();
  try{S.mine=JSON.parse(localStorage.getItem('sayd.mine')||'[]')}catch(e){S.mine=[]}
  S.ready=true;
  renderSuggest();renderDataNote();renderMine();renderSymptoms();renderInterPicker();renderSources();
  const q=new URLSearchParams(location.search).get('q');
  if(q){$('#q').value=q;doSearch()}
  if(!localStorage.getItem('sayd.seen')){localStorage.setItem('sayd.seen','1');openHow()}
}

function go(view){
  S.view=view;
  $$('.view').forEach(v=>v.classList.remove('active'));
  $('#view-'+view).classList.add('active');
  $$('.tab').forEach(t=>t.classList.toggle('active',t.dataset.view===view));
  window.scrollTo({top:0});
}
$$('.tab').forEach(t=>t.onclick=()=>{go(t.dataset.view);if(t.dataset.view==='mine')renderMine();if(t.dataset.view==='inter')renderInterPicker()});

let searchTimer=null;
$('#q').addEventListener('input',()=>{clearTimeout(searchTimer);searchTimer=setTimeout(doSearch,140);$('#clearq').hidden=!$('#q').value});
$('#clearq').onclick=()=>{$('#q').value='';doSearch();$('#clearq').hidden=true};
function scoreName(name,q,isAr){
  if(!q||!name)return 0;
  if(name===q)return 120;
  if(!name.startsWith(q)){ if(q.length>2&&name.includes(q))return isAr?62:60; return 0 }
  const rest=name.slice(q.length).trim();
  if(!rest)return 120;
  if(/^[\d\u0660-\u0669\s.,\/\-]*(mg|ml|mcg|g|iu|%|مجم|جم|مل|مج|ميكروجرام)?$/.test(rest))return 112;
  const extra=rest.split(/\s+/).length;
  return (isAr?96:94)-Math.min(30,extra*7);
}
function searchList(q,limit){
  const qa=normAr(q),qe=normEn(q),out=[];
  if(!qa&&!qe)return[];
  for(const d of S.products){
    let sc=Math.max(scoreName(d._ar,qa,true),scoreName(d._e,qe,false));
    if(!sc){
      if(qe.length>3&&d._i.includes(qe))sc=48;
      else if(qa.length>3&&d._i.includes(qa))sc=46;
      else if(qa.length>3&&d._a.includes(qa))sc=34;
    }
    if(sc){sc+=Math.min(6,Math.log10(1+(d._pop||0))*3);out.push([sc,d])}
  }
  if(qa.length>2){for(const d of S.products){if(d._cls.includes(qa))out.push([20+(d._pop||0)*0.2,d])}}
  out.sort((x,y)=>y[0]-x[0]||(x[1].en||'').length-(y[1].en||'').length);
  const seen=new Set(),res=[];
  for(const [sc,d] of out){if(seen.has(d.id))continue;seen.add(d.id);res.push(d);if(res.length>=limit)break}
  return res;
}
function doSearch(){
  const q=$('#q').value.trim(), box=$('#results');
  if(!q){box.innerHTML='';$('#hint').hidden=false;return}
  $('#hint').hidden=true;
  let res=searchList(q,40),fuzzy=false;
  if(res.length<3){const f=fuzzyList(q,15).filter(d=>!res.includes(d));if(f.length){res=res.concat(f);fuzzy=true}}
  box.innerHTML='';
  if(!res.length){box.appendChild(missBox(q,true));return}
  const head=el('div','mini',(fuzzy?'مفيش اسم مطابق بالظبط — دي أقرب أسماء مشابهة (قارن بالعلبة): ':'')+res.length+' نتيجة — دوس على الدواء تشوف تفاصيله · بيانات '+DATA_DATE);
  head.style.margin='0 2px 8px';box.appendChild(head);
  res.forEach(d=>box.appendChild(itemBtn(d)));
  box.appendChild(missBox(q,false));
}
function itemBtn(d){
  const b=el('button','item');
  const _ck=(d.k||[]).find(k=>S.cards[k]);const tag=_ck?'<span class="tag">'+esc(S.cards[_ck].cls)+'</span>':'<span class="tag grey">معلومة مختصرة</span>';
  b.innerHTML='<div class="nm">'+esc(d.ar||d.en)+'</div>'+
   '<div class="meta">'+esc(d.en)+(d.st?' · '+esc(d.st):'')+' · '+esc(d.form||'')+'</div>'+
   '<div class="meta">المادة الفعالة: '+esc(ingLabel((d.k||[]).join(' + ')))+'</div>'+tag;
  b.onclick=()=>openProduct(d);
  return b;
}
function renderDataNote(){
  const h=$('#hint');if(!h)return;
  h.innerHTML='مثال: بانادول، أوجمنتين، كونجستال، مسكن، مضاد حيوي…<br><span style="display:inline-block;margin-top:8px;font-size:12.5px">بيانات الأدوية والأسعار: '+DATA_DATE+' — السعر استرشادي وممكن يكون اتغير في الصيدلية.</span>';
}
function renderSuggest(){
  const sug=['بانادول','أوجمنتين','كونجستال','فولتارين','مسكن','مضاد حيوي','حساسية','حموضة','سكري','ضغط'];
  const c=$('#suggest');c.innerHTML='<span class="mini" style="width:100%">اقتراحات سريعة</span>';
  sug.forEach(s=>{const b=el('button','chip soft',esc(s));b.onclick=()=>{$('#q').value=s;doSearch();$('#clearq').hidden=false};c.appendChild(b)});
}

/* ---------- product detail ---------- */
function openProduct(d){
  if(S.cmp&&S.cmp.id!==d.id){return renderCompare(S.cmp,d)}
  S.cmp=null;S.cur=d;
  const v=$('#view-detail');
  const keys=d.k||[];
  const priceTxt=d.price!=null?('<span class="price">'+d.price+' ج.م <small>· سعر استرشادي ('+DATA_DATE+')</small></span>'):'';
  let h='<button class="back" onclick="go(\'search\')">← رجوع للبحث</button>';
  h+='<div class="dh"><p class="ar">'+esc(d.ar||d.en)+'</p><p class="en">'+esc(d.en)+'</p><div class="row2">'+
     (d.st?'<span class="pill">'+esc(d.st)+'</span>':'')+
     (d.form?'<span class="pill">'+esc(d.form)+'</span>':'')+
     (d.co?'<span class="pill">'+esc(d.co)+'</span>':'')+priceTxt+'</div></div>';
  h+=customBanner(d);
  const uses=(d.uses||[]).slice(0,12);
  if(uses.length){
    const ar=uses.map(u=>S.usesAr[u.toLowerCase().trim()]||null);
    h+='<div class="sec"><h4>بيعالج إيه</h4><ul>';
    uses.forEach((u,i)=>{h+='<li>'+esc(ar[i]||u)+(ar[i]?'':' <span class="mini">(بالإنجليزي)</span>')+'</li>'});
    h+='</ul></div>';
  }
  if(!keys.length){
    h+='<div class="sec warnbox"><h4>مادة فعالة غير محددة</h4><p>المصدر مش بيحدد المادة الفعالة للدواء ده. راجع العلبة أو النشرة.</p></div>';
  }
  keys.forEach(k=>{
    const c=S.cards[k];
    if(!c){
      h+='<div class="sec warnbox"><h4>'+esc(ingLabel(k))+'</h4><p>مفيش ملخص عربي للمادة دي في التطبيق. راجع النشرة أو اسأل الصيدلي.</p>'+
         '<p class="srclinks"><a href="'+dailymedUrl(k)+'" target="_blank" rel="noopener">نشرة الدواء الرسمية (DailyMed) — '+esc(ingLabel(k))+'</a></p></div>';
      return;
    }
    h+='<div class="sec"><h4>'+esc(ingLabel(k))+' — '+esc(c.cls)+'</h4>'+
       '<p><b>الاستخدام:</b> '+esc(c.uses)+'</p>'+
       '<p><b>أعراض جانبية شائعة:</b> '+esc(c.ae)+'</p></div>';
    h+='<div class="sec urgent"><h4>⚠ أهم التحذيرات والضرر</h4><p>'+esc(c.serious)+'</p></div>';
    h+='<div class="sec"><h4>فئات خاصة</h4><ul>'+
       '<li><b>الحمل والرضاعة:</b> '+esc(c.preg)+'</li>'+
       '<li><b>الأطفال:</b> '+esc(c.kid)+'</li>'+
       '<li><b>كبار السن:</b> '+esc(c.old)+'</li></ul></div>';
  });
  h+=doseHtml(d)+kidHtml(d)+altsHtml(d);
  const fds=keys.filter(k=>S.drugFood&&S.drugFood[k]).slice(0,2);
  if(fds.length){
    h+='<div class="sec"><h4>الأكل والشرب مع الدوا</h4>';
    fds.forEach(k=>{const f=S.drugFood[k];
      h+='<p><b>'+esc(ingLabel(k))+':</b> '+esc(f.t)+'</p>'+
         '<p class="srclinks"><a href="'+f.u+'" target="_blank" rel="noopener">مصدر المعلومة — NHS</a></p>';});
    h+='<p class="mini">دي معلومات عامة من مصدر منشور، مش نظام غذائي ولا بديل عن كلام الصيدلي أو الدكتور.</p></div>';
  }
  h+='<div class="row"><button class="btn primary" id="addmine">＋ ضيفه لأدويتي</button>'+
     '<button class="btn ghost" id="checkinter">⚠ افحص التداخل</button><button class="btn ghost" id="cmpbtn">⇄ قارن بدواء تاني</button></div>';
  h+='<div class="sec"><h4>المصادر</h4><div class="srclinks">'+
     '<a href="'+SRC.product.u+'" target="_blank" rel="noopener">'+esc(SRC.product.n)+'</a>'+
     keys.map(k=>'<a href="'+dailymedUrl(k)+'" target="_blank" rel="noopener">نشرة '+esc(ingLabel(k))+' — DailyMed</a>').join('')+
     '</div></div>';
  h+='<div class="disclaim">معلومات عامة مبسطة، مش وصفة ولا بديل عن الطبيب أو الصيدلي. الجرعة بتحددها النشرة أو طبيبك. لو عندك أعراض خطيرة اتصل بالإسعاف <b>123</b>.</div>';
  v.innerHTML=h;
  go('detail');
  $('#addmine').onclick=()=>addToMine(d);
  const dc=$('#delcustom');if(dc)dc.onclick=()=>{S.products=S.products.filter(x=>x!==d);S.custom=S.custom.filter(x=>x.id!==d.id);saveCustomStore();toast('اتمسح');go('search');doSearch()};
  $('#cmpbtn').onclick=()=>startCompare(d);wireKid(d);
  $$('.altli').forEach(x=>x.onclick=()=>{const p=S.products.find(z=>String(z.id)===x.dataset.alt);if(p)openProduct(p)});
  $('#checkinter').onclick=()=>{S.inter=new Set(keys);go('inter');renderInterPicker();runInter()};
}

/* ---------- my medicines ---------- */
function saveMine(){localStorage.setItem('sayd.mine',JSON.stringify(S.mine));syncReminders()}
function addToMine(d){
  if(S.mine.some(m=>m.pid===d.id)){toast('الدواء موجود بالفعل في أدويتي');return}
  S.mine.push({pid:d.id,ar:d.ar||d.en,en:d.en,st:d.st||'',ing:(d.k||[]).join(' + '),times:['09:00','21:00'],expiry:'',added:Date.now()});
  saveMine();renderMine();toast('اتضاف لأدويتي — عدّل الجرعات من تاب أدويتي');
}
function renderMine(){
  const box=$('#mineList');if(!box)return;renderExtraMine();
  if(!S.mine.length){box.innerHTML='<div class="card"><p>مفيش أدوية لسه. ابحث عن الدواء من تاب البحث ودوس "ضيفه لأدويتي".</p></div>';$('#expiryList').innerHTML='';return}
  box.innerHTML='';
  S.mine.forEach((m,i)=>{
    const c=el('div','card');
    let exp='';
    if(m.expiry){
      const days=Math.ceil((new Date(m.expiry+'T23:59:59')-new Date())/86400000);
      exp='<div class="mini" style="margin-top:6px">'+(days<0?'<b style="color:#b42318">منتهي الصلاحية من '+(-days)+' يوم</b>':'باقي '+days+' يوم على انتهاء الصلاحية')+'</div>';
    }
    c.innerHTML='<div class="mineRow"><div class="grow"><div style="font-weight:800">'+esc(m.ar)+'</div>'+
      '<div class="mini">'+esc(m.en)+(m.st?' · '+esc(m.st):'')+'</div>'+
      '<div class="mini">المادة الفعالة: '+esc(ingLabel(m.ing))+'</div>'+
      m.times.map(t=>'<span class="timepill">'+t+'</span>').join('')+exp+'</div></div>'+
      '<div class="row" style="margin:10px 0 0"><button class="btn ghost" data-edit="'+i+'">تعديل الجرعات</button><button class="btn" data-del="'+i+'">حذف</button></div>';
    box.appendChild(c);
  });
  $$('[data-del]').forEach(b=>b.onclick=()=>{S.mine.splice(+b.dataset.del,1);saveMine();renderMine();toast('اتحذف')});
  $$('[data-edit]').forEach(b=>b.onclick=()=>editMine(+b.dataset.edit));
  const soon=S.mine.filter(m=>m.expiry).sort((a,b)=>a.expiry<b.expiry?-1:1);
  const eb=$('#expiryList');
  eb.innerHTML=soon.length?'<h2 class="vtitle" style="font-size:17px;margin-top:14px">تواريخ الصلاحية</h2>':'';
  soon.forEach(m=>{const days=Math.ceil((new Date(m.expiry+'T23:59:59')-new Date())/86400000);
    const cls=days<0?'urgent':(days<30?'warnbox':'ok');
    eb.appendChild(el('div','sec '+cls,'<h4>'+esc(m.ar)+'</h4><p>'+(days<0?'منتهي من '+(-days)+' يوم — متستخدموش.':'باقي '+days+' يوم (تنتهي '+m.expiry+').')+'</p>'));
  });
}
function editMine(i){
  const m=S.mine[i];
  const v=$('#view-mine');
  const box=el('div','card');
  box.innerHTML='<h3>'+esc(m.ar)+'</h3>'+
    '<label class="lbl">عدد الجرعات في اليوم</label><select id="dosesel">'+
    [1,2,3,4].map(n=>'<option value="'+n+'"'+(m.times.length===n?' selected':'')+'>'+n+'</option>').join('')+'</select>'+
    '<div id="timeInputs"></div>'+
    '<label class="lbl">تاريخ انتهاء الصلاحية (اختياري — من العلبة)</label><input type="date" id="expin" value="'+(m.expiry||'')+'">'+
    '<div class="row" style="margin-top:12px"><button class="btn primary" id="saveedit">حفظ</button><button class="btn" id="canceledit">إلغاء</button></div>';
  v.insertBefore(box,v.children[1]||null);
  const defs={1:['09:00'],2:['09:00','21:00'],3:['09:00','15:00','21:00'],4:['08:00','12:00','16:00','21:00']};
  const draw=()=>{const n=+$('#dosesel').value;const cur=m.times.slice();const t=defs[n].map((d,k)=>cur[k]||d);
    $('#timeInputs').innerHTML=t.map((x,k)=>'<label class="lbl">جرعة '+(k+1)+'</label><input type="time" class="tin" value="'+x+'">').join('')};
  draw();$('#dosesel').onchange=draw;
  $('#saveedit').onclick=()=>{m.times=$$('.tin').map(x=>x.value).filter(Boolean);m.expiry=$('#expin').value;saveMine();renderMine();box.remove();toast('اتحفظت الجرعات')};
  $('#canceledit').onclick=()=>box.remove();
}
function syncReminders(){
  if(!window.Saydalyaty||!window.Saydalyaty.scheduleReminders)return;
  try{
    const payload=S.mine.map(m=>({id:String(m.pid),title:m.ar,body:'وقت جرعة '+(m.st?m.st+' ':'')+m.en,times:m.times}));
    window.Saydalyaty.scheduleReminders(JSON.stringify(payload));
  }catch(e){console.log('reminder error',e)}
}

/* ---------- interactions ---------- */
function renderInterPicker(){
  const box=$('#pickList');if(!box)return;
  const mineKeys=new Set();
  S.mine.forEach(m=>(m.ing||'').split('+').forEach(k=>{k=k.trim();if(k)mineKeys.add(k)}));
  box.innerHTML='';
  if(mineKeys.size){
    box.appendChild(el('div','mini','من أدويتي (اضغط للاختيار)'));
    mineKeys.forEach(k=>{const b=el('button','chip'+(S.inter.has(k)?' on':''),esc(ingLabel(k)));b.onclick=()=>{S.inter.has(k)?S.inter.delete(k):S.inter.add(k);renderInterPicker();runInter()};box.appendChild(b)});
  } else {
    box.appendChild(el('div','mini','مفيش أدوية في أدويتي — اختار من تحت.'));
  }
  const inp=el('input');inp.placeholder='ابحث عن دواء أو مادة فعالة…';inp.className='searchbar-input';
  const res=el('div','chips');
  inp.oninput=()=>{const q=inp.value.trim();res.innerHTML='';if(q.length<2)return;
    const seen=new Set();
    searchList(q,10).forEach(d=>(d.k||[]).forEach(k=>{if(seen.has(k))return;seen.add(k);
      const b=el('button','chip'+(S.inter.has(k)?' on':' soft'),esc(ingLabel(k)));
      b.onclick=()=>{S.inter.has(k)?S.inter.delete(k):S.inter.add(k);renderInterPicker();runInter()};
      res.appendChild(b)}))};
  box.appendChild(inp);box.appendChild(res);
  const sel=Array.from(S.inter);
  if(sel.length){
    const bar=el('div','chips');
    sel.forEach(k=>{const b=el('button','chip on',esc(ingLabel(k))+' ✕');b.onclick=()=>{S.inter.delete(k);renderInterPicker();runInter()};bar.appendChild(b)});
    box.appendChild(bar);
  }
}
function runInter(){
  const out=$('#interOut');if(!out)return;
  const sel=Array.from(S.inter);
  if(sel.length<2){out.innerHTML='<div class="card"><p>اختار دوائين على الأقل عشان نفحص التداخل.</p></div>';return}
  const found=[];
  for(let i=0;i<sel.length;i++)for(let j=i+1;j<sel.length;j++){
    const a=sel[i],b=sel[j];
    S.pairs.forEach(p=>{if((p[0]===a&&p[1]===b)||(p[0]===b&&p[1]===a))found.push({a,b,sev:p[2],note:p[3]})});
  }
  let h='';
  if(!found.length){
    h='<div class="sec ok"><h4>مفيش تحذير معروف في قائمتنا</h4><p>التركيبة دي مش موجودة في قائمة التداخلات المختارة عندنا. ده <b>مش</b> معناه إنها آمنة — اسأل الصيدلي قبل ما تجمع أدوية.</p></div>';
  } else {
    const hi=found.filter(f=>f.sev===3),mid=found.filter(f=>f.sev===2);
    if(hi.length){h+='<div class="sec urgent"><h4>⚠ خطر عالي — اسأل طبيب/صيدلي قبل الجمع</h4><ul>';
      hi.forEach(f=>h+='<li><b>'+esc(ingLabel(f.a))+' + '+esc(ingLabel(f.b))+'</b>: '+esc(f.note)+'</li>');h+='</ul></div>'}
    if(mid.length){h+='<div class="sec warnbox"><h4>متابعة مطلوبة</h4><ul>';
      mid.forEach(f=>h+='<li><b>'+esc(ingLabel(f.a))+' + '+esc(ingLabel(f.b))+'</b>: '+esc(f.note)+'</li>');h+='</ul></div>'}
  }
  h+='<div class="disclaim">القائمة مختارة لأشهر التداخلات الخطيرة من نشرات FDA — مش كل التداخلات، وبتخص البالغين. لو بتاخد أدوية من طبيب، خليه يعرف كل حاجة بتاخدها.</div>';
  out.innerHTML=h;
}

/* ---------- symptoms ---------- */
function symCard(s){
  const b=el('button','item');
  b.innerHTML='<div class="nm">'+esc(s.n)+'</div><div class="meta">'+esc((s.causes||'').slice(0,90))+'…</div>';
  b.onclick=()=>openSym(s);return b;
}
function renderSymptoms(){
  const box=$('#symList');if(!box)return;
  box.innerHTML='';
  S.syms.forEach(s=>box.appendChild(symCard(s)));
  const sq=$('#sq');
  sq.oninput=()=>{const q=normAr(sq.value);box.innerHTML='';
    const hits=S.syms.filter(s=>!q||s._a.includes(q));
    hits.forEach(s=>box.appendChild(symCard(s)));
    if(!hits.length)box.innerHTML='<div class="card"><p>مفيش عرض مطابق. جرّب كلمة تانية، أو لو الأعراض شديدة كلّم طبيب.</p></div>';
  };
}
function openSym(s){
  const v=$('#view-detail');
  let h='<button class="back" onclick="go(\'symptoms\')">← رجوع للأعراض</button>';
  h+='<div class="dh"><p class="ar">'+esc(s.n)+'</p><p class="en">معلومات عامة — مش تشخيص</p></div>';
  h+='<div class="sec urgent"><h4>⚠ اتصل بالإسعاف 123 فوراً لو</h4><ul>'+s.urgent.map(u=>'<li>'+esc(u)+'</li>').join('')+'</ul>'+
     '<a class="call123" href="tel:123">📞 اتصل بالإسعاف 123</a></div>';
  h+='<div class="sec"><h4>أسباب محتملة (عامة)</h4><p>'+esc(s.causes)+'</p></div>';
  h+='<div class="sec ok"><h4>تعمل إيه في البيت</h4><p>'+esc(s.home)+'</p></div>';
  if(s.eat&&s.eat.length||s.avoid&&s.avoid.length){
    h+='<div class="sec"><h4>أكل وشرب ممكن يساعد</h4><ul>'+((s.eat||[]).map(x=>'<li>'+esc(x)+'</li>').join(''))+'</ul>';
    if(s.avoid&&s.avoid.length)h+='<h4 style="margin-top:10px">أكل وشرب يتجنب</h4><ul>'+s.avoid.map(x=>'<li>'+esc(x)+'</li>').join('')+'</ul>';
    h+='<p class="mini">معلومات عامة من المصدر المنشور، مش نظام غذائي ولا وصفة. لو عندك حالة مزمنة (كلى، قلب، سكري) اسأل طبيبك قبل أي تغيير.</p>';
    if(s.fd)h+='<p class="srclinks"><a href="'+s.fd+'" target="_blank" rel="noopener">مصدر إرشادات الأكل — NHS</a></p>';
    h+='</div>';
  }
  h+='<div class="sec"><h4>إمتى تشوف دكتور</h4><p>'+esc(s.see)+'</p></div>';
  h+='<div class="sec"><h4>المصدر</h4><div class="srclinks"><a href="'+s.src+'" target="_blank" rel="noopener">'+esc(SRC.nhs.n)+'</a></div></div>';
  h+='<div class="disclaim">ده مش تشخيص ولا وصف علاج، والتطبيق مش بيرشح دواء من الأعراض. لو مش متأكد أو الأعراض مستمرة، كلّم طبيب أو صيدلي.</div>';
  v.innerHTML=h;go('detail');
}

/* ---------- about ---------- */
function renderSources(){
  const ul=$('#sourcesList');if(!ul)return;
  ul.innerHTML=Object.values(SRC).map(s=>'<li><a href="'+s.u+'" target="_blank" rel="noopener" style="color:#0f766e">'+esc(s.n)+'</a></li>').join('');
}
function openHow(){
  const v=$('#view-detail');
  v.innerHTML='<button class="back" onclick="go(\'search\')">← رجوع</button>'+
   '<div class="sec"><h4>إزاي تستخدم صيدليتي</h4><ul>'+
   '<li>اكتب اسم الدواء بالعربي أو الإنجليزي، أو صوّر العلبة.</li>'+
   '<li>لو صوّرت، التطبيق بيقترح أسماء — لازم تأكد الاسم والمادة الفعالة قبل ما تعتمد على المعلومة.</li>'+
   '<li>في صفحة الدواء: بيعالج إيه، أعراضه الجانبية، أهم التحذيرات، والحمل والأطفال وكبار السن.</li>'+
   '<li>ضيف الدواء لأدويتي عشان تفتكر الجرعات وتواريخ الصلاحية.</li>'+
   '<li>افحص التداخلات بين أدويتك من تاب "تداخل".</li>'+
   '<li>تاب "أعراض" للإرشاد العام والعلامات الخطرة — مش تشخيص.</li></ul></div>'+
   '<div class="disclaim">كل حاجة محفوظة على تليفونك. التطبيق مش بيرفع صورك ولا كلامك على أي سيرفر.</div>';
  go('detail');
}
$('#btnhow').onclick=openHow;

/* ---------- OCR ---------- */
let worker=null;
$('#btnphoto').onclick=()=>$('#photoinput').click();
$('#photoinput').onchange=async e=>{
  const f=e.target.files&&e.target.files[0];if(!f)return;
  const box=$('#ocrbox');box.hidden=false;
  box.innerHTML='<h3>بقرا الصورة…</h3><div class="progress"><i id="pg"></i></div><p class="mini" id="pgtext">تحضير القارئ… (أول مرة بياخد شوية وقت)</p>';
  try{
    if(!worker){
      worker=await Tesseract.createWorker('eng+ara',1,{workerPath:'tess/worker.min.js',corePath:'tess/tesseract-core-simd.wasm.js',langPath:'tess',gzip:false,
        logger:m=>{const t=$('#pgtext');const p=$('#pg');if(m.status)t.textContent=m.status+(m.progress?(' '+Math.round(m.progress*100)+'%'):'');if(p&&m.progress)p.style.width=Math.round(m.progress*100)+'%'}});
    }
    const r=await worker.recognize(f);
    showOcr(r.data.text||'',Math.round(r.data.confidence||0));
  }catch(err){
    box.innerHTML='<h3>مش عارف أقرا الصورة</h3><p class="mini">'+esc(err.message||'')+'</p><p>جرّب صورة أوضح وإضاءة أحسن، أو اكتب الاسم بالإيد.</p>';
  }finally{e.target.value=''}
};
function cleanLines(text){
  return text.split(/\n+/).map(l=>l.replace(/[|_=~^]+/g,' ').replace(/\s+/g,' ').trim()).filter(l=>l.length>2);
}
function bigrams(s){const t=String(s||'').replace(/\s+/g,'');const b=new Set();for(let i=0;i<t.length-1;i++)b.add(t.slice(i,i+2));return b}
function sim(a,b){const A=bigrams(a),B=bigrams(b);if(!A.size||!B.size)return 0;let n=0;A.forEach(x=>{if(B.has(x))n++});return 2*n/(A.size+B.size)}
function plainBonus(d,q){
  if(!q)return 0;
  const rest=String(d._e||'').replace(q,'').trim();
  if(!rest)return 6;
  if(/^[\d\s.,\/\-]*(mg|ml|mcg|g|iu|%)?$/.test(rest))return 5;
  return 0;
}
function ocrFormFam(t){
  const x=(t||'').toLowerCase();
  if(/tablet|tab\b|اقراص|أقراص|قرص/.test(x))return 'tab';
  if(/capsul|كبسول/.test(x))return 'cap';
  if(/syrup|suspension|elixir|شراب|معلق/.test(x))return 'liq';
  if(/drop|قطرة|قطره/.test(x))return 'drop';
  if(/cream|ointment|gel|كريم|مرهم|جل/.test(x))return 'top';
  if(/suppositor|لبوس|تحاميل/.test(x))return 'rect';
  if(/inject|infusion|ampoule|vial|أمبول|حقن/.test(x))return 'inj';
  if(/sachet|powder|اكياس|أكياس|مسحوق/.test(x))return 'pow';
  return '';
}
function ocrNums(t){
  const out=new Set(),re=/(\d+(?:[.,]\d+)?)\s*(mg|mcg|g|ml|iu|%)/gi;let m;
  while((m=re.exec(t||'')))out.add(m[1].replace(',','.'));
  return out;
}
function ocrCandidates(text){
  const lines=cleanLines(text);
  const fam=ocrFormFam(text), nums=ocrNums(text);
  const words=new Set(cleanLines(text).join(' ').toLowerCase().split(/[^a-z0-9]+/).filter(w=>w.length>=4));
  const cands=new Map();
  const add=(d,sc,rank)=>{const cur=cands.get(d.id);if(!cur||cur.rank<rank)cands.set(d.id,{d,sc:Math.min(100,Math.max(55,sc)),rank})};
  for(const line of lines){
    const cleaned=line.replace(/\b\d+([.,]\d+)?\s*(mg|mcg|g|ml|iu|%)\b/gi,' ').replace(/\d+/g,' ').trim();
    const ln=normEn(cleaned), la=normAr(cleaned);
    if(ln.length<3&&la.length<3)continue;
    const hits=searchList(cleaned,8);
    for(const d of hits){
      let s=Math.max(sim(ln,d._e),sim(la,d._ar))*100;
      if(ln&&(' '+d._e+' ').includes(' '+ln+' '))s=Math.max(s,86);
      if(la&&(' '+d._ar+' ').includes(' '+la+' '))s=Math.max(s,86);
      const pref=ln.length>=5&&(d._e.startsWith(ln.slice(0,5))||d._e.startsWith(ln.split(' ')[0].slice(0,5)));
      if(s<80&&!pref)continue;
      if(s<55&&pref)s=58;
      s+=plainBonus(d,ln);
      let rank=s;
      const bw=(d._e||'').toLowerCase().split(/[^a-z0-9]+/)[0];
      const ing=new Set(((d.k||[]).join(' ')).toLowerCase().split(/[^a-z0-9]+/).filter(Boolean));
      if(bw.length>=5&&words.has(bw)&&!ing.has(bw))rank+=30;
      if(fam){const f=ocrFormFam(d.form||'');if(f===fam)rank+=10;else if(f){rank-=14;s-=12;}}
      if(nums.size&&d.st){for(const n of ocrNums(d.st)){if(nums.has(n)){rank+=10;break;}}}
      add(d,Math.round(s),rank);
    }
  }
  return Array.from(cands.values()).filter(c=>c.sc>=55)
    .sort((a,b)=>b.rank-a.rank||b.sc-a.sc||(a.d.ar||'').length-(b.d.ar||'').length).slice(0,5);
}

function findExpiry(text){
  const t=String(text).replace(/[Oo]/g,'0');
  const m=t.match(/(?:EXP|exp|Exp|صلاحية|انتهاء|الانتهاء)[^0-9]{0,14}(\d{1,2})\s*[\/\-.]\s*(\d{2,4})/);
  if(!m)return null;
  let mm=+m[1],yy=+m[2];if(yy<100)yy+=2000;
  if(mm<1||mm>12||yy<2015||yy>2045)return null;
  return yy+'-'+String(mm).padStart(2,'0');
}

function showOcr(text,conf){
  const box=$('#ocrbox');box.hidden=false;
  const cands=ocrCandidates(text);
  const exp=findExpiry(text);
  let h='<h3>اللي قريته من الصورة</h3>';
  h+='<p class="mini">دقة القراءة التقريبية '+conf+'% — ممكن تغلط، أكّد الاسم بنفسك.</p>';
  h+='<div style="background:#f8fafb;border:1px solid #e2e9ed;border-radius:12px;padding:10px;margin-bottom:10px"><p class="mini" style="white-space:pre-wrap;margin:0">'+esc(cleanLines(text).slice(0,8).join('\n'))+'</p></div>';
  if(exp)h+='<p class="mini">تاريخ انتهاء مقروء: <b>'+exp+'</b></p>';
  box.innerHTML=h;
  if(!cands.length){
    box.innerHTML=h+'<div class="sec warnbox"><h4>مش واضح إيه الدواء من الصورة</h4><p>القراءة مش دقيقة كفاية ومش هخمّن. اكتب الاسم اللي على العلبة أو المادة الفعالة بنفسك. لو العلبة من سوق بره مصر، الاسم ممكن مش موجود في الدليل المصري.</p></div>';
    return;
  }
  box.appendChild(el('p',null,'<b>اختار الدواء اللي في إيدك:</b>'));
  cands.forEach(c=>{
    const d=c.d;
    const div=el('div','cand');
    div.innerHTML='<div style="flex:1"><div style="font-weight:800">'+esc(d.ar||d.en)+'</div>'+
      '<div class="mini">'+esc(d.en)+(d.st?' · '+esc(d.st):'')+'</div>'+
      '<div class="mini">'+esc(ingLabel((d.k||[]).join(' + ')))+'</div></div><span class="score">'+c.sc+'%</span>';
    div.onclick=()=>confirmProduct(d,exp);
    box.appendChild(div);
  });
  const b=el('button','btn ghost','مش موجود — أكتب الاسم بنفسي');
  b.style.marginTop='6px';
  b.onclick=()=>{box.hidden=true;$('#q').focus()};box.appendChild(b);
}
function confirmProduct(d,exp){
  const v=$('#view-detail');
  v.innerHTML='<button class="back" onclick="go(\'search\')">← رجوع</button>'+
   '<div class="sec warnbox"><h4>أكّد الدواء قبل ما نعرض المعلومة</h4>'+
   '<p>اللي قريته من الصورة: <b>'+esc(d.ar||d.en)+'</b> — '+esc(d.en)+'</p>'+
   '<p><b>المادة الفعالة:</b> '+esc(ingLabel((d.k||[]).join(' + ')))+'<br><b>التركيز:</b> '+esc(d.st||'مش واضح')+'<br><b>الشكل:</b> '+esc(d.form||'—')+'</p>'+
   '<p class="mini">قارن ده باللي مكتوب على العلبة. لو مش مطابق، ارجع واكتب الاسم بنفسك.</p>'+
   '<div class="row"><button class="btn primary" id="yes">أيوه، ده الدواء</button><button class="btn" id="no">مش هو</button></div></div>'+
   '<div class="disclaim">القراءة الآلية ممكن تغلط في الأسماء المتشابهة. التأكيد بيحميك من معلومة على دواء غلط.</div>';
  go('detail');
  $('#yes').onclick=()=>{openProduct(d);if(exp)toast('تاريخ انتهاء مقروء: '+exp+' — ضيفه من تعديل الجرعات')};
  $('#no').onclick=()=>{go('search');$('#q').focus()};
}

/* ---------- fuzzy / transliteration fallback ---------- */
const AR2L={'ب':'b','ت':'t','ث':'s','ج':'j','ح':'h','خ':'k','د':'d','ذ':'s','ر':'r','ز':'s','س':'s','ش':'s','ص':'s','ض':'d','ط':'t','ظ':'s','غ':'j','ف':'f','ق':'k','ك':'k','ل':'l','م':'m','ن':'n','ه':'h','ة':'h','پ':'b','ڤ':'f'};
function skel(s){
  s=String(s||'').toLowerCase();
  let o='';
  for(const ch of s){
    if(AR2L[ch]){o+=AR2L[ch];continue}
    if(/[\u0600-\u06FF]/.test(ch))continue;
    o+=ch;
  }
  o=o.replace(/ph/g,'f').replace(/[ck]h?/g,'k').replace(/q/g,'k').replace(/x/g,'ks').replace(/[pb]/g,'b').replace(/v/g,'f').replace(/[gj]/g,'j').replace(/[zs]/g,'s');
  o=o.replace(/[^a-z]/g,'').replace(/[aeiouyw]/g,'').replace(/(.)\1+/g,'$1');
  return o;
}
function lev(a,b){const m=a.length,n=b.length;let p=Array.from({length:n+1},(_,j)=>j);for(let i=1;i<=m;i++){const c=[i];for(let j=1;j<=n;j++)c[j]=Math.min(p[j]+1,c[j-1]+1,p[j-1]+(a[i-1]===b[j-1]?0:1));p=c}return p[n]}
function fuzzyList(q,limit){
  const qk=skel(q.split(/\s+/)[0]);
  if(qk.length<3)return[];
  const out=[];
  for(const d of S.products){
    if(d._sk===undefined){
      d._sk=skel((d.en||'').split(/[\s(]+/)[0]);
      d._sa=skel((d.ar||'').split(/\s+/)[0]);
      d._sg=skel((d.k&&d.k[0])||'');
    }
    const okf=f=>f.length>=3&&lev(qk,f.slice(0,Math.max(qk.length,3)+1))<=(qk.length<=4?0:Math.max(1,Math.floor(qk.length*0.34)));
    let sc=Math.max(okf(d._sk)?sim(qk,d._sk):0,okf(d._sa)?sim(qk,d._sa):0,okf(d._sg)?sim(qk,d._sg)*0.95:0);
    if(sc>=(qk.length<4?0.99:(qk.length<5?0.8:0.72)))out.push([sc+Math.min(0.05,(d._pop||0)/20000),d]);
  }
  out.sort((a,b)=>b[0]-a[0]);
  const seen=new Set(),res=[];
  for(const [,d] of out){const key=(d.en||'').split(' ')[0]+'|'+(d.st||'');if(seen.has(key))continue;seen.add(key);res.push(d);if(res.length>=limit)break}
  return res;
}

/* ---------- my own drugs (manual add) ---------- */
function prepOne(d){
  d._ar=normAr(d.ar||'');d._e=normEn(d.en||'');d._a=(d._ar+' '+d._e).trim();
  d._i=normEn((d.k||[]).map(ingLabel).join(' '));d._s=normEn(d.st||'');
  d._cls=(d.k||[]).map(k=>S.cards[k]?S.cards[k].cls:'').join(' ').toLowerCase();d._pop=0;
}
function loadCustom(){
  let a=[];try{a=JSON.parse(localStorage.getItem('sayd.custom')||'[]')}catch(e){}
  S.custom=a;a.forEach(d=>{prepOne(d);S.products.unshift(d)});
}
function saveCustomStore(){localStorage.setItem('sayd.custom',JSON.stringify(S.custom.map(d=>{const o={};for(const k in d)if(k[0]!=='_')o[k]=d[k];return o})))}
function openManualAdd(pref){
  pref=pref||{};
  const v=$('#view-detail');
  v.innerHTML='<button class="back" onclick="go(\'search\')">← رجوع</button>'+
   '<div class="sec"><h4>مش لاقي الدواء؟ ضيفه بنفسك</h4>'+
   '<p class="mini">هيتحفظ على موبايلك بس، وتلاقيه في البحث وفي "أدويتي". المعلومات اللي بتكتبها بتظهر باسمك، مش من مصدر طبي.</p>'+
   '<label class="mini">اسم الدواء (مطلوب)</label><input id="m_n" class="fld" value="'+esc(pref.name||'')+'">'+
   '<label class="mini">المادة الفعالة (بالإنجليزي لو تعرفها، مثال: paracetamol)</label><input id="m_k" class="fld" value="'+esc(pref.ing||'')+'">'+
   '<label class="mini">التركيز (مثال: 500 mg) — اختياري</label><input id="m_s" class="fld" value="'+esc(pref.st||'')+'">'+
   '<label class="mini">السعر بالجنيه — اختياري</label><input id="m_p" class="fld" inputmode="decimal" value="'+esc(pref.price||'')+'">'+
   '<div class="row" style="margin-top:10px"><button class="btn primary" id="m_save">حفظ</button></div></div>';
  go('detail');
  $('#m_save').onclick=()=>{
    const name=$('#m_n').value.trim();if(!name){toast('اكتب اسم الدواء');return}
    const ing=$('#m_k').value.trim().toUpperCase();
    const pr=parseFloat(($('#m_p').value||'').replace(',','.'));
    const d={id:'c'+Date.now(),ar:/[\u0600-\u06FF]/.test(name)?name:'',en:/[\u0600-\u06FF]/.test(name)?name:name,k:ing?ing.split(/\s*\+\s*/).filter(Boolean):[],st:$('#m_s').value.trim(),form:'',co:'',price:isNaN(pr)?null:pr,custom:1,added:Date.now()};
    prepOne(d);S.products.unshift(d);S.custom.push(d);saveCustomStore();
    toast('اتحفظ');openProduct(d);
  };
}
function customBanner(d){return d.custom?'<div class="sec warnbox"><h4>دواء ضفته بنفسك</h4><p>الاسم والمعلومات دي من كتابتك، مش من قاعدة بيانات طبية. '+(d.src?'المصدر: '+esc(d.src)+'.':'')+'</p><button class="btn ghost" id="delcustom">امسحه</button></div>':''}

/* ---------- online fallback ---------- */
const API_EG='https://eg-drugs-api.mahmoudfalous.workers.dev/v1/search';
function today(){const d=new Date();return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0')}
async function jget(url,ms){
  const c=new AbortController();const t=setTimeout(()=>c.abort(),ms||12000);
  try{const r=await fetch(url,{signal:c.signal});if(r.status===404)return null;if(!r.ok)throw new Error('HTTP '+r.status);return await r.json()}
  finally{clearTimeout(t)}
}
function trunc(s,n){s=String(s||'').replace(/\s+/g,' ').trim();return s.length>n?s.slice(0,n)+'…':s}
function fdaDate(t){t=String(t||'');return t.length>=8?t.slice(0,4)+'-'+t.slice(4,6)+'-'+t.slice(6,8):''}
function onlineCacheGet(q){try{const c=JSON.parse(localStorage.getItem('sayd.oc')||'{}');const e=c[q.toLowerCase()];if(e&&Date.now()-e.at<7*864e5)return e}catch(x){}return null}
function onlineCachePut(q,html){try{const c=JSON.parse(localStorage.getItem('sayd.oc')||'{}');c[q.toLowerCase()]={at:Date.now(),d:today(),html};const ks=Object.keys(c);if(ks.length>25)delete c[ks.sort((a,b)=>c[a].at-c[b].at)[0]];localStorage.setItem('sayd.oc',JSON.stringify(c))}catch(x){}}
async function onlineSearch(q){
  const box=$('#results');
  const cached=onlineCacheGet(q);
  if(cached){box.innerHTML=cached.html+'<p class="mini">محفوظ من '+cached.d+' (من غير استهلاك نت).</p>';wireOnline(box);return}
  box.innerHTML='<div class="card"><h3>بدوّر في النت…</h3><p class="mini">مصادر: قاعدة أدوية مصر المفتوحة + openFDA. استهلاك البيانات قليل (أقل من 300 كيلوبايت غالباً).</p></div>';
  let eg=null,egErr=false,fda=null,fdaErr=false,sugg=[];
  try{const j=await jget(API_EG+'?q='+encodeURIComponent(q)+'&limit=8');eg=j&&j.results?j.results:[]}catch(e){egErr=true}
  const latin=/[a-z]/i.test(q);
  const ingFromEg=eg&&eg[0]&&eg[0].active?eg[0].active.split('+')[0].replace(/\(.*?\)/g,'').trim():'';
  const fq=ingFromEg||(latin?q:'');
  if(fq){
    try{
      const s=encodeURIComponent('openfda.generic_name:"'+fq+'" openfda.brand_name:"'+fq+'"');
      const j=await jget('https://api.fda.gov/drug/label.json?search='+s+'&limit=1');
      fda=j&&j.results?j.results[0]:null;
    }catch(e){fdaErr=true}
  }
  if(!fda&&!(eg&&eg.length)&&latin&&!egErr){
    try{const j=await jget('https://rxnav.nlm.nih.gov/REST/approximateTerm.json?term='+encodeURIComponent(q)+'&maxEntries=6');
      const seen=new Set();((j&&j.approximateGroup&&j.approximateGroup.candidate)||[]).forEach(c=>{if(c.name&&!seen.has(c.name.toLowerCase())){seen.add(c.name.toLowerCase());sugg.push(c.name)}});}catch(e){}
  }
  if(egErr&&fdaErr||egErr&&!fq){
    box.innerHTML='<div class="card"><h3>مفيش اتصال بالنت</h3><p>مقدرتش أوصل للمصادر. جرّب لما النت يشتغل، أو ضيف الدواء بنفسك.</p><button class="btn ghost" id="manualbtn">＋ ضيف الدواء بنفسي</button></div>';
    const b=$('#manualbtn');if(b)b.onclick=()=>openManualAdd({name:q});return;
  }
  let h='<div class="sec warnbox"><h4>🌐 نتيجة من النت — غير مؤكدة</h4><p>دي مش من قاعدة التطبيق المحلية. اتجابت من مصادر منشورة بتاريخ <b>'+today()+'</b>. اتأكد من العلبة والصيدلي قبل ما تعتمد عليها.</p></div>';
  if(eg&&eg.length){
    h+='<div class="sec"><h4>الأدوية والأسعار (مصر)</h4>';
    eg.forEach((r,i)=>{
      h+='<div class="cand" data-i="'+i+'" style="cursor:pointer"><div style="flex:1"><div style="font-weight:800">'+esc(r.arabic||r.name)+'</div><div class="mini">'+esc(r.name)+'</div>'+
        '<div class="mini">المادة الفعالة: '+esc(r.active||'غير محددة')+(r.company?' · '+esc(r.company):'')+'</div></div>'+
        '<span class="score">'+(r.price?esc(r.price)+' ج.م':'السعر غير متاح')+'</span></div>';
    });
    h+='<p class="mini">السعر استرشادي من قاعدة مفتوحة (eg-drugs، CC BY 4.0) تاريخ الجلب '+today()+'. مش بنعرف تاريخ تحديث كل سعر. '+(eg.some(r=>r.price)?'':'لم يتوفر سعر.')+' اضغط على دواء تحفظه كدواء يدوي.</p>'+
       '<div class="srclinks"><a href="https://github.com/mahmoudfalous/eg-drugs" target="_blank" rel="noopener">المصدر: eg-drugs على GitHub</a></div></div>';
  }else if(!egErr){
    h+='<div class="sec"><h4>الأسعار (مصر)</h4><p>مفيش دواء بالاسم ده في القاعدة المصرية على النت، وماليش سعر أعرضه. مش هخمّن سعر.</p></div>';
  }else{
    h+='<div class="sec"><h4>الأسعار (مصر)</h4><p>المصدر المصري مردّش دلوقتي، فمفيش سعر. جرّب تاني بعدين.</p></div>';
  }
  if(fda){
    const of=fda.openfda||{};
    const nm=(of.brand_name||[])[0]||'',gn=(of.generic_name||[])[0]||'';
    const di=(fda.drug_interactions||[]).join(' ');
    const foodS=(di.match(/[^.]*\b(food|alcohol|grapefruit|milk|dairy|caffeine|juice)\b[^.]*\./gi)||[]).slice(0,3).join(' ');
    const sid=fda.set_id||(of.spl_set_id||[])[0];
    h+='<div class="sec"><h4>معلومات النشرة (FDA — بالإنجليزي)</h4>'+
      '<p><b>'+esc(nm||gn)+'</b>'+(gn&&nm?' — '+esc(gn):'')+'</p>'+
      (of.pharm_class_epc?'<p class="mini">الفئة: '+esc(of.pharm_class_epc.slice(0,2).join(', '))+'</p>':'')+
      ((fda.indications_and_usage||fda.purpose)?'<p><b>الاستخدام:</b> '+esc(trunc((fda.indications_and_usage||fda.purpose).join(' '),380))+'</p>':'')+
      (fda.warnings||fda.boxed_warning?'<p><b>تحذيرات:</b> '+esc(trunc((fda.boxed_warning||fda.warnings).join(' '),480))+'</p>':'')+
      (di?'<p><b>تداخلات دوائية:</b> '+esc(trunc(di,380))+'</p>':'')+
      '<p><b>الأكل والشرب:</b> '+(foodS?esc(trunc(foodS,380)):'النشرة المأخوذة مفيهاش جملة واضحة عن الأكل.')+'</p>'+
      '<p class="mini">دي نشرة السوق الأمريكي بتاريخ '+esc(fdaDate(fda.effective_time)||'غير معروف')+'، وممكن تختلف عن نشرة المنتج المصري. تاريخ الجلب '+today()+'.</p>'+
      '<div class="srclinks">'+(sid?'<a href="https://dailymed.nlm.nih.gov/dailymed/lookup.cfm?setid='+encodeURIComponent(sid)+'" target="_blank" rel="noopener">النشرة على DailyMed</a>':'<a href="https://open.fda.gov/apis/drug/label/" target="_blank" rel="noopener">openFDA</a>')+'</div></div>';
  }else if(fq&&!fdaErr){
    h+='<div class="sec"><h4>نشرة FDA</h4><p>مفيش نشرة أمريكية بالاسم ده ('+esc(fq)+'). ممكن الدواء مصري فقط.</p></div>';
  }
  if(sugg.length){
    h+='<div class="sec"><h4>ربما تقصد</h4><div class="chips">'+sugg.map((s,i)=>'<button class="chip soft" data-sg="'+i+'">'+esc(s)+'</button>').join('')+'</div></div>';
  }
  h+='<div class="row"><button class="btn ghost" id="manualbtn">＋ ضيف الدواء بنفسي</button></div>';
  h+='<div class="disclaim">معلومات عامة من النت، مش وصفة ولا بديل عن الصيدلي أو الدكتور. الطوارئ: 123.</div>';
  box.innerHTML=h;
  box._eg=eg;box._sugg=sugg;box._q=q;
  onlineCachePut(q,h);
  wireOnline(box,eg,sugg,q);
}
function wireOnline(box,eg,sugg,q){
  eg=eg||[];sugg=sugg||[];cacheOnlineDrugs(eg);
  box.querySelectorAll('[data-i]').forEach(e=>e.onclick=()=>{
    const r=eg[+e.dataset.i];if(!r)return;
    const d={id:'c'+Date.now(),ar:r.arabic||'',en:r.name,k:(r.active||'').toUpperCase().replace(/\(.*?\)/g,'').split('+').map(x=>x.trim()).filter(Boolean),st:'',form:'',co:r.company||'',price:r.price?parseFloat(r.price):null,custom:1,src:'من النت (eg-drugs) '+today(),added:Date.now()};
    prepOne(d);S.products.unshift(d);S.custom.push(d);saveCustomStore();toast('اتحفظ كدواء يدوي');openProduct(d);
  });
  box.querySelectorAll('[data-sg]').forEach(e=>e.onclick=()=>{$('#q').value=sugg[+e.dataset.sg];onlineSearch(sugg[+e.dataset.sg])});
  const m=box.querySelector('#manualbtn');if(m)m.onclick=()=>openManualAdd({name:q||$('#q').value});
}
function missBox(q,none){
  const c=el('div','card');
  c.innerHTML=(none?'<h3>مفيش نتيجة محلية</h3>':'<h3>مش لاقي الدواء؟</h3>')+
   '<p class="mini">ممكن أدوّر في النت (استهلاك قليل، ومش بيتعمل غير لما تدوس) أو تضيفه بنفسك.</p>'+
   '<div class="row"><button class="btn primary" id="onbtn">🌐 دوّر في النت</button><button class="btn ghost" id="manbtn">＋ ضيفه بنفسي</button></div>';
  setTimeout(()=>{const a=c.querySelector('#onbtn'),b=c.querySelector('#manbtn');if(a)a.onclick=()=>onlineSearch(q);if(b)b.onclick=()=>openManualAdd({name:q})},0);
  return c;
}

/* ---------- round 2 extras ---------- */
S.dose={};S.cmp=null;
const NHSDATE='ديسمبر 2026';
function strengths(d){const m=(d.en||'').toLowerCase().match(/\d+(?:\.\d+)?\s*(?:mg|mcg|g|iu|%)(?:\s*\/\s*\d*\.?\d*\s*(?:ml|g))?/g)||[];return m.map(x=>x.replace(/\s+/g,'')).sort().join(',')}
function altsFor(d){
  const keys=(d.k||[]).slice().sort().join('+');if(!keys)return {same:[],other:[]};
  const sk=strengths(d);
  const all=S.products.filter(p=>p.id!==d.id&&!/cancel|illegal|مستورد|ملغ/i.test(p.en+' '+p.ar)&&(p.k||[]).slice().sort().join('+')===keys);
  const price=p=>p.price!=null?p.price:1e9;
  const same=sk?all.filter(p=>strengths(p)===sk&&(!d.form||p.form===d.form)):[];
  same.sort((a,b)=>price(a)-price(b));
  const other=all.filter(p=>!same.includes(p));other.sort((a,b)=>price(a)-price(b));
  return {same,other,sk};
}
function altsHtml(d){
  const r=altsFor(d);if(!r.same.length&&!r.other.length)return '';
  const li=a=>'<li data-alt="'+a.id+'" class="altli">'+esc(a.ar||a.en)+' — '+esc(a.en)+(a.price!=null?' — <b>'+a.price+' ج.م</b>':' — (السعر غير متاح)')+'</li>';
  let h='<div class="sec"><h4>بدائل بنفس المادة الفعالة</h4>';
  if(r.same.length){
    h+='<p class="mini">نفس المادة'+(r.sk?' ونفس التركيز ('+esc(r.sk)+')':'')+' ونفس الشكل، مرتبة من الأرخص:</p><ul>'+r.same.slice(0,10).map(li).join('')+'</ul>';
    const ps=r.same.filter(p=>p.price!=null);
    if(d.price!=null&&ps.length&&ps[0].price<d.price)h+='<p class="mini">أرخص بديل: '+ps[0].price+' ج.م بدل '+d.price+' ج.م (سعر استرشادي، '+DATA_DATE+').</p>';
  }else if(r.other.length){h+='<p class="mini">مفيش بديل بنفس التركيز والشكل في البيانات. دي أدوية بنفس المادة بتركيز أو شكل مختلف — مينفعش تبدّل من غير الصيدلي.</p>'}
  if(r.same.length&&r.other.length)h+='<p class="mini">فيه كمان '+r.other.length+' منتج بنفس المادة بتركيز أو شكل مختلف (مش معروضين).</p>';
  h+='<p class="mini">السعر استرشادي من eg-drugs، والسعر الرسمي عند الصيدلية. نفس المادة والتركيز مش معناها إن الدكتور يوافق على التبديل — اسأل الصيدلي.</p></div>';
  return h;
}
function doseHtml(d){
  let h='';
  (d.k||[]).forEach(k=>{const x=S.dose[k];if(!x)return;
    h+='<div class="sec"><h4>الجرعة القصوى — '+esc(ingLabel(k))+' <span class="mini">(معلومة فقط)</span></h4>';
    h+='<p><b>للكبار:</b></p><ul>'+x.adult.map(t=>'<li>'+esc(t)+'</li>').join('')+'</ul>';
    h+='<p class="srclinks"><a href="'+x.u+'" target="_blank" rel="noopener">المصدر: NHS (أطلعت عليه '+NHSDATE+')</a></p>';
    h+='<p class="mini">الجرعات دي من إرشادات NHS البريطانية للمسكنات اللي بتتباع بدون وصفة. نشرة العلبة أو الدكتور هما المرجع لو اختلفوا.</p></div>';
  });
  return h;
}
function concOf(d){const m=((d.en||'')+' '+(d.ar||'')).match(/(\d+(?:\.\d+)?)\s*mg\s*\/\s*(\d+(?:\.\d+)?)\s*ml/i);return m?{mg:+m[1],ml:+m[2]}:null}
function isLiquid(d){return /syrup|susp|drop|solution|elixir/i.test(d.en||'')||/شراب|معلق|نقط|محلول/.test((d.form||'')+(d.ar||''))}
function kidHtml(d){
  if(!isLiquid(d))return '';
  const c=concOf(d);let h='';
  (d.k||[]).forEach(k=>{const x=S.dose[k];if(!x||!x.kid)return;
    const cs=c?(c.mg/c.ml*5).toFixed(0)+'mg/5ml':'';
    const t=x.kid.find(z=>z.c===cs);
    h+='<div class="sec"><h4>جرعة الأطفال — '+esc(ingLabel(k))+'</h4>';
    if(t){
      h+='<p class="mini">جدول NHS للتركيز ده ('+t.c+') — حسب السن:</p><table class="dt">'+t.rows.map(r=>'<tr><td>'+r[0]+'</td><td>'+r[1]+'</td></tr>').join('')+'</table><p class="mini">'+esc(t.note)+'</p>';
    }else if(c){h+='<p class="mini">تركيز المنتج ده ('+cs+') مش موجود في جداول NHS اللي في التطبيق. اتبع نشرة العلبة أو الدكتور.</p>'}
    else{h+='<p class="mini">التركيز مش واضح من اسم المنتج. اقرأه من العلبة.</p>'}
    h+='<p class="srclinks"><a href="'+x.kidu+'" target="_blank" rel="noopener">المصدر: NHS (أطلعت عليه '+NHSDATE+')</a></p></div>';
  });
  if(c){
    h+='<div class="sec"><h4>حاسبة المللي حسب الوزن</h4><p class="mini">التطبيق مبيقترحش جرعة. اكتب الجرعة (مجم لكل كيلو) من النشرة أو من الدكتور، والحاسبة تحوّلها لمللي بتركيز المنتج ده ('+c.mg+' مجم / '+c.ml+' مل).</p>'+
     '<label class="lbl">وزن الطفل (كجم)</label><input class="fld" id="kgw" type="number" min="2" max="60" step="0.1" inputmode="decimal">'+
     '<label class="lbl">الجرعة المكتوبة (مجم لكل كيلو، للجرعة الواحدة)</label><input class="fld" id="mgkg" type="number" min="0.1" step="0.1" inputmode="decimal">'+
     '<div class="row"><button class="btn primary" id="calcbtn">احسب</button></div><div id="calcout"></div>'+
     '<div class="sec urgent"><p>⚠ معلومة حسابية فقط. اتأكد من الجرعة والمسافة بين الجرعات والحد الأقصى اليومي من النشرة أو الصيدلي قبل ما تدّي الدواء. استخدم السرنجة أو الكباية المرفقة بالدواء. لو الطفل أقل من 3 شهور اسأل الدكتور الأول.</p></div></div>';
  }
  return h;
}
function wireKid(d){
  const b=$('#calcbtn');if(!b)return;const c=concOf(d);
  b.onclick=()=>{const kg=parseFloat($('#kgw').value),mk=parseFloat($('#mgkg').value);
    const o=$('#calcout');
    if(!(kg>=2&&kg<=60)||!(mk>0)){o.innerHTML='<p class="mini">اكتب وزن بين 2 و60 كجم، وجرعة صحيحة.</p>';return}
    const mg=kg*mk,ml=mg/(c.mg/c.ml);
    o.innerHTML='<div class="sec ok"><p><b>'+mg.toFixed(0)+' مجم</b> = <b>'+(Math.round(ml*10)/10)+' مل</b> للجرعة الواحدة (تركيز '+c.mg+' مجم / '+c.ml+' مل).</p><p class="mini">ده ناتج الأرقام اللي أنت كتبتها بس. راجعه مع الصيدلي.</p></div>'};
}
function dupWarn(){
  const m={};S.mine.forEach(x=>{(x.ing||'').split(' + ').filter(Boolean).forEach(k=>{(m[k]=m[k]||[]).push(x.ar)})});
  return Object.keys(m).filter(k=>m[k].length>1).map(k=>({k,names:m[k]}));
}
function renderExtraMine(){
  let box=$('#dupBox');if(!box){box=el('div');box.id='dupBox';$('#view-mine').insertBefore(box,$('#mineList'))}
  const d=dupWarn();
  const ex=S.mine.filter(x=>x.expiry).map(x=>({x,days:Math.ceil((new Date(x.expiry+'T23:59:59')-new Date())/86400000)})).filter(e=>e.days<=30);
  let h='';
  if(ex.length)h+='<div class="sec urgent"><h4>⏰ صلاحية قربت تخلص</h4><ul>'+ex.map(e=>'<li>'+esc(e.x.ar)+' — '+(e.days<0?'منتهي من '+(-e.days)+' يوم':'باقي '+e.days+' يوم')+'</li>').join('')+'</ul></div>';
  if(d.length)h+='<div class="sec warnbox"><h4>⚠ نفس المادة الفعالة في أكتر من دواء</h4><ul>'+d.map(z=>'<li><b>'+esc(ingLabel(z.k))+'</b>: '+z.names.map(esc).join(' + ')+'</li>').join('')+'</ul><p class="mini">ممكن تاخد جرعة زيادة من غير ما تقصد. اسأل الصيدلي أو الدكتور قبل ما تاخد الاتنين مع بعض.</p></div>';
  box.innerHTML=h;
  let pb=$('#mineTools');if(!pb){pb=el('div','row');pb.id='mineTools';pb.style.margin='8px 0';$('#view-mine').insertBefore(pb,$('#mineList'))}
  pb.innerHTML='<button class="btn ghost" id="addhome">＋ أضف دواء من البيت</button><button class="btn ghost" id="pdfbtn">📄 PDF للدكتور</button>';$('#pdfbtn').onclick=exportMine;
  $('#addhome').onclick=()=>{go('search');$('#q').focus();toast('ابحث عن الدواء وادوس "ضيفه لأدويتي"')};
}
/* compare */
function startCompare(d){S.cmp=d;go('search');$('#q').value='';$('#q').focus();toast('اختار الدواء التاني للمقارنة')}
function renderCompare(a,b){
  const v=$('#view-detail');S.cmp=null;
  const col=d=>{
    const ks=d.k||[];
    const w=ks.map(k=>S.cards[k]?'<b>'+esc(ingLabel(k))+':</b> '+esc(S.cards[k].serious):'<b>'+esc(ingLabel(k))+':</b> مفيش ملخص في التطبيق').join('<br><br>')||'المادة الفعالة غير محددة';
    return {n:esc(d.ar||d.en)+'<div class="mini">'+esc(d.en)+'</div>',ing:esc(ks.map(ingLabel).join(' + ')||'غير محددة'),form:esc(d.form||'—'),st:esc(strengths(d)||'—'),co:esc(d.co||'—'),price:d.price!=null?d.price+' ج.م':'غير متاح',w:w,
      preg:ks.map(k=>S.cards[k]?esc(S.cards[k].preg):'').filter(Boolean).join('<br>')||'—'};
  };
  const A=col(a),B=col(b);
  const row=(l,x,y)=>'<tr><th>'+l+'</th><td>'+x+'</td><td>'+y+'</td></tr>';
  let h='<button class="back" onclick="go(\'search\')">← رجوع</button><div class="sec"><h4>مقارنة بين دوائين</h4><div style="overflow-x:auto"><table class="cmp">'+
   row('الاسم',A.n,B.n)+row('المادة الفعالة',A.ing,B.ing)+row('التركيز (من الاسم)',A.st,B.st)+row('الشكل',A.form,B.form)+row('الشركة',A.co,B.co)+row('السعر الاسترشادي',A.price,B.price)+row('أهم التحذيرات',A.w,B.w)+row('الحمل والرضاعة',A.preg,B.preg)+'</table></div>';
  const same=(a.k||[]).slice().sort().join()===(b.k||[]).slice().sort().join()&&(a.k||[]).length;
  h+='<p class="mini">'+(same?'نفس المادة الفعالة.':'المواد الفعالة مختلفة.')+' المقارنة معلومات من بياناتنا بس ('+DATA_DATE+')، مش نصيحة بالتبديل. اسأل الصيدلي.</p></div>';
  v.innerHTML=h;go('detail');
}
/* elderly mode */
function applyBig(){document.body.classList.toggle('big',localStorage.getItem('sayd.big')==='1');const b=$('#bigbtn');if(b)b.textContent=localStorage.getItem('sayd.big')==='1'?'A−':'A+'}
function initBig(){
  const h=$('#topbar');if(!$('#bigbtn')){const b=el('button','iconbtn','A+');b.id='bigbtn';b.setAttribute('aria-label','وضع الخط الكبير');b.style.cssText='margin-inline-start:auto;color:#fff;font-size:20px;font-weight:800;border:1px solid #fff8;border-radius:10px;padding:4px 10px';h.appendChild(b);b.onclick=()=>{localStorage.setItem('sayd.big',localStorage.getItem('sayd.big')==='1'?'0':'1');applyBig()}}
  applyBig();
}
/* offline cache of online results */
function cacheOnlineDrugs(eg){
  try{let a=JSON.parse(localStorage.getItem('sayd.od')||'[]');
    (eg||[]).forEach(r=>{if(!r||!r.name)return;const id='o'+(r.id||r.name);if(a.some(x=>x.id===id)||S.products.some(p=>p.id===id))return;
      a.push({id,ar:r.arabic||'',en:r.name,k:(r.active||'').toUpperCase().replace(/\(.*?\)/g,'').split('+').map(x=>x.trim()).filter(Boolean),st:'',form:'',co:r.company||'',price:r.price?parseFloat(r.price):null,online:1,src:'من النت (eg-drugs) '+today()});});
    a=a.slice(-150);localStorage.setItem('sayd.od',JSON.stringify(a));}catch(e){}
}
function loadOnlineCache(){let a=[];try{a=JSON.parse(localStorage.getItem('sayd.od')||'[]')}catch(e){}
  const have=new Set(S.products.map(p=>(p.en||'').toLowerCase()));
  a.forEach(d=>{if(have.has((d.en||'').toLowerCase()))return;prepOne(d);S.products.push(d)})}


/* voice + PDF (Android bridge) */
function hasBridge(f){return window.Saydalyaty&&typeof window.Saydalyaty[f]==='function'}
window.onVoice=t=>{t=(t||'').trim();if(!t){toast('مسمعتش حاجة، جرّب تاني');return}$('#q').value=t;go('search');doSearch();toast('سمعت: '+t)};
window.onVoiceErr=()=>toast('البحث بالصوت مش شغال على موبايلك (محتاج تطبيق Google).');
window.onPrintErr=()=>toast('تعذّر فتح الطباعة/PDF على الموبايل.');
document.addEventListener('DOMContentLoaded',()=>{const m=document.getElementById('btnmic');if(m)m.onclick=()=>startVoice()});
function startVoice(){if(!hasBridge('startVoice')){toast('البحث بالصوت شغال على الأندرويد بس. اكتب الاسم.');return}window.Saydalyaty.startVoice()}
function mineHtml(){
  const rows=S.mine.map(m=>'<tr><td>'+esc(m.ar)+'<br><small>'+esc(m.en)+'</small></td><td>'+esc(ingLabel(m.ing))+'</td><td>'+esc((m.times||[]).join(' ، '))+'</td><td>'+esc(m.expiry||'—')+'</td></tr>').join('');
  return '<html dir="rtl" lang="ar"><head><meta charset="utf-8"><style>body{font-family:sans-serif;padding:16px}table{width:100%;border-collapse:collapse}td,th{border:1px solid #888;padding:6px;text-align:right;font-size:14px}th{background:#eee}small{color:#555}</style></head><body><h2>قائمة أدويتي</h2><p>التاريخ: '+today()+'</p><table><tr><th>الدواء</th><th>المادة الفعالة</th><th>مواعيد الجرعات</th><th>انتهاء الصلاحية</th></tr>'+rows+'</table><p style="font-size:12px">القائمة دي كتبها المستخدم في تطبيق صيدليتي. مواعيد الجرعات هي اللي ضبطها بنفسه، مش جرعات موصوفة. مش بديل عن سجل طبي.</p></body></html>';
}
function exportMine(){
  if(!S.mine.length){toast('أدويتي فاضية');return}
  if(!hasBridge('printHtml')){toast('تصدير PDF شغال على الأندرويد بس.');return}
  window.Saydalyaty.printHtml(mineHtml());
}
boot().catch(e=>{document.body.innerHTML='<div style="padding:20px">خطأ في تحميل البيانات: '+esc(e.message)+'</div>'});
