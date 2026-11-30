/* ====== Master plan revision. When the site data carries MSITE.rev (the local build only; the public sample has none), this:
   (1) applies its facility updates to SPS (base level, height, notes from new drawings and calculations), matched by name prefix;
   (2) adds each culvert in MSITE.culv as a facility of the "Culverts" group, from its drawn outline or a small marker;
   (3) shows the revision line (letter, date, what changed, sources) at the top of the site pane.
   Rows of MSITE.rev.fac: {m: name prefix, yb, h, en, ar, x0,z0,x1,z1 (new footprint), dx,dz (shift)}; with new:true the row is a new facility {m, mar, x0,z0,x1,z1, yb, h, col, en, ar, grp}. Rows of MSITE.culv: {id, type, count, size, L, S, us, ds, xy:[x,y], outline:[x,y,...]|null, text}.
   Load after c_msite_mass.js and before the site is first built. revApply() and revBoxDraw() are called again by the revision switch (c_rev_switch.js); SPS0 keeps the facility rows as they were before masses and revision updates. ====== */
const SPS0=typeof SPS==='undefined'?[]:SPS.slice(0,SPS.length-((typeof MSITE!=='undefined'&&MSITE.masses)||[]).length).map(r=>r.slice());
function revApply(){ revStation(); if(typeof MSITE==='undefined'||!MSITE.rev||typeof SPS==='undefined')return; const R=MSITE.rev;
 (R.fac||[]).forEach(u=>{ if(u.new){ SPS.push([u.m,u.mar||u.m,u.x0,u.z0,u.x1,u.z1,u.yb||0,u.h||1,u.col||0x8d6e63,u.en||'',u.ar||'',u.grp||'tank',0]); return; }
  const s=SPS.find(r=>String(r[0]).indexOf(u.m)===0); if(!s){ console.warn('msite rev: no facility '+u.m); return; }
  if(u.x0!=null){ s[2]=u.x0; s[3]=u.z0; s[4]=u.x1; s[5]=u.z1; } /* footprint from the new drawings */
  if(u.dx||u.dz){ s[2]+=u.dx||0; s[4]+=u.dx||0; s[3]+=u.dz||0; s[5]+=u.dz||0; } /* move a group of parts together */
  if(u.yb!=null)s[6]=u.yb; if(u.h!=null)s[7]=u.h; if(u.en)s[9]=u.en; if(u.ar)s[10]=u.ar; });
 (MSITE.culv||[]).forEach(c=>{ let x0,z0,x1,z1;
  if(c.outline&&c.outline.length>=6){ const xs=c.outline.filter((v,i)=>i%2===0), zs=c.outline.filter((v,i)=>i%2===1); x0=Math.min(...xs); x1=Math.max(...xs); z0=Math.min(...zs); z1=Math.max(...zs); }
  else { x0=c.xy[0]-1.5; x1=c.xy[0]+1.5; z0=c.xy[1]-1.5; z1=c.xy[1]+1.5; }
  const size=(c.count?c.count+' x ':'')+(c.size||''), lvl=c.us!=null?'U/S I.L. '+c.us+(c.ds!=null?', D/S I.L. '+c.ds:''):'';
  const en=[c.type==='box'?'Box culvert':c.type==='pipe'?'Pipe culvert':'Drainage structure',size,c.L!=null?'L = '+c.L+' m':'',c.S!=null?'S = '+c.S+' %':'',lvl].filter(Boolean).join(', ')+'. From the culverts and channels drawing ('+revLbl(R.rev)+')'+(c.outline?'':'; outline not drawn, marker only')+'.';
  const ar=[c.type==='box'?'عبارة صندوقية':c.type==='pipe'?'عبارة مواسير':'منشأ صرف',size,c.L!=null?'الطول '+c.L+' م':'',c.S!=null?'الميل '+c.S+' %':'',c.us!=null?'منسوب القاع أعلى '+c.us+(c.ds!=null?'، أسفل '+c.ds:''):''].filter(Boolean).join('، ')+'. من لوحة العبارات والقنوات ('+revLbl(R.rev)+')'+(c.outline?'':'؛ المسقط مش مرسوم، علامة بس')+'.';
  SPS.push([c.id+' ('+(c.type==='box'?'box culvert':c.type==='pipe'?'pipe culvert':'structure')+')','العبارة '+c.id,x0,z0,x1,z1,0,.6,0x26c6da,en,ar,'culv',0]); });
}
const REVL={A:'00',B:'01'}, revLbl=k=>'REV '+(REVL[k]||k); /* shown revision numbers; data keys stay A, B. Next drawings (roads, utilities) = REV 02 */
/* The old site plan (ME-GLY-01, SITE in c_site_data.js) is retired: no linework, pipes or categories; labels come from the facility rows.
   The station sits at MSITE.rev.stn (well centre, site frame) of the open revision; the site is drawn shifted by SPOFF so the station model stays at the origin. */
