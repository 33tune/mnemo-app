import numpy as np, math, os, random
from PIL import Image, ImageDraw, ImageFont
S=8
OUT=os.path.join(os.path.dirname(os.path.abspath(__file__)),'out')
class G:
    """a board of w x h cells; draws at 8x and keeps the cells that are at least half covered"""
    def __init__(s,w,h): s.w,s.h=w,h; s.a=np.zeros((h,w),bool)
    def _lay(s,fn,on=True,th=.5):
        im=Image.new('L',(s.w*S,s.h*S),0); fn(ImageDraw.Draw(im)); m=np.asarray(im.resize((s.w,s.h),Image.BOX))>255*th
        if on: s.a|=m
        else: s.a&=~m
        return s
    def stroke(s,pts,w=2,w1=None,on=True):
        w1=w if w1 is None else w1; n=len(pts)
        def f(d):
            for i,(x,y) in enumerate(pts):
                r=(w+(w1-w)*i/max(1,n-1))*S/2; d.ellipse([x*S-r,y*S-r,x*S+r,y*S+r],fill=255)
        return s._lay(f,on,.42)
    def poly(s,p,on=True): return s._lay(lambda d:d.polygon([(x*S,y*S) for x,y in p],fill=255),on)
    def disc(s,x,y,rx,ry=None,on=True): ry=rx if ry is None else ry; return s._lay(lambda d:d.ellipse([(x-rx)*S,(y-ry)*S,(x+rx)*S,(y+ry)*S],fill=255),on)
    def rect(s,x,y,w,h,on=True): s.a[max(0,y):y+h,max(0,x):x+w]=on; return s
    def put(s,b,x,y,on=True):
        b=b.a if isinstance(b,G) else b; h,w=b.shape
        for j in range(h):
            for i in range(w):
                if b[j,i] and 0<=y+j<s.h and 0<=x+i<s.w: s.a[y+j,x+i]=on
        return s
    def mirror(s,axis=None):  # left half onto the right
        s.a|=s.a[:,::-1]; return s
def art(rows): return np.array([[c not in ' .' for c in r] for r in rows])
def curl(x,y,ang,L,k0,k1,p=1.6,n=500):
    """a wrought-iron curl: starts at (x,y) heading ang (deg, 0 = right, 90 = down); its curvature grows from k0 to k1"""
    t=math.radians(ang); pts=[(x,y)]; ds=L/n
    for i in range(n):
        t+=(k0+(k1-k0)*(i/n)**p)*ds; x+=math.cos(t)*ds; y+=math.sin(t)*ds; pts.append((x,y))
    return pts
def bez(p0,p1,p2,p3,n=200): return [tuple((1-t)**3*a+3*(1-t)**2*t*b+3*(1-t)*t*t*c+t**3*d for a,b,c,d in zip(p0,p1,p2,p3)) for t in np.linspace(0,1,n)]
def trace(a):
    """outline of the lit cells as one path: no seams between cells at any scale"""
    h,w=a.shape; P=np.pad(a,1); nxt={}
    def add(p,q): nxt.setdefault(p,[]).append(q)
    for y in range(h):
        for x in range(w):
            if not a[y,x]: continue
            if not P[y,x+1]: add((x,y),(x+1,y))
            if not P[y+1,x+2]: add((x+1,y),(x+1,y+1))
            if not P[y+2,x+1]: add((x+1,y+1),(x,y+1))
            if not P[y+1,x]: add((x,y+1),(x,y))
    d=''
    while nxt:
        s=next(iter(nxt)); loop=[s]; p=s; di=None
        while True:
            c=nxt[p]; 
            q=c.pop(0) if len(c)==1 or di is None else c.pop(min(range(len(c)),key=lambda i:0 if (c[i][0]-p[0],c[i][1]-p[1])==(-di[1],di[0]) else 1))
            if not c: del nxt[p]
            di=(q[0]-p[0],q[1]-p[1]); p=q
            if p==s: break
            loop.append(p)
        co=[loop[i] for i in range(len(loop)) if (loop[i][0]-loop[i-1][0],loop[i][1]-loop[i-1][1])!=(loop[(i+1)%len(loop)][0]-loop[i][0],loop[(i+1)%len(loop)][1]-loop[i][1])]
        d+=f'M{co[0][0]} {co[0][1]}'
        for u,v in zip(co,co[1:]): d+=f'h{v[0]-u[0]}' if v[1]==u[1] else f'v{v[1]-u[1]}'
        d+='z'
    return d
SIZES={}
def save(name,*layers):
    """one ink (black, used as a mask) or [(color, board), …]"""
    if isinstance(layers[0],G): layers=[('#000',layers[0])]
    w,h=layers[0][1].w,layers[0][1].h; SIZES[name]=[w,h]
    open(f'{OUT}/{name}.svg','w').write(f'<svg xmlns="http://www.w3.org/2000/svg" width="{w*4}" height="{h*4}" viewBox="0 0 {w} {h}">'+''.join(f'<path fill="{c}" d="{trace(g.a)}"/>' for c,g in layers if g.a.any())+'</svg>')
    im=np.full((h,w,3),235,np.uint8)
    for c,g in layers:
        c=c if len(c)==7 else '#'+''.join(x*2 for x in c[1:]); im[g.a]=[int(c[i:i+2],16) for i in (1,3,5)]
    Image.fromarray(im).resize((w*4,h*4),0).save(f'{OUT}/{name}.png')
