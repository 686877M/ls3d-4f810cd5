/* ====== Site clash and data report for the open revision. PRELIMINARY DETECTION: the roads and utilities drawings are not in yet.
   Table in the site pane (click a row to frame it in 3D) and CSV. Every check is one entry of CLX.CHECKS and reads the current site data
   (NETS, SPS, MSITE), so a new drawing loaded into the data is covered by one rerun (CLX.redraw, or rvSet).
   Disciplines: MEP x MEP (sewer, storm, water, fire), MEP x architecture (building, tank and station footprints), MEP x structure
   (tank rafts and walls with their calc levels, culverts, channels), and network data review.
   Rules (CLX.R): Saudi Building Code where it gives a value, with its clause; otherwise "no SBC value" and the project or common-practice value.
   Clause numbers follow SBC 701 (Saudi Plumbing Code, IPC-based numbering) and SBC 801 (fire code, which refers fire mains to NFPA 24);
   confirm them against the edition in force. Pressure pipes (water, fire) carry ground level only: their crown is taken 1.0 m below it (assumed).
   The N.X clash module works on model meshes; site networks are lines with levels, so this report has its own geometry.
   Row: [No., item type, code A, code B, x, y, plan code, clash or issue type, measured, required (clause), suggested fix].
   Plan code: 100 m squares from the site corner (spSiteBox), letters along model x, numbers along model y. Load after c_rev_switch.js. ====== */
const CLX={rows:null,mk:null,COVER_P:1.0,FOOT_B:1.5,n:.013,
 R:{wsV:[.30,'SBC 701 §603.2'],wsH:[1.50,'SBC 701 §603.2'],xV:[.30,'no SBC value; common practice'],slope:['SBC 701 Table 704.1'],vel:[.60,'no SBC value; common practice self-cleansing velocity, full flow, Manning n 0.013'],
  cover:[.60,'no SBC value; common practice outside roads (0.90 m under roads, when the roads drawing is in)'],fire:[.76,'SBC 801 §507 to NFPA 24 §10.4'],foot:['SBC 701 §307.5'],under:['SBC 701 §307.5'],
  mh:[1.00,'no SBC value; common practice'],mhDeep:[5.0,'no SBC value; common practice'],culv:[.30,'no SBC value; common practice'],dn:['no SBC value; common practice']}};
const clxNet={sew:['Sewer','صرف'],storm:['Storm','مطر'],water:['Water','مياه'],fireb:['Fire','حريق'],fireh:['Fire (zone B)','حريق (ب)']};
const clxSan=k=>k==='sew'||k==='storm', clxPres=k=>k==='water'||k.startsWith('fire');
function clxPlan(x,z){ const b=spSiteBox(), c=Math.max(0,Math.floor((x-b[0])/100)), r=Math.max(0,Math.floor((z-b[1])/100))+1;
 const L=n=>(n>=26?L(Math.floor(n/26)-1):'')+String.fromCharCode(65+n%26); return L(c)+'-'+r; }
const clxOk=v=>v!=null&&isFinite(v)&&(typeof NETS==='undefined'||NETS.datum==null||v>NETS.datum-100);
function clxPipes(){ const P=[];
 Object.keys(clxNet).forEach(k=>{ const D=NETS[k]; if(!D||!D.pipes)return; const N={}; (D.nodes||[]).forEach(o=>{ N[o[0]]=o; });
  D.pipes.forEach(q=>{ const v=q[7]; if(!v||v.length<4)return; let run=0; const segs=[];
  for(let i=0;i+3<v.length;i+=2){ const l=Math.hypot(v[i+2]-v[i],v[i+3]-v[i+1]); if(l<.01)continue; segs.push([v[i],v[i+1],v[i+2],v[i+3],run,run+l]); run+=l; }
  if(!segs.length)return; const xs=v.filter((_,i)=>i%2===0), zs=v.filter((_,i)=>i%2===1), pr=q[8]==='P', dia=(pr?q[9]:(q[3]||q[9]))/1000||0, na=N[q[1]], nb=N[q[2]];
  const ga=na&&clxOk(na[3])?na[3]:null, gb=nb&&clxOk(nb[3])?nb[3]:null, f=s=>Math.min(1,Math.max(0,s/(run||1)));
  const gl=s=>ga==null||gb==null?(ga!=null?ga:gb):ga+(gb-ga)*f(s);
  /* pipe bottom and top at a run distance, or null when the drawing has no level there */
  const lv=s=>{ if(!clxOk(q[4])||!clxOk(q[5]))return null; const e=q[4]+(q[5]-q[4])*f(s); return pr?{bot:e-CLX.COVER_P-dia,top:e-CLX.COVER_P,as:1}:{bot:e,top:e+dia,as:0}; };
  P.push({k,q,code:q[0],segs,lv,gl,run,dia,pr,na,nb,bb:[Math.min(...xs),Math.min(...zs),Math.max(...xs),Math.max(...zs)],a:[v[0],v[1]],b:[v[v.length-2],v[v.length-1]]}); }); });
 return P; }
