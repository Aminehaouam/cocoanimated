import json,cutbase as B,numpy as np,cv2
from cutswap import Q
from PIL import Image
R=3;items=[]
def rs(im,f):
  a=im[...,3:].astype(np.float32)/255;p=im[...,:3]*a
  w,h=max(1,round(im.shape[1]*f)),max(1,round(im.shape[0]*f));it=cv2.INTER_AREA if f<1 else cv2.INTER_CUBIC
  p=cv2.resize(p.astype(np.float32),(w,h),interpolation=it);A=np.clip(cv2.resize(a,(w,h),interpolation=it),0,1)
  c=cv2.resize(im[...,:3].astype(np.float32),(w,h),interpolation=it)
  rgb=np.where(A[...,None]>.02,p/np.maximum(A[...,None],.02),c)
  return np.dstack([np.clip(rgb,0,255),A*255]).astype(np.uint8)
def add(n,im,an,sc):
  ys,xs=np.where(im[...,3]>5);y0,y1,x0,x1=max(ys.min()-3,0),ys.max()+4,max(xs.min()-3,0),xs.max()+4
  q=rs(im[y0:y1,x0:x1],R*sc/4);items.append((n,q,(x0/4-an[0])*sc,(y0/4-an[1])*sc))
for n,im in B.P.items():add(n,im,(0,0),1)
for n,(im,an,sc) in Q.items():add(n,im,an,sc)
items.sort(key=lambda i:-i[1].shape[0]);W=1024;x=y=h=0;pos=[]
G=3
for n,q,ox,oy in items:
  if x+q.shape[1]+G>W:x=0;y+=h+G;h=0
  pos.append((x,y));x+=q.shape[1]+G;h=max(h,q.shape[0])
H=y+h;H+=(-H)%4;at=np.zeros((H,W,4),np.uint8);M={}
for (n,q,ox,oy),(x,y) in zip(items,pos):
  at[y:y+q.shape[0],x:x+q.shape[1]]=q;M[n]=[x,y,q.shape[1],q.shape[0],round(ox,2),round(oy,2)]
Image.fromarray(at).save('coco.webp',quality=90,method=6,alpha_quality=95)
Image.fromarray(at).save('coco.png',optimize=True)
json.dump(dict(scale=R,size=[W,H],parts=M),open('coco.json','w'),separators=(',',':'))
b=Image.new('RGB',(W,H),(255,205,120));b.paste(Image.open('coco.webp'),(0,0),Image.open('coco.webp').convert('RGBA'));b.save('atlas.png')
import os;print(W,H,os.path.getsize('coco.webp'),os.path.getsize('coco.png'))
