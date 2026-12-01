/* ===== Coordinate metadata on every survey point (P0, event schema v1 section 4) (2026-11-30) =====
   Each point R.C imports gets p.cm = {crs, axes, unit, h_type, vdatum, geoid, epoch, acc_h, acc_v, acc_conf, instr, cal, method, src}.
   Project defaults live in DATA.survey (saved with the project). The setting-out gate lists what is missing; it never guesses a datum. */
const CMF=[['vdatum','Vertical datum','المرجع الرأسي','e.g. EGM2008, local MSL'],['geoid','Geoid model + version','نموذج الجيويد + الإصدار','e.g. EGM2008 2.5\''],['h_type','Height type','نوع الارتفاع','orthometric / ellipsoidal'],['epoch','Epoch (decimal year)','الإيبوك (سنة عشرية)','e.g. 2026.9'],['instr','Instrument id / serial','الجهاز / الرقم المسلسل',''],['cal','Calibration certificate id','رقم شهادة المعايرة',''],['method','Default method','طريقة الرصد الافتراضية','RTK / static / TS / level'],['acc_h','Horizontal accuracy m (95%)','الدقة الأفقية م (95%)',''],['acc_v','Vertical accuracy m (95%)','الدقة الرأسية م (95%)','']];
function cmD(){ if(!DATA.survey)DATA.survey={h_type:'orthometric',acc_conf:95}; return DATA.survey; }
function cmCrs(){ const c=(typeof RC!=='undefined'&&RC.crs)||{}; if(c.mode==='utm'&&c.zone)return {crs:(c.north===false?32700:32600)+c.zone,label:'WGS 84 / UTM '+c.zone+(c.north===false?'S':'N')}; if(cmD().crs)return {crs:+cmD().crs,label:'EPSG:'+cmD().crs}; return {crs:null,label:c.mode==='utm'?b2('UTM zone not set','زون الـ UTM مش متحدد'):b2('Local / custom grid: no EPSG','شبكة محلية / مخصصة: مفيش EPSG')}; }
const CMMETH={gsi:'TS',sdr:'TS',jxl:'TS',nmea:'GNSS',ubx:'GNSS',gpx:'GNSS',las:'scan',laz:'scan'};
function cmStamp(p,src){ if(p.cm)return p; const S=cmD(), ext=(String(src||'').match(/\.([^.]+)$/)||['',''])[1].toLowerCase(), num=v=>v===''||v==null||!isFinite(+v)?null:+v;
 p.cm={crs:cmCrs().crs,axes:'ENU',unit:'m',h_type:p.z==null?null:(S.h_type||null),vdatum:S.vdatum||null,geoid:S.geoid||null,epoch:num(S.epoch),acc_h:num(p.acc_h!=null?p.acc_h:S.acc_h),acc_v:num(p.acc_v!=null?p.acc_v:S.acc_v),acc_conf:S.acc_conf||95,instr:S.instr||null,cal:S.cal||null,method:CMMETH[ext]||S.method||null,src:String(src||'')}; return p; }
{ const _a=rcAddPts; rcAddPts=function(A,src){ (A||[]).forEach(p=>cmStamp(p,src)); return _a(A,src); }; }
/* setting-out gate: blocks (ok=false) until the frame is fully described; heights need a vertical datum and geoid */
function cmGate(pts){ pts=pts||((typeof RC!=='undefined'&&RC.data&&RC.data.pts)||[]); const miss={}, add=(k,p)=>{ (miss[k]=miss[k]||[]).push(p.id||'?'); };
 pts.forEach(p=>{ const c=p.cm||{}; if(c.crs==null)add('crs',p); if(p.z!=null&&!c.vdatum)add('vdatum',p); if(p.z!=null&&c.h_type==='orthometric'&&!c.geoid)add('geoid',p); if(!c.instr)add('instr',p); if(!c.cal)add('cal',p); if(c.acc_h==null)add('acc_h',p); });
 const loc=!!(typeof RC!=='undefined'&&(RC.fit||(RC.crs&&RC.crs.mode==='utm'&&RC.crs.zone))); return {ok:pts.length>0&&!Object.keys(miss).length&&loc,n:pts.length,miss,localised:loc}; }
