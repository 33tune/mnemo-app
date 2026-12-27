from kit import *
import json, scipy.ndimage as nd
exec(open('m1.py').read().split('# 2 iron heart')[0].split('HEART=')[0]) if 0 else None
src=open('m1.py').read(); i=src.index('def roll'); j=src.index('# 2 iron heart'); exec(src[i:j])
# ── stained glass: 34 per repeat, a lancet window ──
W,H=34,40
def lancet(inset):
    g=G(W,H); cx=W/2; hw=14.5-inset; top=2+inset*1.25; sp=17
    im=np.zeros((H,W),bool)
    for y in range(H):
        for x in range(W):
            X,Y=x+.5-cx,y+.5
            if Y>=sp: ok=abs(X)<hw and Y<H-3-inset
            else:
                R=hw*1.55; ok=(X+R-hw)**2+(Y-sp)**2*(R*R-(R-hw)**2)/(sp-top)**2<R*R and (X-R+hw)**2+(Y-sp)**2*(R*R-(R-hw)**2)/(sp-top)**2<R*R
            im[y,x]=ok
    g.a=im; return g
o,i1=lancet(0),lancet(2); lead=G(W,H); lead.a=o.a&~i1.a; pane=i1.a.copy(); L=G(W,H)
L.disc(17,13.5,5.8); L.disc(17,13.5,4.6,on=False)
for a in range(0,360,60): L.stroke([(17+math.cos(math.radians(a+30))*r,13.5+math.sin(math.radians(a+30))*r) for r in np.linspace(1.4,5,20)],1)
L.rect(16,19,2,24).rect(0,28,34,1)
for s in (1,-1): L.stroke([(17+s*x,y) for x,y in bez((1,25),(4,19),(8,19),(12,25))],1)
for y0 in (19,28):
    for s in (0,1): 
        x0=5+s*13; L.stroke([(x0+t*11,y0+t*9) for t in np.linspace(0,1,40)],1); L.stroke([(x0+11-t*11,y0+t*9) for t in np.linspace(0,1,40)],1)
