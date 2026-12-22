"""Draws the site's link preview, public/og/gameassets.jpg (1200x630).

    python scripts/share-home.py      needs Pillow, fonttools, brotli and the HanX pack renders in R

The title sits inside the middle square, because small previews crop to it. Networks cache the picture by URL:
after a redesign save it under a new name and change the default `image` in src/layouts/Base.astro.
"""
import glob,math,os,tempfile
from PIL import Image,ImageDraw,ImageFont,ImageFilter
from fontTools.ttLib import TTFont
G=os.path.dirname(os.path.dirname(os.path.abspath(__file__)))+'/'; R='C:/gd/hanx_assets/'; T=tempfile.mkdtemp()+'/'
def font(p,o):
    f=TTFont(G+'node_modules/@fontsource/'+p); f.flavor=None; f.save(T+o)
font('big-shoulders-display/files/big-shoulders-display-latin-800-normal.woff2','bs.ttf'); font('golos-text/files/golos-text-latin-700-normal.woff2','go.ttf')
OUT=G+'public/og/gameassets.jpg'
S=2; W,H=1200*S,630*S
INK=(14,42,26); PAPER=(246,239,217); LIME=(159,220,60)
bg=Image.new('RGB',(W,H),LIME); d=ImageDraw.Draw(bg)
cx,cy=W//2,int(H*.62)
for i in range(18):   # sunburst
    a=2*math.pi*i/18; b=a+math.pi/18
    d.polygon([(cx,cy),(cx+3*W*math.cos(a),cy+3*W*math.sin(a)),(cx+3*W*math.cos(b),cy+3*W*math.sin(b))],fill=(178,233,82))
im=bg.convert('RGBA')
def tight(p,th=200):
    a=Image.open(p).convert('RGBA'); m=a.getchannel('A').point(lambda v:255 if v>th else 0); a.putalpha(a.getchannel('A').point(lambda v:max(0,min(255,int((v-175)*3.3))))); return a.crop(m.getbbox())
def prev(n,pk='*'):
    fs=[f for f in glob.glob(R+pk+'/paket/*/Previews/'+n+'.png')]; assert fs,n; return tight(fs[0])
def put(a,h,x,y,flip=False,out=0,sh=True):   # x centre, y bottom (1200x630 units)
    h=int(h*S); w=int(a.width*h/a.height); a=a.resize((w,h),Image.LANCZOS)
    if flip: a=a.transpose(Image.FLIP_LEFT_RIGHT)
    px,py=int(x*S-w/2),int(y*S-h)
    m=a.getchannel('A').point(lambda v:255 if v>120 else 0)
    if sh:   # comic-style outline + offset shadow so every model reads at thumbnail size
        pad=26*S; M=Image.new('L',(w+2*pad,h+2*pad)); M.paste(m,(pad,pad)); o=M.filter(ImageFilter.GaussianBlur(3*S)).point(lambda v:255 if v>45 else 0).filter(ImageFilter.GaussianBlur(S*.6))
        g=M.filter(ImageFilter.GaussianBlur(6*S)).point(lambda v:int(v*.38)); im.paste(INK,(px-pad+7*S,py-pad+9*S),g)
        im.paste(PAPER,(px-pad,py-pad),o)
    im.alpha_composite(a,(px,py)) if px>=0 and py>=0 and px+w<=W and py+h<=H else paste(a,px,py)
def paste(a,px,py):
    L=Image.new('RGBA',(W,H)); L.paste(a,(px,py)); im.alpha_composite(L)
put(tight(R+'px_medieval/render/00_cover.png'),440,205,474)
put(prev('Vehicle_SWAT_Van'),300,1015,428)
# wordmark
def fit(t,w):
    s=50
    while ImageFont.truetype(T+'bs.ttf',s).getlength(t)<w*S: s+=2
    return ImageFont.truetype(T+'bs.ttf',s)
d=ImageDraw.Draw(im)
f=fit('ASSETS',470)
x0,x1=600-275,600+275
bb=f.getbbox('ASSETS'); th=bb[3]-bb[1]
gy=22*S; gb=f.getbbox('GAME'); d.text((cx-(gb[2]+gb[0])/2,gy-gb[1]),'GAME',font=f,fill=INK,stroke_width=7*S,stroke_fill=PAPER)
by=gy+th+16*S
d.rectangle((x0*S+8*S,by+8*S,x1*S+8*S,by+th+44*S+8*S),fill=INK); d.rectangle((x0*S,by,x1*S,by+th+44*S),fill=INK,outline=PAPER,width=6*S)
d.text((cx-(bb[2]+bb[0])/2,by+22*S-bb[1]),'ASSETS',font=f,fill=LIME)
print('text bottom',(by+th+44*S)/S)
put(prev('Monster_Skeleton'),190,390,625); put(prev('Char_Knight_Attack'),205,520,628)
put(tight(R+'px_rpg/render/00_cover.png'),230,690,628)
put(prev('Car_Taxi','px_city'),150,900,622); put(prev('Animal_Cow'),150,1080,622); put(prev('Monster_Slime_Large'),110,270,625)

f2=ImageFont.truetype(T+'bs.ttf',46*S); t='FREE & PAID'; w=int(f2.getlength(t)); P=Image.new('RGBA',(w+56*S,76*S)); q=ImageDraw.Draw(P)
q.rectangle((6*S,6*S,P.width-1,P.height-1),fill=INK); q.rectangle((0,0,P.width-7*S,P.height-7*S),fill=(122,6,62),outline=PAPER,width=4*S); b=f2.getbbox(t); q.text(((P.width-6*S-w)/2-b[0],(P.height-6*S-(b[3]-b[1]))/2-b[1]),t,font=f2,fill=PAPER)
P=P.rotate(-4,expand=True,resample=Image.BICUBIC); im.alpha_composite(P,(885*S,18*S))
out=im.convert('RGB').resize((1200,630),Image.LANCZOS); out.save(OUT,quality=88,optimize=True,progressive=True)
print(os.path.getsize(OUT)//1024,'KB')
