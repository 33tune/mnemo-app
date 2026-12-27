from kit import *
random.seed(4)
HEART=art([".XX.XX.","XXXXXXX","XXXXXXX",".XXXXX.","..XXX..","...X..."])
# 1 the gate: a bar with scrolls on it, repeats downwards
g=G(30,60); g.rect(2,0,2,60).rect(6,0,1,60)
def scroll(y,f=1):
    g.stroke(curl(7,y+f*15,-88 if f>0 else 88,52,.012*f,.62*f,1.9),2.1)
    g.stroke(curl(7,y+f*13,-62 if f>0 else 62,20,-.02*f,-.75*f,1.4),1.7)
    g.stroke(curl(7,y+f*6,-10 if f>0 else 10,15,.05*f,.95*f,1.3),1.6)
scroll(14,1); scroll(46,-1)
g.rect(5,28,5,4).rect(1,28,4,1).rect(1,31,4,1); g.disc(14.5,30,2.2); g.stroke(curl(10,30,0,13,0,0),1.2); g.disc(24,30,1.6)
save('gate',g)
def roll(p0,h0,c,r,a0,turns,sgn,pull=.55,r1=1.2,n=260):
    """from p0 (heading h0 deg) into a spiral around c: enters at angle a0, turns `turns` times (sgn 1 = clockwise on screen)"""
    A=math.radians(a0); e=(c[0]+r*math.cos(A),c[1]+r*math.sin(A)); t=(-math.sin(A)*sgn,math.cos(A)*sgn); H=math.radians(h0); L=math.dist(p0,e)*pull
    pts=bez(p0,(p0[0]+math.cos(H)*L,p0[1]+math.sin(H)*L),(e[0]-t[0]*L,e[1]-t[1]*L),e)
    for i in range(n):
        q=i/n; a=A+sgn*q*turns*2*math.pi; k=r+(r1-r)*q; pts.append((c[0]+k*math.cos(a),c[1]+k*math.sin(a)))
    return pts
def sym(g,W):
    f=G(W*2,g.h); f.a[:,W:]=g.a; f.a[:,:W]=g.a[:,::-1]; return f