function clxX(a,b){ const d1x=a[2]-a[0], d1z=a[3]-a[1], d2x=b[2]-b[0], d2z=b[3]-b[1], den=d1x*d2z-d1z*d2x; if(Math.abs(den)<1e-9)return null;
 const u=((b[0]-a[0])*d2z-(b[1]-a[1])*d2x)/den, w=((b[0]-a[0])*d1z-(b[1]-a[1])*d1x)/den; if(u<0||u>1||w<0||w>1)return null; return [a[0]+u*d1x,a[1]+u*d1z,u,w]; }
/* nearest points of two segments: [distance, x, z, u on a, w on b] */
function clxNear(a,b){ let best=null; const pt=(px,pz,s)=>{ const dx=s[2]-s[0], dz=s[3]-s[1], l2=dx*dx+dz*dz||1e-12, t=Math.max(0,Math.min(1,((px-s[0])*dx+(pz-s[1])*dz)/l2)); return [Math.hypot(px-s[0]-t*dx,pz-s[1]-t*dz),t]; };
 for(const [px,pz,u,onA] of [[a[0],a[1],0,1],[a[2],a[3],1,1],[b[0],b[1],0,0],[b[2],b[3],1,0]]){ const r=pt(px,pz,onA?b:a); const c=onA?[r[0],px,pz,u,r[1]]:[r[0],px,pz,r[1],u]; if(!best||c[0]<best[0])best=c; } return best; }
/* footprint rectangle of a facility row in its own frame (rotation s[12] degrees about y, as the 3D box) */
function clxRect(s){ const cx=(s[2]+s[4])/2, cz=(s[3]+s[5])/2, t=(s[12]||0)*Math.PI/180, c=Math.cos(t), n=Math.sin(t), hw=(s[4]-s[2])/2, hd=(s[5]-s[3])/2;
 const loc=(x,z)=>{ const dx=x-cx, dz=z-cz; return [dx*c-dz*n,dx*n+dz*c]; };
 return {s,loc,hw,hd,inside:(x,z)=>{ const p=loc(x,z); return Math.abs(p[0])<=hw&&Math.abs(p[1])<=hd; },
  dist:(x,z)=>{ const p=loc(x,z), ex=Math.max(0,Math.abs(p[0])-hw), ez=Math.max(0,Math.abs(p[1])-hd); return Math.hypot(ex,ez); },
  clip:(g)=>{ const A=loc(g[0],g[1]), B=loc(g[2],g[3]); let t0=0,t1=1; const dx=B[0]-A[0], dz=B[1]-A[1];
   for(const [p,q] of [[-dx,A[0]+hw],[dx,hw-A[0]],[-dz,A[1]+hd],[dz,hd-A[1]]]){ if(Math.abs(p)<1e-12){ if(q<0)return null; continue; } const r=q/p; if(p<0){ if(r>t1)return null; if(r>t0)t0=r; } else { if(r<t0)return null; if(r<t1)t1=r; } }
   return t1>t0?[t0,t1]:null; }}; }
