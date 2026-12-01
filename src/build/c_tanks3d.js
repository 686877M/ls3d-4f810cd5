/* ====== Tanks in 3D detail (REV 01 drawings only): raft, walls, dividing wall, roof slab and water level for the potable & fire tank,
   the irrigation tank and the sewage storage tank. Replaces the plain box of each tank while the detail is on.
   Plan sizes and positions: 08_Review/tanks_revB.json (site frame, metres; from the tank sheets and the base map).
   Levels are from each tank's own zero (ground at the tank), drawn from the flat site ground. Only the sewage sheet gives an absolute zero (G.L +1164.71).
   Pumps and main pipes: potable & fire tank only (TKMECH). Not drawn: sumps, valves, ladders, openings; (irrigation and sewage tank: TKMECH2). Fuel tank: position assumed, stays a box.
   Called from spBuild() and spApply() in c_site3d.js. Load after c_site3d.js. ====== */
const TK3={on:true,roof:true,water:true,mech:true};
/* rect = [x0,z0,x1,z1]. part = [kind, rect, bottom, top, en, ar, inner rect (walls only), divider z0,z1 (walls only)] */
const TANKS3D=[
 {hide:'Potable & firefighting water tank', en:'Potable & firefighting water tank 2500 m3', ar:'خزان المياه والحريق 2500 م³',
  src:['Tank sheet and tank calculation REV 01. Wall lines are the base map (400 mm); the sheet and the calculation say 500 mm. Levels from tank zero (ground); no absolute level on the sheet.','لوحة الخزان وحسابات الخزان REV 01. خطوط الحوائط من الخريطة (400 مم)؛ اللوحة والحسابات بتقول 500 مم. المناسيب من صفر الخزان (الأرض)؛ مفيش منسوب مطلق على اللوحة.'],
  parts:[
   ['raft',[-6,47.12,27.8,73.32],-5.1,-4.5,'Tank raft: top -4.50, 600 mm, T16@125, add top T16@250','لبشة الخزان: السطح -4.50، 600 مم، T16@125 وإضافي علوي T16@250',[-5.5,57.92,-3.5,62.52]],
   ['raft',[-5.5,59.92,-3.5,60.52],-5.5,-4.5,'Raft under the dividing wall, between the two sumps','اللبشة تحت الحائط الفاصل بين البيارتين'],
   ['raft',[-5.5,57.92,-3.5,62.52],-6.4,-5.5,'Sump floors: B.L -5.50; underside -6.40 scaled from the section','قاع البيارات: B.L -5.50؛ أسفل اللبشة -6.40 مقاس من القطاع'],
   ['water',[-5.5,57.92,-3.5,59.92],-5.5,-4.5,'Suction sump, cell 1: 2.0 x 2.0 m, B.L -5.50 (-5.20 at the top of its floor slope). The 1.0 m ramp around it is not drawn','بيارة السحب، خلية 1: 2.0 × 2.0 م، B.L -5.50 (و-5.20 عند أعلى ميل القاع). المنحدر 1.0 م حواليها مش مرسوم'],
   ['water',[-5.5,60.52,-3.5,62.52],-5.5,-4.5,'Suction sump, cell 2: 2.0 x 2.0 m, B.L -5.50 (-5.20 at the top of its floor slope). The 1.0 m ramp around it is not drawn','بيارة السحب، خلية 2: 2.0 × 2.0 م، B.L -5.50 (و-5.20 عند أعلى ميل القاع). المنحدر 1.0 م حواليها مش مرسوم'],
   ['wall',[-6,47.12,27.8,73.32],-4.5,-.5,'Tank walls, 2 cells 33.0 x 12.5 m clear','حوائط الخزان، خليتين 33.0 × 12.5 م صافي',[-5.6,47.52,27.4,72.92],60.02,60.42],
   ['water',[-5.6,47.52,27.4,60.02],-4.5,-1.5,'Cell 1: water level -1.50, depth 3.00 m. Two cells hold 2475 m3 (2500 stated). Pipe inverts -0.95 / -1.25 / -1.40 / -1.45 / -1.70','خلية 1: منسوب المياه -1.50، العمق 3.00 م. الخليتين 2475 م³ (المذكور 2500). مناسيب المواسير -0.95 / -1.25 / -1.40 / -1.45 / -1.70'],
   ['water',[-5.6,60.42,27.4,72.92],-4.5,-1.5,'Cell 2: water level -1.50, depth 3.00 m','خلية 2: منسوب المياه -1.50، العمق 3.00 م'],
   ['roof',[-6,47.12,27.8,73.32],-.5,-.15,'Tank roof: top of slab -0.15 (section), 350 mm, T16@150, add top T16@300','سقف الخزان: سطح البلاطة -0.15 (من القطاع)، 350 مم، T16@150 وإضافي علوي T16@300'],
   ['raft',[-14.39,47.12,-6,71.42],-6.4,-5.8,'Pump room raft: top -5.80, 600 mm, T16@125, add bottom T16@250','لبشة غرفة الطلمبات: السطح -5.80، 600 مم، T16@125 وإضافي سفلي T16@250'],
   ['wall',[-14.39,47.12,-6,71.42],-5.8,-.1,'Pump room walls, 8.0 x 23.6 m clear. Pumps and main pipes are placed from the sheet plan','حوائط غرفة الطلمبات، 8.0 × 23.6 م صافي. الطلمبات والمواسير الرئيسية متسقطة من مسقط اللوحة',[-14,47.47,-6,71.07]],
   ['roof',[-14.39,47.12,-6,71.42],-.1,.3,'Pump room roof: top of slab +0.30 (section), 400 mm, T20@150, add top T20@300','سقف غرفة الطلمبات: سطح البلاطة +0.30 (من القطاع)، 400 مم، T20@150 وإضافي علوي T20@300']]},
 {en:'Irrigation water tank', ar:'خزان مياه الري',
  src:['Irrigation tank sheet and tank calculation REV 01. Zero = road level (sheet note); no absolute level. Roof levels -0.15 / +0.30 are on the sheet: tank taken as -0.15 and chamber as +0.30, as on the potable tank. Volume at W.L is 502 m3; the sheet title says 400.','لوحة خزان الري وحسابات الخزان REV 01. الصفر = منسوب الطريق (ملاحظة اللوحة)؛ مفيش منسوب مطلق. مناسيب السقف -0.15 / +0.30 على اللوحة: الخزان معتبر -0.15 والغرفة +0.30 زي خزان الشرب. الحجم عند منسوب المياه 502 م³ وعنوان اللوحة 400.'],
  parts:[
   ['raft',[4.36,17.91,22.16,28.71],-5,-4.5,'Tank raft: top -4.50, 500 mm, T16@125','لبشة الخزان: السطح -4.50، 500 مم، T16@125',[4.87,18.41,6.87,20.41]],
   ['raft',[4.87,18.41,6.87,20.41],-6.3,-5.5,'Sump floor: B.L -5.50; underside -6.30 scaled from the section','قاع البيارة: B.L -5.50؛ أسفل اللبشة -6.30 مقاس من القطاع'],
   ['water',[4.87,18.41,6.87,20.41],-5.5,-4.5,'Suction sump: 2.0 x 2.0 m, B.L -5.50 (-5.20 at the top of its floor slope). The 1.0 m ramp around it is not drawn','بيارة السحب: 2.0 × 2.0 م، B.L -5.50 (و-5.20 عند أعلى ميل القاع). المنحدر 1.0 م حواليها مش مرسوم'],
   ['wall',[4.36,17.91,22.16,28.71],-4.5,-.45,'Tank walls 400 mm, 17.0 x 10.0 m clear','حوائط الخزان 400 مم، 17.0 × 10.0 م صافي',[4.76,18.31,21.76,28.31]],
   ['water',[4.76,18.31,21.76,28.31],-4.5,-1.55,'Water level -1.55, depth 2.95 m. Pipe inverts -1.25 / -1.45 / -1.70','منسوب المياه -1.55، العمق 2.95 م. مناسيب المواسير -1.25 / -1.45 / -1.70'],
   ['roof',[4.36,17.91,22.16,28.71],-.45,-.15,'Tank roof: 300 mm, T12@125','سقف الخزان: 300 مم، T12@125'],
   ['raft',[-1.04,17.91,4.36,26.22],-6.3,-5.8,'Chamber raft: top -5.80, 500 mm, T16@150','لبشة الغرفة: السطح -5.80، 500 مم، T16@150'],
   ['wall',[-1.04,17.91,4.36,26.22],-5.8,0,'Chamber walls 400 mm, 5.0 x 7.5 m clear. Pump set and main pipes are placed from the sheet plan','حوائط الغرفة 400 مم، 5.0 × 7.5 م صافي. مجموعة الطلمبات والمواسير الرئيسية متسقطة من مسقط اللوحة',[-.64,18.31,4.36,25.82]],
   ['roof',[-1.04,17.91,4.36,26.22],0,.3,'Chamber roof: 300 mm, T12@125','سقف الغرفة: 300 مم، T12@125']]},
 {hide:'UG sewage storage tank', en:'UG sewage storage tank 1000 m3', ar:'خزان الصرف الأرضي 1000 م³',
  src:['Sewage tank structural formwork drawing REV 01 (plan and section A-A) and the tank sheets. Walls and dividing wall 500 mm, raft 600 mm with a 0.60 m toe, cover slab 350 mm, water depth 4.90 m: all dimensioned. Zero = G.L +1164.71. The tank calculation REV 01 used 5.50 m of water. Screed 50 mm, lean concrete 100 mm and the roof edge kerb (top +1165.01) are not drawn. End pits stay as boxes (top assumed).','لوحة الشدة الإنشائية لخزان الصرف REV 01 (مسقط وقطاع A-A) ولوح الخزان. الحوائط والحائط الفاصل 500 مم، اللبشة 600 مم ببروز 0.60 م، بلاطة الغطاء 350 مم، عمق المياه 4.90 م: كلها مكتوبة أبعاد. الصفر = G.L +1164.71. حسابات الخزان REV 01 واخدة مياه 5.50 م. الفرشة 50 مم والخرسانة العادية 100 مم وكمرة حافة السقف (السطح +1165.01) مش مرسومين. غرف الأطراف فاضلة صناديق (السطح مفترض).'],
  parts:[
   ['raft',[7.16,-17.93,26.36,-3.23],-6.75,-6.15,'Raft 600 mm, 19.2 x 14.7 m (0.60 m toe past the walls). Floor (B.L) +1158.56 = -6.15; the mechanical sheet writes -6.10 beside it','اللبشة 600 مم، 19.2 × 14.7 م (بروز 0.60 م عن الحوائط). القاع +1158.56 = -6.15؛ لوحة الميكانيكا كاتبة -6.10 جنبه'],
   ['wall',[7.76,-17.33,25.76,-3.83],-6.15,-.4,'Walls 500 mm, dividing wall 500 mm, 2 cells 17.0 x 6.0 m clear; clear height 5.75 m','حوائط 500 مم وحائط فاصل 500 مم، خليتين 17.0 × 6.0 م صافي؛ الارتفاع الصافي 5.75 م',[8.26,-16.83,25.26,-4.33],-10.83,-10.33],
   ['water',[8.26,-16.83,25.26,-10.83],-6.15,-1.25,'Cell A: W.L +1163.46 = -1.25, depth 4.90 m; inlet I.L -1.35 = +1163.36. Two cells hold 999.6 m3','خلية A: منسوب المياه +1163.46 = -1.25، العمق 4.90 م؛ مدخل -1.35 = +1163.36. الخليتين 999.6 م³'],
   ['water',[8.26,-10.33,25.26,-4.33],-6.15,-1.25,'Cell B: W.L +1163.46 = -1.25, depth 4.90 m','خلية B: منسوب المياه +1163.46 = -1.25، العمق 4.90 م'],
   ['roof',[7.76,-17.33,25.76,-3.83],-.4,-.05,'Cover slab 350 mm: soffit -0.40, top -0.05 (5.75 m clear above the floor). The edge kerb rises to +1165.01 = +0.30','بلاطة الغطاء 350 مم: البطنية -0.40 والسطح -0.05 (5.75 م صافي فوق القاع). كمرة الحافة طالعة لـ +1165.01 = +0.30']]}];
