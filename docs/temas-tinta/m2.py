from kit import *
import json, base64, glob
from fontTools.ttLib import TTFont
rnd=random.Random(12); nr=np.random.RandomState(5)
SH={}
# ── the font: OFL (DotGothic16), only used to draw our own sentences ──
F='fonts/package/files/'  # npm pack @fontsource/dotgothic16 (OFL), desempaquetado en ./fonts
def glyphs(text):
    left=set(text); out={}
    for f in [F+'dotgothic16-japanese-400-normal.woff2']+glob.glob(F+'*japanese-400-normal-*.woff2'):
        if not left: break
        t=TTFont(f); cm=t.getBestCmap(); hit=[c for c in left if ord(c) in cm]
        if hit:
            t.flavor=None; t.save('_t.ttf'); ft=ImageFont.truetype('_t.ttf',16)
            for c in hit:
                im=Image.new('1',(16,18),0); d=ImageDraw.Draw(im); d.fontmode='1'; d.text((0,0),c,font=ft,fill=1); out[c]=np.asarray(im); left.discard(c)
    assert not left,left; return out
A="眠れない夜は文字になる。まだ寝たくない。"; B="だれか起きてる？ここにいるよ。返事を待っている。"
gl=glyphs(A+B)
def col(txt,H,off):
    g=G(16,H); y=-off; i=0
    while y<H:
        c=gl[txt[i%len(txt)]]
        for j in range(18):
            if 0<=y+j<H: g.a[y+j,:]|=c[j]
        y+=17; i+=1
    return g
H=17*21
g=G(20,H); g.put(col(A,H,0),2,0); save('voces',g)
g=G(20,17*23); g.put(col(B[9:]+B[:9],17*23,9),2,0); save('voces2',g)
# ── eyes ──
def eye(r):
    hw,hh=r*1.5,r*.78; w,h=int(hw*2)|1,int(hh*2)|1; q=G(w,h); cx,cy=w/2,h/2
    for y in range(h):
        for x in range(w):
            u=abs(x+.5-cx)/hw; v=(y+.5-cy)/hh
            if u<=1 and abs(v)<=max((1-u**1.7)**.9, .16 if u<.99 else 0): q.a[y,x]=True
    if r>=6:
        q.disc(cx,cy,hh*.92,hh*.92,on=False).disc(cx,cy,hh*.70,hh*.70).disc(cx,cy,hh*.42,hh*.42,on=False)
        n=max(1,round(r/7)); q.rect(int(cx-hh*.42),int(cy-hh*.5),n+1,n,on=False).rect(int(cx-hh*.1),int(cy-hh*.2),n,n)
    elif r>=3.4: q.disc(cx,cy,hh*.72,hh*.72,on=False).rect(int(cx),int(cy),1,1)
    else: q.rect(int(cx),int(cy)-0,1,1,on=False)
    return q
