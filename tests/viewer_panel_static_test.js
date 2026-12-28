/* Structural regression check for the unified viewer control dock and menus.
   It intentionally has no project data: the panel must be valid before models load. */
const fs = require('fs'), assert = require('assert');
const h = fs.readFileSync('index.html', 'utf8');
assert.match(h, /const VUI=.*quick:null.*bar:null/, 'quick options and toolbar state retained');
assert.match(h, /--vui-h:44px;--vui-gap:6px;--vui-r:10px/, 'unified design tokens present');
assert.match(h, /#vuiBar\{display:grid;grid-template-columns:repeat\(5,auto\)/, 'five-button quick-options bar');
assert.match(h, /#vuiActs\{display:grid;grid-template-columns:repeat\(3/, 'three equal quick options inside panel');
assert.match(h, /#vui\.vui-narrow #vuiBar/, 'host-width narrow dock rule prevents 768px dashboard overlap');
assert.match(h, /#view:not\(\.xfs\) #vui\{max-width:calc\(100% - 58px\);bottom:38px\}/, 'dashboard clearance keeps left toolbar and site chip clear');
assert.match(h, /@media \(max-width:600px\)/, 'compact phone toolbar rule');
assert.match(h, /@media \(max-width:390px\)/, '375/390 px phone width rule');
assert.match(h, /const view=el\('details',\{id:'vuiView'\}/, 'Views is a collapsible dropdown');
assert.match(h, /id:'vuiViewGrid'/, 'Views dropdown includes preset camera grid');
assert.match(h, /const g3=el\('details',\{id:'vuiG3'\}/, 'Google 3D is a collapsible dropdown');
assert.match(h, /'data-vui':key/, 'quick-options bar uses uniform button builder');
for (const k of ['layers', 'views', 'measure', 'reset', 'photos']) {
  assert.match(h, new RegExp(`mk\\('${k}'`), `quick bar includes ${k}`);
}
assert.match(h, /if\(typeof SYX!=='undefined'&&SYX\.fs\)syxFs\(false\)/, 'fullscreen has one-tap Exit');
assert.match(h, /document\.addEventListener\('pointerdown'/, 'outside tap closes panel');
assert.match(h, /e\.key==='Escape'&&VUI\.open/, 'Escape closes panel');
console.log('viewer_panel_static: all unified dock & responsive menu checks passed');