/* Mechanical inside the potable & fire tank, from the tank sheet plan (1 unit = 1 mm). Sheet plan to site frame: half turn, fixed by the tank cells and by the pump room being short at its stair end.
   Levels: inlet I.L -1.25, overflow I.L -1.40, test line I.L -0.95 and the 450 outlet I.L -1.45 are labelled on the section; the pump axis -4.80 is the drawn centreline in the section (not labelled); section zero y 234067, checked on -4.50, W.L -1.50, -5.80 and both roof levels.
   The 400 and 100 outlets carry no level label: drawn at the 450 outlet level. Pump sizes are the plan symbol sizes; pump height is not on the sheet. Valves, fittings and sumps are not drawn. */
const tkS=(X,Y)=>[10.9-(X-233942)/1000,60.22+(Y-261836)/1000];
const TKMECH=(()=>{ const A=-4.8, O=-1.225, F='fire', W='pot', G='aux', P=[], E=[];
 const pipe=(c,dn,X0,Y0,l0,X1,Y1,l1,en,ar)=>P.push([c,dn,tkS(X0,Y0),l0,tkS(X1,Y1),l1,en,ar]);
 [[251536,'hangars','الهناجر'],[254486,'hangars','الهناجر'],[257336,'hangars','الهناجر'],[260086,'hangars','الهناجر'],[266538,'buildings','المباني'],[269238,'buildings','المباني']].forEach((q,i)=>{
  E.push([F,tkS(255100,q[0]),1,1.8,A-.55,A+.55,'Fire fighting pump '+(i+1)+', electric, for '+q[1],'طلمبة حريق '+(i+1)+' كهربا، '+q[2]]);
  pipe(F,200,251450,q[0],A,254600,q[0],A,'Ø200 pump suction','سحب الطلمبة Ø200'); pipe(F,200,255600,q[0],A,257440,q[0],A,'Ø200 pump discharge','طرد الطلمبة Ø200'); });
 E.push([F,tkS(253957,261885),.5,.5,A-.35,A+.35,'Jockey pump (hangars set)','طلمبة جوكي (مجموعة الهناجر)'],[F,tkS(254007,270136),.5,.5,A-.35,A+.35,'Jockey pump (buildings set)','طلمبة جوكي (مجموعة المباني)'],[W,tkS(255350,263100),1.7,.8,A-.55,A+.35,'Potable water pump set','مجموعة طلمبات مياه الشرب']);
 pipe(F,400,251450,250500,A,251450,271000,A,'Ø400 suction header along the tank wall','خط سحب رئيسي Ø400 بطول حائط الخزان');
 pipe(F,300,249200,262900,A,251450,262900,A,'Ø300 fire pump suction, anti-vortex plate 600 x 600 mm (cell 2)','سحب طلمبات الحريق Ø300 بلوح مانع دوامة 600 × 600 مم (خلية 2)'); pipe(F,300,249200,261500,A,251450,261500,A,'Ø300 fire pump suction, anti-vortex plate 600 x 600 mm (cell 1)','سحب طلمبات الحريق Ø300 بلوح مانع دوامة 600 × 600 مم (خلية 1)');
 pipe(F,450,257440,251536,A,257440,260086,A,'Ø450 discharge header, hangars pumps','خط طرد رئيسي Ø450، طلمبات الهناجر'); pipe(F,450,257440,255799,A,257440,255799,O,'Ø450 riser','صاعد Ø450'); pipe(F,450,257440,255799,O,260600,255799,O,'Ø450 outlet to the hangars fire network, I.L -1.45','مخرج Ø450 لشبكة حريق الهناجر، I.L -1.45');
 pipe(F,400,257440,266538,A,257440,269238,A,'Ø400 discharge header, buildings pumps','خط طرد رئيسي Ø400، طلمبات المباني'); pipe(F,400,257440,267888,A,257440,267888,O,'Ø400 riser','صاعد Ø400'); pipe(F,400,257440,267888,O,260600,267888,O,'Ø400 outlet to the buildings fire network (level not labelled: drawn as the Ø450 outlet)','مخرج Ø400 لشبكة حريق المباني (المنسوب مش مكتوب: مرسوم زي مخرج Ø450)');
 pipe(W,100,256200,263856,A,256200,263856,O,'Ø100 riser','صاعد Ø100'); pipe(W,100,256200,263856,O,260400,263856,O,'Ø100 outlet to the potable water network, with electromagnetic flowmeter (level not labelled: drawn as the Ø450 outlet)','مخرج Ø100 لشبكة مياه الشرب بعداد كهرومغناطيسي (المنسوب مش مكتوب: مرسوم زي مخرج Ø450)');
 pipe(F,200,249700,271037,-.85,257440,271037,-.85,'Ø200 test line back to the tank, I.L -0.95 (buildings set)','خط اختبار Ø200 راجع للخزان، I.L -0.95 (مجموعة المباني)'); pipe(F,200,249700,252458,-.85,257440,252458,-.85,'Ø200 test line back to the tank, I.L -0.95 (hangars set)','خط اختبار Ø200 راجع للخزان، I.L -0.95 (مجموعة الهناجر)');
 pipe(W,200,216000,263000,-1.15,218200,263000,-1.15,'Ø200 inlet from the network with float valve, I.L -1.25 (cell 2)','مدخل Ø200 من الشبكة بمحبس عوامة، I.L -1.25 (خلية 2)'); pipe(W,200,216000,261400,-1.15,218200,261400,-1.15,'Ø200 inlet from the network with float valve, I.L -1.25 (cell 1)','مدخل Ø200 من الشبكة بمحبس عوامة، I.L -1.25 (خلية 1)');
 pipe(G,200,249700,266900,-1.3,251300,266900,-1.3,'Ø200 overflow pipe to the nearest manhole, I.L -1.40 (cell 2; route past the wall not drawn)','ماسورة فائض Ø200 لأقرب مانهول، I.L -1.40 (خلية 2؛ المسار بعد الحائط مش مرسوم)'); pipe(G,200,249700,257300,-1.3,251300,257300,-1.3,'Ø200 overflow pipe to the nearest manhole, I.L -1.40 (cell 1; route past the wall not drawn)','ماسورة فائض Ø200 لأقرب مانهول، I.L -1.40 (خلية 1؛ المسار بعد الحائط مش مرسوم)');
 return {P,E,src:['Tank sheet plan and section. Pump axis level -4.80 is the centreline drawn on the section; pump sizes are plan symbol sizes. Valves and fittings not drawn.','مسقط وقطاع لوحة الخزان. منسوب محور الطلمبات -4.80 من خط المحور المرسوم في القطاع؛ مقاسات الطلمبات من رمز المسقط. المحابس والقطع مش مرسومة.']}; })();