W,H=126,50; g=G(W,H)
want=[(13,17,19),(10,60,13),(12,103,16),(7,40,30),(7.5,79,31),(5.5,10,38),(5,58,37),(5,117,35),(3.6,28,42),(3.6,95,40),(3,72,45),(2.6,46,45),(2.6,108,46),(4.4,39,7),(4,80,6),(3,122,5)]
for r,x,y in want: e=eye(r); g.put(e,x-e.w//2,y-e.h//2)
save('ojos',g)
for r in (9,6): save(f'ojo{r}',eye(r))
# ── splash ──
def splash(w,h,cx,cy,R,drops,seed,arms=15):
    r=np.random.RandomState(seed); g=G(w,h); n=720; th=np.linspace(0,2*np.pi,n,endpoint=False)
    rad=np.ones(n)*R
    for k in range(2,9): rad+=R*.10/k**.5*np.sin(k*th+r.uniform(0,7))*r.uniform(.4,1.2)
    for _ in range(arms):
        a=r.uniform(0,2*np.pi); wd=r.uniform(.035,.12); ln=R*r.uniform(.1,.5); dd=np.angle(np.exp(1j*(th-a))); rad+=ln*np.exp(-(dd/wd)**2)
    g.poly([(cx+q*math.cos(t),cy+q*math.sin(t)) for q,t in zip(rad,th)])
    for _ in range(drops):
        a=r.uniform(0,2*np.pi); q=R*(1.15+r.exponential(.55)); s=max(.9,min(4.2,R*.16*r.exponential(1))*(1.5-min(1.1,q/R/2.6)))
        x,y=cx+q*math.cos(a),cy+q*math.sin(a)
        if r.rand()<.12: g.stroke([(x+math.cos(a)*u,y+math.sin(a)*u) for u in np.linspace(0,s*4,30)],s*1.3,.7)
        else: g.disc(x,y,s,s*r.uniform(.8,1.1))
    return g
save('mancha',splash(112,64,90,12,17,130,21,9)); save('mancha2',splash(48,34,3,33,9,90,8,12))
# ── rust: two inks, 128 per repeat ──
W,H=128,50; x=np.arange(W)
def wavy(seed,amp,ks): 
    r=np.random.RandomState(seed); return sum(np.sin(2*np.pi*k*x/W+r.uniform(0,7))*r.uniform(.4,1)*amp/k**.55 for k in ks)
edge=11+wavy(2,4.2,range(1,14)); 
r=np.random.RandomState(6)
for c,l,wd in ((9,20,2.2),(24,9,3.5),(38,27,2.4),(41,18,3.2),(58,12,3),(74,24,2),(79,33,2.6),(97,14,4),(112,26,2.3),(121,9,3)):
    dd=(x-c+W/2)%W-W/2; edge=np.maximum(edge,(8+l)*np.exp(-(dd/wd)**4*0.55)+3*np.exp(-(dd/(wd*2.6))**2)+6)
out=G(W,H); inn=G(W,H); yy=np.arange(H)[:,None]; out.a=yy<edge[None]; 
drops=[(17,25,2,3.4),(31,33,1.5,2.2),(48,24,3.4,4.4),(50,34,1.6,3),(66,28,2.2,3),(88,23,2.6,3.6),(89,33,1.3,2),(104,29,2,4.4),(105,39,1.1,1.6),(28,42,1,1.6),(62,40,1.4,2),(126,30,1.6,2.8),(12,41,1.2,1.8)]
for a,b,p,q in drops: out.disc(a,b,p,q)
import scipy.ndimage as nd
er=nd.binary_erosion(np.pad(np.concatenate([out.a]*3,1),((3,0),(0,0)),constant_values=True),iterations=2)[3:,W:2*W]
hol=nd.gaussian_filter(np.random.RandomState(3).randn(H,W*3),2.2)[:,W:2*W]; er&=~(hol>.155)
inn.a=er; save('oxido',out); save('oxido2',inn)
# ── flower crosses: a sheet of four, full color ──
FL=art([".XX.XX.","XXXXXXX","XX...XX",".X...X.","XX...XX","XXXXXXX",".XX.XX."]); FC=art([".X.","XXX",".X."])
FS=art([".X.","X.X",".X."]); LF=art(["..XX",".XXX","XXX.","X..."])
def cross(kind):
    b=G(27,44)
    if kind==0:
        b.rect(10,5,7,34).rect(5,13,17,7)
        for a,c in ((13.5,5),(13.5,39),(4.5,16.5),(22.5,16.5)):
            for p,q in ((0,-2.4),(0,2.4),(-2.4,0),(2.4,0)): b.disc(a+p,c+q,2.9)
    elif kind==1: b.rect(9,1,9,42).rect(1,11,25,9)
    else: b.rect(10,1,7,42).rect(3,11,21,7); b.poly([(13.5,0),(19,4),(8,4)]); b.poly([(13.5,44),(19,40),(8,40)]); b.poly([(0,14.5),(5,9),(5,20)]); b.poly([(27,14.5),(22,9),(22,20)])
    return b
def dress(kind,base,line,fl,ce,lf,seed):
    b=cross(kind); r=random.Random(seed); er=nd.binary_erosion(b.a); L=G(27,44); L.a=b.a&~er; f,c,l=G(27,44),G(27,44),G(27,44)
    spots=[(13,15),(13,26),(12,36),(5,15),(21,15),(14,6)]
    for i,(x,y) in enumerate(spots):
        x+=r.choice([-1,0,1]); y+=r.choice([-1,0,1])
        for s in (-1,1): q=LF if s>0 else LF[:,::-1]; l.put(q,x+(2 if s>0 else -5),y+2) ; 
        if i in (0,2) or i==5: f.put(FL,x-3,y-3); c.put(FC,x-1,y-1)
        else: f.put(FS,x-1,y-1); c.put(np.ones((1,1),bool),x,y)
    for q in (f,c,l): q.a&=er
    l.a&=~nd.binary_dilation(f.a)
    return [(base,b),(line,L),(lf,l),(fl,f),(ce,c)]
def place(items,w,h):
    out=[]
    for x,y,ls in items:
        for c,q in ls: b=G(w,h); b.put(q,x,y); out.append((c,b))
    return out
ST=art(["....X....","....X....","...XXX...","XXXXXXXXX",".XXXXXXX.","..XXXXX..","..XXXXX..",".XXX.XXX.",".X.....X."]); SO=ST&~nd.binary_erosion(ST)
its=[(3,2,dress(0,'#c9a3d6','#5b3a72','#e2455a','#ffe9a8','#2f7f56',1)),(34,8,dress(1,'#b9d35a','#4f6420','#c22c66','#ffe3ee','#3d7a2c',2)),(65,1,dress(2,'#f2b3bd','#93304a','#3f6fc4','#fff3b8','#2f8060',3)),(96,7,dress(1,'#2f77a6','#143c58','#e9eef2','#e2455a','#a5d472',5))]
def one(a,c): q=G(9,9); q.put(a,0,0); return [(c,q)]
its+=[(28,2,one(SO,'#2a2333')),(59,33,one(ST,'#7a4fd0')),(91,36,one(SO,'#2a2333')),(29,43,one(ST,'#e2455a')),(118,43,one(ST,'#e39a2d')),(60,4,one(ST,'#2f77a6'))]
save('cruces',*place(its,128,54))
json.dump(SIZES,open('s2.json','w'))
W=Image.new('RGB',(1500,1500),(120,120,120)); x=y=m=0
for n in SIZES:
    i=Image.open(f'out/{n}.png')
    if n.startswith('voces'): i=i.crop((0,0,i.width,360))
    if x+i.width>1500: x=0;y+=m+8;m=0
    W.paste(i,(x,y)); x+=i.width+8; m=max(m,i.height)
W.crop((0,0,1500,y+m)).save('sheet2.png')
