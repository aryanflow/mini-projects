import subprocess, pathlib, re, shutil
for f in ("app.js","app.css","tw.css"): shutil.copy("dist/"+f,"shot/"+f)
html=open("dist/index.html",encoding="utf-8").read()
mock='''<script>const sent=[];window.AndroidBridge={post(s){const m=JSON.parse(s);const r=o=>setTimeout(()=>window.onNative(o),20);
if(m.type==="ready")r({type:"resume"});if(m.type==="probe")r({type:"phoneIp",ip:"192.168.0.9"});
if(m.type==="send"){sent.push(m.data);if(m.data==="POSTIP")r({type:"udp",from:"192.168.0.104",data:"AryanTV   IP*: 192.168.0.104"});
if(m.data.includes("TVIP="))r({type:"udp",from:"192.168.0.104",data:'192.168.0.9&ap*s=[{"name":"YouTube","pkg":"a"},]'})}}};
localStorage.clear();localStorage.setItem("tv",JSON.stringify({name:"AryanTV",ip:"192.168.0.104"}));localStorage.setItem("dark","true");
const wait=ms=>new Promise(r=>setTimeout(r,ms));
const fire=(el,type,x,y)=>el.dispatchEvent(new PointerEvent(type,{bubbles:true,pointerId:1,clientX:x,clientY:y}));
setTimeout(async()=>{const ok=document.querySelector('[aria-label^="OK"]');const out=[];
 const run=async(name,fn)=>{sent.length=0;await fn();await wait(60);out.push(name+"="+sent.map(d=>d.split("&")[1]||d).join(","))};
 const b=()=>{const r=ok.getBoundingClientRect();return[r.x+r.width/2,r.y+r.height/2]};
 await run("tap",async()=>{const[x,y]=b();fire(ok,"pointerdown",x,y);fire(ok,"pointerup",x,y)});
 for(const[n,dx,dy]of[["right",90,0],["left",-90,0],["up",0,-90],["down",0,90]]){await run(n,async()=>{const[x,y]=b();fire(ok,"pointerdown",x,y);fire(ok,"pointermove",x+dx,y+dy);await wait(30);fire(ok,"pointerup",x+dx,y+dy)});await wait(600)}
 await run("hold",async()=>{const[x,y]=b();fire(ok,"pointerdown",x,y);fire(ok,"pointermove",x+90,y);await wait(800);fire(ok,"pointerup",x+90,y)});
 const btn=t=>[...document.querySelectorAll("button")].find(e=>e.textContent===t);
 await run("disconnect",async()=>{btn("Disconnect").click();await wait(200)});
 await run("connect",async()=>{btn("Connect").click();await wait(300)});
 await wait(600);const[x,y]=b();fire(ok,"pointerdown",x,y);fire(ok,"pointermove",x+90,y);
 document.title="RESULT "+out.join(" ; ");},600);</script>'''
page=html.replace('<script src="app.js">',mock+'<script src="app.js">')
open("shot/g.html","w",encoding="utf-8").write(page)
import sys; sys.exit(0)  # the page is run by cdp.mjs
base=[edge,"--headless=new","--disable-gpu","--hide-scrollbars","--virtual-time-budget=9000","--window-size=500,860"]
uri=pathlib.Path("shot/g.html").resolve().as_uri()
dom=subprocess.run(base+["--dump-dom",uri],capture_output=True,encoding="utf-8",errors="replace").stdout
m=re.search(r"<title>(RESULT.*?)</title>",dom); print(m.group(1).replace(" ; ","\n") if m else "no result")
subprocess.run(base+["--screenshot="+str(pathlib.Path("shot/joy.png").resolve()),uri],capture_output=True)