/* Mechanical of the irrigation tank and the sewage tank, from their sheets (1 unit = 1 m). Same record shapes as TKMECH; t = index in TANKS3D.
   Irrigation: plan maps straight (no turn), north up: fixed by the tank clear size and by the pump chamber being on the west, flush with the north wall. Section zero at y 22.66 (floor -5.80, -4.50 and W.L -1.55 all agree).
   Labelled: filling I.L -1.25, overflow I.L -1.45. Scaled from the section: pump suction axis -4.875, outlet axis -1.10, pump set height.
   Sewage: plan maps straight; inlet pits toward the lift station, suction pits on the other side. The sheet is symmetric north-south, so that direction is not checked.
   Labelled: inlet I.L -1.35 (+1163.36). Scaled from the section: pipe through the pits -0.65, bell mouths at -5.46. The sheet shows no pumps at this tank. */
const TKMECH2=(()=>{ const R=[];
 { const S=(X,Y)=>[4.76+(X-382.51),18.31+(69.1-Y)], A=-4.875, O=-1.1, P=[], E=[], pipe=(dn,X0,Y0,l0,X1,Y1,l1,en,ar)=>P.push(['irr',dn,S(X0,Y0),l0,S(X1,Y1),l1,en,ar]);
  E.push(['irr',S(379.36,67.107),1.7,.7,-5.46,-3.66,'Irrigation pumps booster set (3 pumps on the plan)','مجموعة طلمبات الري (3 طلمبات في المسقط)']);
  pipe(200,383.23,67.75,A,379.36,67.75,A,'Ø200 suction pipe from the tank, stainless steel Y strainer','ماسورة سحب Ø200 من الخزان بمصفاة Y ستانلس');
  pipe(200,380.375,66.757,A,380.375,63.108,A,'Ø200 discharge through the screen filters','طرد Ø200 مارّ بالفلاتر'); pipe(200,380.375,63.108,A,377.928,63.108,A,'Ø200 discharge','طرد Ø200'); pipe(200,377.928,63.108,A,377.928,63.108,O,'Ø200 riser','صاعد Ø200');
  pipe(200,377.928,63.108,O,374.84,63.108,O,'Ø200 outlet to the irrigation network with electromagnetic flowmeter (level scaled from the section, not labelled)','مخرج Ø200 لشبكة الري بعداد كهرومغناطيسي (المنسوب مقاس من القطاع، مش مكتوب)');
  pipe(150,403.92,60.101,-1.17,398.39,60.101,-1.17,'Ø150 filling line from the network with float valve, I.L -1.25','خط ملء Ø150 من الشبكة بمحبس عوامة، I.L -1.25');
  pipe(200,383.02,65.802,-1.35,381.3,65.802,-1.35,'Ø200 overflow pipe to the nearest manhole, I.L -1.45 (route past the wall not drawn)','ماسورة فائض Ø200 لأقرب مانهول، I.L -1.45 (المسار بعد الحائط مش مرسوم)');
  R.push({t:1,P,E,src:['Irrigation tank sheet, plan and section. Pump axis, outlet level and pump set height are scaled from the section. Valves, filters, fittings and drain not drawn.','لوحة خزان الري، مسقط وقطاع. محور الطلمبات ومنسوب المخرج وارتفاع مجموعة الطلمبات مقاسين من القطاع. المحابس والفلاتر والقطع والصرف مش مرسومين.']}); }
 { const S=(X,Y)=>[16.765+(X+942.89),-10.58-(Y-500.71)], B=-.65, D=-5.46, I=-1.2875, P=[], pipe=(dn,X0,Y0,l0,X1,Y1,l1,en,ar)=>P.push(['sew',dn,S(X0,Y0),l0,S(X1,Y1),l1,en,ar]);
  pipe(125,-954.3,497.55,I,-954.3,503.94,I,'Ø125 (outer, HDPE) inlet pipe from the treatment plant, tee to each cell, I.L -1.35 = +1163.36 (route before the tank not on the sheet)','ماسورة دخول Ø125 (خارجي، HDPE) من محطة المعالجة بتيه لكل خلية، I.L -1.35 = +1163.36 (المسار قبل الخزان مش على اللوحة)');
  [[503.94,'A'],[497.55,'B']].forEach(c=>{ const Y=c[0], n=' (cell '+c[1]+')', na=' (خلية '+c[1]+')';
   pipe(100,-954.3,Y,I,-954.3,Y,B,'Ø100 riser at the tee'+n,'صاعد Ø100 عند التيه'+na); pipe(100,-954.3,Y,B,-950.98,Y,B,'Ø100 inlet through the pit: gate valve and dismantling piece (level scaled from the section)'+n,'دخول Ø100 مارّ بالغرفة: محبس سكينة وقطعة فك (المنسوب مقاس من القطاع)'+na);
   pipe(100,-950.98,Y,B,-950.98,Y,D,'Ø100 inlet drop pipe with bell mouth'+n,'ماسورة دخول نازلة Ø100 بفوهة جرس'+na);
   pipe(100,-934.81,Y,D,-934.81,Y,B,'Ø100 suction pipe with bell mouth'+n,'ماسورة سحب Ø100 بفوهة جرس'+na); pipe(100,-934.81,Y,B,-932.3,Y,B,'Ø100 suction through the pit: gate valve, dismantling piece, blind flange (level scaled from the section)'+n,'سحب Ø100 مارّ بالغرفة: محبس سكينة، قطعة فك، فلانشة عمياء (المنسوب مقاس من القطاع)'+na); });
  R.push({t:2,P,E:[],src:['Sewage tank sheet, plan and section. The level of the pipes through the pits and of the bell mouths is scaled from the section. Valves, vents and ladders not drawn; the sheet shows no pumps.','لوحة خزان الصرف، مسقط وقطاع. منسوب المواسير في الغرف وفوهات الجرس مقاس من القطاع. المحابس والتهوية والسلالم مش مرسومة؛ اللوحة مفيهاش طلمبات.']}); }
 return R; })();
