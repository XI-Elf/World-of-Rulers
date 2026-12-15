#!/usr/bin/env python3
"""Paint 7 deterministic 384 px swatches per surface type. No vegetation."""
from pathlib import Path
import hashlib, json, math
import numpy as np
from PIL import Image, ImageDraw, ImageFont

ROOT = Path(__file__).resolve().parents[1]
N = 384
VARIANTS = 7
MATERIALS = [
    ('loam', 'Суглинок', (147,128,94), 'crumb'),
    ('clay', 'Глина', (153,118,88), 'clay'),
    ('sand', 'Пісок', (192,167,115), 'sand'),
    ('silt', 'Річковий намул', (128,125,91), 'silt'),
    ('peat', 'Торф', (98,95,68), 'peat'),
    ('gravel', 'Гравій', (150,140,115), 'gravel'),
    ('rock', 'Скельна порода', (138,124,107), 'rock'),
    ('snow', 'Сніг і мерзлий ґрунт', (209,215,206), 'snow'),
    ('chalk', 'Вапняковий ґрунт', (176,151,107), 'chalk'),
    ('abyss', 'Океанічна безодня', (48,78,97), 'abyss'),
    ('sea', 'Відкрите море', (73,115,134), 'sea'),
    ('shelf', 'Морське мілководдя', (117,157,158), 'shelf'),
    ('river', 'Річкова вода', (59,116,141), 'river'),
]
Y,X = np.mgrid[0:N,0:N] / N

def smooth(t):
    return t*t*(3-2*t)

def field(rng, cells, x=X, y=Y):
    a=rng.random((cells,cells))
    u=x*cells;v=y*cells; i=np.floor(u).astype(np.int32); j=np.floor(v).astype(np.int32)
    du=smooth(u-i); dv=smooth(v-j)
    return ((1-du)*a[j%cells,i%cells]+du*a[j%cells,(i+1)%cells])*(1-dv)+((1-du)*a[(j+1)%cells,i%cells]+du*a[(j+1)%cells,(i+1)%cells])*dv

def color(base,delta,shift=(0,0,0)):
    return tuple(int(max(0,min(255,l+delta+s))) for l,s in zip(base,shift))

def periodic_ellipse(paint,box,rgba):
    x0,y0,x1,y1=box
    for sx in (-N,0,N):
        for sy in (-N,0,N):
            if x1+sx>=0 and x0+sx<N and y1+sy>=0 and y0+sy<N:
                paint.ellipse([x0+sx,y0+sy,x1+sx,y1+sy], fill=rgba)