function revStation(){ try{ const st=typeof MSITE!=='undefined'&&MSITE.rev&&MSITE.rev.stn; SPOFF.x=st?-st[0]:0; SPOFF.z=st?-st[1]:0; }catch(e){}
 try{ if(typeof SITE!=='undefined'){ SITE.lines=[]; SITE.pipes=[]; SITE.cats=[]; } }catch(e){} }
function revLabels(){ try{ if(typeof SITE==='undefined')return; SITE.labels=SPS.filter(s=>s[11]!=='culv'&&s[11]!=='pit'&&s[11]!=='manhole').map(s=>[s[0].replace(/,? cell [AB]$/,''),(s[2]+s[4])/2+SPOFF.x,(s[3]+s[5])/2+SPOFF.z]).filter((l,i,a)=>a.findIndex(m=>m[0]===l[0])===i); SITE.labels.push(['SEWAGE LIFT STATION',0,0]); }catch(e){} }
let revBox=null;
function revBoxDraw(){ if(!revBox)return; const R=MSITE.rev, L=()=>lang==='ar'?1:0;
 if(!R){ revBox.replaceChildren(el('b',{text:b2(revLbl('A')+' · earlier drawings (archived)',revLbl('A')+' · اللوح القديمة (مؤرشفة)')}),el('div',{text:b2('Base map, storm network and tanks as before the '+revLbl('B')+' drawings. Levels on the real datum.','الخريطة وشبكة المطر والخزانات زي ما كانت قبل لوح '+revLbl('B')+'. المناسيب على المنسوب الحقيقي.')})); return; }
revBox.replaceChildren(el('b',{text:revLbl(R.rev)+' · '+R.date}),el('div',{text:R.note[L()]}),
   ...(R.changes||[]).map(c=>el('div',{text:'• '+c[L()]})),el('details',{},el('summary',{text:b2('Sources','المصادر')+' ('+(R.sources||[]).length+')'}),...(R.sources||[]).map(s=>el('div',{text:s}))));
}
(function(){ revApply(); revLabels();
 try{ if(typeof spGrpName!=='undefined')spGrpName.culv=['Culverts','العبارات']; SP.grp.culv=1; }catch(e){} /* masses are drawn only when their group is on */
 if(typeof pSite!=='undefined'&&pSite){ revBox=el('div',{class:'small',style:'margin:6px 0;padding:6px 8px;border:1px solid var(--line);border-radius:8px'}); revBoxDraw(); pSite.insertBefore(revBox,pSite.children[1]||null); }
 try{ XDESC.ms_rev=['Site revision: what changed and the drawings it came from','مراجعة الموقع: إيه اللي اتغير ومن أنهي لوحات']; XCMD('ms_rev','info','Site revision','مراجعة الموقع',()=>{ try{ xpane('site')(); }catch(e){} const R=MSITE.rev; xSt(R?revLbl(R.rev)+' · '+R.date:revLbl('A')); }); }catch(e){}
})();
