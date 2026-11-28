from PIL import Image, ImageDraw, ImageFilter
import math, json
W,H,K=900,640,3
im=Image.new('RGBA',(W*K,H*K),(255,255,255,255))
cx,cy=W/2,H/2
# nuage électronique
cloud=Image.new('L',(W*K,H*K),0); d=ImageDraw.Draw(cloud)
for i in range(60):
    r=(280-i*4.2)*K; a=int(3+i*0.9)
    d.ellipse((cx*K-r,cy*K-r,cx*K+r,cy*K+r),fill=min(255,a))
cloud=cloud.filter(ImageFilter.GaussianBlur(12*K))
tint=Image.new('RGBA',(W*K,H*K),(120,150,210,255))
im=Image.composite(tint,im,cloud.point(lambda v:int(min(255,v*1.6))))
d=ImageDraw.Draw(im)
def ball(x,y,r,c,hi):
    for i in range(int(r*K),0,-1):
        t=i/(r*K)
        col=tuple(int(c[j]*t+hi[j]*(1-t)) for j in range(3))
        ox=(x-r*0.28*(1-t))*K; oy=(y-r*0.32*(1-t))*K
        d.ellipse((ox-i,oy-i,ox+i,oy+i),fill=col)
    d.ellipse(((x-r)*K,(y-r)*K,(x+r)*K,(y+r)*K),outline=(255,255,255),width=int(2.2*K))
R=27
P=(214,40,57); Ph=(255,170,175); N=(37,99,235); Nh=(170,200,255)
pos=[(0,0)]+[(50*math.cos(a),50*math.sin(a)) for a in [math.radians(30+60*k) for k in range(6)]]
kinds=['N','P','N','P','N','P','N']  # 3 protons, 4 neutrons
order=sorted(range(7),key=lambda i:pos[i][1])
for i in [1,2,3,4,5,6]+[0]:
    x,y=pos[i]; ball(cx+x,cy+y,R,P if kinds[i]=='P' else N,Ph if kinds[i]=='P' else Nh)
els=[(cx+200*math.cos(math.radians(a)),cy+190*math.sin(math.radians(a))) for a in (-35,95,205)]
for x,y in els:
    d.ellipse(((x-13)*K,(y-13)*K,(x+13)*K,(y+13)*K),fill=(30,36,51))
    d.ellipse(((x-6)*K,(y-8)*K,(x-1)*K,(y-3)*K),fill=(110,120,140))
im=im.convert('RGB').resize((W,H),Image.LANCZOS)
im.save('lithium.png')
from PIL import ImageFont
L=im.copy(); dl=ImageDraw.Draw(L)
try: f=ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf',24)
except: f=ImageFont.load_default()
x0,y0=640,520
for i,(c,t) in enumerate([((214,40,57),'proton'),((37,99,235),'neutron'),((30,36,51),'électron')]):
    y=y0+i*36; dl.ellipse((x0,y,x0+22,y+22),fill=c); dl.text((x0+34,y-2),t,fill=(30,36,51),font=f)
L.save('lithium_legende.png')
z={'noyau':[cx-90,cy-90,cx+90,cy+90],'electrons':[[x-30,y-30,x+30,y+30] for x,y in els]}
pct=lambda r:[round(r[0]/W*100,1),round(r[1]/H*100,1),round(r[2]/W*100,1),round(r[3]/H*100,1)]
print(json.dumps({'noyau':pct(z['noyau']),'el':[pct(e) for e in z['electrons']]}))