def swatch(mat, idx, v):
    name,_,base,kind=mat
    rng=np.random.default_rng(190101+idx*401+v*167)
    primary=field(rng,4+v%3); mids=field(rng,16+(v*3)%7)
    coarse=field(rng,37); fine=field(rng,86); micro=field(rng,159)
    dx=np.roll(mids,-2,axis=1)-np.roll(mids,2,axis=1);dy=np.roll(mids,-2,axis=0)-np.roll(mids,2,axis=0)
    hue=(primary-.5)*11+(mids-.5)*7
    mat_noise=(primary-.5)*19+(mids-.5)*11+(coarse-.5)*9+(fine-.5)*8+(micro-.5)*7
    angle=[.12,.74,1.25,2.11,2.78,3.22,4.03][v]
    u=math.cos(angle)*X+math.sin(angle)*Y
    vv=math.sin(angle)*X-math.cos(angle)*Y
    veins=field(rng,6, u+primary*.14, vv*2.1+mids*.055)
    wet=np.maximum(0,.55-primary); shadow=(-dx*.74-dy*.61)*29
    hue_shift=np.array([4,-2,-5], dtype=np.float32)
    if kind in ('abyss','sea','shelf','river'):
        bent=field(rng,9,u*.66,vv*3.2+primary*.23)
        wave=np.sin((u*(6+v*.7)+vv*3.0+primary*1.32+bent*.43)*2*np.pi)
        spark=np.maximum(wave,0)**8
        amplitude={'abyss':2.1,'sea':4.2,'shelf':6.3,'river':4.7}[kind]
        mat_noise=(primary-.5)*6+(bent-.5)*(5+amplitude)+(fine-.5)*4+(wave*.25+spark*.70)*amplitude
        shadow*=.20
        hue_shift=np.array([1.,3.0,4.0])
        if kind=='shelf':
            mat_noise+=np.exp(-((bent-.44)/.04)**2)*4*(.3+.7*primary)
    elif kind=='sand':
        phase=(u*(12+v)+vv*2+primary*1.9+veins*.75)*2*np.pi
        ripples=np.sin(phase)*.57+np.sin(phase*1.9)*.13
        mat_noise+=ripples*(6+8*primary+4*veins) + (fine-.5)*12
        hue_shift=np.array([5,1,-4])
    elif kind=='clay':
        dry_edges=np.minimum(np.abs(veins-.51),np.abs(veins-.68))
        mat_noise-=np.exp(-(dry_edges/.021)**2)*21
        mat_noise+=np.exp(-((dry_edges-.027)/.016)**2)*10+(veins-.5)*18
    elif kind=='silt':
        mat_noise+=(field(rng,9,u*1.7,vv*5)-.5)*15 + (wet-.15)*23
        hue_shift=np.array([2,3,7], dtype=np.float32)
    elif kind=='peat':
        mat_noise+=(field(rng,11,u*1.2,vv*5.7)-.5)*19+(wet-.15)*28
        hue_shift=np.array([8,8,-6])
    elif kind=='gravel':
        mat_noise+=(coarse-.5)*21+(fine-.5)*14
    elif kind=='rock':
        v2=field(rng,10,u*.9+veins*.23,vv*4.0+primary*.15)
        edges=np.minimum(np.abs(v2-.5),np.abs(v2-.72))
        mat_noise+=(veins-.5)*31+(v2-.5)*25-np.exp(-(edges/.027)**2)*22
        shadow+=(-np.roll(v2,2,axis=1)+np.roll(v2,-2,axis=1))*38
    elif kind=='snow':
        drift=field(rng,5,u,vv*2.5+primary*.18)
        mat_noise+=(drift-.55)*25+np.minimum(0,(primary-.23)*80)
        shadow*=.62
        hue_shift=np.array([-.5,3,9], dtype=np.float32)
    elif kind=='chalk':
        mat_noise+=(veins-.5)*28+np.maximum(0,coarse-.52)*18
    else:
        mat_noise+=(mids-.5)*12+(fine-.5)*16
    spread=np.array([1.0,.94,.82])
    shade_variation=([-3,2,-2,3,0,2,-1] if kind in ('abyss','sea','shelf','river') else [-7,4,-4,9,0,6,-2])[v]
    rgb=np.array(base)+shade_variation+(mat_noise+shadow)[:,:,None]*spread+hue[:,:,None]*hue_shift/6
    im=Image.fromarray(np.clip(rgb,0,255).astype(np.uint8),'RGB')
    draw=ImageDraw.Draw(im,'RGBA')
    density={'sand':190,'clay':370,'silt':210,'peat':235,'crumb':355,'gravel':620,'rock':315,'snow':110,'chalk':350,'abyss':0,'sea':0,'shelf':0,'river':0}[kind]
    density=int(density*[.58,.76,.92,1.,1.14,1.36,1.57][v])
    for k in range(density):
        x,y=rng.integers(0,N,2)
        if kind in ('silt','sand','snow') and k%4==2:
            tone=int(rng.integers(-16,27)); ln=float(rng.uniform(2.3,11.5))
            dx,dy=(math.cos(angle)*ln, math.sin(angle)*ln)
            draw.line((x,y,x+dx,y+dy),fill=(*color(base,tone),int(rng.integers(38,115))),width=int(rng.integers(1,3)))
            continue
        hi={'gravel':10.5,'rock':6.7,'chalk':6.8}.get(kind,4.0)
        r=float(rng.uniform(.57,hi))*(.45+.9*coarse[y,x])
        if kind=='peat' and r>1.2:
            for j in range(2):
                draw.line((x+j,y,x+r*.65,y+r*1.25+j),fill=(*color(base,int(rng.integers(-22,20))),112),width=1)
            continue
        dy=r*rng.uniform(.49,.84)
        tone=int(rng.integers(-32,30))
        periodic_ellipse(draw,(x-r*.7+1.6,y-dy*.75+1.9,x+r+1.6,y+dy+1.9),(*color(base,tone-23),105))
        periodic_ellipse(draw,(x-r,y-dy,x+r,y+dy),(*color(base,tone+6,(6,2,-1)),int(rng.integers(75,190))))
        if r>2.45:
            draw.arc((x-r,y-dy,x+r,y+dy),175,281,fill=(*color(base,tone+40,(7,4,1)),112),width=1)
    return im

