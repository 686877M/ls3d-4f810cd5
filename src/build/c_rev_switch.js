/* ====== Site revisions: switch between Rev A (earlier drawings) and Rev B (current, default), a badge that says which one is open
   (site pane and status bar), and the change list Rev A -> Rev B as a table with CSV.
   Rev B is the inline site data (MSITE, NETS). Rev A is fetched only when picked: data/site_revA.js sets window.TOX_REV_A = {MSITE, NETS}
   (written by 08_Review/rev_diff.py; the service worker caches it like any same-origin file). Switching swaps MSITE and NETS in place,
   rebuilds the facility rows (SPS0 + masses + revision updates), the 3D site, the drawing-layer pane and the parts tree.
   Change rows: MSITE.rev.diff of Rev B = [category, code or name, change, details, delta m, delta m2].
   Load after c_msite_mass.js, c_msite_rev.js, c_mlayers.js and c_ptree.js. ====== */
const SRV={cur:(typeof MSITE!=='undefined'&&MSITE.rev&&MSITE.rev.rev)||'A',store:{},src:{A:'data/site_revA.js'},hooks:[]};
if(typeof MSITE!=='undefined')SRV.store[SRV.cur]={MSITE:Object.assign({},MSITE),NETS:Object.assign({},typeof NETS!=='undefined'?NETS:{})};
function rvLoad(k){ return new Promise((res,rej)=>{ if(SRV.store[k])return res(); if(!SRV.src[k])return rej(new Error('no revision '+k));
 const s=document.createElement('script'); s.src=SRV.src[k]; s.onload=()=>{ const d=window['TOX_REV_'+k]; if(!d||!d.MSITE)return rej(new Error('revision '+k+' data missing')); SRV.store[k]=d; res(); };
 s.onerror=()=>rej(new Error('could not load '+SRV.src[k])); document.head.appendChild(s); }); }
async function rvSet(k){ if(k===SRV.cur)return k;
 try{ await rvLoad(k); }catch(e){ xSt(b2('Revision '+k+' could not be loaded (it needs the published site or a local copy of data/).','المراجعة '+k+' ما اتحمّلتش (محتاجة الموقع المنشور أو نسخة محلية من data/).')); throw e; }
 const d=SRV.store[k], put=(o,n)=>{ Object.keys(o).forEach(x=>delete o[x]); Object.assign(o,n); };
 put(MSITE,d.MSITE); if(typeof NETS!=='undefined')put(NETS,d.NETS||{});
 SPS.length=0; SPS0.forEach(r=>SPS.push(r.slice())); msMasses(); revApply(); revLabels();
 spSiteBox.b=null; MLY.off={}; MLY.dashObjs=[]; MLY.wideObjs=[];
 SP.built=false; if(SP.on)spBuild();
 SRV.cur=k; mlyPane(); revBoxDraw(); try{ renderParts(); }catch(e){} rvDraw(); SRV.hooks.forEach(f=>{ try{ f(k); }catch(e){ console.warn('rev hook',e); } });
 xSt(b2('Site '+revLbl(k)+' open','الموقع '+revLbl(k)+' مفتوح')); return k; }
const srvLabel=()=>{ const R=SRV.store[SRV.cur]&&SRV.store[SRV.cur].MSITE.rev; return revLbl(SRV.cur)+(R&&R.date?' · '+R.date:''); };
/* status bar: the open revision stays visible after every status message */
{ const _x=xSt; xSt=function(){ const r=_x.apply(this,arguments); rvStat(); return r; }; }
function rvStat(){ try{ const s=$('xSt'); if(!s)return; let b=s.querySelector('.rvb'); if(!b){ b=el('span',{class:'rvb',style:'font-weight:700;color:var(--acc,#26c6da)'}); s.appendChild(b); } b.textContent=b2('Site ','الموقع ')+srvLabel(); }catch(e){} }
let rvRow=null;
function rvDraw(){ if(!rvRow)return; const ks=Object.keys(SRV.src).concat(Object.keys(SRV.store)).filter((k,i,a)=>a.indexOf(k)===i).sort();
 rvRow.replaceChildren(el('b',{class:'rvbadge',style:'padding:3px 8px;border-radius:6px;background:var(--acc,#26c6da);color:#000',text:b2('Open: ','المفتوحة: ')+srvLabel()}),
  el('span',{class:'small',text:'  '+b2('Revision','المراجعة')+': '}),
  ...ks.map(k=>el('button',{text:revLbl(k)+(k==='B'?b2(' (current)',' (الحالية)'):''),'data-rev':k,disabled:k===SRV.cur?'':null,onclick:()=>rvSet(k).catch(()=>{})})));
 rvStat(); }
