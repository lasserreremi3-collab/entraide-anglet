# Logo net : part de l'image 922 px contenue dans les plannings .ods
from PIL import Image, ImageFilter
import numpy as np
im=Image.open('/tmp/w/img/a.jpg').convert('RGB')
g=im.resize((2048,2048),Image.LANCZOS).filter(ImageFilter.MedianFilter(3)).filter(ImageFilter.UnsharpMask(2.2,130,2))
a=np.asarray(g).astype(float)
m=a.min(axis=2)
# blanc vraiment blanc
k=np.clip((m-238)/12,0,1)[...,None]; a=a*(1-k)+255*k
g=Image.fromarray(a.clip(0,255).astype('uint8'))
from PIL import ImageChops
b=ImageChops.invert(g.convert('L')).point(lambda v:255 if v>20 else 0).getbbox()
g=g.crop((b[0]-20,b[1]-20,b[2]+20,b[3]+20)); s=max(g.size); c=Image.new('RGB',(s,s),'white'); c.paste(g,((s-g.width)//2,(s-g.height)//2))
c.resize((2048,2048),Image.LANCZOS).save('/tmp/w/logo/logo-net-2048.png',optimize=True)
c.resize((480,480),Image.LANCZOS).quantize(200).save('public/logo.png',optimize=True)
for n in (192,512):
    o=Image.new('RGB',(n,n),'white'); p=int(n*.84); o.paste(c.resize((p,p),Image.LANCZOS),((n-p)//2,)*2); o.save(f'public/icon-{n}.png',optimize=True)