const tkM=[];
const tkGate=()=>typeof MSITE!=='undefined'&&MSITE.rev&&MSITE.rev.rev==='B';
/* wall strips between an outer and an inner rect, plus an optional dividing wall (z from dz0 to dz1) */
function tkWalls(o,i,dz0,dz1){ const r=[[o[0],o[1],o[2],i[1]],[o[0],i[3],o[2],o[3]],[o[0],i[1],i[0],i[3]],[i[2],i[1],o[2],i[3]]].filter(b=>b[2]-b[0]>.01&&b[3]-b[1]>.01); if(dz0!=null)r.push([i[0],dz0,i[2],dz1]); return r; }
function tkBuild(GY){ tkM.length=0; if(!tkGate())return; const g=new T.Group(); g.userData.sp='tanks';
 const MT={raft:new T.MeshStandardMaterial({color:0x78909c,roughness:.9}),wall:new T.MeshStandardMaterial({color:0xb0bec5,roughness:.85}),roof:new T.MeshStandardMaterial({color:0xcfd8dc,roughness:.85,transparent:true,opacity:.35,depthWrite:false}),water:new T.MeshStandardMaterial({color:0x29b6f6,roughness:.2,transparent:true,opacity:.55,depthWrite:false})}, em=spMat(new T.LineBasicMaterial({color:0x263238}));
 Object.keys(MT).forEach(k=>spMat(MT[k])); MT.sewage=spMat(MT.water.clone()); MT.sewage.color.setHex(0x8d6e63);
 TANKS3D.forEach(t=>{ t.parts.forEach(p=>{ const k=p[0], tip='<b>'+b2(t.en,t.ar)+'</b><div>'+b2(p[4],p[5])+'</div><div style="opacity:.8">'+b2(t.src[0],t.src[1])+'</div>';
  (p[6]?tkWalls(p[1],p[6],p[7],p[8]):[p[1]]).forEach(b=>{ const geo=new T.BoxGeometry(b[2]-b[0],p[3]-p[2],b[3]-b[1]), m=new T.Mesh(geo,k==='water'&&/sewage/.test(t.en)?MT.sewage:MT[k]); m.position.set((b[0]+b[2])/2,GY+(p[2]+p[3])/2,(b[1]+b[3])/2); m.userData={tk:k,tip:tip}; if(k!=='water')m.add(new T.LineSegments(new T.EdgesGeometry(geo),em)); g.add(m); tkM.push(m); spNetM.push(m); }); }); });
 const MC={fire:0xe53935,pot:0x1e88e5,aux:0x90a4ae,irr:0x43a047,sew:0xa1887f}, MM={}, up=new T.Vector3(0,1,0), mt=c=>MM[c]||(MM[c]=spMat(new T.MeshStandardMaterial({color:MC[c],roughness:.5}))), add=m=>{ g.add(m); tkM.push(m); spNetM.push(m); }, pm=spMat(new T.MeshStandardMaterial({color:0xffb300,roughness:.6}));
 [Object.assign({t:0},TKMECH)].concat(TKMECH2).forEach(TKMECH=>{ const hd='<b>'+b2(TANKS3D[TKMECH.t].en,TANKS3D[TKMECH.t].ar)+'</b><div>', ft='</div><div style="opacity:.8">'+b2(TKMECH.src[0],TKMECH.src[1])+'</div>';
 TKMECH.P.forEach(q=>{ const A=new T.Vector3(q[2][0],GY+q[3],q[2][1]), B=new T.Vector3(q[4][0],GY+q[5],q[4][1]), d=B.clone().sub(A), r=q[1]/2000, m=new T.Mesh(new T.CylinderGeometry(r,r,d.length(),12),mt(q[0])); m.position.copy(A).add(B).multiplyScalar(.5); m.quaternion.setFromUnitVectors(up,d.normalize()); m.userData={tk:'mech',tip:hd+b2(q[6],q[7])+ft}; add(m); });
 TKMECH.E.forEach(q=>{ const geo=new T.BoxGeometry(q[2],q[5]-q[4],q[3]), m=new T.Mesh(geo,q[0]==='pot'?mt('pot'):pm); m.position.set(q[1][0],GY+(q[4]+q[5])/2,q[1][1]); m.userData={tk:'mech',tip:hd+b2(q[6],q[7])+ft}; m.add(new T.LineSegments(new T.EdgesGeometry(geo),em)); add(m); }); });
 spG.add(g); }
