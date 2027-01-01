(function (root) {
  'use strict';

  const activeMounts = new WeakMap();

  const TEXT = {
    en: { title: 'Site timeline', open: 'Choose local timeline folder', hint: 'Images and metadata stay on this device. No tiles are fetched or stored.', single: 'Single', swipe: 'Before / after', play: 'Play', pause: 'Pause', overlay: 'Planting change', date: 'Capture date', id: 'Scene ID', resolution: 'Resolution', cloud: 'Cloud over site', source: 'Source', earth: 'Open in Google Earth', earthNote: 'Click only. This sends the project location to Google.', credit: 'Contains modified Copernicus Sentinel data.', missing: 'Choose a folder containing manifest.json and its image files.', noImages: 'No manifest scenes matched local image files.', close: 'Close' },
    ar: { title: 'الخط الزمني للموقع', open: 'اختيار مجلد الخط الزمني المحلي', hint: 'الصور والبيانات تظل على هذا الجهاز. لا يتم جلب أو تخزين أي بلاطات.', single: 'صورة واحدة', swipe: 'قبل / بعد', play: 'تشغيل', pause: 'إيقاف', overlay: 'تغيّر الزراعة', date: 'تاريخ الالتقاط', id: 'معرّف المشهد', resolution: 'الدقة', cloud: 'السحب فوق الموقع', source: 'المصدر', earth: 'فتح في Google Earth', earthNote: 'عند الضغط فقط. سيتم إرسال موقع المشروع إلى Google.', credit: 'يتضمن بيانات Copernicus Sentinel معدّلة.', missing: 'اختار مجلداً يحتوي manifest.json وملفات الصور.', noImages: 'لا توجد صور محلية تطابق مشاهد البيان.', close: 'إغلاق' }
  };

  function titleFor(lang, projectTitle, manifest) {
    const m = manifest || {};
    const fromManifest = lang === 'ar' ? (m.title_ar || m.title) : (m.title_en || m.title);
    return String(fromManifest || projectTitle || TEXT[lang === 'ar' ? 'ar' : 'en'].title);
  }

  function normaliseScenes(rows) {
    const best = new Map();
    (Array.isArray(rows) ? rows : []).forEach((raw) => {
      if (!raw || !/^\d{4}-\d{2}-\d{2}$/.test(String(raw.date || '')) || !raw.file_name) return;
      const scene = { ...raw, date: String(raw.date), resolution: Number(raw.pixel_size_m) || null, cloudPct: Number(raw.cloud && raw.cloud.site_cloud_pct) };
      const old = best.get(scene.date);
      if (!old || (Number.isFinite(scene.cloudPct) ? scene.cloudPct : 101) < (Number.isFinite(old.cloudPct) ? old.cloudPct : 101)) best.set(scene.date, scene);
    });
    return [...best.values()].sort((a, b) => a.date.localeCompare(b.date));
  }

  function mount(host, options) {
    options = options || {};
    const lang = options.lang === 'ar' ? 'ar' : 'en';
    const t = TEXT[lang];
    const doc = host.ownerDocument || document;
    const urls = [];
    let scenes = [], ndvi = [], current = 0, timer = null, swipe = 50, overlayOn = false;
    const el = (tag, cls, txt) => { const n = doc.createElement(tag); if (cls) n.className = cls; if (txt !== undefined) n.textContent = txt; return n; };
    const root = el('section', 'xto-timeline'); root.dir = lang === 'ar' ? 'rtl' : 'ltr';
    root.style.cssText = 'position:relative;display:flex;flex-direction:column;gap:8px;padding:10px;max-height:80vh;overflow:auto;background:var(--card,#171e26);color:var(--text,#eef2f6);border:1px solid var(--line,#344);border-radius:10px;font:12px/1.45 system-ui,sans-serif';
    if (activeMounts.has(host)) activeMounts.get(host)();
    const head = el('div'); head.style.cssText = 'display:flex;align-items:center;gap:8px;flex-wrap:wrap';
    const title = el('strong','',titleFor(lang, options.projectTitle)); title.style.flex='1'; head.append(title);
    const close = el('button','',t.close || 'Close'); close.type='button'; close.onclick=cleanup; head.append(close);
    const folder = el('input'); folder.type='file'; folder.multiple=true; folder.setAttribute('webkitdirectory',''); folder.setAttribute('directory',''); folder.setAttribute('aria-label',t.open); head.append(folder);
    const note=el('div','',t.hint); note.style.color='var(--muted,#98a8b8)'; root.append(head,note);
    const stage=el('div'); stage.style.cssText='position:relative;width:100%;max-width:620px;aspect-ratio:1;background:#0a0e12;overflow:hidden;margin:auto';
    const after=el('img'); after.alt=t.title; after.draggable=false; after.style.cssText='position:absolute;inset:0;width:100%;height:100%;object-fit:contain';
    const before=el('img'); before.alt=t.title+' A'; before.draggable=false; before.style.cssText='position:absolute;inset:0;width:100%;height:100%;object-fit:contain';
    const beforeClip=el('div'); beforeClip.style.cssText='position:absolute;inset:0;overflow:hidden'; beforeClip.append(before);
    const overlay=el('img'); overlay.alt=t.overlay; overlay.style.cssText='position:absolute;inset:0;width:100%;height:100%;object-fit:contain;pointer-events:none;opacity:.7;display:none';
    const outline=el('img'); outline.alt='Model outline'; outline.style.cssText='position:absolute;inset:0;width:100%;height:100%;object-fit:contain;pointer-events:none;display:none';
    const badgeA=el('div'); badgeA.style.cssText='position:absolute;top:7px;inset-inline-start:7px;padding:3px 7px;background:#000b;border-radius:4px';
    const badgeB=el('div'); badgeB.style.cssText='position:absolute;top:7px;inset-inline-end:7px;padding:3px 7px;background:#000b;border-radius:4px';
    stage.append(after,beforeClip,overlay,outline,badgeA,badgeB); root.append(stage);
    const tools=el('div'); tools.style.cssText='display:flex;gap:7px;align-items:center;flex-wrap:wrap';
    const mode=el('select'); [["single",t.single],["swipe",t.swipe]].forEach(([v,label])=>{const o=el('option','',label);o.value=v;mode.append(o);});
    const play=el('button','',t.play); play.type='button';
    const slider=el('input'); slider.type='range';slider.min='0';slider.value='0';slider.style.flex='1';
    const beforeDate=el('select'); beforeDate.setAttribute('aria-label',lang==='ar'?'تاريخ قبل':'Before date'); beforeDate.hidden=true;
    const afterDate=el('select'); afterDate.setAttribute('aria-label',lang==='ar'?'تاريخ بعد':'After date'); afterDate.hidden=true;
    const overlayLabel=el('label'); const overlayBox=el('input');overlayBox.type='checkbox';overlayLabel.append(overlayBox,doc.createTextNode(' '+t.overlay));
    const swipeRange=el('input');swipeRange.type='range';swipeRange.min='0';swipeRange.max='100';swipeRange.value='50';swipeRange.style.flex='1';swipeRange.hidden=true;
    tools.append(mode,play,slider,beforeDate,afterDate,swipeRange,overlayLabel);root.append(tools);
    const meta=el('div');meta.style.cssText='display:grid;grid-template-columns:repeat(auto-fit,minmax(115px,1fr));gap:5px';root.append(meta);
    const chart=el('div');chart.style.cssText='min-height:72px;border:1px solid var(--line,#344);border-radius:5px;padding:4px';chart.setAttribute('aria-label','Planted area over time');root.append(chart);
    const status=el('div');status.setAttribute('role','status');status.style.color='var(--muted,#98a8b8)';root.append(status);
    const credit=el('div','',t.credit);credit.style.cssText='font-size:10px;color:var(--muted,#98a8b8)';root.append(credit);
    const earth=el('button','',t.earth);earth.type='button';const earthNote=el('span','',t.earthNote);earthNote.style.color='var(--muted,#98a8b8)';earth.onclick=()=>{if(options.earthUrl)root.ownerDocument.defaultView.open(options.earthUrl,'_blank','noopener,noreferrer');};
    const earthRow=el('div');earthRow.style.cssText='display:flex;gap:8px;align-items:center;flex-wrap:wrap';earthRow.append(earth,earthNote);root.append(earthRow);
    host.append(root);
    function stop(){if(timer!==null){clearInterval(timer);timer=null;play.textContent=t.play;}}
    function cleanup(){ stop(); after.removeAttribute('src'); before.removeAttribute('src'); overlay.removeAttribute('src'); outline.removeAttribute('src'); urls.forEach(URL.revokeObjectURL); urls.length=0; root.remove(); if(activeMounts.get(host)===cleanup)activeMounts.delete(host); }
    activeMounts.set(host,cleanup);
    function draw(){if(!scenes.length)return;const isSwipe=mode.value==='swipe', scB=scenes[isSwipe?Math.max(0,Number(afterDate.value)):current], scA=scenes[isSwipe?Math.max(0,Number(beforeDate.value)):Math.max(0,current-1)];if(after.getAttribute('src')!==scB.url)after.src=scB.url;if(before.getAttribute('src')!==scA.url)before.src=scA.url;badgeA.textContent=isSwipe?scA.date:'';badgeB.textContent=scB.date;slider.value=String(current);beforeClip.style.display=isSwipe?'block':'none';beforeClip.style.clipPath='inset(0 '+(100-swipe)+'% 0 0)';beforeDate.hidden=!isSwipe;afterDate.hidden=!isSwipe;swipeRange.hidden=!isSwipe;overlay.style.display=overlayOn&&overlay.getAttribute('src')?'block':'none';meta.replaceChildren();[[t.date,scB.date],[t.id,scB.scene_id||''],[t.resolution,scB.resolution?scB.resolution+' m':'—'],[t.cloud,Number.isFinite(scB.cloudPct)?scB.cloudPct.toFixed(1)+'%':'—'],[t.source,scB.attribution||'Copernicus Sentinel-2 L2A']].forEach(([k,v])=>{const d=el('div');d.style.cssText='padding:5px;border:1px solid var(--line,#344);border-radius:5px';const b=el('b','',k);d.append(b,doc.createElement('br'),doc.createTextNode(String(v)));meta.append(d);});}
    function renderChart(){chart.replaceChildren();const rows=ndvi.filter(r=>r&&r.date&&Number.isFinite(Number(r.ndvi_25_total_m2))).sort((a,b)=>String(a.date).localeCompare(String(b.date)));if(!rows.length){chart.textContent=lang==='ar'?'المساحة المزروعة: لا توجد بيانات محلية':'Planted area: no local NDVI table';return;}const svg=doc.createElementNS('http://www.w3.org/2000/svg','svg');svg.setAttribute('viewBox','0 0 600 72');svg.setAttribute('width','100%');svg.setAttribute('height','72');const max=Math.max(1,...rows.map(r=>Number(r.ndvi_25_total_m2)));const pts=rows.map((r,i)=>`${10+i*(580/Math.max(1,rows.length-1))},${64-Number(r.ndvi_25_total_m2)/max*52}`).join(' ');const line=doc.createElementNS('http://www.w3.org/2000/svg','polyline');line.setAttribute('points',pts);line.setAttribute('fill','none');line.setAttribute('stroke','#38bdf8');line.setAttribute('stroke-width','2');svg.append(line);const label=el('span','',lang==='ar'?'المساحة المزروعة (م²)':'Planted area (m²)');chart.append(label,svg);}
    folder.onchange=async()=>{ stop(); after.removeAttribute('src');before.removeAttribute('src');overlay.removeAttribute('src');outline.removeAttribute('src');urls.forEach(URL.revokeObjectURL);urls.length=0;const files=[...(folder.files||[])], byName=new Map(files.map(f=>[f.name,f]));const mf=files.find(f=>f.name.toLowerCase()==='manifest.json');if(!mf){status.textContent=t.missing;return;}try{const data=JSON.parse(await mf.text());title.textContent=titleFor(lang, options.projectTitle, data);scenes=normaliseScenes(data.scenes).map(sc=>{const f=byName.get(sc.file_name.split('/').pop());if(!f)return null;const url=URL.createObjectURL(f);urls.push(url);return {...sc,url};}).filter(Boolean);const nd=byName.get('ndvi_results.json');if(nd){try{const d=JSON.parse(await nd.text());ndvi=d.rows||[];}catch(_){ndvi=[];}}const ov=byName.get('overlay_change_2021_2026.png');if(ov){overlay.src=URL.createObjectURL(ov);urls.push(overlay.src);}const ol=byName.get('model_outline.svg');if(ol){outline.src=URL.createObjectURL(ol);urls.push(outline.src);outline.style.display='block';}if(!scenes.length){status.textContent=t.noImages;return;}slider.max=String(scenes.length-1);current=0;beforeDate.replaceChildren();afterDate.replaceChildren();scenes.forEach((sc,i)=>{const a=el('option','',sc.date),b=el('option','',sc.date);a.value=String(i);b.value=String(i);beforeDate.append(a);afterDate.append(b);});beforeDate.value='0';afterDate.value=String(scenes.length-1);current=scenes.length-1;status.textContent='';renderChart();draw();}catch(e){status.textContent=(lang==='ar'?'تعذر قراءة البيان: ':'Could not read manifest: ')+e.message;}};
    slider.oninput=()=>{current=Number(slider.value);afterDate.value=String(current);draw();};mode.onchange=draw;beforeDate.onchange=draw;afterDate.onchange=()=>{current=Number(afterDate.value);draw();};swipeRange.oninput=()=>{swipe=Number(swipeRange.value);draw();};overlayBox.onchange=()=>{overlayOn=overlayBox.checked;draw();};play.onclick=()=>{if(timer!==null){stop();return;}if(!scenes.length)return;timer=setInterval(()=>{current=(current+1)%scenes.length;if(mode.value==='swipe')afterDate.value=String(current);draw();},800);play.textContent=t.pause;};
    const earthLocation=options.earthUrl||'';earth.disabled=!earthLocation;
    root.__destroy=cleanup;
    return root;
  }

  function destroy(host){if(host&&activeMounts.has(host))activeMounts.get(host)();}
  root.TOXTimeline = { normaliseScenes, titleFor, mount, destroy };
})(typeof window === 'undefined' ? globalThis : window);
