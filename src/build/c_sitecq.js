/* ====== Site quantities for the open revision, as drawn: pipes by network and diameter (count, length), network nodes, culverts,
   and facility footprints. Read from NETS, MSITE.culv and SPS, so the revision switch and new drawings are covered by one redraw.
   No unit prices yet (owner input), so no cost column. The station BOQ (p_bom) is separate. Load after c_rev_clash.js. ====== */
const SQ={rows:null};
const SQNET={sew:['Sewer','الصرف'],storm:['Storm','الأمطار'],water:['Water','المياه'],fireb:['Fire (buried)','الحريق (مدفون)'],fireh:['Fire (hydrants)','الحريق (حنفيات)']};
const SQH=[['Section','القسم'],['Network or group','الشبكة أو المجموعة'],['Item','البند'],['Size','المقاس'],['Count','العدد'],['Length (m)','الطول (م)'],['Area (m²)','المساحة (م²)'],['Note','ملاحظة']];
function sqLen(p){ if(p[6]!=null&&isFinite(p[6]))return +p[6]; const P=p[7]||[]; let s=0; for(let i=2;i<P.length;i+=2)s+=Math.hypot(P[i]-P[i-2],P[i+1]-P[i-1]); return s; }
function sqRun(){ const R=[], L=lang==='ar'?1:0, r2=v=>Math.round(v*100)/100;
 Object.keys(SQNET).forEach(k=>{ const N=NETS[k]; if(!N||!N.pipes)return; const by={};
  N.pipes.forEach(p=>{ const d=p[3]==null?'?':String(p[3]); (by[d]=by[d]||[0,0]); by[d][0]++; by[d][1]+=sqLen(p); });
  Object.keys(by).sort((a,b)=>(+a||0)-(+b||0)).forEach(d=>R.push([b2('Pipes','مواسير'),SQNET[k][L],b2('Pipe','ماسورة'),'Ø '+d,by[d][0],r2(by[d][1]),'','']));
  R.push([b2('Nodes','نقط الشبكة'),SQNET[k][L],b2('Manholes, chambers and ends','غرف وأطراف'),'',(N.nodes||[]).length,'','','']); });
 ((typeof MSITE!=='undefined'&&MSITE.culv)||[]).forEach(c=>R.push([b2('Culverts','العبارات'),c.id,c.type==='box'?b2('Box culvert','عبارة صندوقية'):c.type==='pipe'?b2('Pipe culvert','عبارة مواسير'):b2('Structure','منشأ'),(c.count?c.count+' x ':'')+(c.size||''),c.count||1,c.L!=null?c.L:'','',c.outline?'':b2('outline not drawn','المسقط مش مرسوم')]));
 SPS.filter(s=>s[11]!=='culv').forEach(s=>{ const a=Math.abs((s[4]-s[2])*(s[5]-s[3])); R.push([b2('Facilities','المنشآت'),s[11]||'',L?(s[1]||s[0]):s[0],'h '+(+s[7]).toFixed(2)+' m',1,'',r2(a),b2('footprint box from the site plan','مسقط مستطيل من الموقع العام')]); });
 return R; }
function sqBox(){ const box=el('details',{class:'sqb',style:'margin:8px 0'}), sum=el('summary',{style:'cursor:pointer;font-weight:600'}), body=el('div'); box.append(sum,body);
 const ttl=()=>b2('Site quantities · ','كميات الموقع · ')+revLbl(SRV.cur);
 const draw=()=>{ SQ.rows=SQ.rows||sqRun(); const R=SQ.rows, secs=[...new Set(R.map(r=>r[0]))];
  const sel=el('select',{onchange:()=>fill()},el('option',{value:'',text:b2('All','الكل')+' ('+R.length+')'}),...secs.map(s=>el('option',{value:s,text:s+' ('+R.filter(r=>r[0]===s).length+')'}))), hold=el('div');
  const fill=()=>hold.replaceChildren(rvTable(SQH,R.filter(r=>!sel.value||r[0]===sel.value)));
  sum.textContent=ttl()+'  '+R.length;
  body.replaceChildren(el('div',{class:'small',text:b2('As drawn in the current drawings. No unit prices yet, so no cost. The pump station items are in Quantities and cost.','زي ما هي مرسومة في اللوح الحالية. أسعار الوحدات لسه ناقصة، فمفيش تكلفة. بنود محطة الطلمبات في الكميات والتكلفة.')}),
   el('div',{style:'display:flex;gap:6px;align-items:center;margin:4px 0;flex-wrap:wrap'},sel,el('button',{text:'CSV',onclick:()=>out('site_quantities_'+revLbl(SRV.cur).replace(' ','')+'.csv',srvCsv(SQH,R))})),hold); fill(); };
 sum.textContent=ttl(); box.addEventListener('toggle',()=>{ if(box.open&&!SQ.rows)draw(); });
 SQ.redraw=()=>{ SQ.rows=null; body.replaceChildren(); sum.textContent=ttl(); if(box.open)draw(); }; return box; }
(function(){ if(typeof pSite==='undefined'||!pSite||typeof NETS==='undefined'||typeof SPS==='undefined')return;
 const b=sqBox(), c=pSite.querySelector('details.clx'); c?c.after(b):pSite.appendChild(b);
 SRV.hooks.push(()=>SQ.redraw&&SQ.redraw());
 try{ XDESC.ms_qty=['Site quantities: pipes by network and diameter, nodes, culverts and facility footprints, with CSV','كميات الموقع: المواسير بالشبكة والقطر، ونقط الشبكات، والعبارات، ومساحات المنشآت، مع CSV'];
  XCMD('ms_qty','boq','Site quantities','كميات الموقع',()=>{ try{ xpane('site')(); }catch(e){} b.open=true; b.scrollIntoView({block:'nearest'}); }); }catch(e){}
})();
