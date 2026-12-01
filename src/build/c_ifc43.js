/* ===== IFC 4.3 (IFC4X3_ADD2) export of the site networks (2026-11-30) =====
   Pipes -> IfcPipeSegment (.RIGIDSEGMENT.) as IfcSweptDiskSolid along the pipe polyline, centre line = invert + D/2,
   linear between the two inverts. Manholes (node names MH*) -> IfcDistributionChamberElement (.MANHOLE.), a cylinder from
   invert to ground level; diameter 1.2 m ASSUMED (written in ObjectType). One IfcDistributionSystem per network.
   Not included: IfcAlignment, earthworks, fittings, building connections, water junctions. Coordinates are the project's local grid. */
const IFC43SYS={sew:['Sewer','SEWAGE'],storm:['Storm water','STORMWATER'],water:['Water supply','WATERSUPPLY'],fireb:['Fire water (buildings)','FIREPROTECTION'],fireh:['Fire water (zone B)','FIREPROTECTION']};
function ifc43(){ if(typeof NETS==='undefined')throw new Error(b2('No site networks in this project','مفيش شبكات موقع في المشروع ده')); const PJ=(typeof DATA!=='undefined'&&DATA&&DATA.proj)||{}, now=new Date(), o=[]; let id=0; const E=s=>{ o.push('#'+(++id)+'='+s+';'); return id; }, q=ifcS, f=x=>{ const s=(+x).toFixed(4); return s.indexOf('.')<0?s+'.':s; }, G=k=>q(ifcGid('n43:'+k));
 const P3=(x,y,z)=>E('IFCCARTESIANPOINT(('+f(x)+','+f(y)+','+f(z)+'))'), dz=E('IFCDIRECTION((0.,0.,1.))'), dx=E('IFCDIRECTION((1.,0.,0.))'), o0=P3(0,0,0), ax0=E('IFCAXIS2PLACEMENT3D(#'+o0+',#'+dz+',#'+dx+')');
 const us=[E('IFCSIUNIT(*,.LENGTHUNIT.,$,.METRE.)'),E('IFCSIUNIT(*,.AREAUNIT.,$,.SQUARE_METRE.)'),E('IFCSIUNIT(*,.VOLUMEUNIT.,$,.CUBIC_METRE.)'),E('IFCSIUNIT(*,.PLANEANGLEUNIT.,$,.RADIAN.)')], ua=E('IFCUNITASSIGNMENT((#'+us.join(',#')+'))');
 const ctx=E('IFCGEOMETRICREPRESENTATIONCONTEXT($,'+q('Model')+',3,1.E-05,#'+ax0+',$)'), prj=E('IFCPROJECT('+G('project')+',$,'+q(PJ.name||'Project')+',$,$,$,$,(#'+ctx+'),#'+ua+')');
 const plS=E('IFCLOCALPLACEMENT($,#'+ax0+')'), site=E('IFCSITE('+G('site')+',$,'+q('Site')+',$,$,#'+plS+',$,$,.ELEMENT.,$,$,'+f(NETS.datum||0)+',$,$)');
 E('IFCRELAGGREGATES('+G('rel:project-site')+',$,$,$,#'+prj+',(#'+site+'))');
 const all=[], pv=(n,v,t)=>E('IFCPROPERTYSINGLEVALUE('+q(n)+',$,'+(t==='r'?'IFCLENGTHMEASURE('+f(v)+')':t==='n'?'IFCREAL('+f(v)+')':'IFCLABEL('+q(v)+')')+',$)'), pset=(k,el,props)=>{ const ps=E('IFCPROPERTYSET('+G('ps:'+k)+',$,'+q('TOX_Network')+',$,(#'+props.filter(Boolean).join(',#')+'))'); E('IFCRELDEFINESBYPROPERTIES('+G('rdp:'+k)+',$,$,$,(#'+el+'),#'+ps+')'); };
 const shape=(item,typ)=>E('IFCPRODUCTDEFINITIONSHAPE($,$,(#'+E('IFCSHAPEREPRESENTATION(#'+ctx+','+q('Body')+','+q(typ)+',(#'+item+'))')+'))');
 const stats={};
 Object.keys(IFC43SYS).forEach(k=>{ const N=NETS[k]; if(!N||!N.pipes)return; const nodes={}; (N.nodes||[]).forEach(n=>nodes[n[0]]=n); const mem=[]; let np=0, nm=0;
  N.pipes.forEach(p=>{ const [pid,a,b,dia,iu,id2,len,xy,,dIn,,mat]=p, D=(+dia||+dIn||0)/1000; if(!(D>0)||!xy||xy.length<4||!isFinite(+iu)||!isFinite(+id2))return; const pts=[]; let L=0; const seg=[0]; for(let i=2;i<xy.length;i+=2){ L+=Math.hypot(xy[i]-xy[i-2],xy[i+1]-xy[i-1]); seg.push(L); }
   for(let i=0,j=0;i<xy.length;i+=2,j++){ const t=L?seg[j]/L:0; pts.push(P3(xy[i],xy[i+1],+iu+(+id2-+iu)*t+D/2)); }
   const sw=E('IFCSWEPTDISKSOLID(#'+E('IFCPOLYLINE((#'+pts.join(',#')+'))')+','+f(D/2)+',$,$,$)'), key=k+':p:'+pid+':'+a+'>'+b;
   const el=E('IFCPIPESEGMENT('+G(key)+',$,'+q(pid)+','+q(a+' > '+b)+','+q('DN'+Math.round(D*1000)+(mat?' '+mat:''))+',#'+plS+',#'+shape(sw,'AdvancedSweptSolid')+','+q(pid)+',.RIGIDSEGMENT.)');
   pset(key,el,[pv('NominalDiameter',D,'r'),pv('InvertUp',+iu,'r'),pv('InvertDown',+id2,'r'),pv('Length',+len||L,'r'),pv('Slope',L?((+iu-+id2)/L):0,'n'),mat?pv('Material',mat,'l'):0,pv('Source',(NETS.src||{})[k]||'','l')]); mem.push(el); np++; });
  (N.nodes||[]).forEach(n=>{ const [nn,x,y,gl,il]=n; if(!/^MH/i.test(nn)||!isFinite(+gl)||!isFinite(+il)||!(+gl>+il))return; const key=k+':n:'+nn;
   const prof=E('IFCCIRCLEPROFILEDEF(.AREA.,$,#'+E('IFCAXIS2PLACEMENT2D(#'+E('IFCCARTESIANPOINT((0.,0.))')+',$)')+',0.6)'), pos=E('IFCAXIS2PLACEMENT3D(#'+P3(x,y,+il)+',#'+dz+',#'+dx+')'), ex=E('IFCEXTRUDEDAREASOLID(#'+prof+',#'+pos+',#'+dz+','+f(+gl-+il)+')');
   const el=E('IFCDISTRIBUTIONCHAMBERELEMENT('+G(key)+',$,'+q(nn)+',$,'+q('Manhole, diameter 1.2 m assumed')+',#'+plS+',#'+shape(ex,'SweptSolid')+','+q(nn)+',.MANHOLE.)');
   pset(key,el,[pv('GroundLevel',+gl,'r'),pv('InvertLevel',+il,'r'),pv('Depth',+gl-+il,'r')]); mem.push(el); nm++; });
  if(!mem.length)return; const sy=E('IFCDISTRIBUTIONSYSTEM('+G('sys:'+k)+',$,'+q(IFC43SYS[k][0])+',$,$,$,.'+IFC43SYS[k][1]+'.)');
  E('IFCRELASSIGNSTOGROUP('+G('grp:'+k)+',$,$,$,(#'+mem.join(',#')+'),$,#'+sy+')'); E('IFCRELSERVICESBUILDINGS('+G('svc:'+k)+',$,$,$,#'+sy+',(#'+site+'))'); all.push(...mem); stats[k]={pipes:np,manholes:nm}; });
 if(!all.length)throw new Error(b2('No pipes with diameter and inverts to export','مفيش مواسير بقطر ومناسيب للتصدير'));
 E('IFCRELCONTAINEDINSPATIALSTRUCTURE('+G('rel:contained')+',$,$,$,(#'+all.join(',#')+'),#'+site+')');
 const nm2=ifcFile('NET43');
 return {stats,text:"ISO-10303-21;\nHEADER;\nFILE_DESCRIPTION(('ViewDefinition [ReferenceView]'),'2;1');\nFILE_NAME("+q(nm2)+","+q(now.toISOString().slice(0,19))+",("+q(PJ.author||'')+"),("+q(PJ.org||PJ.client||'')+"),'T.O X','T.O X 3.1','');\nFILE_SCHEMA(('IFC4X3_ADD2'));\nENDSEC;\nDATA;\n"+o.join('\n')+'\nENDSEC;\nEND-ISO-10303-21;\n'}; }
function ifc43Out(){ const r=ifc43(); out(ifcFile('NET43'),r.text); xSt('IFC 4.3: '+Object.keys(r.stats).map(k=>k+' '+r.stats[k].pipes+'/'+r.stats[k].manholes).join(', ')); return r.stats; }
XCMD('bim_ifc43','ifc','IFC 4.3 site networks (pipes, manholes)','IFC 4.3 لشبكات الموقع (مواسير، مطابق)',()=>ifc43Out());
{ const T=BP_TABS.find(t=>t[0]==='xch'); if(T){ const f=T[3]; T[3]=b=>{ f(b); b.insertBefore(el('div',{},el('button',{text:b2('IFC 4.3 site networks','IFC 4.3 لشبكات الموقع'),style:'margin:3px',onclick:()=>bpCmd('bim_ifc43')})),b.children[2]||null); }; } }
