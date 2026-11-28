/* ====== S.X Toolspace (Civil 3D Prospector): point groups, surfaces built from chosen point groups, and a volumes dashboard.
   Point groups: description glob, elevation range and point numbers ("1-50,72"), same filter as the "Point groups" report (PCX.sv.inGroup).
   Surfaces: a definition (name + group names) saved in DATA.sv.x.surf; the TIN is rebuilt from the group points on use (svTIN).
   Volumes: base surface (existing ground) against a comparison surface or a level, grid method (cell centres inside both surfaces),
   cut where base is above comparison, with cut and fill factors. Saved in DATA.sv.x.vol. The all-points survey surface (SV.res) is left as it is.
   Opens as its own dock window 'sxts' (Toolspace). Load after c_mod_cxsx_sv_a.js, c_mod_cxsx_sv_b.js, c_shell.js. Global: SXT. ====== */
const SXT=(function(){
 const S=PCX.sv, ask=PCX.ask, fmt=PCX.fmt;
 const X=()=>{ const x=S.X(); x.pg=x.pg||[]; x.surf=x.surf||[]; x.vol=x.vol||[]; return x; };   // old projects have no surf / vol keys
 const save=()=>{ persist(); try{ render(); }catch(e){} };
 const grp=n=>X().pg.find(g=>g.n===n);
 const members=g=>svParse().filter(p=>S.inGroup(g,p));
 const need=(v,en,ar)=>{ if(!v)throw new Error(b2(en,ar)); return v; };
 /* "NAME d=TR* z>10 z<50 ids=1-50,72" */
 function parseGroup(a){ const tk=String(a||'').trim().split(/\s+/); const g={n:tk.shift(),d:'',zmin:null,zmax:null,ids:''}; need(g.n,'Give the group a name.','اكتب اسم المجموعة.');
  tk.forEach(t=>{ let m; if(m=t.match(/^d=(.+)$/i))g.d=m[1]; else if(m=t.match(/^z>=?(-?[\d.]+)$/i))g.zmin=+m[1]; else if(m=t.match(/^z<=?(-?[\d.]+)$/i))g.zmax=+m[1]; else if(m=t.match(/^ids?=(.+)$/i))g.ids=m[1]; else if(/^design$/i.test(t))g.design=true; }); return g; }
 function putGroup(g){ const x=X(); x.pg=x.pg.filter(q=>q.n!==g.n).concat([g]); save(); return g; }

 /* ---- surfaces ---- */
 function build(name){ const s=need(X().surf.find(q=>q.n===name),'No surface named '+name,'مفيش سطح اسمه '+name), seen=new Set(), P=[];
  s.g.forEach(n=>{ const g=grp(n); if(g)members(g).forEach(p=>{ if(!seen.has(p.id)){ seen.add(p.id); P.push(p); } }); });
  if(P.length<3)throw new Error(b2('Surface '+name+' has '+P.length+' point(s); it needs at least 3.','السطح '+name+' فيه '+P.length+' نقطة؛ محتاج 3 على الأقل.'));
  return index({n:name,P,tri:svTIN(P)}); }
 /* bucket grid over the triangles so a height lookup checks a few triangles, not all */
 function index(s){ const P=s.P; let x0=1e18,y0=1e18,x1=-1e18,y1=-1e18; P.forEach(p=>{ x0=Math.min(x0,p.e); x1=Math.max(x1,p.e); y0=Math.min(y0,p.n); y1=Math.max(y1,p.n); });
  const c=Math.max((x1-x0),(y1-y0),1)/Math.max(8,Math.sqrt(s.tri.length)), nx=Math.ceil((x1-x0)/c)+1, B=new Map();
  s.tri.forEach((t,i)=>{ const e=t.map(k=>P[k].e), n=t.map(k=>P[k].n); for(let a=Math.floor((Math.min(...e)-x0)/c);a<=Math.floor((Math.max(...e)-x0)/c);a++)for(let b=Math.floor((Math.min(...n)-y0)/c);b<=Math.floor((Math.max(...n)-y0)/c);b++){ const k=b*nx+a; if(!B.has(k))B.set(k,[]); B.get(k).push(i); } });
  return Object.assign(s,{box:[x0,y0,x1,y1],c,nx,B}); }
 function zAt(s,e,n){ const L=s.B.get(Math.floor((n-s.box[1])/s.c)*s.nx+Math.floor((e-s.box[0])/s.c)); if(!L)return null; const P=s.P;
  for(const i of L){ const t=s.tri[i], a=P[t[0]], b=P[t[1]], c=P[t[2]], d=(b.n-c.n)*(a.e-c.e)+(c.e-b.e)*(a.n-c.n); if(!d)continue;
   const l1=((b.n-c.n)*(e-c.e)+(c.e-b.e)*(n-c.n))/d, l2=((c.n-a.n)*(e-c.e)+(a.e-c.e)*(n-c.n))/d, l3=1-l1-l2; if(l1>=-1e-9&&l2>=-1e-9&&l3>=-1e-9)return l1*a.z+l2*b.z+l3*c.z; } return null; }

 /* ---- volumes: base vs comparison surface (or level); grid cell centres inside both; cut = base above comparison ---- */
 function volume(o){ return volumeOf(build(o.b),o.c?build(o.c):null,o); }
 function volumeOf(B,C,o){ const cf=+o.cf||1, ff=+o.ff||1;
  const bx=C?[Math.max(B.box[0],C.box[0]),Math.max(B.box[1],C.box[1]),Math.min(B.box[2],C.box[2]),Math.min(B.box[3],C.box[3])]:B.box;
  if(bx[2]<=bx[0]||bx[3]<=bx[1])throw new Error(b2('The two surfaces do not overlap.','السطحين مش فوق بعض.'));
  const h=+o.h>0?+o.h:Math.min(2,Math.max(.1,Math.sqrt((bx[2]-bx[0])*(bx[3]-bx[1]))/300)), a=h*h; let cut=0, fill=0, A=0;
  for(let e=bx[0]+h/2;e<bx[2];e+=h)for(let n=bx[1]+h/2;n<bx[3];n+=h){ const zb=zAt(B,e,n); if(zb==null)continue; const zc=C?zAt(C,e,n):+o.lvl; if(zc==null)continue; const d=zb-zc; A+=a; if(d>0)cut+=d*a; else fill-=d*a; }
  const r={cut:cut*cf,fill:fill*ff,area:A,h,method:'grid'}; r.net=r.cut-r.fill; return r; }
 const stamp=()=>svD().pts.length+'|'+JSON.stringify(X().pg)+'|'+JSON.stringify(X().surf);
 function runVol(o){ o.res=volume(o); o.stamp=stamp(); const x=X(); x.vol=x.vol.filter(v=>v.n!==o.n).concat([o]); save(); return o; }
 const volText=v=>v.n+': '+b2('cut ','حفر ')+fmt(v.res.cut,1)+' · '+b2('fill ','ردم ')+fmt(v.res.fill,1)+' · '+b2('net ','صافي ')+fmt(v.res.net,1)+' m³';
 function volReport(){ const V=X().vol; PCX.rep(b2('Volumes dashboard','لوحة الحجوم'),['volume','base','comparison','cut m³','fill m³','net m³','area m²','cut / fill factor','grid m'],
  V.map(v=>[v.n,v.b,v.c||(b2('level ','منسوب ')+v.lvl),fmt(v.res.cut,2),fmt(v.res.fill,2),fmt(v.res.net,2),fmt(v.res.area,1),v.cf+' / '+v.ff,fmt(v.res.h,2)]),
  b2('Grid method: cell centres inside both surfaces. Cut = base above comparison. Factors are applied. Preliminary quantities.','طريقة الشبكة: مراكز الخلايا اللي جوه السطحين. الحفر = السطح الأساسي فوق المقارن. المعاملات متطبقة. كميات مبدئية.')); }

 /* ---- commands (ribbon, command line, agent) ---- */
 const names=()=>X().pg.map(g=>g.n).join(', ')||b2('none yet','مفيش لسه');
 const cmd={
  pg_new(){ const a=ask('Point group: NAME d=desc* z>min z<max ids=1-50,72 (add design for proposed points)','مجموعة نقاط: الاسم d=وصف* z>أقل z<أكبر ids=1-50,72 (ضيف design لنقاط التصميم)','GROUND d=* z>0'); if(!a)return; const g=putGroup(parseGroup(a)); xSt(b2('Point group '+g.n+': '+members(g).length+' point(s)','مجموعة '+g.n+': '+members(g).length+' نقطة')); },
  pg_import(){ const n=(ask('New point group name','اسم مجموعة النقاط الجديدة','NEW')||'').trim(); if(!n)return; const fm=ask('Column format (P N E Z D)','ترتيب الأعمدة (P N E Z D)','PNEZD'); if(!fm)return;
   const dz=/^(y|yes|n?عم|ايوه|1)$/i.test((ask('Design (proposed) points? They stay out of the existing-ground survey surface. yes / no','نقاط تصميم (مقترحة)؟ مش هتدخل في سطح الأرض الطبيعية. نعم / لا','yes')||'').trim());
   const done=t=>{ const k=S.importRows(fm,t); if(!k)throw new Error(b2('No valid rows: nothing imported.','مفيش صفوف صحيحة: ما اتستوردش حاجة.'));
    putGroup({n,d:'',zmin:null,zmax:null,ids:S.lastIds.join(','),design:dz}); try{ svBuild(); }catch(e){} xSt(b2(k+' point(s) imported into group '+n,'اتستورد '+k+' نقطة في مجموعة '+n)); };
   const t=ask('Paste rows (separate with ;), or leave empty to pick a CSV / TXT file','الصق الصفوف (افصل ب ;)، أو سيبها فاضية واختار ملف CSV / TXT','');
   if(t)return done(t); xfile('.csv,.txt,.xyz,.pnezd',f=>{ const r=new FileReader(); r.onload=()=>{ try{ done(String(r.result)); }catch(e){ xSt(String(e.message||e)); } }; r.readAsText(f); }); },
  surf_new(){ const n=ask('Surface name','اسم السطح','EG'); if(!n)return; const g=ask('Point groups for this surface, comma separated: '+names(),'مجموعات النقاط للسطح ده، افصل بفاصلة: '+names(),X().pg.map(g=>g.n).join(',')); if(!g)return;
   const gs=g.split(',').map(s=>s.trim()).filter(Boolean); gs.forEach(q=>need(grp(q),'No point group named '+q,'مفيش مجموعة اسمها '+q)); const x=X(); x.surf=x.surf.filter(s=>s.n!==n.trim()).concat([{n:n.trim(),g:gs}]); save();
   const s=build(n.trim()); xSt(b2('Surface '+s.n+': '+s.P.length+' points, '+s.tri.length+' triangles','السطح '+s.n+': '+s.P.length+' نقطة، '+s.tri.length+' مثلث')); },
  vol_new(){ const S2=X().surf.map(s=>s.n); need(S2.length,'Create a surface from point groups first.','اعمل سطح من مجموعات النقاط الأول.');
   const b=ask('Base surface (existing ground): '+S2.join(', '),'السطح الأساسي (الأرض الطبيعية): '+S2.join(', '),S2[0]); if(!b)return;
   const c=ask('Comparison surface (design), or a level in m: '+S2.join(', '),'السطح المقارن (التصميم)، أو منسوب بالمتر: '+S2.join(', '),S2[1]||'0'); if(c==null||c==='')return;
   const f=(ask('Cut factor, fill factor','معامل الحفر، معامل الردم','1, 1')||'1,1').split(',').map(Number), lv=isFinite(+c)&&!X().surf.some(s=>s.n===c);
   const v=runVol({n:b+(lv?' → '+c+' m':' → '+c),b,c:lv?null:c,lvl:lv?+c:null,cf:f[0]||1,ff:f[1]||1}); xSt(volText(v)); volReport(); },
  vol_report:volReport,
 };
 const run=f=>()=>{ try{ f(); }catch(e){ xSt(String(e.message||e)); } };
 [['sx_pg_new','point','New point group','مجموعة نقاط جديدة',cmd.pg_new,['Create a point group by description, elevation range and point numbers','اعمل مجموعة نقاط بالوصف ومدى المنسوب وأرقام النقط']],
  ['sx_pg_import','impt','Import points into a group','استيراد نقاط لمجموعة',cmd.pg_import,['Import a set of points (PNEZD rows) as a new point group','استورد مجموعة نقاط (صفوف PNEZD) كمجموعة نقاط جديدة']],
  ['sx_surf_new','surface','Surface from point groups','سطح من مجموعات نقاط',cmd.surf_new,['Create a TIN surface from one or more point groups','اعمل سطح TIN من مجموعة نقاط أو أكتر']],
  ['sx_vol_new','boq','Volume: cut and fill','الحجوم: حفر وردم',cmd.vol_new,['Cut and fill volumes between two surfaces, or a surface and a level, with factors','حجوم الحفر والردم بين سطحين، أو سطح ومنسوب، بالمعاملات']],
  ['sx_vol_report','table','Volumes dashboard','لوحة الحجوم',cmd.vol_report,['Table of every saved cut and fill volume','جدول كل حجوم الحفر والردم المحفوظة']]
 ].forEach(([id,ic,en,ar,f,d])=>{ XCMD(id,ic,en,ar,run(f)); try{ XDESC[id]=d; }catch(e){} });
 /* ribbon: Toolspace / Prospector open the tree; Volumes opens the dashboard flow */
 const open=()=>{ wxOpen('sxts',[0,0,.22,1]); render(); };
 PCX.ov('survey','Home','Palettes','Toolspace',open); PCX.ov('survey','Home','Palettes','Prospector',open);
 XCMD('sx_toolspace','layout','Toolspace','مساحة الأدوات',open); try{ XDESC.sx_toolspace=['Open the Toolspace (Prospector): points, point groups, surfaces, volumes','افتح مساحة الأدوات (المستكشف): النقاط ومجموعات النقاط والأسطح والحجوم']; }catch(e){}
 PCX.ov('survey','Analyze','Ground Data','Volumes',()=>cmd.vol_new());

 /* ---- Toolspace window: a Prospector tree (text nodes only). Right-click or the small buttons run the actions. ---- */
 const box=el('div',{style:'padding:8px;overflow:auto;height:100%;box-sizing:border-box;font-size:12px'});
 const act=(lab,f)=>el('button',{class:'small',style:'margin:2px;padding:1px 6px',text:lab,onclick:run(f)});
 const node=(lab,kids,acts)=>{ const d=el('details',{open:''}); d.appendChild(el('summary',{style:'cursor:pointer;padding:2px 0',text:lab})); const k=el('div',{style:'margin-inline-start:14px'}); (acts||[]).forEach(a=>k.appendChild(a)); (kids||[]).forEach(c=>k.appendChild(c)); d.appendChild(k); return d; };
 const leaf=(lab,acts)=>{ const d=el('div',{style:'padding:2px 0'}); d.appendChild(el('span',{text:lab})); (acts||[]).forEach(a=>d.appendChild(a)); return d; };
 function render(){ const x=X(), L=lang==='ar'; box.replaceChildren();
  const del=(lab,ok,f)=>act('✕',()=>{ if(confirm(lab))f(); });
  box.append(el('b',{text:L?'مساحة الأدوات · المستكشف':'Toolspace · Prospector'}),
   node((L?'النقاط':'Points')+' ('+svParse().length+')',[],[act(L?'استيراد لمجموعة':'Import into group',cmd.pg_import)]),
   node((L?'مجموعات النقاط':'Point Groups')+' ('+x.pg.length+')',x.pg.map(g=>leaf(g.n+' ('+members(g).length+')  '+[(g.d?'d='+g.d:''),(g.zmin!=null?'z≥'+g.zmin:''),(g.zmax!=null?'z≤'+g.zmax:''),(g.ids?'ids='+(g.ids.length>40?g.ids.slice(0,40)+'…':g.ids):''),(g.design?(L?'تصميم':'design'):'')].filter(Boolean).join(' '),
    [act(L?'سطح':'Surface',()=>{ const x2=X(); x2.surf=x2.surf.filter(s=>s.n!==g.n).concat([{n:g.n,g:[g.n]}]); build(g.n); save(); }),del(b2('Delete point group '+g.n+'? The points stay.','تمسح مجموعة '+g.n+'؟ النقط هتفضل.'),0,()=>{ const x2=X(); x2.pg=x2.pg.filter(q=>q.n!==g.n); save(); })])),
    [act(L?'جديدة':'New',cmd.pg_new),act(L?'استيراد':'Import',cmd.pg_import)]),
   node((L?'الأسطح':'Surfaces')+' ('+x.surf.length+')',x.surf.map(s=>{ let b=null; try{ b=build(s.n); }catch(e){}
    return leaf(s.n+' ← '+s.g.join(', ')+(b?'  ·  '+b.P.length+(L?' نقطة، ':' pts, ')+b.tri.length+(L?' مثلث، Z ':' tri, Z ')+fmt(Math.min(...b.P.map(p=>p.z)),2)+'→'+fmt(Math.max(...b.P.map(p=>p.z)),2):(L?'  · محتاج 3 نقط':'  · needs 3 points')),
     [del(b2('Delete surface '+s.n+'?','تمسح السطح '+s.n+'؟'),0,()=>{ const x2=X(); x2.surf=x2.surf.filter(q=>q.n!==s.n); save(); })]); }),[act(L?'سطح من مجموعات':'From point groups',cmd.surf_new)]),
   node((L?'الحجوم':'Volumes')+' ('+x.vol.length+')',x.vol.map(v=>leaf(volText(v)+(v.stamp!==stamp()?(L?'  ⚠ البيانات اتغيرت':'  ⚠ data changed'):''),v.stamp!==stamp()?[act(L?'أعد الحساب':'Recompute',()=>runVol(v))]:[])),[act(L?'حفر وردم':'Cut and fill',cmd.vol_new),act(L?'الجدول':'Dashboard',volReport)]));
 }
 { const def={t:['Toolspace','مساحة الأدوات'],ic:'layout',el:()=>{ setTimeout(render,0); return box; }}; WX.defs.sxts=def; const _wd=wxDefs; wxDefs=function(){ _wd(); WX.defs.sxts=def; }; }
 /* points for the main (existing-ground) survey surface: every point not in a design group */
 const mainPts=()=>{ const x=svD().x, D=((x&&x.pg)||[]).filter(g=>g.design); /* read-only: svBuild runs inside undo/redo, so never add keys here */ const P=svParse(); return D.length?P.filter(p=>!D.some(g=>S.inGroup(g,p))):P; };
 return { mainPts, parseGroup, build, index, zAt, volume, volumeOf, runVol, render, box };
})();
/* self-check: two flat planes 1 m apart over a 10 x 10 square give exactly 100 m3 of cut; the base against level 12 gives 100 m3 of fill */
(function(){ const sq=z=>[[0,0],[10,0],[10,10],[0,10]].map((q,i)=>({id:String(i),e:q[0],n:q[1],z,d:''})), mk=z=>{ const P=sq(z); return SXT.index({n:'t',P,tri:svTIN(P)}); };
 const B=mk(11), C=mk(10), v=SXT.volumeOf(B,C,{}), w=SXT.volumeOf(B,null,{lvl:12,cf:1,ff:1.2}), g=SXT.parseGroup('EG d=TR* z>1 ids=1-5');
 console.assert(Math.abs(v.cut-100)<1e-6&&v.fill===0&&Math.abs(w.fill-120)<1e-6&&w.cut===0&&g.ids==='1-5'&&g.zmin===1,'SXT self-check failed',v,w,g); })();