function cmCsv(){ const P=(RC.data&&RC.data.pts)||[], K=['crs','h_type','vdatum','geoid','epoch','acc_h','acc_v','acc_conf','instr','cal','method','src'], q=v=>{ const s=v==null?'':String(v); return /[",\n]/.test(s)?'"'+s.replace(/"/g,'""')+'"':s; };
 return ['id,e,n,z,code,'+K.join(',')].concat(P.map(p=>[p.id,p.e,p.n,p.z,p.d].concat(K.map(k=>(p.cm||{})[k])).map(q).join(','))).join('\n')+'\n'; }
function cmApplyAll(){ const P=(RC.data&&RC.data.pts)||[]; P.forEach(p=>{ delete p.cm; cmStamp(p,p.src); }); return P.length; }
function cmPanel(b){ const S=cmD(), G=cmGate(), C=cmCrs(), E=s=>String(s==null?'':s);
 b.appendChild(el('h3',{text:b2('Coordinates and survey frame','الإحداثيات والإطار المساحي')}));
 b.appendChild(el('p',{class:'small',text:b2('Every imported point carries these values (event schema v1). Setting-out stays blocked until nothing is missing. Confirm EPSG codes and the geoid with a licensed surveyor.','كل نقطة مستوردة بتشيل القيم دي (event schema v1). التوقيع (setting-out) بيفضل مقفول لحد ما مفيش حاجة ناقصة. أكّد أكواد EPSG والجيويد مع مساح مرخّص.')}));
 b.appendChild(el('p',{},el('b',{text:'CRS: '}),document.createTextNode(C.label+(C.crs?' (EPSG:'+C.crs+')':''))));
 const tb=el('table',{}); CMF.forEach(f=>tb.appendChild(el('tr',{},el('th',{text:b2(f[1],f[2]),style:'text-align:start'}),el('td',{},el('input',{value:E(S[f[0]]),placeholder:f[3],oninput:e=>{ S[f[0]]=e.target.value.trim(); try{ persist(); }catch(x){} }}))))); b.appendChild(tb);
 b.appendChild(el('div',{style:'margin:6px 0'},el('button',{text:b2('Apply to all imported points','طبّق على كل النقط المستوردة'),onclick:()=>{ xSt(cmApplyAll()+b2(' points updated',' نقطة اتحدّثت')); BP.render(); }}),el('button',{text:b2('Export points + metadata (CSV)','تصدير النقط + البيانات (CSV)'),onclick:()=>out(bxStem()+'_points_meta.csv',cmCsv())})));
 const mk=Object.keys(G.miss); b.appendChild(el('p',{style:'font-weight:bold;color:'+(G.ok?'#2a7':'#c33'),text:G.n?(G.ok?b2('Setting-out gate: OPEN','بوابة التوقيع: مفتوحة'):b2('Setting-out gate: BLOCKED','بوابة التوقيع: مقفولة')):b2('No survey points imported yet','لسه مفيش نقط مساحية متستوردة')}));
 if(G.n&&!G.localised)b.appendChild(el('p',{class:'small',text:b2('No site localisation: set the UTM zone or fit control points in R.C.','مفيش توطين للموقع: حدّد زون الـ UTM أو اعمل fit لنقط التحكم في R.C.')}));
 mk.forEach(k=>b.appendChild(el('p',{class:'small',text:k+': '+G.miss[k].length+b2(' points missing',' نقطة ناقصة')+' ('+G.miss[k].slice(0,8).join(', ')+(G.miss[k].length>8?' …':'')+')'})));
}
BP_TABS.push(['svy','Coordinates','الإحداثيات',cmPanel]);
XCMD('svy_meta','point','Coordinates and survey frame','الإحداثيات والإطار المساحي',()=>bpOpen('svy'));