/* change list Rev A -> Rev B */
const RVH=[['Category','البند'],['Code or name','الكود أو الاسم'],['Change','التغيير'],['Details','التفاصيل'],['Δ m','Δ م'],['Δ m²','Δ م²']];
const RVC={added:'اتضاف',removed:'اتشال',changed:'اتغير',moved:'اتحرك',resized:'اتغير المقاس'};
const rvDiff=()=>{ const B=SRV.store.B&&SRV.store.B.MSITE.rev; return (B&&B.diff)||[]; };
function srvCsv(H,rows){ const q=v=>v==null?'':/[",\n]/.test(String(v))?'"'+String(v).replace(/"/g,'""')+'"':String(v); return '﻿'+[H.map(h=>h[0]).join(',')].concat(rows.map(r=>r.map(q).join(','))).join('\r\n'); }
function rvTable(H,rows,onRow){ const L=lang==='ar'?1:0; const t=el('table',{class:'rvt',style:'border-collapse:collapse;font-size:11px;width:100%'});
 t.appendChild(el('thead',{},el('tr',{},...H.map(h=>el('th',{style:'position:sticky;top:0;background:var(--bg2,#1e2329);text-align:start;padding:3px;border-bottom:1px solid var(--line)',text:h[L]})))));
 const tb=el('tbody'); rows.forEach((r,i)=>{ const tr=el('tr',{style:'border-bottom:1px solid rgba(128,128,128,.2)'+(onRow?';cursor:pointer':'')},...r.map(v=>el('td',{style:'padding:2px 3px;vertical-align:top',text:v==null?'':String(v)}))); if(onRow)tr.onclick=()=>onRow(r,i); tb.appendChild(tr); }); t.appendChild(tb);
 return el('div',{style:'max-height:320px;overflow:auto;border:1px solid var(--line);border-radius:6px'},t); }
function rvDiffBox(){ const box=el('details',{class:'rvdiff',style:'margin:8px 0'}); const all=rvDiff();
 box.appendChild(el('summary',{style:'cursor:pointer;font-weight:600',text:b2('Changes '+revLbl('A')+' → '+revLbl('B'),'التغييرات من '+revLbl('A')+' لـ '+revLbl('B'))+'  '+all.length}));
 const body=el('div'); box.appendChild(body);
 const draw=()=>{ const L=lang==='ar'?1:0, cats=[...new Set(all.map(r=>r[0]))], sel=el('select',{onchange:()=>fill()},el('option',{value:'',text:b2('All','الكل')+' ('+all.length+')'}),...cats.map(c=>el('option',{value:c,text:c+' ('+all.filter(r=>r[0]===c).length+')'})));
  const hold=el('div'); const fill=()=>{ const rows=all.filter(r=>!sel.value||r[0]===sel.value).map(r=>[r[0],r[1],L?r[2].split(', ').map(w=>RVC[w]||w).join('، '):r[2],r[3],r[4],r[5]]); hold.replaceChildren(rvTable(RVH,rows)); };
  body.replaceChildren(el('div',{style:'display:flex;gap:6px;align-items:center;margin:4px 0;flex-wrap:wrap'},sel,el('button',{text:b2('CSV','CSV'),onclick:()=>out('site_changes_rev00_to_rev01.csv',srvCsv(RVH,all))})),hold); fill(); };
 box.addEventListener('toggle',()=>{ if(box.open&&!body.children.length)draw(); }); return box; }
(function(){ if(typeof pSite==='undefined'||!pSite||typeof MSITE==='undefined')return;
 rvRow=el('div',{class:'rvrow',style:'display:flex;gap:6px;align-items:center;flex-wrap:wrap;margin:6px 0'}); pSite.insertBefore(rvRow,pSite.children[1]||null); rvDraw();
 if(rvDiff().length)(revBox&&revBox.parentNode?revBox.after(rvDiffBox()):pSite.appendChild(rvDiffBox()));
 try{ XDESC.ms_revA=['Open site revision A (earlier drawings)','افتح مراجعة الموقع A (اللوح القديمة)']; XDESC.ms_revB=['Open site revision B (current)','افتح مراجعة الموقع B (الحالية)'];
  XCMD('ms_revA','info','Site: '+revLbl('A'),'الموقع: '+revLbl('A'),()=>rvSet('A').catch(()=>{})); XCMD('ms_revB','info','Site: '+revLbl('B'),'الموقع: '+revLbl('B'),()=>rvSet('B').catch(()=>{})); }catch(e){}
})();
