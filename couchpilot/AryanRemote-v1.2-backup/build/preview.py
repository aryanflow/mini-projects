import re
def icon(n): return re.search(r'pathData="([^"]+)"',open(f"res/drawable/{n}.xml").read()).group(1)
W,H=393,830
def screen(tab):
    o=[]
    def box(x,y,w,h,r,fill="url(#glass)",stroke="#ffffff38"): o.append(f'<rect x="{x}" y="{y}" width="{w}" height="{h}" rx="{r}" fill="{fill}" stroke="{stroke}"/>')
    def text(x,y,s,size,c="#EDEEF3",anchor="middle",bold=False): o.append(f'<text x="{x}" y="{y}" font-size="{size}" fill="{c}" text-anchor="{anchor}" font-weight="{700 if bold else 400}">{s}</text>')
    def ic(n,cx,cy): o.append(f'<path transform="translate({cx-12},{cy-12})" d="{icon(n)}" fill="none" stroke="#EDEEF3" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>')
    o.append(f'<rect width="{W}" height="{H}" fill="url(#bg)"/>')
    for x,y,r,g in [(.95,.08,.85,"a"),(0,.48,.95,"b"),(.85,.92,.8,"c")]: o.append(f'<circle cx="{x*W}" cy="{y*H}" r="{r*W}" fill="url(#{g})"/>')
    box(20,36,353,66,20); text(38,66,"AryanTV",18,anchor="start"); text(38,87,"192.168.0.104  ·  connected",12,"#C3C6DA","start")
    box(20,116,353,44,22)
    for i,n in enumerate(["Buttons","Touchpad","Type"]):
        w=345/3; x=24+i*w
        if i==tab: box(x,120,w,36,18,"url(#accent)","none")
        text(x+w/2,143,n,14,"#0B0C10" if i==tab else "#C3C6DA")
    def row(y,items,accent_first=False):
        n=len(items); w=(353-10*(n-1))/n
        for i,it in enumerate(items):
            x=20+i*(w+10); acc=accent_first and i==0
            box(x,y,w,58,20,"url(#accent)" if acc else "url(#glass)","none" if acc else "#ffffff38")
            if it.startswith("ic_"): ic(it,x+w/2,y+29)
            elif it.startswith("▶"): text(x+w/2,y+35,it,15,"#FF5A5F")
            else: text(x+w/2,y+(38 if len(it)==1 else 35),it,26 if it in "−+" else 15,"#0B0C10" if acc else "#EDEEF3")
    if tab==0:
        bot=H-16-58*3-20-12; cx,cy=W/2,(172+bot)/2; r=min(353,bot-172)/2*.94
        o.append(f'<circle cx="{cx}" cy="{cy}" r="{r}" fill="url(#glass)" stroke="#ffffff45"/><circle cx="{cx}" cy="{cy}" r="{r*.42}" fill="url(#knob)" stroke="#ffffff45"/>')
        text(cx,cy+r*.05,"OK",r*.14,bold=True); a=r*.07
        for i in range(4): o.append(f'<path transform="rotate({i*90} {cx} {cy})" d="M{cx-a},{cy-r*.7+a/2} L{cx},{cy-r*.7-a/2} L{cx+a},{cy-r*.7+a/2}" fill="none" stroke="#C3C6DA" stroke-width="{r*.022}" stroke-linecap="round"/>')
        y=bot+12
        row(y,["ic_back","ic_home","ic_menu","ic_source"]); row(y+68,["−","ic_mute","+"]); row(y+136,["▶  YouTube","ic_keyboard","ic_apps"])
    else:
        bot=H-16-58*2-20
        box(20,172,353,bot-172,24); text(38,204,"Type or speak, then send it to the TV",16,"#8D90A8","start")
        row(bot+10,["Search on TV","Type into TV box"],True); row(bot+78,["ic_mic","⌫","Enter","Clear"])
    return "".join(o)
defs='<defs><linearGradient id="bg" x1="0" y1="0" x2="0" y2="1"><stop stop-color="#171338"/><stop offset="1" stop-color="#07111F"/></linearGradient>'
for i,c in [("a","#6D4AFF"),("b","#00B8D4"),("c","#E0408F")]:
    defs+=f'<radialGradient id="{i}"><stop stop-color="{c}" stop-opacity="{.53 if i=="a" else .4}"/><stop offset="1" stop-color="{c}" stop-opacity="0"/></radialGradient>'
for i,a,b in [("glass",.19,.05),("knob",.33,.09)]:
    defs+=f'<linearGradient id="{i}" x1="0" y1="0" x2="1" y2="1"><stop stop-color="#fff" stop-opacity="{a}"/><stop offset="1" stop-color="#fff" stop-opacity="{b}"/></linearGradient>'
defs+='<linearGradient id="accent"><stop stop-color="#9D7BFF"/><stop offset="1" stop-color="#4FD8EB"/></linearGradient></defs>'
svgs="".join(f'<svg width="{W}" height="{H}" viewBox="0 0 {W} {H}" style="border-radius:28px">{defs}{screen(t)}</svg>' for t in (0,2))
open("build/preview.html","w",encoding="utf-8").write(f'<!DOCTYPE html><meta charset="utf-8"><body style="margin:0;padding:12px;display:flex;gap:16px;background:#000;font-family:Roboto,Segoe UI,sans-serif">{svgs}')
