#!/usr/bin/env python3
"""python3 view_build.py [out_dir] : the client BIM viewer link from the built site (run ./make.sh first).
Copies site/index.html with a head script that turns on view mode (c_view.js) and gives the page in-memory storage (no login, no
project screen, nothing read from or kept in the browser), plus the files the page loads. The idle-screen media is left out.
Default out_dir: ../view_site (its own git repo and GitHub Pages link, so the platform link is not exposed)."""
import os, re, sys, shutil
W = os.path.dirname(os.path.abspath(__file__)); S = os.path.join(W, 'site')
OUT = os.path.abspath(sys.argv[1] if len(sys.argv) > 1 else os.path.join(W, '..', 'view_site'))
HEAD = ("<script>window.TOX_VIEW=1;(function(){function M(i){var d=Object.assign({},i);return{getItem:function(k){return Object.prototype.hasOwnProperty.call(d,k)?d[k]:null},"
        "setItem:function(k,v){d[k]=String(v)},removeItem:function(k){delete d[k]},clear:function(){d={}},key:function(n){return Object.keys(d)[n]||null},get length(){return Object.keys(d).length}}}"
        "try{Object.defineProperty(window,'localStorage',{value:M({'xto-theme':'dark','xto-intro':'0','xto-idle':'{\"on\":false}','xto-pjmask':'0'}),configurable:true});"
        "Object.defineProperty(window,'sessionStorage',{value:M({'xto-auth':'1','xto-pjshown':'1','xto-intro-seen':'1'}),configurable:true});"
        "Object.defineProperty(window,'indexedDB',{value:{open:function(){var r={};setTimeout(function(){r.error=new Error('view link');if(r.onerror)r.onerror()});return r}},configurable:true});"
        "}catch(e){}})();</script>")
h = open(os.path.join(S, 'index.html'), encoding='utf-8').read()
assert h.find('<head>') < 300 and 'XVIEW' in h, 'build the site first (./make.sh) with c_view.js'
h = h.replace('<head>', '<head>' + HEAD, 1)
h = re.sub(r'<title>[^<]*</title>', '<title>T.O X · BIM viewer</title>', h, count=1)
assert not re.search(r'bisha', h, re.I), 'project name in the viewer'
os.makedirs(OUT, exist_ok=True)
open(os.path.join(OUT, 'index.html'), 'w', encoding='utf-8').write(h)
for f in ('sw.js', 'manifest.webmanifest', 'robots.txt'):
    if os.path.exists(os.path.join(S, f)): shutil.copy2(os.path.join(S, f), OUT)
for d in ('data', 'vendor', 'icons', 'assets'):
    if os.path.isdir(os.path.join(S, d)): shutil.copytree(os.path.join(S, d), os.path.join(OUT, d), dirs_exist_ok=True)
print('viewer ->', OUT, len(h) // 1024, 'KB')
