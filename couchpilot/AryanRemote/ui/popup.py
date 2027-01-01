import shutil, sys
for f in ("app.js","app.css","tw.css"): shutil.copy("dist/"+f,"shot/"+f)
html=open("dist/index.html",encoding="utf-8").read()
blocked=sys.argv[1]=="blocked"
mock='''<script>const sent=[];const BLOCKED=%s;window.AndroidBridge={post(s){const m=JSON.parse(s);const r=o=>setTimeout(()=>window.onNative(o),20);
if(m.type==="ready"){r({type:"port",ok:!BLOCKED});r({type:"resume"})}if(m.type==="probe")r({type:"phoneIp",ip:"192.168.0.9"});
if(m.type==="send"){sent.push(m.data);if(m.data==="POSTIP"&&!BLOCKED)r({type:"udp",from:"192.168.0.104",data:"AryanTV   IP*: 192.168.0.104"})}}};
localStorage.clear();localStorage.setItem("tv",JSON.stringify({name:"AryanTV",ip:"192.168.0.104"}));localStorage.setItem("dark","true");
setTimeout(()=>{document.querySelector('[aria-label="Mute"]').click()},14000);
setTimeout(()=>{for(let i=0;i<3;i++){window.onNative({type:"pause"});window.onNative({type:"resume"})}},15000);
setTimeout(()=>{document.title="RESULT connect messages in 16s="+sent.filter(d=>d.includes("TVIP=")).length+" ; searches="+sent.filter(d=>d==="POSTIP").length},16000);</script>''' % ("true" if blocked else "false")
open("shot/g.html","w",encoding="utf-8").write(html.replace('<script src="app.js">',mock+'<script src="app.js">'))