function tkApply(){ const on=TK3.on&&tkGate(), show=on&&!!SP.grp.tank&&SP.zone!=='above';
 tkM.forEach(m=>{ const k=m.userData.tk; m.visible=show&&(k!=='roof'||TK3.roof)&&(k!=='water'||TK3.water)&&(k!=='mech'||TK3.mech); });
 if(on)spMasses.forEach(m=>{ const n=String(SPS[m.userData.spi][0]); if(TANKS3D.some(t=>t.hide&&n.indexOf(t.hide)===0))m.visible=false; }); }
(function(){ try{ if(typeof pSite==='undefined'||!pSite)return;
 const ck=(en,ar,get,set)=>{ const c=el('input',{type:'checkbox'}); c._get=get; c.checked=!!get(); c.onchange=()=>{ set(c.checked); spApply(); }; return el('label',{class:'small',style:'display:block'},c,document.createTextNode(' '+b2(en,ar))); };
 pSite.appendChild(el('div',{style:'margin:8px 0'},el('b',{class:'small',text:b2('Tanks in detail (REV 01)','الخزانات بالتفصيل (REV 01)')}),
  ck('Raft, walls, roof and water instead of the box','لبشة وحوائط وسقف ومياه بدل الصندوق',()=>TK3.on,v=>{TK3.on=v;}),ck('Roof slabs','بلاطات السقف',()=>TK3.roof,v=>{TK3.roof=v;}),ck('Water at the design level','المياه عند المنسوب التصميمي',()=>TK3.water,v=>{TK3.water=v;}),ck('Pumps and pipes','الطلمبات والمواسير',()=>TK3.mech,v=>{TK3.mech=v;})));
}catch(e){ console.warn('tanks3d',e); } })();
