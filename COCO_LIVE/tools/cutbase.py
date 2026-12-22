from kit import *
S=load('calm4.png');A=S[...,3]/255;C=S[...,:3];sh=A.shape;P={}
yy,xx=np.mgrid[0:sh[0],0:sh[1]]/K
def M(p,**k):return mask(sh,p,**k)
def put(n,rgb,a):P[n]=rgba(rgb,a)
red=np.clip((C[...,0]-C[...,2]-45)/50,0,1)
lum=C.mean(2)
solid=A>.97
# ---- near wing
Wn=M([(43.5,86.2),(49.5,83.4),(55.5,82.1),(60.5,83.2),(65.3,86.2),(69,91),(71.5,97),(72.6,104),(72.4,109),(71.2,114.5),(69,121.5),(65.7,128.7),(61,136.6),(55.2,144.2),(49,149.7),(45,152.3),(40,154.9),(33,157.8),(26,158.9),(20,158.9),(14,160),(8,150),(8,130),(14,110),(26,94),(34,90)])
wk=(Wn>.99)&solid&(red<.05)&erode(Wn>.5,.7)
wrgb=near(C,wk);wrgb=np.where(((Wn>.5)&(red<.02)&solid&(erode(Wn>.5,.7)))[...,None],C,wrgb)
wa=Wn*A
# upper wing / long feathers, split along the drawn scallops
lf=M([(5,128),(18,132),(24,130.5),(29,128),(33,127),(39,127),(46,125),(52,126),(58,126),(64,122),(75,118),(75,165),(5,165)],feather=.5)
lfup=M([(5,118),(18,120),(30,117),(46,114),(58,114),(66,112),(75,110),(75,165),(5,165)],feather=.8)
put('wingN_long',wrgb,wa*lfup)      # overlaps up beneath the upper wing
put('wingN_up',wrgb,wa*(1-lf))
# ---- far wing sliver, extended inwards underneath the body
inner=[(102.5,86.5),(105.2,92),(107,98),(108.3,106),(108.4,112),(107,122),(104.3,130),(100.3,138.5),(97,144.5)]
Wf=M(inner+[(103,150),(118,140),(120,110),(112,90),(105,85.5)])
fk=(Wf>.99)&solid&erode(Wf>.5,.6)
frgb=near(C,fk);frgb=np.where(((Wf>.9)&fk)[...,None],C,frgb)
under=M([(100,92),(103.6,88.5),(107,93.5),(109,99),(110.4,106),(110.4,112),(109,122),(106,131),(102,138.5),(98,143),(94,130),(92,110)],feather=.3)
frgb=np.where(fk[...,None],C,cv2.GaussianBlur(frgb,(0,0),4))
fa=np.maximum(Wf*A,under)
put('wingF_rest',frgb,fa)
# ---- tail, three feathers
tk=(red>.97)&solid&(yy>153);tk=erode(tk,.5)
trgb=near(C,tk);trgb=cv2.GaussianBlur(trgb,(0,0),3);trgb=np.where(tk[...,None],C,trgb)
troot=M([(40,136),(49,140),(50,160),(48,168),(40,170),(22,160),(28,146)],feather=.4)
Ta=np.maximum(red*A*(yy>150),troot*((yy<162)|(red>.5)))
fA=M([(0,190),(0,165),(20,140),(34,136),(42,140),(41,157),(34,166),(27,174),(23.5,179.5),(21.2,182),(19,192)],feather=.25)
fB=M([(34,136),(50,136),(47,160),(42,170),(38,178),(36,190),(14,192),(20.8,180.5),(24,177),(30,169.5),(37,161)],feather=.25)
fC=M([(42,136),(56,140),(56,175),(40,192),(35,184),(38,177),(42,168),(44.5,160)],feather=.25)
for n,f in(('tail1',fA),('tail2',fB),('tail3',fC)):put(n,trgb,Ta*f)
# A and C reach under B so the fan can open without gaps
und=M([(24,150),(44,140),(47,160),(42,172),(33,178),(27,176),(22,170)],feather=.6)
uA=M([(24,150),(44,140),(45,157),(38,164),(30,171),(25,176),(22,170)],feather=.4);uC=M([(37,145),(50,140),(46,165),(39,176),(35,172),(35,158)],feather=.4)
P['tail1'][...,3]=np.clip(Ta*np.maximum(fA,uA*((yy<162)|(red>.5))),0,1)*255
P['tail3'][...,3]=np.clip(Ta*np.maximum(fC,uC*((yy<162)|(red>.5))),0,1)*255
# ---- feet
dark=np.clip((112-lum)/14,0,1)
def foot(n,p,ext):
  m=M(p);k=erode((m>.9)&(lum<92)&solid,.4);rgb=near(C,k);rgb=np.where(k[...,None],C,rgb)
  put(n,rgb,np.maximum(m*A*np.where(yy<176,dark,1),M(ext,feather=.3)))
