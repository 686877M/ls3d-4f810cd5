/* ====== Tanks in 3D detail (REV 01 drawings only): raft, walls, dividing wall, roof slab and water level for the potable & fire tank,
   the irrigation tank and the sewage storage tank. Replaces the plain box of each tank while the detail is on.
   Plan sizes and positions: 08_Review/tanks_revB.json (site frame, metres; from the tank sheets and the base map).
   Levels are from each tank's own zero (ground at the tank), drawn from the flat site ground. Only the sewage sheet gives an absolute zero (G.L +1164.71).
   Not drawn, no plan position in the sheets read: sumps, pipes, pumps, valves, ladders, openings. Fuel tank: position assumed, stays a box.
   Called from spBuild() and spApply() in c_site3d.js. Load after c_site3d.js. ====== */
const TK3={on:true,roof:true,water:true};
/* rect = [x0,z0,x1,z1]. part = [kind, rect, bottom, top, en, ar, inner rect (walls only), divider z0,z1 (walls only)] */
const TANKS3D=[
 {hide:'Potable & firefighting water tank', en:'Potable & firefighting water tank 2500 m3', ar:'خزان المياه والحريق 2500 م³',
  src:['Tank sheet and tank calculation REV 01. Wall lines are the base map (400 mm); the sheet and the calculation say 500 mm. Levels from tank zero (ground); no absolute level on the sheet.','لوحة الخزان وحسابات الخزان REV 01. خطوط الحوائط من الخريطة (400 مم)؛ اللوحة والحسابات بتقول 500 مم. المناسيب من صفر الخزان (الأرض)؛ مفيش منسوب مطلق على اللوحة.'],
  parts:[
   ['raft',[-6,47.12,27.8,73.32],-5.1,-4.5,'Tank raft: top -4.50, 600 mm, T16@125, add top T16@250','لبشة الخزان: السطح -4.50، 600 مم، T16@125 وإضافي علوي T16@250'],
   ['wall',[-6,47.12,27.8,73.32],-4.5,-.5,'Tank walls, 2 cells 33.0 x 12.5 m clear','حوائط الخزان، خليتين 33.0 × 12.5 م صافي',[-5.6,47.52,27.4,72.92],60.02,60.42],
   ['water',[-5.6,47.52,27.4,60.02],-4.5,-1.5,'Cell 1: water level -1.50, depth 3.00 m. Two cells hold 2475 m3 (2500 stated). Pipe inverts -0.95 / -1.25 / -1.40 / -1.45 / -1.70','خلية 1: منسوب المياه -1.50، العمق 3.00 م. الخليتين 2475 م³ (المذكور 2500). مناسيب المواسير -0.95 / -1.25 / -1.40 / -1.45 / -1.70'],
   ['water',[-5.6,60.42,27.4,72.92],-4.5,-1.5,'Cell 2: water level -1.50, depth 3.00 m','خلية 2: منسوب المياه -1.50، العمق 3.00 م'],
   ['roof',[-6,47.12,27.8,73.32],-.5,-.15,'Tank roof: -0.15 (taken as top of slab), 350 mm, T16@150, add top T16@300','سقف الخزان: -0.15 (معتبر سطح البلاطة)، 350 مم، T16@150 وإضافي علوي T16@300'],
   ['raft',[-14.39,47.12,-6,71.42],-6.4,-5.8,'Pump room raft: top -5.80, 600 mm, T16@125, add bottom T16@250','لبشة غرفة الطلمبات: السطح -5.80، 600 مم، T16@125 وإضافي سفلي T16@250'],
   ['wall',[-14.39,47.12,-6,71.42],-5.8,-.1,'Pump room walls, 8.0 x 23.6 m clear. Fire pumps, jockey pump and valves are on the sheet; not placed in 3D','حوائط غرفة الطلمبات، 8.0 × 23.6 م صافي. طلمبات الحريق والجوكي والمحابس على اللوحة؛ مش متسقطة 3D',[-14,47.47,-6,71.07]],
   ['roof',[-14.39,47.12,-6,71.42],-.1,.3,'Pump room roof: +0.30 (taken as top of slab), 400 mm, T20@150, add top T20@300','سقف غرفة الطلمبات: +0.30 (معتبر سطح البلاطة)، 400 مم، T20@150 وإضافي علوي T20@300']]},
 {en:'Irrigation water tank', ar:'خزان مياه الري',
  src:['Irrigation tank sheet and tank calculation REV 01. Zero = road level (sheet note); no absolute level. Roof levels -0.15 / +0.30 are on the sheet: tank taken as -0.15 and chamber as +0.30, as on the potable tank. Volume at W.L is 502 m3; the sheet title says 400.','لوحة خزان الري وحسابات الخزان REV 01. الصفر = منسوب الطريق (ملاحظة اللوحة)؛ مفيش منسوب مطلق. مناسيب السقف -0.15 / +0.30 على اللوحة: الخزان معتبر -0.15 والغرفة +0.30 زي خزان الشرب. الحجم عند منسوب المياه 502 م³ وعنوان اللوحة 400.'],
  parts:[
   ['raft',[4.36,17.91,22.16,28.71],-5,-4.5,'Tank raft: top -4.50, 500 mm, T16@125','لبشة الخزان: السطح -4.50، 500 مم، T16@125'],
   ['wall',[4.36,17.91,22.16,28.71],-4.5,-.45,'Tank walls 400 mm, 17.0 x 10.0 m clear','حوائط الخزان 400 مم، 17.0 × 10.0 م صافي',[4.76,18.31,21.76,28.31]],
   ['water',[4.76,18.31,21.76,28.31],-4.5,-1.55,'Water level -1.55, depth 2.95 m. Pipe inverts -1.25 / -1.45 / -1.70','منسوب المياه -1.55، العمق 2.95 م. مناسيب المواسير -1.25 / -1.45 / -1.70'],
   ['roof',[4.36,17.91,22.16,28.71],-.45,-.15,'Tank roof: 300 mm, T12@125','سقف الخزان: 300 مم، T12@125'],
   ['raft',[-1.04,17.91,4.36,26.22],-6.3,-5.8,'Chamber raft: top -5.80, 500 mm, T16@150','لبشة الغرفة: السطح -5.80، 500 مم، T16@150'],
   ['wall',[-1.04,17.91,4.36,26.22],-5.8,0,'Chamber walls 400 mm, 5.0 x 7.5 m clear. Irrigation pumps and valves are on the sheet; not placed in 3D','حوائط الغرفة 400 مم، 5.0 × 7.5 م صافي. طلمبات الري والمحابس على اللوحة؛ مش متسقطة 3D',[-.64,18.31,4.36,25.82]],
   ['roof',[-1.04,17.91,4.36,26.22],0,.3,'Chamber roof: 300 mm, T12@125','سقف الغرفة: 300 مم، T12@125']]},
 {hide:'UG sewage storage tank', en:'UG sewage storage tank 1000 m3', ar:'خزان الصرف الأرضي 1000 م³',
  src:['Sewage tank sheets; thicknesses (raft 600, cover slab 350, walls 500 mm) are from the tank calculation REV 01, which was made for 5.50 m of water, while the sheet gives 4.85 to 4.90 m. Wall lines are the base map (500 mm); the sheet outline shows about 300 mm outer walls: not settled. Zero = G.L +1164.71. End pits stay as boxes (top assumed).','لوح خزان الصرف؛ السماكات (لبشة 600، بلاطة غطاء 350، حوائط 500 مم) من حسابات الخزان REV 01 المعمولة على مياه 5.50 م، واللوحة 4.85 إلى 4.90 م. خطوط الحوائط من الخريطة (500 مم)؛ مسقط اللوحة فيه حوائط خارجية حوالي 300 مم: لسه مش محسوم. الصفر = G.L +1164.71. غرف الأطراف فاضلة صناديق (السطح مفترض).'],
  parts:[
   ['raft',[7.76,-17.33,25.76,-3.83],-6.7,-6.1,'Raft: floor (B.L) -6.10 on the sheet, with +1158.56 beside it (= -6.15: the sheet differs by 5 cm). Drawn at -6.10. 600 mm (calculation REV 01)','اللبشة: القاع -6.10 على اللوحة وجنبه +1158.56 (= -6.15: اللوحة فيها فرق 5 سم). مرسوم على -6.10. 600 مم (حسابات REV 01)'],
   ['wall',[7.76,-17.33,25.76,-3.83],-6.1,-.05,'Walls 500 mm, 2 cells 17.0 x 6.0 m clear','حوائط 500 مم، خليتين 17.0 × 6.0 م صافي',[8.26,-16.82,25.27,-4.33],-10.83,-10.33],
   ['water',[8.26,-16.82,25.27,-10.83],-6.1,-1.25,'Cell A: W.L -1.25 = +1163.46, depth 4.85 m by the relative levels (4.90 by the absolute ones); inlet I.L -1.35 = +1163.36. Two cells hold 999.6 m3 at 4.90 m','خلية A: منسوب المياه -1.25 = +1163.46، العمق 4.85 م بالمناسيب النسبية (4.90 بالمطلقة)؛ مدخل -1.35 = +1163.36. الخليتين 999.6 م³ عند 4.90 م'],
   ['water',[8.26,-10.33,25.27,-4.33],-6.1,-1.25,'Cell B: W.L -1.25 = +1163.46, depth 4.85 m by the relative levels (4.90 by the absolute ones)','خلية B: منسوب المياه -1.25 = +1163.46، العمق 4.85 م بالمناسيب النسبية (4.90 بالمطلقة)'],
   ['roof',[7.76,-17.33,25.76,-3.83],-.05,.3,'Cover slab: top +0.30 = +1165.01, 350 mm (calculation REV 01)','بلاطة الغطاء: السطح +0.30 = +1165.01، 350 مم (حسابات REV 01)']]}];
