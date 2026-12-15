import sys, math
from PIL import Image, ImageDraw
src, out_txt, out_png = sys.argv[1:4]
im=Image.open(src).convert('RGB')
W,H=im.size
R=13.0
w=math.sqrt(3)*R
P={'D':(54,98,107),'S':(97,143,144),'P':(186,180,114),'Y':(198,150,88),'M':(136,146,100),'F':(96,116,76),'H':(140,120,98),'G':(112,104,94),'N':(214,208,188)}
cols=int(W/w); rows=int(H/(1.5*R))
small=im.resize((W//2,H//2),Image.BOX)
grid=[]
for r in range(rows):
    line=''
    for q in range(cols):
        cx=w*(q+0.5*(r%2))+w/2; cy=1.5*R*r+R
        box=(int((cx-R*.7)/2),int((cy-R*.7)/2),int((cx+R*.7)/2),int((cy+R*.7)/2))
        c=small.crop(box).resize((1,1),Image.BOX).getpixel((0,0))
        k=min(P,key=lambda k:sum((c[i]-P[k][i])**2 for i in range(3)))
        line+=k
    grid.append(line)
open(out_txt,'w').write('\n'.join(grid))
# preview
pv=Image.new('RGB',(W,H),(0,0,0)); d=ImageDraw.Draw(pv)
for r,line in enumerate(grid):
    for q,k in enumerate(line):
        cx=w*(q+0.5*(r%2))+w/2; cy=1.5*R*r+R
        pts=[(cx+R*math.cos(math.radians(60*i-30)),cy+R*math.sin(math.radians(60*i-30))) for i in range(6)]
        d.polygon(pts,fill=P[k],outline=(40,40,40))
pv.resize((900,780)).save(out_png)
from collections import Counter; print(cols,rows,Counter(''.join(grid)))
