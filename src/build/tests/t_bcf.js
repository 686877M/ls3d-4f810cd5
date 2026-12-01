// BCF 2.1 export: element order per markup.xsd / visinfo.xsd (checked by hand, no XSD here), Component IfcGuid, and round trip through isImportBcf.
// Usage: node tests/t_bcf.js <chrome-headless-shell path>   (page: /tmp/ls_index.html = site/index.test.html)
const {chromium}=require('playwright-core');
(async()=>{const b=await chromium.launch({executablePath:process.argv[2],args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
const ctx=await b.newContext(); await ctx.addInitScript(()=>{try{sessionStorage.setItem('xto-auth','1');sessionStorage.setItem('xto-intro-seen','1');sessionStorage.setItem('xto-splash','1');localStorage.setItem('xto-test','1');}catch(e){}});
const pg=await ctx.newPage(); const er=[]; pg.on('pageerror',x=>er.push(x.message)); const E=s=>pg.evaluate(s=>__lsv.ev(s),s);
await pg.goto((process.env.LS_PAGE||'file:///tmp/ls_index.html'),{waitUntil:'domcontentloaded',timeout:90000}); await pg.waitForTimeout(5000);
const r=JSON.parse(await E(`(async()=>{ IS.list=[]; const i=isNew({title:'Crack at wall W1 — شرخ',desc:'Check rebar cover',status:'Open',prio:'High',due:'2026-12-15'});
 i.vp=i.vp||{pos:[10,5,10],tgt:[0,0,0],up:[0,1,0],fov:60,sel:[],clip:[]}; i.vp.sel=['w123']; i.vp.snap=null; i.comments.push({id:'',date:new Date().toISOString(),by:'QA',t:'Seen on site'});
 const z=isBcf(), buf=await z.arrayBuffer(), M=await isUnzip(buf), dec=new TextDecoder(), names=[...M.keys()];
 const mk=dec.decode(M.get(names.find(n=>/markup\\.bcf$/.test(n)))), vp=dec.decode(M.get(names.find(n=>/\\.bcfv$/.test(n))));
 const P=s=>new DOMParser().parseFromString(s,'application/xml'), md=P(mk), vd=P(vp), kids=n=>[...n.children].map(c=>c.localName);
 const topic=kids(md.getElementsByTagName('Topic')[0]), root=kids(md.documentElement), comp=vd.getElementsByTagName('Component')[0];
 const ORDER=['ReferenceLink','Title','Priority','Index','Labels','CreationDate','CreationAuthor','ModifiedDate','ModifiedAuthor','DueDate','AssignedTo','Stage','Description','BimSnippet','DocumentReference','RelatedTopic'];
 const inOrder=topic.every((t,k)=>k===0||ORDER.indexOf(t)>=ORDER.indexOf(topic[k-1]))&&topic.every(t=>ORDER.includes(t));
 const vOrder=kids(vd.documentElement); const before=IS.list.length; IS.list=[]; const back=await isImportBcf(buf);
 const it=IS.list[0]||{};
 return JSON.stringify({names,topic,root,inOrder,vOrder,parseErr:md.getElementsByTagName('parsererror').length+vd.getElementsByTagName('parsererror').length,
  compAttr:comp&&comp.getAttribute('AuthoringToolId'),compGuid:comp&&comp.getAttribute('IfcGuid'),compTool:comp&&(comp.getElementsByTagName('AuthoringToolId')[0]||{}).textContent,
  back:{n:IS.list.length,title:it.title,status:it.status,prio:it.prio,comments:(it.comments||[]).length,sel:it.vp&&it.vp.sel,ver:back&&back.version}}); })()`));
const ok= r.parseErr===0 && r.inOrder && r.root.join()==='Topic,Comment,Viewpoints' && r.vOrder[0]==='Components' && r.vOrder.includes('PerspectiveCamera')
 && r.compAttr===null && /^[0-3][0-9A-Za-z_$]{21}$/.test(r.compGuid||'') && r.compTool==='w123'
 && r.back.n===1 && r.back.title==='Crack at wall W1 — شرخ' && r.back.prio==='High' && r.back.comments===1 && (r.back.sel||[]).includes('w123') && r.back.ver==='2.1';
console.log(JSON.stringify(r),er.slice(0,3)); console.log(ok&&!er.length?'PASS':'FAIL'); await b.close(); process.exit(ok&&!er.length?0:1);})();
