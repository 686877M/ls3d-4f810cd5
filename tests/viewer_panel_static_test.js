/* Structural regression check for the compact, responsive viewer panel.
   It intentionally has no project data: the panel must be valid before models load. */
const fs=require('fs'), assert=require('assert');
const h=fs.readFileSync('index.html','utf8');
assert.match(h,/const VUI=.*quick:null/,'quick options state is retained');
assert.match(h,/#vuiActs\{display:grid;grid-template-columns:repeat\(3/,'three equal quick options');
assert.match(h,/@media \(max-width:390px\)/,'small-phone width rule');
assert.match(h,/const view=el\('details',\{id:'vuiView'\}/,'View is a dropdown');
assert.match(h,/const g3=el\('details',\{id:'vuiG3'\}/,'Google 3D is a dropdown');
assert.match(h,/if\(typeof SYX!=='undefined'&&SYX\.fs\)syxFs\(false\)/,'fullscreen has a one-tap quick exit');
assert.match(h,/document\.addEventListener\('pointerdown'/,'outside tap closes panel');
assert.match(h,/e\.key==='Escape'&&VUI\.open/,'Escape closes panel');
console.log('viewer_panel_static: compact responsive menu checks passed');
