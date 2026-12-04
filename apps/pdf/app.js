const $=id=>document.getElementById(id);
let cvReady=false;
function st(t){$('status').textContent=t}
if(typeof cv!=='undefined'){ if(cv.Mat)cvReady=true; else cv.onRuntimeInitialized=()=>{cvReady=true}; }
const MAXW=3200,ORIGW=2400;
let src=null,corners=[],pages=[],cur=-1,drag=-1,editRot=0,editIdx=-1,busy=false,editOrig=null,curDoc=null,dirty=false;
function waitCv(){return new Promise(r=>{const t=setInterval(()=>{if(cvReady||(window.cv&&cv.Mat)){cvReady=true;clearInterval(t);r()}},100)})}
function loadImgURL(u){return new Promise((res,rej)=>{const i=new Image();i.onload=()=>res(i);i.onerror=rej;i.src=u})}
async function loadSrc(f,rot){
  const bmp=await createImageBitmap(f,{imageOrientation:'from-image'});
  let w=bmp.width,h=bmp.height,k=Math.min(1,MAXW/Math.max(w,h));
  const cw=Math.round(w*k),ch=Math.round(h*k),sw=rot%2?ch:cw,sh=rot%2?cw:ch;
  const c=document.createElement('canvas');c.width=sw;c.height=sh;const x=c.getContext('2d');
  x.translate(sw/2,sh/2);x.rotate(rot*Math.PI/2);x.drawImage(bmp,-cw/2,-ch/2,cw,ch);
  await waitCv();return c;
}
function rotCanvas(c){const o=document.createElement('canvas');o.width=c.height;o.height=c.width;const x=o.getContext('2d');x.translate(o.width/2,o.height/2);x.rotate(Math.PI/2);x.drawImage(c,-c.width/2,-c.height/2);return o}
function smallCanvas(c,max){const k=Math.min(1,max/Math.max(c.width,c.height)),o=document.createElement('canvas');o.width=Math.round(c.width*k);o.height=Math.round(c.height*k);o.getContext('2d').drawImage(c,0,0,o.width,o.height);return o}
// ---------- modal helpers (WebView shows no alert/confirm/prompt)
function modal(title,o){o=o||{};return new Promise(res=>{
  const m=$('modal'),b=$('mbody');b.innerHTML='';
  const h=document.createElement('div');h.style.cssText='font-size:18px;margin-bottom:10px';h.textContent=title;b.appendChild(h);
  if(o.text){const p=document.createElement('div');p.style.cssText='color:#bbb;margin-bottom:10px;white-space:pre-wrap';p.textContent=o.text;b.appendChild(p)}
  let inp=null,sel=null,inp2=null;
  if(o.input!==undefined){inp=document.createElement('input');inp.value=o.input;inp.dir='auto';inp.className='mi';b.appendChild(inp)}
  if(o.select){sel=document.createElement('select');sel.className='mi';o.select.forEach((x,i)=>{const op=document.createElement('option');op.value=x[0];op.textContent=x[1];sel.appendChild(op)});if(o.selected!==undefined)sel.value=o.selected;b.appendChild(sel);
    inp2=document.createElement('input');inp2.placeholder='اسم المجلد الجديد';inp2.className='mi hide';inp2.dir='auto';b.appendChild(inp2);
    sel.onchange=()=>{inp2.classList.toggle('hide',sel.value!=='__new')}}
  const r=document.createElement('div');r.className='row';r.style.padding='8px 0 0';
  const done=v=>{m.classList.add('hide');res(v)};
  (o.buttons||[[o.ok||'تمام','ok',true],['إلغاء','g',false]]).forEach(x=>{const bt=document.createElement('button');bt.textContent=x[0];bt.className=x[1]||'';bt.onclick=()=>{
    if(x[2]===true){done({input:inp?inp.value:'',select:sel?(sel.value==='__new'?inp2.value.trim():sel.value):'' ,ok:true})}else if(x[2]===false){done(null)}else{done({action:x[2]})}};r.appendChild(bt)});
  b.appendChild(r);m.classList.remove('hide');if(inp)setTimeout(()=>inp.focus(),50);
})}
// ---------- library (IndexedDB)
let _db=null;
function db(){return _db||(_db=new Promise((res,rej)=>{const r=indexedDB.open('sonbol',1);r.onupgradeneeded=()=>r.result.createObjectStore('docs',{keyPath:'id'});r.onsuccess=()=>res(r.result);r.onerror=()=>rej(r.error)}))}
async function dbAll(){const d=await db();return new Promise((res,rej)=>{const q=d.transaction('docs').objectStore('docs').getAll();q.onsuccess=()=>res(q.result);q.onerror=()=>rej(q.error)})}
async function dbPut(doc){const d=await db();return new Promise((res,rej)=>{const t=d.transaction('docs','readwrite');t.objectStore('docs').put(doc);t.oncomplete=()=>res();t.onerror=()=>rej(t.error)})}
async function dbDel(id){const d=await db();return new Promise((res,rej)=>{const t=d.transaction('docs','readwrite');t.objectStore('docs').delete(id);t.oncomplete=()=>res();t.onerror=()=>rej(t.error)})}
function folders(){try{return JSON.parse(localStorage.getItem('folders')||'[]')}catch(e){return[]}}
function addFolder(n){const l=folders();if(n&&!l.includes(n)){l.push(n);localStorage.setItem('folders',JSON.stringify(l))}}
function safe(n){return n.replace(/[\\\/:*?"<>|]/g,'-').replace(/\s+/g,' ').trim().slice(0,60)}
function order(p){ // tl,tr,br,bl
  const s=p.map(q=>q.x+q.y),d=p.map(q=>q.x-q.y);
  return [p[s.indexOf(Math.min(...s))],p[d.indexOf(Math.max(...d))],p[s.indexOf(Math.max(...s))],p[d.indexOf(Math.min(...d))]];
}
function detect(c){
  const W=c.width,H=c.height,k=800/Math.max(W,H);
  let m=cv.imread(c),g=new cv.Mat(),sm=new cv.Mat();
  cv.resize(m,sm,new cv.Size(Math.round(W*k),Math.round(H*k)));
  cv.cvtColor(sm,g,cv.COLOR_RGBA2GRAY);cv.GaussianBlur(g,g,new cv.Size(5,5),0);
  let best=null,ba=0,area=sm.cols*sm.rows,bigR=null,bigA=0;
  const tries=[];
  try{ // GrabCut: separate the paper/box from the background
    const gk=480/Math.max(W,H),gs=new cv.Mat(),g3=new cv.Mat();
    cv.resize(m,gs,new cv.Size(Math.round(W*gk),Math.round(H*gk)));cv.cvtColor(gs,g3,cv.COLOR_RGBA2RGB);
    const mask=new cv.Mat(),bgd=new cv.Mat(),fgd=new cv.Mat();
    const rect=new cv.Rect(Math.round(g3.cols*0.03),Math.round(g3.rows*0.03),Math.round(g3.cols*0.94),Math.round(g3.rows*0.94));
    cv.grabCut(g3,mask,rect,bgd,fgd,4,cv.GC_INIT_WITH_RECT);
    const fg=new cv.Mat(mask.rows,mask.cols,cv.CV_8UC1);
    for(let i=0;i<mask.data.length;i++)fg.data[i]=(mask.data[i]===1||mask.data[i]===3)?255:0;
    const up=new cv.Mat();cv.resize(fg,up,new cv.Size(sm.cols,sm.rows),0,0,cv.INTER_NEAREST);
    cv.morphologyEx(up,up,cv.MORPH_OPEN,cv.getStructuringElement(cv.MORPH_RECT,new cv.Size(9,9)));
    tries.push(up);gs.delete();g3.delete();mask.delete();bgd.delete();fgd.delete();fg.delete();
  }catch(err){console.log('grabcut fail '+err)}
  let e=new cv.Mat();cv.Canny(g,e,50,150);let K=cv.getStructuringElement(cv.MORPH_RECT,new cv.Size(5,5));cv.dilate(e,e,K);tries.push(e);
  let o=new cv.Mat();cv.threshold(g,o,0,255,cv.THRESH_BINARY+cv.THRESH_OTSU);
  let o2=new cv.Mat();cv.morphologyEx(o,o2,cv.MORPH_OPEN,cv.getStructuringElement(cv.MORPH_RECT,new cv.Size(15,15)));tries.push(o2);
  let inv=new cv.Mat();cv.bitwise_not(o2,inv);tries.push(inv);
  for(const im of tries){
    let cs=new cv.MatVector(),hh=new cv.Mat();cv.findContours(im,cs,hh,cv.RETR_EXTERNAL,cv.CHAIN_APPROX_SIMPLE);
    for(let i=0;i<cs.size();i++){
      const c1=cs.get(i),hull=new cv.Mat();cv.convexHull(c1,hull);
      const a=cv.contourArea(hull);
      if(a>area*0.15&&a<area*0.92){
        let q=null;
        for(const ep of [0.02,0.03,0.045,0.06,0.08]){const ap=new cv.Mat();cv.approxPolyDP(hull,ap,ep*cv.arcLength(hull,true),true);
          if(ap.rows===4){q=[];for(let j=0;j<4;j++)q.push({x:ap.data32S[j*2]/k,y:ap.data32S[j*2+1]/k});ap.delete();break}ap.delete();}
        if(q){const r=cv.minAreaRect(hull);const ra=r.size.width*r.size.height;const sc=a*Math.pow(a/ra,3)*(tries.indexOf(im)===0?1.2:1);if(sc>ba){ba=sc;best=q;}}
        if(a>bigA&&a>area*0.25){bigA=a;const r=cv.minAreaRect(hull),v=cv.RotatedRect.points(r);bigR=v.map(q=>({x:q.x/k,y:q.y/k}));}
      }
      hull.delete();
    }
    cs.delete();hh.delete();
  }
  o.delete();o2.delete();inv.delete();
  if(!best&&bigR)best=bigR;
  m.delete();g.delete();sm.delete();e.delete();K.delete();
  if(best)return order(best);
  const mx=W*0.03,my=H*0.03;return [{x:mx,y:my},{x:W-mx,y:my},{x:W-mx,y:H-my},{x:mx,y:H-my}];
}
function dist(a,b){return Math.hypot(a.x-b.x,a.y-b.y)}
function warp(){
  const [tl,tr,br,bl]=corners;
  const w=Math.round(Math.max(dist(tl,tr),dist(bl,br))),h=Math.round(Math.max(dist(tl,bl),dist(tr,br)));
  const m=cv.imread(src),o=new cv.Mat();
  const A=cv.matFromArray(4,1,cv.CV_32FC2,[tl.x,tl.y,tr.x,tr.y,br.x,br.y,bl.x,bl.y]);
  const B=cv.matFromArray(4,1,cv.CV_32FC2,[0,0,w,0,w,h,0,h]);
  const M=cv.getPerspectiveTransform(A,B);
  cv.warpPerspective(m,o,M,new cv.Size(w,h),cv.INTER_CUBIC,cv.BORDER_REPLICATE);
  m.delete();A.delete();B.delete();M.delete();return o;
}
function bgEstimate(g){ // illumination map: follows soft shadows, ignores text and dark pictures
  const sc=Math.min(1,400/Math.max(g.cols,g.rows)),sm=new cv.Mat();
  cv.resize(g,sm,new cv.Size(Math.max(8,Math.round(g.cols*sc)),Math.max(8,Math.round(g.rows*sc))),0,0,cv.INTER_AREA);
  cv.medianBlur(sm,sm,3);
  // paper level = 90th percentile of brightness
  const hist=new Array(256).fill(0);for(let i=0;i<sm.data.length;i++)hist[sm.data[i]]++;
  let acc=0,pl=200;const tot=sm.data.length;for(let i=0;i<256;i++){acc+=hist[i];if(acc>=tot*0.9){pl=i;break}}
  pl=Math.max(pl,90);
  const K=cv.getStructuringElement(cv.MORPH_RECT,new cv.Size(5,5));
  const mx=new cv.Mat(),mn=new cv.Mat(),gr=new cv.Mat();cv.dilate(sm,mx,K);cv.erode(sm,mn,K);cv.subtract(mx,mn,gr);
  const M=new cv.Mat(sm.rows,sm.cols,cv.CV_8UC1);
  for(let i=0;i<M.data.length;i++)M.data[i]=(gr.data[i]<22&&sm.data[i]>pl*0.38)?255:0;
  // drop pixels near edges/text/pictures
  const nm=new cv.Mat();cv.bitwise_not(M,nm);cv.dilate(nm,nm,cv.getStructuringElement(cv.MORPH_RECT,new cv.Size(9,9)));cv.bitwise_not(nm,M);
  const f=new cv.Mat(),mf=new cv.Mat();sm.convertTo(f,cv.CV_32F);M.convertTo(mf,cv.CV_32F,1/255);
  const num=new cv.Mat();cv.multiply(f,mf,num);
  const sg=Math.max(6,sm.cols/18);
  cv.GaussianBlur(num,num,new cv.Size(0,0),sg);cv.GaussianBlur(mf,mf,new cv.Size(0,0),sg);
  const bg=new cv.Mat(sm.rows,sm.cols,cv.CV_32FC1);
  for(let i=0;i<bg.data32F.length;i++){const d=mf.data32F[i];bg.data32F[i]=d>0.02?num.data32F[i]/d:pl;}
  cv.GaussianBlur(bg,bg,new cv.Size(0,0),sg/2);
  const b8=new cv.Mat();bg.convertTo(b8,cv.CV_8U);
  const out=new cv.Mat();cv.resize(b8,out,new cv.Size(g.cols,g.rows),0,0,cv.INTER_LINEAR);
  [sm,K,mx,mn,gr,M,nm,f,mf,num,bg,b8].forEach(x=>x.delete());return out;
}
function enhance(m,mode){
  if(mode==='orig'){return m.clone()}
  const g=new cv.Mat();cv.cvtColor(m,g,cv.COLOR_RGBA2GRAY);
  let res=new cv.Mat();
  if(mode==='color'||mode==='wb'){
    const bg=bgEstimate(g);
    const rgb=new cv.Mat();cv.cvtColor(m,rgb,cv.COLOR_RGBA2RGB);
    const bg3=new cv.Mat();cv.cvtColor(bg,bg3,cv.COLOR_GRAY2RGB);
    const out=new cv.Mat();cv.divide(rgb,bg3,out,255);
    if(mode==='wb'){const hsv=new cv.Mat();cv.cvtColor(out,hsv,cv.COLOR_RGB2HSV);const ch=new cv.MatVector();cv.split(hsv,ch);const sa=ch.get(1);sa.convertTo(sa,-1,1.6,0);const v=ch.get(2);v.convertTo(v,-1,1.25,-30);cv.merge(ch,hsv);cv.cvtColor(hsv,out,cv.COLOR_HSV2RGB);hsv.delete();ch.delete();}
    // whiten paper a little, keep darks dark
    const lut=new cv.Mat(1,256,cv.CV_8UC1);for(let i=0;i<256;i++){{let v=i; if(i>=185){const t=Math.min(1,(i-185)/40);v=i+(255-i)*t*t*(3-2*t);} lut.data[i]=Math.max(0,Math.min(255,Math.round(v)));}}
    const o2=new cv.Mat();cv.LUT(out,lut,o2);
    cv.cvtColor(o2,res,cv.COLOR_RGB2RGBA);
    rgb.delete();bg3.delete();bg.delete();out.delete();lut.delete();o2.delete();
  }else{
    const k=Math.max(51,(Math.round(Math.min(g.cols,g.rows)/9)|1));
    const bg=new cv.Mat();cv.medianBlur(g,bg,Math.min(k,255)|1);
    const n=new cv.Mat();cv.divide(g,bg,n,255);
    if(mode==='dwg'){const b=new cv.Mat();cv.GaussianBlur(n,b,new cv.Size(0,0),2);cv.addWeighted(n,1.9,b,-0.9,0,n);b.delete();const lut=new cv.Mat(1,256,cv.CV_8UC1);for(let i=0;i<256;i++){let v=i<150?i*0.55:(i>=205?255:82+(i-150)*(173/55));lut.data[i]=Math.max(0,Math.min(255,Math.round(v)))}cv.LUT(n,lut,n);lut.delete();}
    else if(mode==='bw'){cv.adaptiveThreshold(n,n,255,cv.ADAPTIVE_THRESH_GAUSSIAN_C,cv.THRESH_BINARY,Math.max(31,(Math.round(Math.min(g.cols,g.rows)/30)|1)),12);}
    else{const lo=new cv.Mat();n.convertTo(lo,-1,1.2,-40);lo.copyTo(n);lo.delete();}
    cv.cvtColor(n,res,cv.COLOR_GRAY2RGBA);n.delete();bg.delete();
  }
  g.delete();return res;
}
// ---------- OCR
let worker=null,workerLang='';
async function getWorker(){
  const lang=$('lang').value;
  if(worker&&workerLang===lang)return worker;
  if(worker){await worker.terminate();worker=null}
  worker=await Tesseract.createWorker(lang,1,{workerPath:'/ocr/worker.min.js',corePath:'/ocr/',langPath:'/ocr/',workerBlobURL:false,gzip:true,
    logger:m=>{if(m.status==='recognizing text')st(window._ocrLabel+'بيقرا النص '+Math.round(m.progress*100)+'%')}});
  await worker.setParameters({user_defined_dpi:'300'});workerLang=lang;return worker;
}
const hasAr=t=>(t.match(/[\u0600-\u06FF]/g)||[]).length;
async function ocrPage(pg,oc,label){
  window._ocrLabel=label?label+': ':'';
  const wk=await getWorker();
  const r=await wk.recognize(oc,{},{blocks:true});
  const lines=[];(r.data.blocks||[]).forEach(b=>b.paragraphs.forEach(p=>p.lines.forEach(l=>lines.push(l))));
  const heights=lines.map(l=>l.bbox.y1-l.bbox.y0).sort((a,b)=>a-b);const medH=heights.length?heights[Math.floor(heights.length/2)]:40;
  const gray=cv.imread(oc);cv.cvtColor(gray,gray,cv.COLOR_RGBA2GRAY);
  const out=[],pw=[];let fixed=0;
  for(const l of lines){
    const ws=[];
    for(const w of l.words){
      let t=w.text.replace(/[\u200e\u200f]/g,'').trim();if(!t)continue;
      const cf=w.confidence;
      const lat=(t.match(/[A-Za-z]/g)||[]).length,lineAr=hasAr(l.text)>=3;
      if(window.DIGIT_T&&lat<=3&&(lat===0||lineAr)&&((cf<62&&hasAr(t)<=2)||(lineAr&&/^[0-9]{1,2}$/.test(t)&&cf<92))){
        const d=readDigits(gray,w.bbox,medH,/^[0-9]{1,2}$/.test(t)?1.0:1.2);if(window._dbg)console.log('DIG',JSON.stringify(t),cf,'=>',d);
        if(d){t=d;fixed++;ws.push({t,conf:90,b:w.bbox});continue}
      }
      ws.push({t,conf:cf,b:w.bbox});
    }
    const good=ws.filter(w=>l.confidence>=60||((w.t.match(/[A-Za-z\u0600-\u06FF]/g)||[]).length>=4&&w.conf>=15)||w.conf>=30||/[0-9\u0660-\u0669]/.test(w.t));
    const txt=good.map(w=>w.t).join(' ').replace(/[|]/g,' ').replace(/\s+/g,' ').trim();
    const letters=(txt.match(/[A-Za-z0-9\u0600-\u06FF]/g)||[]).length;
    if(txt.length&&letters/txt.length>=0.7&&letters>=3&&l.confidence>=30){out.push(txt);good.forEach(w=>{const t=w.t.replace(/[|]/g,'').trim();if(t)pw.push({t,x0:w.b.x0,y0:w.b.y0,x1:w.b.x1,y1:w.b.y1})})}
  }
  gray.delete();
  pg.text=out.join('\n');pg.words=pw;
  st((label?label+': ':'')+'تمام ('+Math.round(r.data.confidence)+'% ثقة). '+(fixed?fixed+' رقم عربي اتصلّح. ':'')+'راجع النص قبل ما تعتمد عليه.');
}
// ---------- Arabic-Indic digit reader (Tesseract's Arabic model misses these)
function readDigits(gray,bb,refLine,thr){
  const pad=4,x0=Math.max(0,bb.x0-pad),y0=Math.max(0,bb.y0-pad),x1=Math.min(gray.cols,bb.x1+pad),y1=Math.min(gray.rows,bb.y1+pad);
  if(x1-x0<4||y1-y0<6)return null;
  const crop=gray.roi(new cv.Rect(x0,y0,x1-x0,y1-y0)),bin=new cv.Mat();
  cv.threshold(crop,bin,0,255,cv.THRESH_BINARY_INV+cv.THRESH_OTSU);
  const lab=new cv.Mat(),stats=new cv.Mat(),cen=new cv.Mat();
  const n=cv.connectedComponentsWithStats(bin,lab,stats,cen,8);
  const comps=[];
  for(let i=1;i<n;i++){const s=stats.intPtr(i);const x=s[0],y=s[1],w=s[2],h=s[3],a=s[4];if(a<6)continue;comps.push({i,x,y,w,h})}
  let res=null;
  if(comps.length&&comps.length<=14){
    const ref=Math.max(Math.max(...comps.map(c=>c.h)),refLine*0.55);
    comps.sort((a,b)=>a.x-b.x);
    let str='',tot=0,ok=true;
    for(const c of comps){
      const g=new cv.Mat(c.h,c.w,cv.CV_8UC1);
      for(let yy=0;yy<c.h;yy++)for(let xx=0;xx<c.w;xx++)g.data[yy*c.w+xx]=lab.intAt(c.y+yy,c.x+xx)===c.i?255:0;
      const sm=new cv.Mat();cv.resize(g,sm,new cv.Size(14,14),0,0,cv.INTER_AREA);
      const bits=[];for(let k=0;k<196;k++)bits.push(sm.data[k]/255);
      g.delete();sm.delete();
      const rh=c.h/ref,ar=c.w/c.h;let best=1e9,bc='';
      for(const t of DIGIT_T){
        let d=0;for(let k=0;k<196;k++){const e=bits[k]-(t.b.charCodeAt(k)-48)/10;d+=e*e}
        d=d/196*10+Math.abs(rh-t.rh)*1.5+Math.abs(ar-t.ar)*0.8;
        if(d<best){best=d;bc=t.c}
      }
      if(window._dbg)console.log('  comp',bc,best.toFixed(2),rh.toFixed(2),ar.toFixed(2));if(best>(rh<0.3?2.2:thr)){ok=false;break}
      str+=bc;tot+=best;
    }
    if(ok&&/[\u0660-\u0669]/.test(str)||ok&&str.length>1&&/^[\u0660-\u0669\/-]+$/.test(str))res=str;
  }
  crop.delete();bin.delete();lab.delete();stats.delete();cen.delete();
  return res;
}
// ---------- searchable PDF (JPEG page + invisible OCR text)
function b64ToBytes(b){const s=atob(b),a=new Uint8Array(s.length);for(let i=0;i<s.length;i++)a[i]=s.charCodeAt(i);return a}
function makePdf(pages){
  const parts=[],offs={};let len=0;const enc=new TextEncoder();
  const push=d=>{const b=typeof d==='string'?enc.encode(d):d;parts.push(b);len+=b.length};
  const obj=(n,s)=>{offs[n]=len;push(n+' 0 obj\n'+s+'\nendobj\n')};
  // character table for the invisible text font
  const cmap=new Map();let nextCid=1;
  const cidOf=ch=>{if(!cmap.has(ch))cmap.set(ch,nextCid++);return cmap.get(ch)};
  const np=pages.length,pageObj=i=>10+i*4;
  const hex4=n=>n.toString(16).padStart(4,'0');
  const pageData=pages.map(p=>{
    const W=595,H=Math.round(595*p.h/p.w),sc=W/p.w;let c='q '+W+' 0 0 '+H+' 0 0 cm /I Do Q\nBT 3 Tr\n';
    for(const w of (p.words||[])){
      const chars=[...w.t];if(!chars.length)continue;
      const fs=Math.max(4,(w.y1-w.y0)*sc*0.85),bw=(w.x1-w.x0)*sc;if(bw<=0)continue;
      const tz=Math.max(1,Math.min(1000,bw/(chars.length*0.5*fs)*100));
      const hx=chars.map(ch=>hex4(cidOf(ch))).join('');
      c+='/F1 '+fs.toFixed(2)+' Tf '+tz.toFixed(1)+' Tz 1 0 0 1 '+(w.x0*sc).toFixed(2)+' '+(H-w.y1*sc+(w.y1-w.y0)*sc*0.2).toFixed(2)+' Tm <'+hx+'> Tj\n';
    }
    return {W,H,c:c+'ET'};
  });
  push('%PDF-1.5\n%\xE2\xE3\xCF\xD3\n');
  obj(1,'<</Type/Catalog/Pages 2 0 R>>');
  obj(2,'<</Type/Pages/Count '+np+'/Kids['+pages.map((_,i)=>pageObj(i)+' 0 R').join(' ')+']>>');
  // font objects 3..6
  let tu='/CIDInit /ProcSet findresource begin 12 dict begin begincmap /CIDSystemInfo<</Registry(Adobe)/Ordering(UCS)/Supplement 0>> def /CMapName/Adobe-Identity-UCS def /CMapType 2 def 1 begincodespacerange <0000> <FFFF> endcodespacerange\n';
  const ents=[...cmap.entries()];
  for(let i=0;i<ents.length;i+=100){const ch=ents.slice(i,i+100);tu+=ch.length+' beginbfchar\n'+ch.map(([c,id])=>'<'+hex4(id)+'> <'+[...c][0].codePointAt(0).toString(16).padStart(4,'0')+'>').join('\n')+'\nendbfchar\n'}
  tu+='endcmap CMapName currentdict /CMap defineresource pop end end';
  obj(3,'<</Type/Font/Subtype/Type0/BaseFont/SonbolInvisible/Encoding/Identity-H/DescendantFonts[4 0 R]/ToUnicode 5 0 R>>');
  obj(4,'<</Type/Font/Subtype/CIDFontType2/BaseFont/SonbolInvisible/CIDSystemInfo<</Registry(Adobe)/Ordering(Identity)/Supplement 0>>/FontDescriptor 6 0 R/DW 500/CIDToGIDMap/Identity>>');
  obj(5,'<</Length '+tu.length+'>>\nstream\n'+tu+'\nendstream');
  obj(6,'<</Type/FontDescriptor/FontName/SonbolInvisible/Flags 4/FontBBox[0 -200 1000 800]/ItalicAngle 0/Ascent 800/Descent -200/CapHeight 700/StemV 80>>');
  pages.forEach((p,i)=>{
    const d=pageData[i],b=pageObj(i),jb=b64ToBytes(p.jpg.split(',')[1]);
    obj(b,'<</Type/Page/Parent 2 0 R/MediaBox[0 0 '+d.W+' '+d.H+']/Contents '+(b+1)+' 0 R/Resources<</XObject<</I '+(b+2)+' 0 R>>/Font<</F1 3 0 R>>>>>>');
    const cb=enc.encode(d.c);offs[b+1]=len;push((b+1)+' 0 obj\n<</Length '+cb.length+'>>\nstream\n');push(cb);push('\nendstream\nendobj\n');
    offs[b+2]=len;push((b+2)+' 0 obj\n<</Type/XObject/Subtype/Image/Width '+p.w+'/Height '+p.h+'/ColorSpace/DeviceRGB/BitsPerComponent 8/Filter/DCTDecode/Length '+jb.length+'>>\nstream\n');push(jb);push('\nendstream\nendobj\n');
  });
  const max=Math.max(...Object.keys(offs).map(Number));
  const xr=len;let x='xref\n0 '+(max+1)+'\n0000000000 65535 f \n';
  for(let n=1;n<=max;n++)x+=(offs[n]!==undefined?String(offs[n]).padStart(10,'0')+' 00000 n \n':'0000000000 65535 f \n');
  push(x+'trailer\n<</Size '+(max+1)+'/Root 1 0 R>>\nstartxref\n'+xr+'\n%%EOF');
  const out=new Uint8Array(len);let o=0;parts.forEach(p=>{out.set(p,o);o+=p.length});return out;
}
function toB64(u8){let s='';for(let i=0;i<u8.length;i+=0x8000)s+=String.fromCharCode.apply(null,u8.subarray(i,i+0x8000));return btoa(s)}
// ---------- navigation
function show(id){['home','scanner'].forEach(x=>$(x).classList.toggle('hide',x!==id));$('fab').classList.toggle('hide',id!=='home')}
function resetScanner(){pages=[];cur=-1;curDoc=null;dirty=false;editIdx=-1;$('edit').classList.add('hide');$('result').classList.add('hide');renderPages();st('صوّر الورقة أو اختار صور (تقدر تختار كذا صورة مرة واحدة).')}
function newScan(){resetScanner();show('scanner')}
async function goHome(){
  if(dirty&&pages.length){
    const r=await modal('حفظ المستند؟',{buttons:[['حفظ','ok','save'],['تجاهل','g','drop'],['رجوع','g',false]]});
    if(!r)return; if(r.action==='save'){const ok=await saveDoc();if(!ok)return}
  }
  resetScanner();show('home');renderHome();
}
window.onBack=function(){
  if(!$('modal').classList.contains('hide')){$('modal').classList.add('hide');return true}
  if(!$('scanner').classList.contains('hide')){goHome();return true}
  return false;
};
// ---------- edit screen
function showEdit(){
  $('edit').classList.remove('hide');$('result').classList.add('hide');
  const c=$('cv');c.width=src.width;c.height=src.height;draw();
  st('تأكد إن الإطار على حواف الورقة، وبعدين دوس "حوّل".');
}
function draw(){
  const c=$('cv'),x=c.getContext('2d');x.drawImage(src,0,0);
  const r=Math.max(18,src.width/40);
  x.lineWidth=Math.max(3,src.width/300);x.strokeStyle='#2d7ff9';x.fillStyle='rgba(45,127,249,.35)';
  x.beginPath();corners.forEach((p,i)=>i?x.lineTo(p.x,p.y):x.moveTo(p.x,p.y));x.closePath();x.stroke();
  corners.forEach(p=>{x.beginPath();x.arc(p.x,p.y,r,0,7);x.fill();x.stroke()});
}
function pt(e){const c=$('cv'),b=c.getBoundingClientRect(),t=e.touches?e.touches[0]:e;return{x:(t.clientX-b.left)*c.width/b.width,y:(t.clientY-b.top)*c.height/b.height}}
function dn(e){const p=pt(e);let bi=-1,bd=1e9;corners.forEach((q,i)=>{const d=Math.hypot(q.x-p.x,q.y-p.y);if(d<bd){bd=d;bi=i}});if(bd<src.width/6)drag=bi;}
function mv(e){if(drag<0)return;e.preventDefault();const p=pt(e);corners[drag]={x:Math.max(0,Math.min(src.width,p.x)),y:Math.max(0,Math.min(src.height,p.y))};draw()}
['touchstart','mousedown'].forEach(n=>$('cv').addEventListener(n,dn));
['touchmove','mousemove'].forEach(n=>$('cv').addEventListener(n,mv,{passive:false}));
['touchend','mouseup'].forEach(n=>window.addEventListener(n,()=>drag=-1));
$('rot').onclick=()=>{src=rotCanvas(src);corners=detect(src);showEdit()};
// ---------- capture
async function addFiles(files){
  if(busy)return;busy=true;
  try{
    for(let i=0;i<files.length;i++){
      st('بيحمّل صورة '+(i+1)+' من '+files.length+'...');
      src=await loadSrc(files[i],0);corners=detect(src);editIdx=-1;
      if(files.length>1)await processPage(src,corners,-1,'صفحة '+(i+1)+' من '+files.length);
      else showEdit();
    }
  }catch(e){st('حصل خطأ: '+e)}
  busy=false;
}
$('go').onclick=async()=>{ if(busy)return;busy=true;$('go').disabled=true;try{await processPage(src,corners.map(p=>({x:p.x,y:p.y})),editIdx,'')}catch(e){st('حصل خطأ: '+e)}busy=false;$('go').disabled=false;};
function renderOne(srcCanvas,cs,mode){
  const saved=corners;corners=cs;const w=warp();corners=saved;
  const e=enhance(w,mode);w.delete();
  const oc=document.createElement('canvas');oc.width=e.cols;oc.height=e.rows;cv.imshow(oc,e);e.delete();return oc;
}
async function processPage(srcCanvas,cs,idx,label){
  st((label?label+': ':'')+'بيعدّل الصورة...');await new Promise(r=>setTimeout(r,30));
  const mode=$('mode').value,oc=renderOne(srcCanvas,cs,mode);
  const pg={orig:smallCanvas(srcCanvas,ORIGW).toDataURL('image/jpeg',0.88),cn:cs.map(p=>({x:p.x/srcCanvas.width,y:p.y/srcCanvas.height})),mode,jpg:oc.toDataURL('image/jpeg',0.92),w:oc.width,h:oc.height,text:'',words:[]};
  if(idx<0){pages.push(pg);idx=pages.length-1}else{pg.text=pages[idx].text;pages[idx]=pg}
  cur=idx;dirty=true;showResult();
  st((label?label+': ':'')+'بيقرا النص... (أول مرة ممكن ياخد وقت)');
  let ocv=oc;if(mode!=='color'&&mode!=='gray')ocv=renderOne(srcCanvas,cs,'gray');
  try{await ocrPage(pg,ocv,label)}catch(err){st('القراءة فشلت: '+err)}
  if(cur===idx)$('txt').value=pg.text;renderPages();
}
function showResult(){
  $('edit').classList.add('hide');$('result').classList.remove('hide');
  const p=pages[cur],oc=$('out');if(!p)return;
  loadImgURL(p.jpg).then(im=>{oc.width=p.w;oc.height=p.h;oc.getContext('2d').drawImage(im,0,0)});
  $('txt').value=p.text||'';$('fmode').value=p.mode||'color';renderPages();
}
function renderPages(){const p=$('pages');p.innerHTML='';pages.forEach((q,i)=>{const im=new Image();im.src=q.jpg;if(i===cur)im.className='on';im.onclick=()=>{cur2();cur=i;showResult()};p.appendChild(im)});$('cnt').textContent=pages.length?pages.length+' صفحة':''}
function cur2(){if(cur>=0&&pages[cur])pages[cur].text=$('txt').value}
$('txt').oninput=()=>{dirty=true};
$('fmode').onchange=async()=>{
  if(busy||cur<0)return;busy=true;const p=pages[cur];
  try{st('بيطبّق الفلتر...');await waitCv();const im=await loadImgURL(p.orig);const c=document.createElement('canvas');c.width=im.naturalWidth;c.height=im.naturalHeight;c.getContext('2d').drawImage(im,0,0);
    const cs=p.cn.map(q=>({x:q.x*c.width,y:q.y*c.height}));const oc=renderOne(c,cs,$('fmode').value);
    p.mode=$('fmode').value;p.jpg=oc.toDataURL('image/jpeg',0.92);p.w=oc.width;p.h=oc.height;dirty=true;showResult();st('تمام.');
  }catch(e){st('الفلتر فشل: '+e)}busy=false;
};
$('addp').onclick=()=>$('cam').click();
$('redo').onclick=async()=>{ if(busy||cur<0)return;const p=pages[cur];await waitCv();const im=await loadImgURL(p.orig);
  src=document.createElement('canvas');src.width=im.naturalWidth;src.height=im.naturalHeight;src.getContext('2d').drawImage(im,0,0);
  corners=p.cn.map(q=>({x:q.x*src.width,y:q.y*src.height}));editIdx=cur;$('mode').value=p.mode||'color';showEdit()};
$('delp').onclick=async()=>{if(cur<0)return;const r=await modal('تمسح الصفحة دي؟');if(!r)return;pages.splice(cur,1);dirty=true;cur=Math.min(cur,pages.length-1);if(cur<0){$('result').classList.add('hide');renderPages();st('صوّر الورقة أو اختار صور.')}else showResult()};
$('cam').onchange=e=>{const f=[...e.target.files];e.target.value='';if(f.length)addFiles(f)};
$('gal').onchange=e=>{const f=[...e.target.files];e.target.value='';if(f.length)addFiles(f)};
// ---------- save / export
function autoName(){
  const t=(pages[0]&&pages[0].text||'').split('\n').map(x=>x.trim()).find(x=>x.replace(/[^A-Za-z0-9\u0600-\u06FF]/g,'').length>=4);
  const d=new Date(),ds=d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0')+' '+String(d.getHours()).padStart(2,'0')+'.'+String(d.getMinutes()).padStart(2,'0');
  return t?safe(t).slice(0,40)+' '+ds.slice(5):'مسح '+ds;
}
function folderOptions(){return [['','بدون مجلد'],...folders().map(f=>[f,f]),['__new','+ مجلد جديد...']]}
async function saveDoc(){
  cur2();if(!pages.length)return false;
  const r=await modal('حفظ في الملفات',{input:curDoc?curDoc.name:autoName(),select:folderOptions(),selected:curDoc?curDoc.folder||'':''});
  if(!r)return false;
  const name=safe(r.input)||autoName(),folder=safe(r.select||'');
  if(folder)addFolder(folder);
  const thumbC=document.createElement('canvas');const im=await loadImgURL(pages[0].jpg);const k=160/im.naturalWidth;thumbC.width=160;thumbC.height=Math.round(im.naturalHeight*k);thumbC.getContext('2d').drawImage(im,0,0,thumbC.width,thumbC.height);
  const doc={id:curDoc?curDoc.id:Date.now(),name,folder,ts:Date.now(),pages:pages.map(p=>({...p})),thumb:thumbC.toDataURL('image/jpeg',0.7),text:pages.map(p=>p.text).join('\n')};
  try{await dbPut(doc)}catch(e){await modal('الحفظ فشل',{text:String(e),buttons:[['تمام','ok',false]]});return false}
  curDoc=doc;dirty=false;
  exportDoc(doc,'save');
  st('اتحفظ في الملفات: '+name);return true;
}
function exportDoc(doc,mode){
  const pdf=makePdf(doc.pages),b64=toB64(pdf),name=safe(doc.name)+'.pdf';
  if(window.Android){
    if(mode==='share')Android.share(name,'application/pdf',b64,doc.folder||'');
    else if(mode==='laptop'){const r=Android.sendToLaptop(name,'application/pdf',b64,doc.folder||'');if(r==='notinstalled')modal('FileBridgePhone مش متثبّت',{text:'ثبّته واربطه باللاب الأول.',buttons:[['تمام','ok',false]]});else if(r!=='ok')modal('خطأ',{text:r,buttons:[['تمام','ok',false]]})}
    else Android.save(name,'application/pdf',b64,doc.folder||'');
  }else{const a=document.createElement('a');a.href='data:application/pdf;base64,'+b64;a.download=name;a.click()}
}
function curAsDoc(){cur2();return curDoc?{...curDoc,pages}:{name:autoName(),folder:'',pages}}
$('sPdf').onclick=()=>exportDoc(curAsDoc(),'save');
$('shPdf').onclick=()=>exportDoc(curAsDoc(),'share');
$('toLap').onclick=()=>exportDoc(curAsDoc(),'laptop');
$('sImg').onclick=()=>{const d=curAsDoc(),b=pages[cur].jpg.split(',')[1],n=safe(d.name)+'_'+(cur+1)+'.jpg';window.Android?Android.save(n,'image/jpeg',b,d.folder||''):0};
$('sTxt').onclick=()=>{const d=curAsDoc(),t=pages.map(p=>p.text).join('\n\n----\n\n'),b=btoa(unescape(encodeURIComponent('\ufeff'+t)));window.Android?Android.save(safe(d.name)+'.txt','text/plain',b,d.folder||''):0};
$('cpy').onclick=()=>{if(window.Android)Android.copy($('txt').value);else navigator.clipboard.writeText($('txt').value)};
$('saveDoc').onclick=saveDoc;
// ---------- home (files)
let curFolder='__all',q='';
async function renderHome(){
  const docs=(await dbAll()).sort((a,b)=>b.ts-a.ts);
  const fl=folders(),ch=$('chips');ch.innerHTML='';
  const mk=(id,label)=>{const b=document.createElement('button');b.textContent=label;b.className='chip'+(curFolder===id?' on':'');b.onclick=()=>{curFolder=id;renderHome()};ch.appendChild(b)};
  mk('__all','الكل ('+docs.length+')');fl.forEach(f=>mk(f,'📁 '+f+' ('+docs.filter(d=>d.folder===f).length+')'));
  const nb=document.createElement('button');nb.textContent='+ مجلد';nb.className='chip';nb.onclick=async()=>{const r=await modal('مجلد جديد',{input:''});if(r&&r.input.trim()){addFolder(safe(r.input));renderHome()}};ch.appendChild(nb);
  const list=$('docs');list.innerHTML='';
  const qq=q.trim().toLowerCase();
  const shown=docs.filter(d=>(curFolder==='__all'||d.folder===curFolder)&&(!qq||d.name.toLowerCase().includes(qq)||(d.text||'').toLowerCase().includes(qq)));
  if(!shown.length){list.innerHTML='<div style="text-align:center;color:#777;padding:40px">'+(docs.length?'مفيش نتايج':'لسه مفيش مستندات. دوس 📷 مسح.')+'</div>'}
  shown.forEach(d=>{
    const row=document.createElement('div');row.className='doc';
    const dt=new Date(d.ts),ds=dt.getFullYear()+'/'+(dt.getMonth()+1)+'/'+dt.getDate();
    row.innerHTML='<img src="'+d.thumb+'"><div class="meta"><div class="nm"></div><div class="sub">'+d.pages.length+' صفحة · '+ds+(d.folder?' · 📁 '+d.folder.replace(/</g,''):'')+'</div></div><button class="more">⋮</button>';
    row.querySelector('.nm').textContent=d.name;
    row.onclick=e=>{if(e.target.className==='more')return;openDoc(d)};
    row.querySelector('.more').onclick=()=>docMenu(d);
    list.appendChild(row);
  });
}
$('q').oninput=e=>{q=e.target.value;renderHome()};
function openDoc(d){resetScanner();curDoc=d;pages=d.pages.map(p=>({...p}));cur=0;show('scanner');showResult();st(d.name)}
async function docMenu(d){
  const r=await modal(d.name,{buttons:[['فتح','ok','open'],['مشاركة PDF','g','share'],['ابعت للاب','g','laptop'],['تغيير الاسم','g','rename'],['نقل لمجلد','g','move'],['مسح','g','del'],['رجوع','g',false]]});
  if(!r)return;
  if(r.action==='open')openDoc(d);
  else if(r.action==='share')exportDoc(d,'share');
  else if(r.action==='laptop')exportDoc(d,'laptop');
  else if(r.action==='rename'){const n=await modal('اسم جديد',{input:d.name});if(n&&safe(n.input)){d.name=safe(n.input);await dbPut(d);renderHome()}}
  else if(r.action==='move'){const n=await modal('نقل لمجلد',{select:folderOptions(),selected:d.folder||''});if(n){d.folder=safe(n.select||'');if(d.folder)addFolder(d.folder);await dbPut(d);renderHome()}}
  else if(r.action==='del'){const n=await modal('تمسح "'+d.name+'" ؟',{text:'مش هتقدر ترجّعه (الـPDF المحفوظ في Download/Scans هيفضل).'});if(n){await dbDel(d.id);renderHome()}}
}
$('fab').onclick=newScan;
$('back').onclick=goHome;
if(window.Android&&Android.hasFileBridge&&Android.hasFileBridge())$('toLap').classList.remove('hide');
renderHome();