const tkM=[];
const tkGate=()=>typeof MSITE!=='undefined'&&MSITE.rev&&MSITE.rev.rev==='B';
/* wall strips between an outer and an inner rect, plus an optional dividing wall (z from dz0 to dz1) */
function tkWalls(o,i,dz0,dz1){ const r=[[o[0],o[1],o[2],i[1]],[o[0],i[3],o[2],o[3]],[o[0],i[1],i[0],i[3]],[i[2],i[1],o[2],i[3]]].filter(b=>b[2]-b[0]>.01&&b[3]-b[1]>.01); if(dz0!=null)r.push([i[0],dz0,i[2],dz1]); return r; }
function tkBuild(GY){ tkM.length=0; if(!tkGate())return; const g=new T.Group(); g.userData.sp='tanks';
 const MT={raft:new T.MeshStandardMaterial({color:0x78909c,roughness:.9}),wall:new T.MeshStandardMaterial({color:0xb0bec5,roughness:.85}),roof:new T.MeshStandardMaterial({color:0xcfd8dc,roughness:.85,transparent:true,opacity:.35,depthWrite:false}),water:new T.MeshStandardMaterial({color:0x29b6f6,roughness:.2,transparent:true,opacity:.55,depthWrite:false})}, em=spMat(new T.LineBasicMaterial({color:0x263238}));
 Object.keys(MT).forEach(k=>spMat(MT[k])); MT.sewage=spMat(MT.water.clone()); MT.sewage.color.setHex(0x8d6e63);
 TANKS3D.forEach(t=>{ t.parts.forEach(p=>{ const k=p[0], tip='<b>'+b2(t.en,t.ar)+'</b><div>'+b2(p[4],p[5])+'</div><div style="opacity:.8">'+b2(t.src[0],t.src[1])+'</div>';
  (k==='wall'?tkWalls(p[1],p[6],p[7],p[8]):[p[1]]).forEach(b=>{ const geo=new T.BoxGeometry(b[2]-b[0],p[3]-p[2],b[3]-b[1]), m=new T.Mesh(geo,k==='water'&&/sewage/.test(t.en)?MT.sewage:MT[k]); m.position.set((b[0]+b[2])/2,GY+(p[2]+p[3])/2,(b[1]+b[3])/2); m.userData={tk:k,tip:tip}; if(k!=='water')m.add(new T.LineSegments(new T.EdgesGeometry(geo),em)); g.add(m); tkM.push(m); spNetM.push(m); }); }); });
 spG.add(g); }
