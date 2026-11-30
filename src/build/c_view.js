/* ====== BIM viewer link (client output). Active only in the viewer build: view_build.py sets window.TOX_VIEW and gives the page its own
   in-memory storage, so nothing of the platform on the same browser leaks in and nothing is kept. Opens the whole project (pump station
   and master site, current revision) straight away, with no login or project screen. Top bar (logo, save, undo) stays; the ribbon keeps
   only view, site, quantities, clashes and timeline tools; 3D below, data panes on the right. Every other command is blocked at XC, so
   Ctrl+K, menus and shortcuts cannot reach editing tools. Honest limit: a view lock in the page, not protection; the code is in the file.
   Load last. ====== */
const XVIEW={on:!!window.TOX_VIEW,allow:new Set(['save','saveas','undo','redo','lang','theme','shot'])};
function xvGate(){ Object.keys(XC).forEach(id=>{ const c=XC[id]; if(XVIEW.allow.has(id)||c.xv)return; c.xv=1; c.run=()=>xSt(b2('View only: this link shows the project, editing tools are off.','عرض فقط: اللينك ده بيعرض المشروع، وأدوات التعديل مقفولة.')); }); }
(function(){ if(!XVIEW.on)return;
 RIB.splice(0,RIB.length,
  ['view',['3D view','عرض 3D'],[[['Views','المناظر'],['v_iso','v_plan','v_secA','v_side']],[['Zoom','التكبير'],['zin','zout','zfit','zsel']],[['Navigate','التنقل'],['n_orbit','n_pan','n_walk','n_persp','n_ortho']],[['Display','النمط'],['d_shaded','d_xray','d_wire','t_ghost','t_labels','t_levels','t_ground']],[['Sections','القطاعات'],['sA','sB','sC','sClr']],[['Measure','القياس'],['m_dist','m_obj','m_lvl']]]],
  ['site',['Site','الموقع'],[[['Site plan','الموقع العام'],['site','sitez','z_all','z_above','z_under']],[['Revision','المراجعة'],['ms_rev']]]],
  ['data',['Quantities and clashes','الكميات والتعارضات'],[[['Site','الموقع'],['ms_qty']],[['Pump station','محطة الطلمبات'],['p_bom','e_boq']],[['Clashes','التعارضات'],['ms_clash']]]],
  ['time',['Timeline','الجدول الزمني'],[[['Schedule','الجدول'],['p_tl','p6']],[['Build sequence','تسلسل التنفيذ'],['asm','dis','pause']]]]);
 RIB.forEach(t=>t[2].forEach(g=>g[1].forEach(id=>XVIEW.allow.add(id))));
 try{ const V=RIB.map(t=>t[0]); Object.keys(RIBSET).forEach(k=>{RIBSET[k]=V;}); Object.keys(RIBDEF).forEach(k=>{RIBDEF[k]='view';}); if(typeof RIBP!=='undefined')Object.keys(RIBP).forEach(k=>{ delete RIBP[k]; }); }catch(e){} /* every document tab shows the viewer ribbon */
 XTAB='view'; xvGate();
 const st=document.createElement('style'); st.textContent='body.xview #xOrb,body.xview .orb,body.xview #agDock,body.xview #xAgent,body.xview #xDocTabs,body.xview label:has(#pjMaskCk){display:none!important}'; document.head.appendChild(st);
 const _x=xtoStart; xtoStart=function(){ const was=XTO.on; _x(); if(was||!XTO.on)return; document.body.classList.add('xview'); xvGate();
  setTimeout(()=>{ try{ const m=WTAB.tabs.find(t=>t.type==='model'); if(m)wtSwitch(m.id); }catch(e){ console.warn('view: model tab',e); } /* never the start page with every program */
   try{ PJ.mask=false; pjSite(); }catch(e){ console.warn('view: site',e); }
   try{ WL.view={view3d:[0,0,.68,.72],'pane:views':[.68,0,.32,.3],'pane:site':[.68,.3,.32,.42],tl:[0,.72,1,.28]}; wxPreset('view'); }catch(e){ console.warn('view: layout',e); } /* 3D left, view tools and project data right, timeline below */ try{ xRibbon(); }catch(e){} xvGate(); },300); };
})();