L.a&=pane; lead.a|=L.a; free=pane&~lead.a; lab,n=nd.label(free); r=np.random.RandomState(11); cols=[G(W,H) for _ in range(3)]
for k in range(1,n+1):
    m=lab==k; ys,xs=np.nonzero(m); x=int(abs(xs.mean()+.5-17)); y=int(ys.mean()); cols[[0,1,2,0,2,1,1,0,2,2,1,0][(x//2+int(y/4.6)*5)%12]].a|=m
save('vitral',lead); [save(f'vitral{q+1}',c) for q,c in enumerate(cols)]
# ── filet lace: blocks of 3 on a mesh, 45 per repeat; its lower edge in points ──
P=["XXXXXXXXXXXXXXX","...............","..XX...XX....X.",".XXXX.XXXX..X.X",".XXXXXXXXX...X.","..XXXXXXX......","...XXXXX....X..","....XXX....XXX.","X....X....X.X.X","XX.......XX...X",".XXX...XXX.....","...XXXXX......."]
IN=["XXXXXXXXXXXXXXX"]*9+["XXXXXXXXXXXXXXX",".XXXXXXXXX.....","...XXXXX......."]
P,IN=art(P),art(IN); h=len(P); g=G(45,h*3+4)
for y in range(h):
    for x in range(15):
        if P[y,x]: g.rect(x*3,y*3,3,3)
        elif IN[y,x] or (y<10): g.rect(x*3,y*3,3,1); g.rect(x*3,y*3,1,3)
for x in range(15):
    ys=[y for y in range(h) if (P[y,x] or IN[y,x])]; b=max(ys)*3+3; g.rect(x*3,b,3,1); g.a[b+2 if b+2<g.h else b,x*3+1]=True; g.a[min(b+1,g.h-1),x*3+1]=True
save('puntilla',g)
# ── a branch in flower, from the top right corner ──
W,H=112,62; br,lf,pe,ce,pl=[G(W,H) for _ in range(5)]
main=bez((113,3),(84,10),(66,2),(30,15)); br.stroke(main,3.4,1.8)
tw=[bez((94,7),(90,20),(98,30),(92,46)),bez((66,7),(58,16),(52,18),(46,30)),bez((106,5),(104,26),(110,40),(104,58)),bez((48,9),(36,6),(24,4),(12,5))]
for t in tw: br.stroke(t,2.1,1.5)
def leaf(x,y,a,l=11):
    t=math.radians(a); d=(math.cos(t),math.sin(t)); n=(-d[1],d[0]); q=[]
    for s in (1,-1):
        for k in np.linspace(0,1,9)[::s]: q.append((x+d[0]*l*k+n[0]*s*l*.30*math.sin(math.pi*k),y+d[1]*l*k+n[1]*s*l*.30*math.sin(math.pi*k)))
    lf.poly(q)
for x,y,a in ((92,20,200),(95,32,20),(93,40,160),(58,14,60),(50,24,170),(78,6,-120),(78,7,80),(36,12,110),(20,5,60),(24,4,-140),(107,30,170),(106,44,190),(105,20,150),(12,5,170),(46,30,120),(104,58,120),(92,46,70)): leaf(x,y,a)
def flower(x,y,r,rot=0):
    for k in range(5):
        t=math.radians(rot+k*72-90); pe.disc(x+math.cos(t)*r*.62,y+math.sin(t)*r*.62,r*.46)
    for k in range(5):
        t=math.radians(rot+k*72-54); pl.stroke([(x+math.cos(t)*u,y+math.sin(t)*u) for u in np.linspace(r*.25,r*.78,14)],.9)
    ce.disc(x,y,max(1,r*.2)); 
    if r>6:
        for k in range(5): t=math.radians(rot+k*72-90); ce.disc(x+math.cos(t)*r*.42,y+math.sin(t)*r*.42,.6)
for f in ((82,10,10,10),(101,24,8,40),(58,8,7,0),(91,47,6.5,20),(45,30,5.5,0),(104,57,4.5,15),(31,15,5.5,30),(11,6,4,0)): flower(*f)
pl.a&=pe.a; pe.a&=~pl.a; pe.a&=~ce.a; pl.a&=~ce.a; al=pe.a|ce.a|pl.a
lf.a&=~al; vein=nd.binary_dilation(al)&~al; lf.a&=~vein; br.a&=~al&~vein
save('rama',br); save('rama2',lf); save('rama3',pe); save('rama4',ce)
q=G(6,5); q.poly([(0,3),(3,0),(6,1),(5,4),(2,5)]); save('petalo',q)
# ── wings and a burning heart ──
W,H=54,40; g=G(W,H)
def feather(x,y,a,l,w):
    t=math.radians(a); p=bez((x,y),(x+math.cos(t)*l*.4,y+math.sin(t)*l*.4),(x+math.cos(t)*l*.8,y+math.sin(t)*l*.8-1),(x+math.cos(t+.25)*l,y+math.sin(t+.25)*l)); return p
fe=[(8,18,-36,44,9),(9,20,-23,41,8.4),(9,22,-9,36,7.8),(9,24,5,30,7.2),(8,26,21,23,6.4),(7,28,40,15,5.4)]
for k,(x,y,a,l,w) in enumerate(fe):
    p=feather(x,y,a,l,w); q=G(W,H); q.stroke(p,w,1.6); g.a&=~nd.binary_dilation(q.a); g.a|=q.a
    v=G(W,H); v.stroke(p[30:110],.9); g.a&=~v.a if k%2 else True
hh=G(W,H); hh.disc(6.2,19,6.8); hh.poly([(0,14),(12.6,21),(0,35)]); hh.rect(0,15,4,10); g.a&=~nd.binary_dilation(hh.a,iterations=2); 
wing=G(W,H); wing.a=g.a.copy(); fw=G(W*2,H); fw.a[:,W:]=g.a; fw.a[:,:W]=g.a[:,::-1]; save('alas',fw)
c=G(W*2,H); c.a[:,W:]=hh.a; c.a[:,:W]=hh.a[:,::-1]; fl=G(W*2,H)
for x,t,w in ((54,1,3.6),(49.5,5,2.8),(58.5,5,2.8)): fl.stroke(bez((54,15),(x+4,11),(x-4,7),(x,t)),w,1)
c.a|=fl.a; cr=G(W*2,H); 
for s in (1,-1): cr.stroke([(54+s*x,y) for x,y in bez((0,26),(5,26),(9,24),(12,20))],1)
cr.stroke([(54+math.cos(a)*1,18+a) for a in np.linspace(0,.1,2)],1); c.a&=~cr.a; save('alas2',c)
# ── sketchbook: a cross in charcoal, a chain of curls, outlines in ballpoint ──
W,H=68,170; r=np.random.RandomState(2); g=G(W,H); n=r.rand(H,W); yy,xx=np.mgrid[0:H,0:W]
dens=.72+.25*np.sin(yy/13)+.12*np.sin(yy/4.1+xx/3); ver=(xx>=6)&(xx<14); hor=(yy>=18)&(yy<26)&(xx<56)
sl=lambda d,l:(np.abs(d)<.6)
g.a=(ver|hor)&(n<dens); g.a[(xx==10)&ver]=False; g.a[(yy==22)&hor]=False
for y0 in range(0,H,38): 
    for k in range(12): g.a[min(H-1,y0+k),6:6+max(0,2-k//5)]=False; g.a[min(H-1,y0+k),14-max(0,2-k//5):14]=False
save('carbon',g)
ch=G(14,14); 
for s in (1,-1): ch.stroke([(7+s*x,y) for x,y in roll((0,0),75,(3.6,3.6),2.4,40,.9,-1,.5,.9)],1); ch.stroke([(7+s*x,14-y) for x,y in roll((0,0),75,(3.6,3.6),2.4,40,.9,-1,.5,.9)],1)
save('eslabon',ch)
b=G(48,50)
def petals(x,y,k,rot):
    for a,l in ((0,13),(48,10),(100,12),(180,14),(228,10),(280,12)):
        t=math.radians(a+rot); cx,cy=x+math.cos(t)*l*.62,y+math.sin(t)*l*.62; p=[]
        for q in np.linspace(0,2*np.pi,120): u,v=math.cos(q)*l*.6,math.sin(q)*l*.25*(1+.3*math.cos(q)); p.append((cx+u*math.cos(t)-v*math.sin(t),cy+u*math.sin(t)+v*math.cos(t)))
        b.stroke(p,1)
petals(17,33,1,-40); petals(28,19,1,-28)
save('trazo',b)
# ── a system message in the shape of a cross ──
T=["un error de tipo sueno ha","sido detectado y tu noche","se cerro para no perderse","","NO_TE_VAYAS_TODAVIA","","si es la primera vez que","ves esta pantalla, respira","y vuelve a empezar. si ya","la viste antes, segui estos","pasos: baja el volumen","guarda lo que escribiste","no borres sus mensajes","","informacion tecnica:","*** 0x000000E3 (0x03:00)","*** corazon.sys 3DDD9","volcando recuerdos...","listo. llama a un amigo"]
def tx(w,h,dx,dy,rows):
    im=Image.new('1',(w,h),0); d=ImageDraw.Draw(im); d.fontmode='1'; f=ImageFont.load_default_imagefont() if hasattr(ImageFont,'load_default_imagefont') else ImageFont.load_default()
    for k,t in enumerate(rows): d.text((dx,dy+k*10),t,font=f,fill=1)
    return np.asarray(im)
g=G(86,190); g.rect(54,0,24,190).rect(0,8,86,21); t=tx(86,190,1,-12,T); g.a&=~t; save('pantalla',g)
json.dump(SIZES,open('s3.json','w'))
W=Image.new('RGB',(1500,1700),(120,120,120)); x=y=m=0
for n in SIZES:
    i=Image.open(f'out/{n}.png')
    if x+i.width>1500: x=0;y+=m+8;m=0
    W.paste(i,(x,y)); x+=i.width+8; m=max(m,i.height)
W.crop((0,0,1500,700)).save('sheet3.png')
