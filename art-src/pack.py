# Cuts the generated 4x4 sheets into small game sprites: same height, feet on one line, dark outline that survives phone size.
import sys
import numpy as np
from PIL import Image, ImageFilter
U=4; W,H,FOOT=30*U,40*U,36*U   # 4 px per world unit, frame 30x40, feet 4 units above the edge
LINE=(23,19,31)
def cell(im,n,r,c):
    s=im.width//n; q=im.crop((c*s,r*s,(c+1)*s,(r+1)*s)); a=np.array(q); a[...,3][a[...,3]<48]=0
    q=Image.fromarray(a); b=q.getchannel('A').getbbox(); assert b,(r,c)
    assert b[0]>1 and b[1]>1 and b[2]<s-1 and b[3]<s-1,('touches the cell edge',r,c,b)
    return q.crop(b)
def fit(q,k,w,h,foot,mid=None):
    q=q.convert('RGBa').resize((max(1,round(q.width*k)),max(1,round(q.height*k))),Image.LANCZOS).convert('RGBA')
    if mid is None:
        a=np.array(q.getchannel('A')).astype(float); low=a[int(q.height*.7):]; mid=(low.sum(0)*np.arange(q.width)).sum()/low.sum()  # centre over the feet, not over a raised arm
    else: mid=q.width*mid
    out=Image.new('RGBA',(w,h)); x,y=round(w/2-mid),foot-q.height
    assert x>=3 and x+q.width<=w-3 and y>=3,('does not fit the frame',x,y,q.size)
    out.paste(q,(x,y)); a=out.getchannel('A'); rim=a.filter(ImageFilter.MaxFilter(5)).filter(ImageFilter.GaussianBlur(.6))
    back=Image.new('RGBA',(w,h),LINE+(0,)); back.putalpha(rim); return Image.alpha_composite(back,out)
def people(out,rows):  # rows: (file, row, height in units, mirror these columns)
    A=Image.new('RGBA',(W*4,H*len(rows)))
    for i,(f,r,h,mir) in enumerate(rows):
        im=Image.open(f).convert('RGBA'); cs=[cell(im,4,r,c) for c in range(4)]; k=h*U/cs[0].height
        for c,q in enumerate(cs): A.paste(fit(q.transpose(0) if c in mir else q,k,W,H,FOOT),(c*W,i*H))
    A.save(out,quality=88,method=6); return A
def horse(out,f):
    im=Image.open(f).convert('RGBA'); w,h=62*U,56*U; A=Image.new('RGBA',(w*4,h)); cs=[cell(im,2,i//2,i%2) for i in range(4)]; k=min(47*U/max(q.height for q in cs),56*U/max(q.width for q in cs))
    for i,q in enumerate(cs): A.paste(fit(q,k,w,h,52*U,.5),(i*w,0))
    A.save(out,quality=88,method=6); return A
if __name__=='__main__':
    d,o=sys.argv[1:3]; j=lambda n:f'{d}/{n}.png'
    # row 1 of each crowd is a woman: she plays the lost girl's mother
    L=[(j('left'),1),(j('left'),2),(j('left2'),0),(j('left2'),1),(j('left'),0),(j('left2'),2),(j('left'),3),(j('left2'),3)]
    R=[(j('right'),0),(j('right'),2),(j('right2'),0),(j('right2'),1),(j('right'),1),(j('right2'),2),(j('right'),3),(j('right2'),3)]
    people(f'{o}/left.webp',[(f,r,29,()) for f,r in L]); people(f'{o}/right.webp',[(f,r,29,()) for f,r in R])
    people(f'{o}/crew.webp',[(j('cops'),0,28,(2,)),(j('cops'),1,28,(2,)),(j('cops'),2,29,(2,)),(j('cops'),3,21,())]); horse(f'{o}/horse.webp',j('horse'))