foot('footF',[(74,170),(82,170),(83.5,177),(95,177),(106,188),(100,192),(84,188),(71.5,186.5),(68,184),(69,181),(74,178.5)],[(75.2,162),(80.6,162),(81.3,176),(75.4,177)])
foot('footN',[(50,172),(59.5,172),(59.6,179.5),(66,181),(69,182.4),(71.5,186),(74,191),(66,195),(38,192),(38,184),(50.5,179)],[(51.8,165),(57.8,165),(58.3,178),(51.5,178)])
# ---- face pieces
upb=[(94.7,27.8),(90.5,30),(87,35),(85,41),(84,47),(83.7,51),(86,55.2),(90,58),(94,58.6),(97.6,57.9),(100,59.2),(101.7,60.8),(104,64.5),(106.2,69),(112,66),(116,50),(112,34),(103.2,30.6),(101,28.9),(98,28)]
U=M(upb);BW=M([(93.8,27.9),(95,25.2),(99,24.8),(101.4,27.2),(103.8,31.2),(100.3,30.6),(97.5,29)]);k=erode((U>.9)&solid&(lum<115)&(BW<.1),.5);urgb=np.where(k[...,None],C,near(C,k))
put('beak_up',urgb,U*A)
bw=M([(93.8,27.9),(95,25.2),(99,24.8),(101.4,27.2),(103.4,31),(100.5,29.6),(97.5,28.2)])
bd=np.clip((105-lum)/50,0,1)*bw*A;k=(lum<45)&(bw>.5)
put('brow',near(C,k),np.maximum(bd,M([(95,28),(97,26.6),(99,26.8),(102.4,30.6),(101,31.5),(96,30)])*.999))
jp=[(82.9,49.3),(81.6,52),(82.6,57.5),(84.6,63),(87.8,67.3),(92,69.6),(96,69),(99,68.2),(100.7,65),(101,62),(100.2,60),(98,57),(90,56),(85.5,52)]
J=M(jp);jd=np.clip((128-lum)/22,0,1);k=erode((J>.9)&(lum<100)&solid,.35)
jrgb=near(C,k);jrgb=np.where(k[...,None],C,jrgb)
mk=k&(lum<52);ext=M([(84,51),(88,47),(95,46),(99.5,50),(100.4,60.5),(97,60),(93,60),(88.5,57.5),(85.5,54.5)],feather=.12)
mrgb=near(C,mk);e2=(ext*(1-np.clip((U<.02)*1.,0,1)))[...,None]
jrgb=jrgb*(1-e2)+mrgb*e2
put('jaw',jrgb,np.maximum(J*A*np.where(lum<128,jd,0),ext*(U>.02)))
# eye
EW=M([(65,33.6),(71,35),(75.3,39.5),(77,46.5),(76,53.5),(72,58.7),(65.5,60.8),(59,58.6),(55,53),(53.4,46.5),(55,40),(59.3,35.5)])
pu=M([(67.5,37.2),(71.8,38.2),(74.3,41.8),(75.2,47),(74.2,52),(71.6,55.2),(68.2,56.5),(64.5,54.9),(61.7,51),(60.2,46.5),(61,41.8),(63.5,38.6)])
wd=np.clip((225-lum)/150,0,1);hl=M([(70.3,38.6),(72.8,40.6),(72.4,43),(70.3,44),(68.2,43),(67.8,40.6)])
put('pupil',C,pu*np.maximum(wd,hl))
kw=erode((EW>.9)&(pu<.01)&(lum>246),.2)
put('eye_white',np.where(kw[...,None],C,np.maximum(cv2.GaussianBlur(near(C,kw),(0,0),6),250)),EW)
# head without eye, beak or brow
face_unknown=(cv2.dilate(((EW>.01)|(U>.01)|(J>.01)|(bw>.01)|(bd>.01)).astype(np.uint8),np.ones((9,9)))>0)
k=(~face_unknown)&solid&(Wn<.01)
hb=fill(C,k)
ring=M([(65,24.5),(76,29),(80,38),(81,48),(78,58),(71,66),(64,68),(55,64),(48.5,54),(47.5,45),(51,33),(57,27)])
kr=k&(ring>.9);fr=cv2.GaussianBlur(near(C,kr),(0,0),10)
eh=cv2.GaussianBlur((cv2.dilate((EW>.01).astype(np.uint8),np.ones((9,9)))>0).astype(np.float32),(0,0),1.2)[...,None]
hb=hb*(1-eh)+fr*eh
front=M([(60,20),(88,17),(97,24),(100.4,30),(101,40),(99.6,55),(99.4,66),(97.5,72),(90,80),(60,80)])
inn=np.clip(U+J+bw,0,1);ha=np.where((xx>88)&(inn>.02),front*np.where(inn<.98,1,1),A)
ha=np.where((inn>.02)&(xx>88),np.minimum(ha,np.where((yy>66)|(yy<29),A,1)),ha)
ha=np.where((xx>96.8)&(yy>34)&(yy<66.5),0,ha)
hm=M([(20,0),(120,0),(120,60),(100.5,68),(98,73),(93,78.2),(84,79.5),(76,80.8),(68,84),(60,85.2),(50,85.6),(45,87.5),(38,88),(20,80)],feather=.55)
soft=np.where(xx>66,mask(sh,[(20,0),(120,0),(120,66),(101,71),(97.5,75),(91,76),(80,76.5),(68,79),(58,80),(48,83),(45,88),(36,88),(20,80)],feather=1.6),hm)
put('head',hb,ha*soft)
# ---- body
bk=solid&(Wn<.01)&(Wf<.01)&(red<.02)&(~face_unknown)&(lum>104)&~(M([(0,140),(45.5,150),(48.6,165),(49.2,172),(48,175),(0,200)])>.2)&(cv2.dilate((Wn>.01).astype(np.uint8),np.ones((9,9)))==0)
bk&=~((yy<87)&(xx<52))&(yy>77);bk&=~((lum<146)&(xx<64)&(yy>128)&(yy<158));bk=erode(bk,.6)
brgb=fill(C,bk)
sil=M([(52,60),(47,72),(44.5,86),(39,98),(35.5,112),(35,126),(38,140),(44.5,152),(46.2,160),(48.2,168),(50,172),(54,175),(60,173),(66,165),(68,161.5),(72,166),(76,171.5),(82,171.5),(84,166),(90,154),(97,145),(101,138),(104.5,130),(107,122),(108.4,112),(108.3,106),(107,98),(105.2,92),(102,85.5),(96.2,75.5),(94,66),(88,58),(70,55)])
bl=np.where((xx>49)&(yy>87)&(Wn<.01),A,1)
thigh=np.clip((lum-88)/14,0,1)
ba=np.where((yy>168),sil*A*thigh,sil*np.where((xx<50)|(Wn>0)|(yy<76),1,np.maximum(A,Wf)))
# real outline wherever it is visible
vis=(xx>48.6)&(yy>76)&(Wn<.01)&(Wf<.01)
ba=np.where(vis,A*thigh*(1-red)*(yy<176),ba)
ba=np.where((yy>=176),0,ba)
put('body',brgb,ba)
np.save('base.npy',P,allow_pickle=True)
def comp(names,bg=(255,255,255)):
  o=np.zeros(sh+(3,),np.float32)+np.array(bg,np.float32)
  for n in names:
    q=P[n].astype(np.float32);a=q[...,3:]/255;o=o*(1-a)+q[...,:3]*a
  return o
R=['wingF_rest','tail1','tail3','tail2','footF','footN','body','head','eye_white','pupil','jaw','brow','beak_up','wingN_long','wingN_up']
if __name__=='__main__':
  o=comp(R);ref=255*(1-A[...,None])+C*A[...,None]
  d=abs(o-ref).mean(2);print('rebuild vs art: mean',d.mean(),'>20:',(d>20).mean())
  Image.fromarray(np.hstack([ref,o,np.repeat(np.clip(d*4,0,255)[...,None],3,2)]).astype(np.uint8)).save('re.png')
  T=[]
  for n in R:
    q=P[n].astype(np.float32);a=q[...,3:]/255;t=np.array([255,220,120])*(1-a)+q[...,:3]*a;T.append(cv2.resize(t,(256,404),interpolation=cv2.INTER_AREA))
  T+= [T[0]*0+255]*(16-len(T))
  Image.fromarray(np.vstack([np.hstack(T[:8]),np.hstack(T[8:])]).astype(np.uint8)).save('layers.png')