const clxF2=v=>v==null||!isFinite(v)?'?':(+v).toFixed(2), clxNm=p=>clxNet[p.k][0]+' '+p.code, clxReq=(r,pre)=>pre+' ('+CLX.R[r][CLX.R[r].length-1]+')';
/* the checks: each takes the context C and calls C.add(item, codeA, codeB, x, z, type, measured, required, fix) */
CLX.CHECKS=[
 ['MEP x MEP crossings and separation',C=>{ const P=C.P;
  for(let i=0;i<P.length;i++)for(let j=i+1;j<P.length;j++){ const p=P[i], o=P[j]; if(p.k===o.k||(p.k.startsWith('fire')&&o.k.startsWith('fire')))continue;
   const ws=(p.k==='water'&&clxSan(o.k))||(o.k==='water'&&clxSan(p.k)), W=ws?(p.k==='water'?p:o):null, S=ws?(W===p?o:p):null;
   const pad=ws?CLX.R.wsH[0]:0; if(p.bb[0]>o.bb[2]+pad||o.bb[0]>p.bb[2]+pad||p.bb[1]>o.bb[3]+pad||o.bb[1]>p.bb[3]+pad)continue;
   const X=[]; p.segs.forEach(g=>o.segs.forEach(h=>{ const x=clxX(g,h); if(x)X.push([x,g,h]); }));
   X.forEach(([x,g,h])=>{ const a=p.lv(g[4]+(g[5]-g[4])*x[2]), b=o.lv(h[4]+(h[5]-h[4])*x[3]);
    if(!a||!b||(a.as&&b.as)){ C.add('MEP x MEP pipe crossing',clxNm(p),clxNm(o),x[0],x[1],'Level missing','?',clxReq(ws?'wsV':'xV','≥ 0.30 m'),(a&&b?'Both are pressure pipes with ground level only; ':'A level is missing at the crossing; ')+'confirm both depths at this point.'); return; }
    const as=a.as||b.as?' (pressure pipe crown 1.0 m below ground, assumed)':'';
    if(ws){ const w=W===p?a:b, s=W===p?b:a, c=w.bot-s.top; if(c>=CLX.R.wsV[0])return;
     C.add('MEP x MEP water over sewer',clxNm(W),clxNm(S),x[0],x[1],c<0?(w.top<s.bot?'Water under sewer':'Hard clash'):'Clearance',clxF2(c)+' m (water bottom above sewer top)',clxReq('wsV','water ≥ 0.30 m above'),'Lay the water pipe above the '+clxNet[S.k][0].toLowerCase()+' pipe with ≥ 0.30 m clear for 1.5 m each side, or sleeve the water pipe across.'+as); return; }
    const up=a.bot>=b.bot?a:b, lo=up===a?b:a, c=up.bot-lo.top; if(c>=CLX.R.xV[0])return; const ua=up===a?clxNm(p):clxNm(o);
    C.add('MEP x MEP pipe crossing',clxNm(p),clxNm(o),x[0],x[1],c<0?'Hard clash':'Clearance',clxF2(c)+' m',clxReq('xV','≥ 0.30 m'),(c<0?'Pipes overlap: ':'Too close: ')+'raise '+ua+' or lower the other by '+clxF2(CLX.R.xV[0]-c)+' m, or encase the crossing in concrete.'+as); });
   /* water parallel to sewer or storm: horizontal separation away from the crossings */
   if(ws){ let m=null; W.segs.forEach(g=>S.segs.forEach(h=>{ if(clxX(g,h))return; const n=clxNear(g,h); if(n[0]<CLX.R.wsH[0]&&!X.some(([x])=>Math.hypot(x[0]-n[1],x[1]-n[2])<CLX.R.wsH[0]*2)&&(!m||n[0]<m[0]))m=n; }));
    if(m)C.add('MEP x MEP water near sewer',clxNm(W),clxNm(S),m[1],m[2],'Separation',clxF2(m[0])+' m apart',clxReq('wsH','≥ 1.50 m horizontal'),'Keep the water pipe ≥ 1.5 m from the '+clxNet[S.k][0].toLowerCase()+' pipe, or lay it on a ledge ≥ 0.30 m above the sewer crown.'); } } }],
 ['MEP x architecture and structure: footprints',C=>{ C.F.forEach(r=>{ const s=r.s, st=s[11]==='tank'||s[11]==='pit'; C.P.forEach(p=>{ if(p.bb[0]>s[4]+8||p.bb[2]<s[2]-8||p.bb[1]>s[5]+8||p.bb[3]<s[3]-8)return;
   let L=0, at=null, near=null; p.segs.forEach(g=>{ const c=r.clip(g); if(c){ L+=(c[1]-c[0])*(g[5]-g[4]); if(!at){ const m=(c[0]+c[1])/2; at=[g[0]+(g[2]-g[0])*m,g[1]+(g[3]-g[1])*m,g[4]+(g[5]-g[4])*m]; } } });
   const disc=st?'MEP x structure':'MEP x architecture', conn=r.inside(...p.a)||r.inside(...p.b);
   if(L>=.05){ C.add(disc+' pipe under '+(st?'tank':'building'),clxNm(p),s[0],at[0],at[1],conn?'Connection to check':'Encroachment',clxF2(L)+' m under',clxReq('under','no pipe under the footing'),conn?'The pipe ends inside the footprint: confirm it is the planned connection, with a flexible joint at the wall.':'Reroute around the footprint, outside the 45° bearing plane of the footing, or sleeve it and design the footing over it.'); return; }
   if(conn)return;
   /* 45° bearing plane: a trench next to a footing must not go below a line 45° down from the footing edge */
   p.segs.forEach(g=>{ const n=r.dist((g[0]+g[2])/2,(g[1]+g[3])/2); const k=[0,.25,.5,.75,1].map(t=>{ const x=g[0]+(g[2]-g[0])*t, z=g[1]+(g[3]-g[1])*t; return [r.dist(x,z),x,z,g[4]+(g[5]-g[4])*t]; }).sort((a,b)=>a[0]-b[0])[0];
    if(n>12&&k[0]>12)return; const l=p.lv(k[3]), gl=p.gl(k[3]); if(!l||gl==null)return; const fb=gl+(st?s[6]:-CLX.FOOT_B), dep=fb-l.bot;
    if(dep>0&&k[0]<dep&&(!near||k[0]-dep<near[0]-near[4]))near=[k[0],k[1],k[2],fb,dep]; });
   if(near)C.add(disc+' trench near footing',clxNm(p),s[0],near[1],near[2],'Bearing plane',clxF2(near[0])+' m from the footing, '+clxF2(near[4])+' m below it',clxReq('foot','≥ '+clxF2(near[4])+' m away (45°)'),'Move the pipe ≥ '+clxF2(near[4])+' m from the '+(st?'tank wall':'footing')+', or lift it above the footing level'+(st?'':' (footing underside taken 1.5 m below ground, assumed)')+'.'); }); }); }],
 ['MEP x structure: culverts and channels',C=>{ const CV={}; (MSITE.culv||[]).forEach(c=>{ CV[c.id]=c; });
  C.CU.forEach(r=>{ const s=r.s, c=CV[String(s[0]).split(' (')[0]], inv=c&&c.us!=null?(c.ds!=null?(c.us+c.ds)/2:c.us):null; C.P.forEach(p=>{ if(p.bb[0]>s[4]||p.bb[2]<s[2]||p.bb[1]>s[5]||p.bb[3]<s[3])return; let at=null;
   p.segs.forEach(g=>{ const k=r.clip(g); if(k&&!at){ const m=(k[0]+k[1])/2; at=[g[0]+(g[2]-g[0])*m,g[1]+(g[3]-g[1])*m,g[4]+(g[5]-g[4])*m]; } }); if(!at)return;
   const conn=r.inside(...p.a)||r.inside(...p.b), l=p.lv(at[2]), gap=inv!=null&&l?inv-l.top:null; if(!conn&&gap!=null&&gap>=CLX.R.culv[0])return;
   C.add('MEP x structure pipe vs culvert',clxNm(p),s[0],at[0],at[1],conn?'Connection to check':gap==null?'Level missing':gap<0?'Hard clash':'Clearance',gap==null?'level not known':clxF2(gap)+' m below the culvert invert',clxReq('culv','≥ 0.30 m below the culvert invert'),conn?'The pipe ends at the culvert: confirm it is the outfall connection and its invert.':'Pass the pipe ≥ 0.30 m under the culvert invert or move the crossing.'); }); });
  const CH=(MSITE.nets&&MSITE.nets.chan)||[]; ((MSITE.lay&&MSITE.lay.chan)||[]).forEach(row=>{ for(const p of C.P){ let hit=null; for(let s=row[1];s<row[1]+row[2]&&!hit;s++){ const h=[CH[s*4],CH[s*4+1],CH[s*4+2],CH[s*4+3]]; if(Math.max(h[0],h[2])<p.bb[0]||Math.min(h[0],h[2])>p.bb[2]||Math.max(h[1],h[3])<p.bb[1]||Math.min(h[1],h[3])>p.bb[3])continue; for(const g of p.segs){ const X=clxX(g,h); if(X){ hit=X; break; } } }
   if(hit)C.add('MEP x structure pipe vs channel',clxNm(p),row[0],hit[0],hit[1],'Crossing to check','channel level not in the model',clxReq('culv','pipe crown ≥ 0.30 m below the channel invert'),'Check the channel invert here; lower the pipe or protect it with a concrete surround under the channel.'); } }); }],
 ['MEP x architecture: manholes near buildings',C=>{ const BL=C.F.filter(r=>r.s[11]==='bldg'); ['sew','storm'].forEach(k=>{ const D=NETS[k]; if(!D)return; D.nodes.forEach(o=>{ if(o[4]==null)return; BL.forEach(r=>{ const d=r.dist(o[1],o[2]); if(d>=CLX.R.mh[0])return;
  C.add('MEP x architecture manhole near building',clxNet[k][0]+' '+o[0],r.s[0],o[1],o[2],d===0?'Inside footprint':'Too close',clxF2(d)+' m',clxReq('mh','≥ 1.00 m'),'Move the manhole ≥ 1 m from the building face, or check the footing and the excavation next to it.'); }); }); }); }],
 ['Network data review',C=>{ const seen={};
  C.P.forEach(p=>{ const q=p.q, nm=clxNm(p), at=p.segs[0], x=(at[0]+at[2])/2, z=(at[1]+at[3])/2, grav=!p.pr;
   if(grav&&(!clxOk(q[4])||!clxOk(q[5]))){ C.add('Data issue',nm,q[1]+' to '+q[2],x,z,q[4]===0||q[5]===0?'Invert not credible':'Invert missing',q[4]+' / '+q[5],'both inverts on the real datum','Read the invert from the profile sheet and correct the network data.'); return; }
   if(!grav)return; const S=(q[4]-q[5])/(q[6]||p.run||1), D=p.dia||.2, sw=p.k==='sew';
   if(S<-.0005)C.add('Data issue',nm,q[1]+' to '+q[2],x,z,'Backfall',(S*100).toFixed(2)+' %','falls from '+q[1]+' to '+q[2],'Check the inverts or the flow direction; regrade the pipe.');
   else { const sm=sw?(D<=.065?.02:D<=.15?.01:.005):null, V=(1/CLX.n)*Math.pow(D/4,2/3)*Math.sqrt(Math.max(S,0));
    if(sw&&S<sm)C.add('Data issue',nm,q[1]+' to '+q[2],x,z,'Slope under minimum',(S*100).toFixed(2)+' %',clxReq('slope','≥ '+(sm*100).toFixed(1)+' % for D '+Math.round(D*1000)+' mm'),'Steepen the pipe to the minimum slope or confirm the design flow keeps it clean.');
    else if(V<CLX.R.vel[0])C.add('Data issue',nm,q[1]+' to '+q[2],x,z,'Velocity under minimum',clxF2(V)+' m/s full at '+(S*100).toFixed(2)+' %',clxReq('vel','≥ 0.60 m/s'),'Increase the slope or reduce the diameter to keep a self-cleansing velocity.'); }
   [[p.na,q[4],p.a],[p.nb,q[5],p.b]].forEach(([n,il,pt])=>{ if(!n||!clxOk(n[3]))return; const cv=n[3]-(il+D); if(cv<CLX.R.cover[0]&&!seen[p.k+n[0]+'c']){ seen[p.k+n[0]+'c']=1;
    C.add('Data issue',clxNet[p.k][0]+' '+n[0],q[0],pt[0],pt[1],cv<0?'Pipe above ground':'Cover under minimum',clxF2(cv)+' m',clxReq('cover','≥ 0.60 m'),'Lower the pipe, or protect it (concrete surround) where the cover cannot be met.'); } }); });
  /* diameter decreasing downstream, manhole depth, missing levels at manholes */
  Object.keys(clxNet).filter(clxSan).forEach(k=>{ const D=NETS[k]; if(!D)return; const out={}, inn={}; D.pipes.forEach(q=>{ (out[q[1]]=out[q[1]]||[]).push(q); (inn[q[2]]=inn[q[2]]||[]).push(q); });
   D.nodes.forEach(o=>{ const dm=q=>q[3]||q[9]||0, i=inn[o[0]]||[], u=out[o[0]]||[]; const di=Math.max(0,...i.map(dm)), du=u.length?Math.min(...u.map(dm)):0;
    if(i.length&&u.length&&du<di)C.add('Data issue',clxNet[k][0]+' '+o[0],u.map(q=>q[0]).join(' '),o[1],o[2],'Diameter decreases downstream',di+' to '+du+' mm',clxReq('dn','downstream D ≥ upstream D'),'Use at least D '+di+' mm downstream, or confirm the change.');
    if(!clxOk(o[3])||!clxOk(o[4])){ if(i.length+u.length)C.add('Data issue',clxNet[k][0]+' '+o[0],'',o[1],o[2],'Manhole level missing','G.L '+o[3]+' / I.L '+o[4],'G.L and I.L on the real datum','Read the levels from the profile sheet.'); return; }
    const dp=o[3]-o[4]; if(dp>CLX.R.mhDeep[0])C.add('Data issue',clxNet[k][0]+' '+o[0],'',o[1],o[2],'Deep manhole',clxF2(dp)+' m deep',clxReq('mhDeep','≤ 5.0 m, or a larger chamber'),'Check the chamber size (≥ 1.5 m common practice when this deep), access and a drop connection.'); }); });
  ['water','fireb','fireh'].forEach(k=>{ const D=NETS[k]; if(!D||!D.pipes.length)return; const q=D.pipes[0], v=q[7];
   C.add('Data issue',clxNet[k][0]+' network',D.pipes.length+' pipes',v[0],v[1],'Depth not in the model','ground level only',k==='water'?'crown depth needed for SBC 701 §603.2':clxReq('fire','cover ≥ 0.76 m'),'Add the pipe depths (or a typical cover) to check cover and crossings; crossings now assume the crown 1.0 m below ground.'); }); }]];
