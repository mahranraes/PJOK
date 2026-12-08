/* Ekspor dokumen A4: PDF, Word (.docx), Excel (.xlsx) – tanpa pustaka luar, jalan offline di APK.
   Dikembangkan oleh MHRN_KI */
(function(){
'use strict';
const enc=new TextEncoder();
const $q=s=>document.querySelector(s);
const xe=s=>String(s).replace(/[\x00-\x08\x0b\x0c\x0e-\x1f]/g,'').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
const b64u8=s=>Uint8Array.from(atob(s),c=>c.charCodeAt(0));
const u8=s=>enc.encode(s);

/* ---------- Jembatan Capacitor (tanpa runtime @capacitor/core) ----------
   native-bridge.js hanya menyediakan nativePromise; objek Capacitor.Plugins tidak ada.
   Tanpa ini Filesystem/Share tidak terdeteksi dan unduhan jatuh ke cara browser yang gagal di APK. */
(function(){
  const C=window.Capacitor;if(!C||typeof C.nativePromise!=='function')return;
  C.Plugins=C.Plugins||{};
  const mk=(n,ms)=>{if(C.Plugins[n])return;const o={};ms.forEach(m=>{o[m]=opt=>C.nativePromise(n,m,opt||{})});C.Plugins[n]=o};
  mk('Filesystem',['writeFile','readFile','mkdir','getUri','stat','deleteFile','checkPermissions','requestPermissions']);
  mk('Share',['share','canShare']);
  if(!C.Plugins.App){C.Plugins.App={exitApp:()=>C.nativePromise('App','exitApp',{}),addListener:(ev,fn)=>{try{C.nativeCallback('App','addListener',{eventName:ev},fn)}catch(e){}return Promise.resolve({remove:()=>{}})}}}
})();

/* ---------- Mesin halaman A4 (dipakai pratinjau DAN unduhan agar sama persis) ---------- */
const PW=794,PH=1123,PM=45;
function pgAtoms(root){
  const out=[];let after=false;const push=o=>{if(after){o.forced=true;after=false}out.push(o)};
  const BLK=/^(P|DIV|SECTION|ARTICLE|UL|OL|TABLE|H[1-6]|FIGURE|HR|PRE|BLOCKQUOTE|CENTER|DL)$/;
  (function walk(n){
    for(const c of n.children){
      if(c.classList.contains('pgsp')||c.classList.contains('pgbd')||c.classList.contains('nopr')||c.classList.contains('fgc'))continue;
      const cs=getComputedStyle(c);if(cs.display==='none')continue;
      const t=c.tagName;
      if(c.classList.contains('pgw')){push({el:c});if(c.classList.contains('pgaft'))after=true;continue}
      if(t==='TABLE'){
        if(c.classList.contains('ttd')||c.classList.contains('kop')||c.rows.length<=1){push({el:c});continue}
        [...c.rows].forEach((r,i)=>{push({el:r,keep:r.parentElement.tagName==='THEAD'||(i===0&&[...r.cells].every(x=>x.tagName==='TH'))})});continue;
      }
      if(t==='UL'||t==='OL'){[...c.children].forEach(li=>{if(li.tagName==='LI'&&!li.classList.contains('pgsp'))push({el:li})});continue}
      if(/^H[1-6]$/.test(t)||c.classList.contains('jd')){push({el:c,keep:true});continue}
      if(t==='FIGURE'||t==='IMG'||t==='HR'||t==='P'||t==='PRE'){push({el:c});continue}
      if((t==='DIV'||t==='SECTION'||t==='ARTICLE'||t==='CENTER'||t==='BLOCKQUOTE')&&cs.display==='block'&&!c.classList.contains('ttd')&&[...c.children].some(x=>BLK.test(x.tagName)&&!x.classList.contains('pgsp')&&!x.classList.contains('pgbd'))){walk(c);continue}
      push({el:c});
    }
  })(root);
  return out;
}
function pgSpacer(el,h){
  const t=el.tagName;let s;
  if(t==='TR'){s=document.createElement('tr');const td=document.createElement('td');td.colSpan=99;td.style.cssText='border:0!important;padding:0!important;background:none!important;height:'+h+'px';s.appendChild(td)}
  else if(t==='LI'){s=document.createElement('li');s.style.cssText='list-style:none;margin:0;padding:0;height:'+h+'px'}
  else{s=document.createElement('div');s.style.cssText='margin:0;padding:0;height:'+h+'px'}
  s.className='pgsp';s.setAttribute('contenteditable','false');
  return s;
}
function pgSetH(s,h){const e=s.tagName==='TR'?s.firstChild:s;e.style.height=Math.max(0,h)+'px'}
/* Atur halaman: kolom/baris tidak terpotong, judul tidak terpisah dari isi, dan pemisah manual (.pgbk) dihormati. */
function pgLayout(doc,decorate){
  doc.querySelectorAll('.pgsp,.pgbd').forEach(x=>x.remove());
  const oz=doc.style.zoom;doc.style.zoom='1';doc.style.minHeight='0';
  const A=pgAtoms(doc);
  const base=()=>doc.getBoundingClientRect().top;
  for(let i=0;i<A.length;i++){
    const a=A[i],r=a.el.getBoundingClientRect(),b0=base();
    const T=r.top-b0;let B=r.bottom-b0;
    if(r.height===0&&r.width===0)continue;
    const p=Math.max(0,Math.floor((T-PM+3)/PH)),start=p*PH+PM,L=p*PH+PH-PM;
    if(a.keep&&A[i+1]){const r2=A[i+1].el.getBoundingClientRect();B=Math.max(B,r2.bottom-b0)}
    const forced=!!a.forced||a.el.classList.contains('pgbk');
    if(T<=start+3&&!forced)continue;
    if(!(forced&&T>start+3)&&!(B>L+0.5))continue;
    const target=(p+1)*PH+PM;
    const sp=pgSpacer(a.el,Math.max(1,target-T));
    a.el.parentNode.insertBefore(sp,a.el);
    let rf=a.el;
    if(a.el.tagName==='TR'&&!a.keep){
      const tb=a.el.closest('table'),hr=tb&&(tb.tHead&&tb.tHead.rows[0]||([...tb.rows][0]&&[...tb.rows][0].cells.length&&[...[...tb.rows][0].cells].every(x=>x.tagName==='TH')?tb.rows[0]:null));
      if(hr&&hr!==a.el&&!a.el.closest('thead')){const hc=hr.cloneNode(true);hc.classList.add('pgsp');hc.setAttribute('contenteditable','false');hc.querySelectorAll('[id]').forEach(x=>x.removeAttribute('id'));a.el.parentNode.insertBefore(hc,a.el);rf=hc}
    }
    const T2=rf.getBoundingClientRect().top-base();
    pgSetH(sp,(target-T)+(target-T2));
    const T3=rf.getBoundingClientRect().top-base();
    if(Math.abs(T3-target)>1)pgSetH(sp,(target-T)+(target-T2)+(target-T3));
  }
  let last=PM;
  A.forEach(a=>{const r=a.el.getBoundingClientRect();if(r.height||r.width)last=Math.max(last,r.bottom-base())});
  const pages=Math.max(1,Math.ceil((last+PM-1)/PH));
  doc.style.minHeight=(pages*PH)+'px';
  if(decorate){
    doc.style.position='relative';
    for(let k=1;k<=pages;k++){
      const d=document.createElement('div');d.className='pgbd nopr';d.setAttribute('contenteditable','false');
      if(k<pages){d.style.top=(k*PH-PM)+'px';d.innerHTML='<span>Halaman '+k+' dari '+pages+'</span><span>Halaman '+(k+1)+'</span>'}
      else{d.style.top=(k*PH-26)+'px';d.style.height='26px';d.className='pgbd pgend nopr';d.innerHTML='<span>Halaman '+k+' dari '+pages+'</span>'}
      doc.appendChild(d);
    }
  }
  doc.style.zoom=oz;
  return pages;
}
window.PGX={layout:pgLayout,M:PM,H:PH,W:PW};

/* ---------- ZIP (tanpa kompresi) ---------- */
let CT=null;
function crc32(d){if(!CT){CT=new Uint32Array(256);for(let n=0;n<256;n++){let c=n;for(let k=0;k<8;k++)c=c&1?0xEDB88320^(c>>>1):c>>>1;CT[n]=c>>>0}}let c=0xFFFFFFFF;for(let i=0;i<d.length;i++)c=CT[(c^d[i])&255]^(c>>>8);return(c^0xFFFFFFFF)>>>0}
function zip(files){
  const loc=[],cen=[];let off=0;const d=new Date();
  const dt=(d.getHours()<<11)|(d.getMinutes()<<5)|(d.getSeconds()>>1),dd=((d.getFullYear()-1980)<<9)|((d.getMonth()+1)<<5)|d.getDate();
  files.forEach(f=>{
    const n=u8(f.name),c=crc32(f.data),s=f.data.length;
    const h=new DataView(new ArrayBuffer(30));
    h.setUint32(0,0x04034b50,true);h.setUint16(4,20,true);h.setUint16(6,0x0800,true);h.setUint16(8,0,true);h.setUint16(10,dt,true);h.setUint16(12,dd,true);h.setUint32(14,c,true);h.setUint32(18,s,true);h.setUint32(22,s,true);h.setUint16(26,n.length,true);h.setUint16(28,0,true);
    loc.push(new Uint8Array(h.buffer),n,f.data);
    const e=new DataView(new ArrayBuffer(46));
    e.setUint32(0,0x02014b50,true);e.setUint16(4,20,true);e.setUint16(6,20,true);e.setUint16(8,0x0800,true);e.setUint16(10,0,true);e.setUint16(12,dt,true);e.setUint16(14,dd,true);e.setUint32(16,c,true);e.setUint32(20,s,true);e.setUint32(24,s,true);e.setUint16(28,n.length,true);e.setUint32(42,off,true);
    cen.push(new Uint8Array(e.buffer),n);
    off+=30+n.length+s;
  });
  const cs=cen.reduce((a,x)=>a+x.length,0);
  const end=new DataView(new ArrayBuffer(22));
  end.setUint32(0,0x06054b50,true);end.setUint16(8,files.length,true);end.setUint16(10,files.length,true);end.setUint32(12,cs,true);end.setUint32(16,off,true);
  return [...loc,...cen,new Uint8Array(end.buffer)];
}
const F=(name,str)=>({name,data:typeof str==='string'?u8(str):str});

/* ---------- Panggung offscreen (salinan dokumen pratinjau) ---------- */
function injectCss(){
  if(document.getElementById('pdfxcss'))return;
  const s=document.createElement('style');s.id='pdfxcss';
  s.textContent='.sheet.pdfx{zoom:1!important;width:794px!important;max-width:none!important;min-height:0!important;padding:45px!important;box-sizing:border-box!important;box-shadow:none!important;overflow:visible!important;margin:0!important}';
  document.head.appendChild(s);
}
function stage(pg){
  const src=$q('#doc');if(!src)return null;
  injectCss();
  const w=document.createElement('div');
  w.className='sheet pdfx';
  w.style.cssText='position:absolute;left:-12000px;top:0;';
  w.innerHTML=src.innerHTML;
  w.querySelectorAll('.nopr,.fgc,.pgsp,.pgbd').forEach(x=>x.remove());
  w.querySelectorAll('[contenteditable]').forEach(x=>x.removeAttribute('contenteditable'));
  w.querySelectorAll('[id]').forEach(x=>x.removeAttribute('id'));
  document.body.appendChild(w);
  w._pages=pg?pgLayout(w,false):0;
  return w;
}
function cssText(){
  let o='';
  for(const s of document.styleSheets){try{for(const r of s.cssRules)o+=r.cssText+'\n'}catch(e){}}
  const cs=getComputedStyle(document.documentElement);let v='';
  ['--p','--s','--y','--m','--bg','--c','--t','--card','--b'].forEach(k=>{const x=cs.getPropertyValue(k);if(x)v+=k+':'+x+';'});
  o+='.sheet.pdfx{'+v+'}';
  return o.replace(/&/g,'&amp;').replace(/</g,'&lt;');
}

/* ---------- PDF A4 ---------- */
const loadImg=src=>new Promise((ok,no)=>{const i=new Image();i.onload=()=>ok(i);i.onerror=()=>no(new Error('gagal merender halaman'));i.src=src});
function makePdf(pages){
  const parts=[],offs=[];let len=0;
  const push=b=>{const u=typeof b==='string'?u8(b):b;parts.push(u);len+=u.length};
  const obj=(id,fn)=>{offs[id]=len;push(id+' 0 obj\n');fn();push('\nendobj\n')};
  const n=pages.length;
  push('%PDF-1.4\n');
  obj(1,()=>push('<< /Type /Catalog /Pages 2 0 R >>'));
  obj(2,()=>push('<< /Type /Pages /Count '+n+' /Kids ['+pages.map((_,i)=>(3+3*i)+' 0 R').join(' ')+'] >>'));
  pages.forEach((j,i)=>{
    const pid=3+3*i;
    obj(pid,()=>push('<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595.28 841.89] /Resources << /XObject << /Im0 '+(pid+1)+' 0 R >> >> /Contents '+(pid+2)+' 0 R >>'));
    obj(pid+1,()=>{push('<< /Type /XObject /Subtype /Image /Width '+j.w+' /Height '+j.h+' /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length '+j.data.length+' >>\nstream\n');push(j.data);push('\nendstream')});
    const c='q 595.28 0 0 841.89 0 0 cm /Im0 Do Q';
    obj(pid+2,()=>push('<< /Length '+c.length+' >>\nstream\n'+c+'\nendstream'));
  });
  const xr=len,tot=3+3*n;
  let x='xref\n0 '+tot+'\n0000000000 65535 f \n';
  for(let i=1;i<tot;i++)x+=String(offs[i]).padStart(10,'0')+' 00000 n \n';
  push(x+'trailer\n<< /Size '+tot+' /Root 1 0 R >>\nstartxref\n'+xr+'\n%%EOF');
  return new Blob(parts,{type:'application/pdf'});
}
/* Pemisah halaman berbasis piksel: batas halaman dicari pada gambar hasil render yang sama dengan isi PDF,
   sehingga tidak ada baris tabel/teks yang terpotong walau ukuran huruf perangkat berbeda. */
function pgMark(root){
  const mk=(el,after)=>{
    const t=el.tagName,st='margin:0!important;padding:0!important;border:0!important;height:4px;background:#ff00ff;';let m;
    if(t==='TR'){m=document.createElement('tr');const td=document.createElement('td');td.colSpan=99;td.style.cssText=st+'display:table-cell';m.appendChild(td)}
    else if(t==='LI'){m=document.createElement('li');m.style.cssText=st+'list-style:none'}
    else{m=document.createElement('div');m.style.cssText=st+'display:block'}
    if(el.parentNode)el.parentNode.insertBefore(m,after?el.nextSibling:el);
  };
  [...root.querySelectorAll('.pgbk')].forEach(e=>mk(e,false));
  [...root.querySelectorAll('.pgaft')].forEach(e=>mk(e,true));
}
function pgCut(d,W,H,S,first,nearEnd,maxCut){
  const ink=new Uint8Array(H),dark=new Int32Array(H),mag=new Int32Array(H);
  for(let y=0;y<H;y++){
    let k=0,dk=0,mg=0,run=0,mr=0;const o=y*W*4;
    for(let x=0;x<W;x++){
      const i=o+x*4,r=d[i],g=d[i+1],b=d[i+2];
      if(r>200&&b>200&&g<90){mg++;run=0;continue}
      if(r<225||g<225||b<225){k++;if(r+g+b<480){dk++;if(++run>mr)mr=run}else run=0}else run=0
    }
    ink[y]=k>0?1:0;dark[y]=mr;mag[y]=mg;
  }
  const MG=40*S;
  let fy=-1;for(let y=0;y<H;y++)if(mag[y]>=MG){fy=y;break}
  let fe=fy;if(fy>=0)while(fe<H&&mag[fe]>=MG)fe++;
  let f=0;while(f<H&&!ink[f]&&!(fy>=0&&f>=fy))f++;
  const lim=fy>=0?fy:H;
  if(f>=lim){ /* tidak ada isi sebelum penanda */
    if(fy>=0)return{skip:Math.max(1,Math.ceil(fe/S))};
    return{end:true};
  }
  let st=0;if(!first&&f>4*S)st=Math.floor((f-4*S)/S)*S;
  if(fy>=0)return{st,cut:fy,next:Math.max(1,Math.ceil(fe/S))};
  const C=[];
  /* garis tabel */
  const BT=Math.floor(W*0.3);
  for(let y=0;y<H;){
    if(dark[y]>=BT){
      const a=y;while(y<H&&dark[y]>=BT)y++;const b=y;
      if(a<=st||!ink[a-1]||dark[a-1]>=BT||b>=H)continue;
      /* lewati bila baris di atasnya adalah judul tabel (latar biru) */
      const xi=(45+4)*S,j=((a-4)*W+xi)*4,pr=d[j],pb=d[j+2];
      if(pb-pr>=18&&pr>200)continue;
      let below=false;for(let k=b;k<Math.min(H,b+2*S);k++)if(ink[k]){below=true;break}
      C.push({cut:b,nx:below?a:b,strong:true,border:true});
    }else y++;
  }
  /* celah putih */
  for(let y=0;y<H;){
    if(!ink[y]&&!(mag[y]>=MG)){
      const a=y;while(y<H&&!ink[y])y++;const b=y,len=b-a;
      if(a<=st||!ink[a-1]||len<S+1)continue;
      const c=a+(len>=8*S?Math.min(len,4*S):Math.floor(len/2));
      let hd=false;for(const dy of[2*S,4*S,7*S]){const j=((a-dy)*W+(45+5)*S)*4;if(a-dy>=0&&d[j+2]-d[j]>=10&&d[j]>200&&d[j]<250){hd=true;break}}
      C.push({cut:c,nx:c,strong:len>=8*S,border:false,touch:b>=H,head:hd});
    }else y++;
  }
  C.sort((p,q)=>q.cut-p.cut);
  const strongs=C.filter(c=>c.strong).map(c=>c.cut).sort((p,q)=>p-q);
  const minFill=Math.floor(H*0.15);
  const pick=(arr,fn)=>{for(const c of arr)if(c.cut<=maxCut&&c.cut>=minFill&&c.cut>st&&fn(c))return c;return null};
  let c=pick(C,c=>{
    if(!c.strong||c.head)return false;
    if(c.border)return true;
    if(c.touch&&nearEnd)return true;
    let prev=st;for(const s of strongs){if(s<c.cut-1)prev=Math.max(prev,s)}
    return (c.cut-prev)>=40*S;
  });
  if(!c)c=pick(C,c=>c.strong&&!c.head);
  if(!c)c=pick(C,c=>c.strong);
  if(!c)c=pick(C,c=>true);
  if(c)return{st,cut:c.cut,next:Math.max(1,Math.floor(c.nx/S))};
  /* tidak ada celah: cari baris putih terdekat dari bawah */
  for(let y=maxCut-1;y>maxCut-60*S&&y>st+minFill;y--)if(!ink[y])return{st,cut:y,next:Math.max(1,Math.floor(y/S))};
  return{st,cut:maxCut,next:Math.max(1,Math.floor(maxCut/S))};
}
async function buildPdf(){
  const w=stage(false);if(!w)throw new Error('dokumen tidak ditemukan');
  try{
    const S=2;
    pgMark(w);
    const total=Math.ceil(w.getBoundingClientRect().height);
    const wc=w.cloneNode(true);wc.style.cssText='';
    const html=new XMLSerializer().serializeToString(wc);
    const css=cssText();
    const W=PW*S;
    const win=document.createElement('canvas');win.width=W;
    const wx=win.getContext('2d',{willReadFrequently:true});
    const shots=[];
    let Y0=0,first=true,guard=0;
    while(guard++<80){
      const avail=first?PH:PH-2*PM,drawY=first?0:PM,H=avail*S,maxCut=(first?PH-PM:avail)*S;
      const svg='<svg xmlns="http://www.w3.org/2000/svg" width="'+PW+'" height="'+avail+'"><foreignObject x="0" y="0" width="'+PW+'" height="'+avail+'"><div xmlns="http://www.w3.org/1999/xhtml" style="width:'+PW+'px;height:'+avail+'px;overflow:hidden;background:#fff"><style>'+css+'</style><div style="position:relative;top:-'+Y0+'px">'+html+'</div></div></foreignObject></svg>';
      const img=await loadImg('data:image/svg+xml;charset=utf-8,'+encodeURIComponent(svg));
      win.height=H;wx.fillStyle='#fff';wx.fillRect(0,0,W,H);wx.drawImage(img,0,0,W,H);
      const r=pgCut(wx.getImageData(0,0,W,H).data,W,H,S,first,Y0+avail>=total+40,maxCut);
      if(r.end)break;
      if(r.skip){Y0+=r.skip;continue}
      const c=document.createElement('canvas');c.width=W;c.height=PH*S;
      const x=c.getContext('2d');x.fillStyle='#fff';x.fillRect(0,0,c.width,c.height);
      x.drawImage(win,0,r.st,W,r.cut-r.st,0,drawY*S,W,r.cut-r.st);
      shots.push(c.toDataURL('image/jpeg',0.92));
      Y0+=r.next;first=false;
    }
    if(!shots.length)throw new Error('halaman kosong');
    const N=shots.length,pages=[];
    for(let i=0;i<N;i++){
      const im=await loadImg(shots[i]);
      const c=document.createElement('canvas');c.width=W;c.height=PH*S;
      const x=c.getContext('2d');x.fillStyle='#fff';x.fillRect(0,0,c.width,c.height);x.drawImage(im,0,0);
      x.font=(10*S)+'px Arial,sans-serif';x.fillStyle='#666';x.textAlign='center';
      x.fillText('Halaman '+(i+1)+' dari '+N,c.width/2,c.height-18*S);
      pages.push({w:c.width,h:c.height,data:b64u8(c.toDataURL('image/jpeg',0.85).split(',')[1])});
      shots[i]=null;
    }
    return makePdf(pages);
  }finally{w.remove()}
}

/* ---------- Word (.docx) A4 ---------- */
const CW=10206; /* lebar isi (twips): A4 - margin 15mm kiri/kanan */
const hex=c=>{const m=/rgba?\(([^)]+)\)/.exec(c||'');if(!m)return null;const p=m[1].split(',').map(parseFloat);if(p.length>3&&p[3]===0)return null;return p.slice(0,3).map(v=>Math.round(v).toString(16).padStart(2,'0')).join('').toUpperCase()};
function rpr(el){
  const cs=getComputedStyle(el);let r='<w:rFonts w:ascii="Arial" w:hAnsi="Arial" w:cs="Arial"/>';
  if(+cs.fontWeight>=600)r+='<w:b/>';
  if(cs.fontStyle==='italic')r+='<w:i/>';
  const col=hex(cs.color);if(col&&col!=='000000')r+='<w:color w:val="'+col+'"/>';
  const sz=Math.max(12,Math.round(parseFloat(cs.fontSize)*1.5));
  r+='<w:sz w:val="'+sz+'"/><w:szCs w:val="'+sz+'"/>';
  if((cs.textDecorationLine||'').indexOf('underline')>=0)r+='<w:u w:val="single"/>';
  return '<w:rPr>'+r+'</w:rPr>';
}
async function prepImgs(w){
  const m=new Map();let n=0;
  for(const im of w.querySelectorAll('img')){
    try{
      try{await im.decode()}catch(e){}
      const r=im.getBoundingClientRect();let cx=r.width||im.naturalWidth,cy=r.height||im.naturalHeight;
      if(!cx||!cy)continue;
      let bytes,ext;const mm=/^data:image\/(png|jpe?g);base64,(.*)$/i.exec(im.src);
      if(mm){ext=/^j/i.test(mm[1])?'jpeg':'png';bytes=b64u8(mm[2])}
      else{const c=document.createElement('canvas'),nw=im.naturalWidth||Math.round(cx),nh=im.naturalHeight||Math.round(cy);c.width=nw;c.height=nh;const x=c.getContext('2d');x.fillStyle='#fff';x.fillRect(0,0,nw,nh);x.drawImage(im,0,0,nw,nh);bytes=b64u8(c.toDataURL('image/png').split(',')[1]);ext='png'}
      const k=Math.min(1,680/cx);cx*=k;cy*=k;
      m.set(im,{n:++n,ext,bytes,cx:Math.round(cx*9525),cy:Math.round(cy*9525)});
    }catch(e){}
  }
  return m;
}
function buildDocxXml(w,imgs){
  let did=1;
  const BL=new Set(['P','DIV','H1','H2','H3','H4','H5','H6','UL','OL','LI','TABLE','FIGURE','FIGCAPTION','HR','PRE','SECTION','ARTICLE','DETAILS','CENTER','BLOCKQUOTE','DL','DT','DD']);
  const isBlock=el=>{if(BL.has(el.tagName))return true;const d=getComputedStyle(el).display;return d==='block'||d==='flex'||d==='grid'||d==='list-item'||d==='table'};
  const drawing=im=>{
    const d=imgs.get(im);if(!d)return '';const id=did++;
    return '<w:r><w:drawing><wp:inline distT="0" distB="0" distL="0" distR="0"><wp:extent cx="'+d.cx+'" cy="'+d.cy+'"/><wp:docPr id="'+id+'" name="Gambar '+id+'"/><wp:cNvGraphicFramePr><a:graphicFrameLocks xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" noChangeAspect="1"/></wp:cNvGraphicFramePr><a:graphic xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main"><a:graphicData uri="http://schemas.openxmlformats.org/drawingml/2006/picture"><pic:pic xmlns:pic="http://schemas.openxmlformats.org/drawingml/2006/picture"><pic:nvPicPr><pic:cNvPr id="'+id+'" name="img'+d.n+'.'+d.ext+'"/><pic:cNvPicPr/></pic:nvPicPr><pic:blipFill><a:blip r:embed="rIdImg'+d.n+'"/><a:stretch><a:fillRect/></a:stretch></pic:blipFill><pic:spPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="'+d.cx+'" cy="'+d.cy+'"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></pic:spPr></pic:pic></a:graphicData></a:graphic></wp:inline></w:drawing></w:r>';
  };
  const inl=n=>{
    if(n.nodeType===3){const t=n.nodeValue.replace(/\s+/g,' ');if(!t)return '';return '<w:r>'+rpr(n.parentElement)+'<w:t xml:space="preserve">'+xe(t)+'</w:t></w:r>'}
    if(n.nodeType!==1)return '';
    if(n.tagName==='BR')return '<w:r><w:br/></w:r>';
    if(n.tagName==='IMG')return drawing(n);
    if(getComputedStyle(n).display==='none')return '';
    return [...n.childNodes].map(inl).join('');
  };
  const has=g=>g.some(n=>n.nodeType===3?n.nodeValue.trim():(n.tagName==='BR'||n.tagName==='IMG'||(n.textContent&&n.textContent.trim())||(n.querySelector&&n.querySelector('img,br'))));
  const ppr=(el,o)=>{
    const cs=getComputedStyle(el);let x='';
    if(o.keep)x+='<w:keepNext/>';
    const mt=Math.min(160,Math.max(0,Math.round((parseFloat(cs.marginTop)||0)*15))),mb=Math.min(160,Math.max(0,Math.round((parseFloat(cs.marginBottom)||0)*15)));
    x+='<w:spacing w:before="'+mt+'" w:after="'+(mb||40)+'" w:line="264" w:lineRule="auto"/>';
    if(o.ind)x+=o.ind;
    const a={center:'center',right:'right',end:'right',justify:'both'}[o.jc||cs.textAlign]||'left';
    return '<w:pPr>'+x+'<w:jc w:val="'+a+'"/></w:pPr>';
  };
  function blocks(node,ctx){
    let out='',grp=[];
    const flush=()=>{
      if(!grp.length)return;const g=grp;grp=[];if(!has(g))return;
      const el=ctx.el||node;let r=g.map(inl).join('');const o={keep:ctx.keep};
      if(ctx.prefix){
        r='<w:r>'+rpr(el)+'<w:t xml:space="preserve">'+xe(ctx.prefix)+'</w:t></w:r><w:r><w:tab/></w:r>'+r;
        o.ind='<w:ind w:left="'+(ctx.level*400)+'" w:hanging="300"/>';ctx.prefix=null;
      }
      const onlyImg=g.every(n=>n.nodeType===3?!n.nodeValue.trim():(n.tagName==='IMG'||(!n.textContent.trim()&&n.querySelector&&n.querySelector('img'))));
      if(onlyImg)o.jc='center';
      out+='<w:p>'+ppr(el,o)+r+'</w:p>';
    };
    for(const c of node.childNodes){
      if(c.nodeType===3){grp.push(c);continue}
      if(c.nodeType!==1)continue;
      if(c.classList.contains('nopr')||c.classList.contains('fgc'))continue;
      const cs=getComputedStyle(c);if(cs.display==='none')continue;
      const t=c.tagName;
      if(c.classList.contains('pgbk')&&t!=='TR'){flush();out+='<w:p><w:r><w:br w:type="page"/></w:r></w:p>'}
      if(t==='TABLE'){flush();out+=tbl(c);continue}
      if(t==='HR'){flush();out+='<w:p><w:pPr><w:pBdr><w:bottom w:val="double" w:sz="12" w:space="1" w:color="000000"/></w:pBdr><w:spacing w:before="0" w:after="120"/></w:pPr></w:p>';continue}
      if(t==='UL'||t==='OL'){flush();let i=0;for(const li of c.children){if(li.tagName!=='LI')continue;i++;out+=blocks(li,{level:(ctx.level||0)+1,el:li,prefix:t==='OL'?i+'.':'•'})}continue}
      if(t==='LI'){flush();out+=blocks(c,{level:(ctx.level||0)+1,el:c,prefix:'•'});continue}
      if(isBlock(c)){flush();out+=blocks(c,{level:ctx.level||0,keep:/^H[1-6]$/.test(t),el:c});if(c.classList.contains('pgaft'))out+='<w:p><w:r><w:br w:type="page"/></w:r></w:p>';continue}
      grp.push(c);
    }
    flush();return out;
  }
  function tbl(t){
    const rows=[...t.rows];if(!rows.length||!rows[0].cells.length)return '';
    const c0=getComputedStyle(rows[0].cells[0]);
    const bordered=c0.borderTopStyle!=='none'&&parseFloat(c0.borderTopWidth)>0;
    const ed=[];rows.forEach(r=>[...r.cells].forEach(c=>{const b=c.getBoundingClientRect();ed.push(b.left,b.right)}));
    ed.sort((a,b)=>a-b);const E=[];ed.forEach(x=>{if(!E.length||x-E[E.length-1]>2)E.push(x)});
    if(E.length<2)return '';
    const idx=x=>{let bi=0,bd=1e9;E.forEach((e,i)=>{const d=Math.abs(e-x);if(d<bd){bd=d;bi=i}});return bi};
    const nc=E.length-1,tpx=E[nc]-E[0];
    const tw=Math.min(CW,Math.round(tpx*15*(CW/10560)));
    const cw=[];let acc=0;for(let i=0;i<nc;i++){const v=i===nc-1?tw-acc:Math.max(120,Math.round((E[i+1]-E[i])/tpx*tw));cw.push(v);acc+=v}
    const bd=bordered?'<w:tblBorders>'+['top','left','bottom','right','insideH','insideV'].map(k=>'<w:'+k+' w:val="single" w:sz="4" w:space="0" w:color="000000"/>').join('')+'</w:tblBorders>':'';
    let x='<w:tbl><w:tblPr><w:tblW w:w="'+tw+'" w:type="dxa"/><w:jc w:val="center"/>'+bd+'<w:tblLayout w:type="fixed"/><w:tblCellMar><w:top w:w="30" w:type="dxa"/><w:left w:w="70" w:type="dxa"/><w:bottom w:w="30" w:type="dxa"/><w:right w:w="70" w:type="dxa"/></w:tblCellMar></w:tblPr><w:tblGrid>'+cw.map(v=>'<w:gridCol w:w="'+v+'"/>').join('')+'</w:tblGrid>';
    const carry=new Array(nc).fill(null);
    rows.forEach(r=>{
      const cells=[...r.cells].map(c=>{const b=c.getBoundingClientRect(),s=idx(b.left),e=idx(b.right);return{c,s,span:Math.max(1,e-s),rs:c.rowSpan||1}});
      let col=0,ci=0,xr='';
      while(col<nc){
        if(carry[col]){const cr=carry[col];xr+='<w:tc><w:tcPr><w:tcW w:w="'+cr.w+'" w:type="dxa"/>'+(cr.span>1?'<w:gridSpan w:val="'+cr.span+'"/>':'')+'<w:vMerge/></w:tcPr><w:p/></w:tc>';
          for(let k=0;k<cr.span;k++){carry[col+k]=cr.n>1?{...cr,n:cr.n-1}:null}col+=cr.span;continue}
        const ce=cells[ci];if(!ce)break;
        if(ce.s>col){ /* kolom kosong */ xr+='<w:tc><w:tcPr><w:tcW w:w="'+cw[col]+'" w:type="dxa"/></w:tcPr><w:p/></w:tc>';col++;continue}
        ci++;
        const wd=cw.slice(ce.s,ce.s+ce.span).reduce((a,b)=>a+b,0);
        const cs=getComputedStyle(ce.c),bg=hex(cs.backgroundColor);
        let pr='<w:tcW w:w="'+wd+'" w:type="dxa"/>';
        if(ce.span>1)pr+='<w:gridSpan w:val="'+ce.span+'"/>';
        if(ce.rs>1)pr+='<w:vMerge w:val="restart"/>';
        if(bg&&bg!=='FFFFFF')pr+='<w:shd w:val="clear" w:color="auto" w:fill="'+bg+'"/>';
        xr+='<w:tc><w:tcPr>'+pr+'</w:tcPr>'+(blocks(ce.c,{el:ce.c,level:0})||'<w:p/>')+'</w:tc>';
        if(ce.rs>1)for(let k=0;k<ce.span;k++)carry[ce.s+k]={n:ce.rs-1,span:ce.span,w:wd};
        col+=ce.span;
      }
      const hd=[...r.cells].length&&[...r.cells].every(c=>c.tagName==='TH');
      x+='<w:tr><w:trPr><w:cantSplit/>'+(hd?'<w:tblHeader/>':'')+'</w:trPr>'+xr+'</w:tr>';
    });
    return x+'</w:tbl><w:p><w:pPr><w:spacing w:before="0" w:after="0"/><w:rPr><w:sz w:val="8"/></w:rPr></w:pPr></w:p>';
  }
  const body=blocks(w,{level:0,el:w});
  return '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" xmlns:wp="http://schemas.openxmlformats.org/drawingml/2006/wordprocessingDrawing"><w:body>'+body+'<w:sectPr><w:footerReference w:type="default" r:id="rIdFt"/><w:pgSz w:w="11906" w:h="16838"/><w:pgMar w:top="850" w:right="850" w:bottom="850" w:left="850" w:header="425" w:footer="425" w:gutter="0"/></w:sectPr></w:body></w:document>';
}
async function buildDocx(){
  const w=stage();if(!w)throw new Error('dokumen tidak ditemukan');
  try{
    const imgs=await prepImgs(w);
    const doc=buildDocxXml(w,imgs);
    const NS='xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"';
    const hdr='<?xml version="1.0" encoding="UTF-8" standalone="yes"?>';
    const files=[
      F('[Content_Types].xml',hdr+'<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Default Extension="png" ContentType="image/png"/><Default Extension="jpeg" ContentType="image/jpeg"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/><Override PartName="/word/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.styles+xml"/><Override PartName="/word/footer1.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.footer+xml"/></Types>'),
      F('_rels/.rels',hdr+'<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>'),
      F('word/document.xml',doc),
      F('word/styles.xml',hdr+'<w:styles '+NS+'><w:docDefaults><w:rPrDefault><w:rPr><w:rFonts w:ascii="Arial" w:hAnsi="Arial" w:cs="Arial"/><w:sz w:val="22"/><w:szCs w:val="22"/><w:lang w:val="id-ID"/></w:rPr></w:rPrDefault><w:pPrDefault><w:pPr><w:spacing w:after="0" w:line="240" w:lineRule="auto"/></w:pPr></w:pPrDefault></w:docDefaults><w:style w:type="paragraph" w:default="1" w:styleId="Normal"><w:name w:val="Normal"/></w:style></w:styles>'),
      F('word/footer1.xml',hdr+'<w:ftr '+NS+'><w:p><w:pPr><w:jc w:val="center"/></w:pPr><w:r><w:rPr><w:sz w:val="16"/><w:color w:val="666666"/></w:rPr><w:t xml:space="preserve">Halaman </w:t></w:r><w:r><w:rPr><w:sz w:val="16"/><w:color w:val="666666"/></w:rPr><w:fldChar w:fldCharType="begin"/></w:r><w:r><w:rPr><w:sz w:val="16"/></w:rPr><w:instrText xml:space="preserve"> PAGE </w:instrText></w:r><w:r><w:rPr><w:sz w:val="16"/></w:rPr><w:fldChar w:fldCharType="separate"/></w:r><w:r><w:rPr><w:sz w:val="16"/><w:color w:val="666666"/></w:rPr><w:t>1</w:t></w:r><w:r><w:rPr><w:sz w:val="16"/></w:rPr><w:fldChar w:fldCharType="end"/></w:r></w:p></w:ftr>')
    ];
    let rel='<Relationship Id="rIdFt" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/footer" Target="footer1.xml"/><Relationship Id="rIdSt" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>';
    imgs.forEach(d=>{files.push(F('word/media/img'+d.n+'.'+d.ext,d.bytes));rel+='<Relationship Id="rIdImg'+d.n+'" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/image" Target="media/img'+d.n+'.'+d.ext+'"/>'});
    files.push(F('word/_rels/document.xml.rels',hdr+'<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">'+rel+'</Relationships>'));
    return new Blob(zip(files),{type:'application/vnd.openxmlformats-officedocument.wordprocessingml.document'});
  }finally{w.remove()}
}

/* ---------- Excel (.xlsx) A4 ---------- */
const colL=n=>{let s='';n++;while(n>0){const m=(n-1)%26;s=String.fromCharCode(65+m)+s;n=Math.floor((n-1)/26)}return s};
function buildXlsx(){
  const w=stage();if(!w)throw new Error('dokumen tidak ditemukan');
  try{
    const BLT=new Set(['TABLE','UL','OL','DIV','P','H1','H2','H3','H4','H5','H6','FIGURE','HR','SECTION','ARTICLE','DETAILS','CENTER','BLOCKQUOTE']);
    const kids=el=>[...el.children].filter(c=>!c.classList.contains('nopr')&&!c.classList.contains('fgc')&&getComputedStyle(c).display!=='none');
    const hasBlk=el=>kids(el).some(x=>BLT.has(x.tagName)||getComputedStyle(x).display==='block');
    const txt=el=>(el.innerText||el.textContent||'').replace(/\r/g,'').replace(/[ \t]+\n/g,'\n').replace(/\n{3,}/g,'\n\n').trim();
    const R=[];
    (function walk(n){
      for(const c of kids(n)){
        const t=c.tagName;
        if(t==='TABLE'){
          const c0=c.rows[0]&&c.rows[0].cells[0];
          const bd=c0?(getComputedStyle(c0).borderTopStyle!=='none'&&parseFloat(getComputedStyle(c0).borderTopWidth)>0):false;
          const occ=[];
          [...c.rows].forEach(r=>{
            if(r.classList.contains('pgbk'))R.push({k:'brk'});
            let col=0;const cells=[];
            [...r.cells].forEach(x=>{
              while(occ[col]>0){occ[col]--;col++}
              const cs=getComputedStyle(x),sp=x.colSpan||1,rs=x.rowSpan||1;
              cells.push({t:txt(x),th:x.tagName==='TH',span:sp,rs,col,ctr:cs.textAlign==='center',b:+cs.fontWeight>=600||!!x.querySelector('b,strong')});
              if(rs>1)for(let k=0;k<sp;k++)occ[col+k]=rs-1;
              col+=sp;
            });
            for(let k=col;k<occ.length;k++)if(occ[k]>0)occ[k]--;
            R.push({k:'tr',bd,cells});
          });
          R.push({k:'sp'});
        }else if(t==='UL'||t==='OL'){let i=0;[...c.children].forEach(li=>{if(li.tagName==='LI'){i++;const s=txt(li);if(s)R.push({k:'p',t:(t==='OL'?i+'. ':'• ')+s})}})}
        else if(hasBlk(c)){if(c.classList.contains('pgbk'))R.push({k:'brk'});walk(c);if(c.classList.contains('pgaft'))R.push({k:'brk'})}
        else{const s=txt(c);if(s){if(c.classList.contains('pgbk'))R.push({k:'brk'});R.push({k:'p',t:s,h:/^H[1-6]$/.test(t),title:c.classList.contains('jd'),ctr:getComputedStyle(c).textAlign==='center'})}}
      }
    })(w);
    let mc=1;R.forEach(r=>{if(r.k==='tr')r.cells.forEach(c=>{mc=Math.max(mc,c.col+c.span)})});
    mc=Math.min(mc,40);
    const wd=new Array(mc).fill(8);
    R.forEach(r=>{if(r.k!=='tr')return;r.cells.forEach(x=>{const c=x.col;if(x.span===1&&c<mc){const L=Math.max(...x.t.split('\n').map(s=>s.length),0);wd[c]=Math.max(wd[c],Math.min(45,L*1.1+2))}})});
    if(mc===1)wd[0]=100;
    const W=wd.reduce((a,b)=>a+b,0),land=W>105;
    const lines=(t,wc)=>t.split('\n').reduce((a,s)=>a+Math.max(1,Math.ceil(s.length*1.1/wc)),0);
    let rx='',mg=[],rn=0;
    const brks=[];
    R.forEach(r=>{
      if(r.k==='brk'){if(rn>0)brks.push(rn);return}
      rn++;
      if(r.k==='sp'){rx+='<row r="'+rn+'"/>';return}
      if(r.k==='p'){
        const st=r.title?2:(r.h?1:(r.ctr?5:0));
        rx+='<row r="'+rn+'" ht="'+Math.min(400,Math.max(15,lines(r.t,W)*13+2))+'" customHeight="1"><c r="A'+rn+'" s="'+st+'" t="inlineStr"><is><t xml:space="preserve">'+xe(r.t)+'</t></is></c>'+(mc>1?Array.from({length:mc-1},(_,i)=>'<c r="'+colL(i+1)+rn+'" s="'+st+'"/>').join(''):'')+'</row>';
        if(mc>1)mg.push('A'+rn+':'+colL(mc-1)+rn);
        return;
      }
      let ht=15;const cx={};
      r.cells.forEach(ce=>{
        const c=ce.col;if(c>=mc)return;
        const wc=wd.slice(c,c+ce.span).reduce((a,b)=>a+b,0);
        if(ce.rs===1)ht=Math.max(ht,lines(ce.t,wc)*13+2);
        const st=r.bd?(ce.th?4:3):(ce.b?6:(ce.ctr?5:0));
        const num=/^-?\d{1,9}([.,]\d+)?$/.test(ce.t)&&!/^0\d/.test(ce.t);
        const ref=colL(c)+rn;
        if(ce.t==='')cx[c]='<c r="'+ref+'" s="'+st+'"/>';
        else if(num)cx[c]='<c r="'+ref+'" s="'+st+'"><v>'+ce.t.replace(',','.')+'</v></c>';
        else cx[c]='<c r="'+ref+'" s="'+st+'" t="inlineStr"><is><t xml:space="preserve">'+xe(ce.t)+'</t></is></c>';
        for(let k=1;k<ce.span&&c+k<mc;k++)cx[c+k]='<c r="'+colL(c+k)+rn+'" s="'+st+'"/>';
        const ec=Math.min(mc-1,c+ce.span-1);
        if(ce.span>1||ce.rs>1)mg.push(ref+':'+colL(ec)+(rn+ce.rs-1));
      });
      let x='';
      for(let c=0;c<mc;c++)x+=cx[c]||'<c r="'+colL(c)+rn+'" s="'+(r.bd?3:0)+'"/>';
      rx+='<row r="'+rn+'" ht="'+Math.min(400,ht)+'" customHeight="1">'+x+'</row>';
    });
    const hdr='<?xml version="1.0" encoding="UTF-8" standalone="yes"?>';
    const sheet=hdr+'<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetPr><pageSetUpPr fitToPage="1"/></sheetPr><sheetViews><sheetView workbookViewId="0" showGridLines="0"/></sheetViews><sheetFormatPr defaultRowHeight="15"/><cols>'+wd.map((v,i)=>'<col min="'+(i+1)+'" max="'+(i+1)+'" width="'+v.toFixed(1)+'" customWidth="1"/>').join('')+'</cols><sheetData>'+rx+'</sheetData>'+(mg.length?'<mergeCells count="'+mg.length+'">'+mg.map(m=>'<mergeCell ref="'+m+'"/>').join('')+'</mergeCells>':'')+'<pageMargins left="0.5" right="0.5" top="0.6" bottom="0.6" header="0.3" footer="0.3"/><pageSetup paperSize="9" orientation="'+(land?'landscape':'portrait')+'" fitToWidth="1" fitToHeight="0"/>'+(brks.length?'<rowBreaks count="'+brks.length+'" manualBreakCount="'+brks.length+'">'+brks.map(b=>'<brk id="'+b+'" max="16383" man="1"/>').join('')+'</rowBreaks>':'')+'</worksheet>';
    const bd1='<border><left style="thin"><color auto="1"/></left><right style="thin"><color auto="1"/></right><top style="thin"><color auto="1"/></top><bottom style="thin"><color auto="1"/></bottom><diagonal/></border>';
    const xf=(f,fl,b,al)=>'<xf numFmtId="0" fontId="'+f+'" fillId="'+fl+'" borderId="'+b+'" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment '+al+' wrapText="1"/></xf>';
    const styles=hdr+'<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><fonts count="3"><font><sz val="10"/><name val="Arial"/></font><font><b/><sz val="10"/><name val="Arial"/></font><font><b/><sz val="13"/><name val="Arial"/></font></fonts><fills count="3"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FFDBE7FF"/><bgColor indexed="64"/></patternFill></fill></fills><borders count="2"><border><left/><right/><top/><bottom/><diagonal/></border>'+bd1+'</borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="7">'+xf(0,0,0,'vertical="top"')+xf(1,0,0,'vertical="top"')+xf(2,0,0,'horizontal="center" vertical="center"')+xf(0,0,1,'vertical="top"')+xf(1,2,1,'horizontal="center" vertical="center"')+xf(0,0,0,'horizontal="center" vertical="top"')+xf(1,0,0,'horizontal="center" vertical="top"')+'</cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>';
    const files=[
      F('[Content_Types].xml',hdr+'<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/></Types>'),
      F('_rels/.rels',hdr+'<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>'),
      F('xl/workbook.xml',hdr+'<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets><sheet name="Dokumen" sheetId="1" r:id="rId1"/></sheets></workbook>'),
      F('xl/_rels/workbook.xml.rels',hdr+'<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/><Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>'),
      F('xl/styles.xml',styles),
      F('xl/worksheets/sheet1.xml',sheet)
    ];
    return new Blob(zip(files),{type:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'});
  }finally{w.remove()}
}

/* ---------- Simpan / bagikan (APK Android & peramban) ---------- */
let tt=null;
function toast(msg,keep){
  let e=document.getElementById('dltoast');
  if(!e){e=document.createElement('div');e.id='dltoast';e.style.cssText='position:fixed;left:50%;bottom:22px;transform:translateX(-50%);max-width:90%;background:#0b1f4d;color:#fff;padding:10px 16px;border-radius:12px;font:600 13px Arial,sans-serif;z-index:99999;box-shadow:0 4px 18px #0006;text-align:center';document.body.appendChild(e)}
  e.textContent=msg;e.style.display='block';clearTimeout(tt);
  if(!keep)tt=setTimeout(()=>{e.style.display='none'},5000);
}
const blobB64=b=>new Promise((ok,no)=>{const r=new FileReader();r.onload=()=>ok(String(r.result).split(',')[1]);r.onerror=()=>no(r.error);r.readAsDataURL(b)});
async function deliver(blob,name){
  const C=window.Capacitor,P=C&&C.Plugins||{};
  const native=!!(C&&C.isNativePlatform&&C.isNativePlatform());
  if(native){
    if(!P.Filesystem)throw new Error('plugin penyimpanan tidak tersedia');
    const data=await blobB64(blob);let uri=null,saved='',err='';
    try{const r=await P.Filesystem.writeFile({path:'PJOK-Guru/'+name,data,directory:'DOCUMENTS',recursive:true});uri=r.uri;saved='Tersimpan di Dokumen/PJOK-Guru/'+name}catch(e){err=String(e&&e.message||e)}
    if(!uri){try{const r=await P.Filesystem.writeFile({path:name,data,directory:'CACHE'});uri=r.uri}catch(e){throw new Error('gagal menyimpan file: '+(e&&e.message||e))}}
    let shared=false;
    if(P.Share){try{await P.Share.share({title:name,url:uri,dialogTitle:'Simpan atau buka '+name});shared=true}catch(e){const m=String(e&&e.message||e);if(/cancel/i.test(m))shared=true;else err=m}}
    if(saved)toast(saved);
    else if(shared)toast('Pilih tujuan (File/Drive/WhatsApp/WPS) untuk menyimpan '+name);
    else{toast('File dibuat tetapi jendela bagikan gagal: '+err,true);try{alert('File dibuat di:\n'+uri+'\n\nJendela bagikan gagal: '+err)}catch(x){}}
    return;
  }
  const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=name;a.style.display='none';
  document.body.appendChild(a);a.click();setTimeout(()=>{URL.revokeObjectURL(a.href);a.remove()},5000);
  toast('Unduhan dimulai: '+name);
}
let busy=false;
window.dl=async function(type){
  if(busy||!$q('#doc'))return;busy=true;
  const nm=((typeof T!=='undefined'&&T)||'Dokumen').replace(/[\\/:*?"<>|\u2013\u2014]+/g,' ').replace(/\s+/g,' ').trim().slice(0,80)||'Dokumen';
  const L={pdf:'PDF',docx:'Word',xlsx:'Excel'}[type];
  try{
    toast('Menyiapkan '+L+' A4…',true);
    await new Promise(r=>setTimeout(r,60));
    const blob=type==='pdf'?await buildPdf():type==='docx'?await buildDocx():buildXlsx();
    await deliver(blob,nm+'.'+type);
  }catch(e){
    toast('Gagal membuat '+L+': '+(e&&e.message||e));
    try{alert('Gagal membuat '+L+': '+(e&&e.message||e))}catch(x){}
  }finally{busy=false}
};
})();