def join_edges(im, base, material):
    # One periodic edge stencil per material, exact at the four borders.
    # Keep each variant distinct in its interior, including within band 7->1.
    rng=np.random.default_rng(31101+769*material)
    u=X*N/(N-1); v=Y*N/(N-1)
    relief=(field(rng,5,u,v)-.5)*21+(field(rng,29,u,v)-.5)*15+(field(rng,91,u,v)-.5)*10
    stencil=np.array(base)+relief[:,:,None]*np.array([1,.94,.82])
    border=np.minimum.reduce((u,1-u,v,1-v))*(N-1)
    w=smooth(np.clip((border-4)/23,0,1))[:,:,None]
    a=np.asarray(im,dtype=np.float32)
    return Image.fromarray(np.clip(np.rint(stencil*(1-w)+a*w),0,255).astype(np.uint8),'RGB')

def validate_edges(filename):
    im=Image.open(filename).convert('RGB')
    parts=[np.asarray(im.crop((v*N,0,(v+1)*N,N))) for v in range(VARIANTS)]
    assert len({hashlib.sha256(p.tobytes()).digest() for p in parts})==VARIANTS
    for a in parts:
        for b in parts:
            assert np.array_equal(a[:,-1,:],b[:,0,:]), str(filename)+': horizontal seam'
            assert np.array_equal(a[-1,:,:],b[0,:,:]), str(filename)+': vertical seam'

def main():
    dest=ROOT/'map'/'textures';dest.mkdir(parents=True,exist_ok=True)
    legend=Image.new('RGB',(1480,118+len(MATERIALS)*135),'#292c26')
    pen=ImageDraw.Draw(legend)
    fontdir=Path('/usr/share/fonts/truetype/dejavu')
    large=ImageFont.truetype(str(fontdir/'DejaVuSerif-Bold.ttf'),30)
    small=ImageFont.truetype(str(fontdir/'DejaVuSans.ttf'),17)
    pen.text((26,24),'World of Rulers · поверхні крупним планом',font=large,fill='#eddfbd')
    pen.text((27,67),'Кожен ряд: один матеріал, сім текстур. Рослинність не входить у текстури.',font=small,fill='#c5b797')
    records=[]
    for idx,mat in enumerate(MATERIALS):
        name,label,*_=mat
        sheet=Image.new('RGB',(N*VARIANTS,N))
        pen.text((25,128+idx*135),label,font=small,fill='#eddfbd')
        for v in range(VARIANTS):
            img=join_edges(swatch(mat,idx,v),mat[2],idx)
            sheet.paste(img,(N*v,0))
            legend.paste(img.resize((167,116),Image.Resampling.LANCZOS),(232+v*175,103+idx*135))
        file=dest/(name+'.webp')
        sheet.quantize(colors=108,method=Image.Quantize.MEDIANCUT,dither=Image.Dither.NONE).convert('RGB').save(file,'WEBP',lossless=True,method=5,exact=True)
        validate_edges(file)
        records.append(dict(id=name,label=label,variants=VARIANTS,width=N,height=N,edges="shared-periodic-lossless"))
    (dest/'manifest.json').write_text(json.dumps(records,ensure_ascii=False,indent=2)+'\n')
    (ROOT/'docs').mkdir(exist_ok=True)
    legend.save(ROOT/'docs'/'surface-textures.jpg','JPEG',quality=91,optimize=True)
    print('91 distinct textures; 1,274 exact pairwise decoded edge checks passed.')

if __name__=='__main__': main()
