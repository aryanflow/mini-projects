# Screenshots the real built interface with a stand-in for the TV
import os, shutil, subprocess, sys, pathlib
os.makedirs("shot",exist_ok=True)
for f in ("app.js","app.css","tw.css"): shutil.copy("dist/"+f,"shot/"+f)
html=open("dist/index.html",encoding="utf-8").read()
for n,(dark,tab) in enumerate([(True,0),(False,0),(True,3)]):
    mock='''<script>const gi=Storage.prototype.getItem;Storage.prototype.getItem=function(k){return k==="dark"?"%s":gi.call(this,k)};
window.AndroidBridge={post(s){const m=JSON.parse(s);const r=o=>setTimeout(()=>window.onNative(o),20);
if(m.type==="ready")setTimeout(()=>window.onNative({type:"resume"}),10);
if(m.type==="probe")r({type:"phoneIp",ip:"192.168.0.9"});
if(m.type==="send"&&m.data==="POSTIP")r({type:"udp",from:"192.168.0.104",data:"AryanTV   IP*: 192.168.0.104"});
if(m.type==="send"&&m.data.includes("TVIP="))r({type:"udp",from:"192.168.0.104",data:'192.168.0.9&ap*s=[{"name":"YouTube","pkg":"a"},{"name":"Netflix","pkg":"b"},{"name":"Prime Video","pkg":"c"},{"name":"Hotstar","pkg":"d"},{"name":"Browser","pkg":"e"},{"name":"MiraCast","pkg":"f"},{"name":"Settings","pkg":"g"},{"name":"Aptoide TV","pkg":"h"},{"name":"FileBrowser","pkg":"i"},]'})}};
localStorage.setItem("tv",JSON.stringify({name:"AryanTV",ip:"192.168.0.104"}));
setTimeout(()=>document.querySelectorAll("nav button")[%d].click(),500);</script>''' % ("true" if dark else "false",tab)
    open(f"shot/{n}.html","w",encoding="utf-8").write(html.replace('<script src="app.js">',mock+'<script src="app.js">'))
open("shot/all.html","w").write('<!DOCTYPE html><body style="margin:0;padding:12px;background:#777b88;display:flex;gap:16px">'+"".join(f'<iframe src="{n}.html" style="width:390px;height:820px;border:0;border-radius:32px"></iframe>' for n in range(3)))
edge=r"C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe"
subprocess.run([edge,"--headless=new","--disable-gpu","--hide-scrollbars","--allow-file-access-from-files","--virtual-time-budget=5000","--window-size=1226,844",
  "--screenshot="+str(pathlib.Path("../preview.png").resolve()), pathlib.Path("shot/all.html").resolve().as_uri()], capture_output=True)