function tkApply(){ const on=TK3.on&&tkGate(), show=on&&!!SP.grp.tank&&SP.zone!=='above';
 tkM.forEach(m=>{ const k=m.userData.tk; m.visible=show&&(k!=='roof'||TK3.roof)&&(k!=='water'||TK3.water); });
 if(on)spMasses.forEach(m=>{ const n=String(SPS[m.userData.spi][0]); if(TANKS3D.some(t=>t.hide&&n.indexOf(t.hide)===0))m.visible=false; }); }
(function(){ try{ if(typeof pSite==='undefined'||!pSite)return;
 const ck=(en,ar,get,set)=>{ const c=el('input',{type:'checkbox'}); c._get=get; c.checked=!!get(); c.onchange=()=>{ set(c.checked); spApply(); }; return el('label',{class:'small',style:'display:block'},c,document.createTextNode(' '+b2(en,ar))); };
 pSite.appendChild(el('div',{style:'margin:8px 0'},el('b',{class:'small',text:b2('Tanks in detail (REV 01)','الخزانات بالتفصيل (REV 01)')}),
  ck('Raft, walls, roof and water instead of the box','لبشة وحوائط وسقف ومياه بدل الصندوق',()=>TK3.on,v=>{TK3.on=v;}),ck('Roof slabs','بلاطات السقف',()=>TK3.roof,v=>{TK3.roof=v;}),ck('Water at the design level','المياه عند المنسوب التصميمي',()=>TK3.water,v=>{TK3.water=v;})));
}catch(e){ console.warn('tanks3d',e); } })();
