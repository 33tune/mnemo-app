# Llamas en píxeles: 32 × 11 celdas, 4 cuadros uno abajo del otro. Un color por nivel de Invitados (public/insignias/fuego-N.png).
from PIL import Image
W,H,N=32,11,4
C={2:("#FFE08A","#FF9A3D","#C2410C"),3:("#FFD07A","#FF4A3D","#8E1220"),4:("#E8FBFF","#4DB4FF","#1B49B8"),5:("#FFFFFF","#C9D6FF","#6C78B8"),6:("#FFF6C8","#FFC93D","#B46A08")}
hx=lambda s:tuple(int(s[i:i+2],16) for i in (1,3,5))+(255,)
# lenguas: centro, medio ancho, alto en cada cuadro, hacia dónde se inclina la punta
T=[(4,4,(9,10,8,7),(0,1,1,0)),(12,3.4,(6,5,7,6),(1,0,-1,0)),(19,4.4,(10,8,9,11),(-1,0,1,0)),(27,3.8,(7,8,6,5),(0,-1,0,1))]
def inside(x,y,f,k):
    if k==0 and y<1: return True
    for c,w,hs,le in T:
        h=hs[f]*(1,.62,.34)[k]; ww=w*(1,.66,.36)[k]
        if y>=h: continue
        t=y/h; half=ww*(1-t)**.75*(1+.25*(t<.3)); cx=c+le[f]*t*1.6
        for o in (-W,0,W):
            if abs(x-(cx+o))<=half: return True
    return False
for lv,(a,b,c) in C.items():
    im=Image.new('RGBA',(W,H*N))
    for f in range(N):
        for y in range(H):
            for x in range(W):
                col=a if inside(x,y,f,2) else b if inside(x,y,f,1) else c if inside(x,y,f,0) else None
                if col: im.putpixel((x,H*f+H-1-y),hx(col))
    im.save(f'public/insignias/fuego-{lv}.png',optimize=True)
