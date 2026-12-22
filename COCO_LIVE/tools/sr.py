import json,glob,sys,numpy as np,torch,torch.nn.functional as F
from PIL import Image
D='up/node_modules/@upscalerjs/esrgan-thick/models/x4/'
d=json.load(open(D+'model.json'));L=d['modelTopology']['model_config']['config']['layers']
W={}
for g in d['weightsManifest']:
  buf=b''.join(open(D+p,'rb').read() for p in g['paths']);o=0
  for w in g['weights']:
    n=int(np.prod(w['shape'])) if w['shape'] else 1
    dt=w.get('quantization',{}).get('dtype',w['dtype']);sz=np.dtype(dt).itemsize
    x=np.frombuffer(buf,dt,n,o).astype(np.float32);o+=n*sz
    if 'quantization' in w and 'scale' in w['quantization']: x=x*w['quantization']['scale']+w['quantization']['min']
    W[w['name']]=torch.tensor(x.reshape(w['shape']))
def run(x):
  uses={}
  for l in L:
    for i in (l['inbound_nodes'][0] if l['inbound_nodes'] else []): uses[i[0]]=uses.get(i[0],0)+1
  V={}
  for l in L:
    n=l['name'];c=l['class_name'];cf=l['config']
    inp=[i[0] for i in l['inbound_nodes'][0]] if l['inbound_nodes'] else []
    I=[V[i] for i in inp]
    if c=='InputLayer':r=x
    elif c=='Conv2D':
      k=W[n+'/kernel'].permute(3,2,0,1);r=F.conv2d(I[0],k,W[n+'/bias'],padding=k.shape[-1]//2)
      if cf['activation']=='relu':r=F.relu(r)
      elif cf['activation']!='linear':raise Exception(cf['activation'])
    elif c=='Add':r=sum(I)
    elif c=='Concatenate':r=torch.cat(I,1)
    elif c=='Activation':assert cf['activation']=='relu';r=F.relu(I[0])
    elif c=='MultiplyBeta':r=I[0]*cf['beta']
    elif c=='PixelShuffle4x':q=I[0];C=q.shape[1]//16;r=F.pixel_shuffle(q.reshape(1,16,C,*q.shape[2:]).transpose(1,2).reshape(q.shape),4)
    V[n]=r
    for i in inp:
      uses[i]-=1
      if not uses[i]: V.pop(i,None)
  return r
def up(im):
  a=torch.tensor(np.array(im.convert('RGB')).astype(np.float32)/255).permute(2,0,1)[None]
  H,Wd=a.shape[2:];out=torch.zeros(1,3,H*4,Wd*4);T=128;P=24
  a=F.pad(a,(P,P+T,P,P+T),mode='replicate')
  for y in range(0,H,T):
    for x in range(0,Wd,T):
      with torch.no_grad(): r=run(a[:,:,y:y+T+2*P,x:x+T+2*P])
      r=r[:,:,P*4:(P+T)*4,P*4:(P+T)*4]
      h=min(T*4,(H-y)*4);w=min(T*4,(Wd-x)*4);out[:,:,y*4:y*4+h,x*4:x*4+w]=r[:,:,:h,:w]
  return Image.fromarray((out[0].permute(1,2,0).clamp(0,1).numpy()*255+.5).astype(np.uint8))
if __name__=='__main__':
  import time
  for f,o,b in [a.split(':') for a in sys.argv[1:]]:
    im=Image.open(f).convert('RGB')
    if b: im=im.crop(tuple(map(int,b.split(','))))
    t=time.time();up(im).save(o);print(o,time.time()-t,flush=True)