# 2 iron heart: headpiece, 100 wide (this is its right half, the axis at x = 0)
g=G(50,47)
g.stroke(roll((0,40),-62,(11,12),10.5,0,1.7,-1,.42),2.6,2)                 # the heart, that curls into itself
g.stroke(roll((5,38),-38,(33.5,18.5),8.6,-20,1.6,-1,.5),2.4,1.8)           # a wing
g.stroke(roll((4,41),-4,(41,37),7,60,1.55,-1,.5),2.2,1.7)                  # a foot
g.stroke(roll((18,29.500),0,(24.5,32.5),3.4,-90,1,1,.4,.8),1.6)
g.rect(0,34,3,13); g.disc(0,34,4,3); g.poly([(0,20),(3.4,25),(0,31),(-3.4,25)])
save('hierro',sym(g,50))
# 3 the fence: 44 per repeat
g=G(44,54)
def spear(x,top,w=2):
    g.rect(x-w//2,top+9,w,54-top-9); g.poly([(x,top),(x+3.6,top+6),(x,top+10),(x-3.6,top+6)]); g.rect(x-3,top+10,6,1); g.rect(x-w//2-1,top+12,w+2,1)
spear(22,0); spear(0,8); spear(44,8)
for x in (7,14,30,37): g.rect(x,30,1,24); g.disc(x+.5,29,1.5)
g.rect(0,33,44,2).rect(0,44,44,2)
for x in (3.7,11,18.300,25.700,33,40.300): g.disc(x,39.5,3.3); g.disc(x,39.5,1.9,on=False)
for s in (1,-1): g.stroke([(22+s*x,y) for x,y in roll((1,32),-70,(11,19),6.4,190,1.5,1,.5)],1.8,1.5)
for x0,s in ((0,1),(44,-1)): g.stroke([(x0+s*x,y) for x,y in roll((1,32),-20,(9,28.5),3,90,1.1,-1,.4,.8)],1.4)
save('reja',g)
# 4 the lattice: modules on a 20-cell grid
def node():
    n=G(17,17); yy,xx=np.mgrid[0:17,0:17]-8; r=np.abs(xx)**.62+np.abs(yy)**.62
    n.a=(r<4.0)&(r>2.72); n.a[(np.abs(xx)<2)&(np.abs(yy)>4)&(np.abs(yy)<8)]=True; n.a[(np.abs(yy)<2)&(np.abs(xx)>4)&(np.abs(xx)<8)]=True
    for a,b in ((-1,-1),(1,-1),(-1,1),(1,1)): n.a[8+b,8+a]=True
    n.a[(np.abs(xx)==8)&(np.abs(yy)%2==0)&(np.abs(yy)<3)]=True; n.a[(np.abs(yy)==8)&(np.abs(xx)%2==0)&(np.abs(xx)<3)]=True; return n
def oval():
    n=G(18,9); yy,xx=np.mgrid[0:9,0:18]; e=((xx-8.5)/8.8)**2+((yy-4)/4.4)**2; n.a=(e<1)&~((np.abs(yy-4)<2.2)&(((xx-8.5)/8.8)**2+((yy-4)/2.4)**2<1)); return n
def blk(): return art([".XX.XX.","XXX.XXX","XX...XX",".......","XX...XX","XXX.XXX",".XX.XX."])
def plus(): return art(["..X..","..X..","XXXXX","..X..","..X.."])
N,O,B,P=node(),oval(),blk(),plus()
g=G(120,176); at=lambda c,r:(c*26+0,r*24+3)
nodes=[(0,0),(1,0),(3,0),(4,0),(4,1),(4,2),(3,2),(4,3),(4,5),(4,6)]
nodes=[(c,r) for c,r in nodes if (c,r)!=(3,2)]
for c,r in nodes:
    x,y=at(c,r); g.put(N,x,y)
    if (c+1,r) in nodes: g.put(O.a[:, 4:14],x+16,y+4)
    if (c,r+1) in nodes: g.put(O.a.T[5:13,:],x+4,y+16)
for x,y in ((47,8),(62,14),(94,23),(94,58),(109,106),(94,110),(94,132)): g.put(B,x,y)
for x,y in ((66,4),(72,24),(94,38),(112,104),(94,92),(40,24),(8,24)): g.put(P,x,y)
save('malla',g)
g=G(60,40); rnd=random.Random(9)
for _ in range(26):
    x,y=rnd.randrange(56),rnd.randrange(38); g.rect(x,y,rnd.choice([1,2,3,8,12]),rnd.choice([1,1,1,2]))
g.disc(12,12,4,5); g.rect(6,14,13,2); g.disc(44,28,3); g.rect(49,26,4,4); g.rect(50,27,2,2,False); g.rect(55,26,4,4); g.rect(56,27,2,2,False)
save('manchas',g)
# 5 diamond stars
def star(r):
    n=2*r+1; s=G(n,n); yy,xx=np.mgrid[0:n,0:n]-r
    def dia(cx,cy,q): s.a[(np.abs(xx-cx)+np.abs(yy-cy))<=q]=True
    q=max(1,round(r*.2)); dia(0,0,q); d=q
    while True:
        q2=max(0,q-1); d+=q+q2+1 if q2 else q+2
        if d+q2>r: break
        for a,b in ((d,0),(-d,0),(0,d),(0,-d)): dia(a,b,q2)
        q=q2
    d=max(2,round(r*.28))
    k=d
    while k<=r*.74:
        for a in (k,-k):
            for b in (k,-k): dia(a,b,0)
        k+=2
    return s
for r in (22,14,8,5): save(f'estrella{r}',star(r))
# 14 the big heart of a card, with filigree cut out of it
def big(q,k):
    q.disc(16+k*.0,16.5,15.5-k); q.disc(44,16.5,15.5-k); q.poly([(2+k*1.15,22.5),(58-k*1.15,22.5),(30,55-k*1.5)]); q.poly([(14,17),(46,17),(30,32)]); return q
g=big(G(60,56),0); l1,l2=big(G(60,56),3),big(G(60,56),4.3); g.a&=~(l1.a&~l2.a)
c=G(30,56)
c.stroke(roll((1,45),-60,(12.5,17.5),7.5,0,1.6,-1,.42),1.8,1.4); c.stroke(roll((1.5,33),-70,(5,25),2.8,0,1.1,-1,.4,.7),1.2); c.disc(0,13,1.6,3.6); c.rect(0,34,1,12)
f=G(60,56); f.a[:,30:]=c.a; f.a[:,:30]=c.a[:,::-1]; g.a&=~f.a
save('naipe',g)
save('corazon',type('H',(),{})() if 0 else (lambda q:(q.put(HEART,0,0),q)[1])(G(7,6)))
PICA=art(["...X...","..XXX..",".XXXXX.","XXXXXXX","XXXXXXX",".X.X.X.","..XXX.."]); save('pica',(lambda q:(q.put(PICA,0,0),q)[1])(G(7,7)))
# 15 harlequin column, repeats downwards
g=G(24,40)
for cy in (0,20,40): g.poly([(12,cy-9.4),(22.500,cy),(12,cy+9.4),(1.5,cy)])
save('rombo',g)
g=G(24,40)
for cy in (10,30):
    g.poly([(24,cy-9.4),(34,cy),(24,cy+9.4),(13.500,cy)]); g.poly([(0,cy-9.4),(10.500,cy),(0,cy+9.4),(-10,cy)])
save('rombo2',g)
import json; json.dump(SIZES,open('s1.json','w'))
W=Image.new('RGB',(1500,900),(120,120,120)); x=y=m=0
for n in SIZES:
    i=Image.open(f'out/{n}.png'); 
    if x+i.width>1500: x=0;y+=m+8;m=0
    W.paste(i,(x,y)); x+=i.width+8; m=max(m,i.height)
W.save('sheet1.png')
