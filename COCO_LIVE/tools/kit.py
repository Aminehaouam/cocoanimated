import numpy as np,cv2
from PIL import Image
K=4
def load(p): return np.array(Image.open(p).convert('RGBA')).astype(np.float32)
def spline(P,n=10,closed=True):
  P=np.array(P,float);N=len(P);o=[]
  for i in range(N if closed else N-1):
    if closed:p=[P[(i+j)%N] for j in(-1,0,1,2)]
    else:p=[P[min(max(i+j,0),N-1)] for j in(-1,0,1,2)]
    for t in np.linspace(0,1,n,endpoint=False):
      o.append(.5*((2*p[1])+(-p[0]+p[2])*t+(2*p[0]-5*p[1]+4*p[2]-p[3])*t*t+(-p[0]+3*p[1]-3*p[2]+p[3])*t**3))
  if not closed:o.append(P[-1])
  return np.array(o)
def mask(shape,P,smooth=True,feather=.0,s=K):
  """anti-aliased mask 0..1 from a polygon in sheet px"""
  Q=spline(P) if smooth else np.array(P,float)
  S=4;m=np.zeros((shape[0]*S//2,shape[1]*S//2),np.uint8)
  cv2.fillPoly(m,[np.round(Q*s*S/2*16).astype(np.int32)],255,cv2.LINE_AA,4)
  m=cv2.resize(m,(shape[1],shape[0]),interpolation=cv2.INTER_AREA).astype(np.float32)/255
  if feather: m=cv2.GaussianBlur(m,(0,0),feather*s)
  return m
def fill(rgb,known):
  """push-pull: extend known pixels smoothly into unknown ones"""
  k=known.astype(np.float32)[...,None];c=rgb*k;stk=[]
  a,b=c,k
  while min(a.shape[:2])>2:
    stk.append((a,b))
    a=cv2.pyrDown(a);b=cv2.pyrDown(b)
    if b.ndim==2:b=b[...,None]
  cur=a/np.maximum(b,1e-4)
  for a,b in reversed(stk):
    u=cv2.resize(cur,(a.shape[1],a.shape[0]),interpolation=cv2.INTER_CUBIC)
    w=np.clip(b,0,1);cur=np.where(b>1e-3,a/np.maximum(b,1e-3),0)*w+u*(1-w)
  return np.where(k>.99,rgb,cur)
def near(rgb,known):
  from scipy import ndimage as N
  i=N.distance_transform_edt(~known,return_distances=False,return_indices=True)
  return rgb[i[0],i[1]]
def erode(m,px):
  n=int(px*K*2)|1;return cv2.erode(m.astype(np.uint8),cv2.getStructuringElement(cv2.MORPH_ELLIPSE,(n,n)))>0
def rgba(rgb,a): return np.dstack([np.clip(rgb,0,255),np.clip(a,0,1)*255]).astype(np.uint8)