function clxRun(){ const R=[], add=(item,a,b,x,z,type,meas,req,fix)=>R.push([R.length+1,item,a,b,+(+x).toFixed(2),+(+z).toFixed(2),clxPlan(x,z),type,meas,req,fix]);
 const C={add,P:clxPipes(),F:SPS.filter(s=>(s[11]==='bldg'||s[11]==='tank'||s[11]==='pit'||s[11]==='equip'||s[11]==='pad')&&!/shade/i.test(s[0])).map(clxRect),CU:SPS.filter(s=>s[11]==='culv').map(clxRect)};
 CLX.CHECKS.forEach(([n,f])=>{ try{ f(C); }catch(e){ console.warn('clash check '+n,e); } }); return R; }
const CLXH=[['No.','م'],['Item type','نوع العنصر'],['Code A','كود أ'],['Code B','كود ب'],['x (m)','x (م)'],['y (m)','y (م)'],['Plan code','كود البلان'],['Clash or issue type','نوع التعارض أو الملاحظة'],['Measured','المقاس'],['Required (clause)','المطلوب (البند)'],['Suggested fix','الحل المقترح']];
const clxTitle=()=>'PRELIMINARY DETECTION · '+revLbl(SRV.cur)+' · roads and utilities drawings not included yet';
function clxFrame(r){ try{ if(!SP.on){ SP.master=true; spShow(true); } tw=null; const gy=G?G.GY:0, x=r[4]+SPOFF.x, z=r[5]+SPOFF.z; /* site frame to scene */
 if(!CLX.mk){ CLX.mk=new T.Mesh(new T.SphereGeometry(1.2,16,12),new T.MeshBasicMaterial({color:0xff1744,transparent:true,opacity:.8,depthTest:false})); CLX.mk.renderOrder=9; scene.add(CLX.mk); }
 CLX.mk.position.set(x,gy-1,z); CLX.mk.visible=true; controls.target.set(x,gy-1,z); camera.position.set(x+18,gy+14,z-18); controls.update(); xSt(b2('Item ','بند ')+r[0]+': '+r[7]+' · '+r[2]+' / '+r[3]); }catch(e){ console.warn('clash frame',e); } }
