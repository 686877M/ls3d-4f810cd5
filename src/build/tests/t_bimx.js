// BIM exchange: IFC per discipline, COBie 2.4 workbook, IDS export + checker.
// Usage: node tests/t_bimx.js <chrome-headless-shell path> [out dir]   (page: /tmp/ls_index.html = site/index.test.html)
const {chromium}=require('playwright-core'), fs=require('fs');
(async()=>{const b=await chromium.launch({executablePath:process.argv[2]}), dir=process.argv[3]||'/tmp';
const ctx=await b.newContext(); await ctx.addInitScript(()=>{try{sessionStorage.setItem('xto-auth','1');sessionStorage.setItem('xto-intro-seen','1');sessionStorage.setItem('xto-splash','1');localStorage.setItem('xto-test','1');}catch(e){}});
const pg=await ctx.newPage(); const er=[]; pg.on('pageerror',x=>er.push(x.message)); const E=s=>pg.evaluate(s=>__lsv.ev(s),s);
await pg.goto((process.env.LS_PAGE||'file:///tmp/ls_index.html'),{waitUntil:'domcontentloaded',timeout:90000}); await pg.waitForTimeout(5000);
const r=JSON.parse(await E(`(async()=>{ const got={}, o0=out; out=(n,s)=>{ got[n]=s; };
 DATA.proj=DATA.proj||{}; DATA.proj.name='Test Station'; DATA.items=DATA.items||{}; DATA.items.C01=Object.assign({},DATA.items.C01,{cls:'Pr_20_93_52'});
 CT.assets=CT.assets||{}; CT.assets.M01={inst:'2026-10-01',warr:'24',maint:'6',man:'Grundfos'};
 const split=bxIfcSplit(); const cob=bxCobie(); const cobB64=await new Promise(res=>{ const fr=new FileReader(); fr.onload=()=>res(fr.result.split(',')[1]); fr.readAsDataURL(got['Test_Station_COBie.xlsx']); });
 const ids=bxIdsXml('300'); const own=bxIdsCheck(ids);
 const hand='<ids:ids xmlns:ids="http://standards.buildingsmart.org/IDS" xmlns:xs="http://www.w3.org/2001/XMLSchema"><ids:info><ids:title>t</ids:title></ids:info><ids:specifications>'
  +'<ids:specification name="walls tagged C" ifcVersion="IFC2X3"><ids:applicability minOccurs="1" maxOccurs="unbounded"><ids:entity><ids:name><ids:simpleValue>IFCWALL</ids:simpleValue></ids:name></ids:entity></ids:applicability><ids:requirements><ids:attribute><ids:name><ids:simpleValue>Tag</ids:simpleValue></ids:name><ids:value><xs:restriction base="xs:string"><xs:pattern value="C0[0-9].*"/></xs:restriction></ids:value></ids:attribute><ids:property><ids:propertySet><ids:simpleValue>Pset_WallCommon</ids:simpleValue></ids:propertySet><ids:baseName><ids:simpleValue>Reference</ids:simpleValue></ids:baseName></ids:property></ids:requirements></ids:specification>'
  +'<ids:specification name="pumps classified" ifcVersion="IFC2X3"><ids:applicability><ids:entity><ids:name><ids:simpleValue>IFCFLOWMOVINGDEVICE</ids:simpleValue></ids:name></ids:entity></ids:applicability><ids:requirements><ids:classification><ids:system><ids:simpleValue>Uniclass 2015</ids:simpleValue></ids:system></ids:classification></ids:requirements></ids:specification>'
  +'<ids:specification name="no proxies" ifcVersion="IFC2X3"><ids:applicability><ids:entity><ids:name><ids:simpleValue>IFCBUILDINGELEMENTPROXY</ids:simpleValue></ids:name></ids:entity></ids:applicability><ids:requirements><ids:material/></ids:requirements></ids:specification>'
  +'</ids:specifications></ids:ids>';
 const hc=bxIdsCheck(hand); const rep=bxIdsReport(hc,'hand.ids'); out=o0;
 return JSON.stringify({split,files:Object.keys(got),cob,cobB64,ids,own:own.map(x=>[x.spec,x.applies,x.pass,x.fail.length]),hc:hc.map(x=>[x.spec,x.applies,x.pass,x.fail.length,x.unsupported]),repOk:/IDS check/.test(rep),cmds:['bim_ifc_split','bim_cobie','bim_ids_out','bim_ids_check'].every(k=>XC[k])}); })()`));
const r2=JSON.parse(await E(`(()=>{ const got={}, o0=out; out=(n,s)=>{ got[n]=s; }; const D=bpD(); D.f.app={ap:'Client A',lap:'Contractor B'}; D.f.req={eir:'IFC model per stage, IFC2X3'}; D.f.teams={teams:'STR | Structure | Eng. X'};
 const n0=DC.docs.length, e=bxDoc('EIR'), bp=bxDoc('BEP'); out=o0; const he=Object.keys(got).find(k=>/_EIR_P01/.test(k)), hb=Object.keys(got).find(k=>/_BEP_P01/.test(k));
 return JSON.stringify({files:Object.keys(got),added:DC.docs.length-n0,eMiss:e.miss.length,bMiss:bp.miss.length,eHas:/Client A/.test(got[he])&&/Exchange information requirements|متطلبات تبادل المعلومات/.test(got[he])&&/LOD 300/.test(got[he]),bHas:/Eng. X/.test(got[hb])&&/Federation|الدمج/.test(got[hb]),tab:BP_TABS.some(t=>t[0]==='xch'),cmds:!!(XC.bim_eir&&XC.bim_bep)}); })()`));
console.log(JSON.stringify(r2));
const r3=JSON.parse(await E(`(()=>{ const D=bpD(); const a0=ACT.find(a=>a.t!=='ms'); computeSched(); const af=bxActFin(a0.id);
 D.midp.push({d:'Late info',team:'STR',due:'2099-01-01',ms:'x',suit:'A1',ref:'',act:a0.id}); D.midp.push({d:'Bad act',act:'NOPE'}); const chk=bxMidpCheck();
 const d=dcAdd({type:'SD',subject:'Drawing',status:'appr'}); d.cls='PM_40_20'; const got={}, o0=out; out=(n,s)=>{ got[n]=s; }; bxCobie(); out=o0;
 BP.tab='midp'; bpOpen('midp'); const mt=BP.box.textContent; BP.tab='xch'; BP.render(); const xt=BP.box.textContent;
 const grp=RIB.find(t=>t[0]==='dc'||t[0]==='office'), hasRib=RIB.some(t=>t[2].some(g=>g[1].includes('bim_office')));
 return JSON.stringify({af,chk:chk.map(x=>x.msg),midpTab:/Link to the schedule|الربط بالبرنامج/.test(mt),docCls:/Document classification|تصنيف المستندات/.test(xt),typeKept:d.type==='SD',hasRib,els:bxEls().length,mcol:BP_MCOL.some(c=>c[0]==='act')}); })()`));
console.log(JSON.stringify(r3));
const ok3=r3.af&&r3.af.fin&&r3.chk.length===2&&r3.midpTab&&r3.docCls&&r3.typeKept&&r3.hasRib&&r3.els>=57&&r3.mcol;
const ok2=r2.added===2&&r2.eHas&&r2.bHas&&r2.eMiss>0&&r2.tab&&r2.cmds;
fs.writeFileSync(dir+'/t_cobie.xlsx',Buffer.from(r.cobB64,'base64')); fs.writeFileSync(dir+'/t_lod300.ids',r.ids); delete r.cobB64;
const hc=Object.fromEntries(r.hc.map(x=>[x[0],x]));
const ok= ok3 && ok2 && r.split.join()==='STR,MEP,ELE' && r.cmds && r.repOk && r.cob.components>40 && r.cob.types>10
 && r.own.length>3 && r.own.every(x=>x[1]>0) && r.own.some(x=>x[3]>0)
 && hc['walls tagged C'][1]>0 && hc['walls tagged C'][3]===0 && hc['pumps classified'][3]>0 && hc['no proxies'][4].includes('material');
console.log(JSON.stringify(r).slice(0,1500),er.slice(0,3)); console.log(ok&&!er.length?'PASS':'FAIL'); await b.close(); process.exit(ok&&!er.length?0:1);})();