function clxBox(){ const box=el('details',{class:'clx',style:'margin:8px 0'}), sum=el('summary',{style:'cursor:pointer;font-weight:600',text:b2('Clash report (preliminary)','تقرير التعارضات (مبدئي)')}), body=el('div'); box.append(sum,body);
 const draw=()=>{ const t0=performance.now(); CLX.rows=CLX.rows||clxRun(); const R=CLX.rows, by={}; R.forEach(r=>{ const k=r[1]+' · '+r[7]; by[k]=(by[k]||0)+1; });
  const sel=el('select',{onchange:()=>fill()},el('option',{value:'',text:b2('All','الكل')+' ('+R.length+')'}),...Object.keys(by).sort().map(k=>el('option',{value:k,text:k+' ('+by[k]+')'}))), hold=el('div');
  const fill=()=>hold.replaceChildren(rvTable(CLXH,R.filter(r=>!sel.value||r[1]+' · '+r[7]===sel.value),r=>clxFrame(r)));
  sum.textContent=b2('Clash report (preliminary)','تقرير التعارضات (مبدئي)')+' · '+revLbl(SRV.cur)+'  '+R.length;
  body.replaceChildren(el('div',{class:'clxpre',style:'font-weight:700;color:#ff9100;margin:4px 0',text:b2(clxTitle(),'كشف مبدئي · '+revLbl(SRV.cur)+' · لوح الطرق واليوتيليتي لسه ما دخلتش')}),
   el('div',{class:'small',text:b2('Saudi Building Code clauses where SBC gives a value (SBC 701 plumbing, SBC 801 fire to NFPA 24); otherwise the common-practice value is named. Water and fire pipes have no depth in the model: their crown is taken 1.0 m below ground. Plan code: 100 m squares from the site corner, letters along x, numbers along y. Click a row to see it in 3D. ','بنود الكود السعودي لما يكون فيه قيمة (SBC 701 سباكة، SBC 801 حريق لـ NFPA 24)؛ غير كده القيمة المعتادة مكتوبة. مواسير المياه والحريق مالهاش عمق في الموديل: الراس متاخد 1.0 م تحت الأرض. كود البلان: مربعات 100 م من ركن الموقع، حروف على x وأرقام على y. دوس على سطر يوريك مكانه 3D. ')+Math.round(performance.now()-t0)+' ms'}),
   el('div',{style:'display:flex;gap:6px;align-items:center;margin:4px 0;flex-wrap:wrap'},sel,el('button',{text:'CSV',onclick:()=>out('site_clash_report_'+revLbl(SRV.cur).replace(' ','')+'.csv',clxCsv(R))}),el('button',{text:b2('Rerun','إعادة الفحص'),onclick:()=>CLX.redraw()})),hold); fill(); };
 box.addEventListener('toggle',()=>{ if(box.open&&!CLX.rows)draw(); }); CLX.redraw=()=>{ CLX.rows=null; if(CLX.mk)CLX.mk.visible=false; body.replaceChildren(); sum.textContent=b2('Clash report (preliminary)','تقرير التعارضات (مبدئي)'); if(box.open)draw(); }; return box; }
const clxCsv=R=>{ const s=srvCsv(CLXH,R); return '﻿'+clxTitle()+'\r\n'+s.slice(1); };
(function(){ if(typeof pSite==='undefined'||!pSite||typeof NETS==='undefined'||typeof SPS==='undefined')return;
 const b=clxBox(), d=pSite.querySelector('.rvdiff'); d?d.after(b):(rvRow?rvRow.after(b):pSite.appendChild(b));
 SRV.hooks.push(()=>CLX.redraw&&CLX.redraw());
 try{ XDESC.ms_clash=['Site clash report (preliminary): MEP between networks, MEP against buildings, tanks, culverts and channels, and network data review, with SBC clauses','تقرير تعارضات الموقع (مبدئي): الشبكات مع بعض، ومع المباني والخزانات والعبارات والقنوات، ومراجعة بيانات الشبكات، ببنود الكود السعودي'];
  XCMD('ms_clash','clash','Site clash report','تقرير تعارضات الموقع',()=>{ try{ xpane('site')(); }catch(e){} b.open=true; b.scrollIntoView({block:'nearest'}); }); }catch(e){}
})();
