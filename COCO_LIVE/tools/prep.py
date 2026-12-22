import numpy as np
from PIL import Image
from scipy import ndimage as N
a=np.array(Image.open('src.png')).astype(np.float32)
al=a[...,3]
# extend edge colours outward so enlargement never mixes in matte colour
ok=al>235
idx=N.distance_transform_edt(~ok,return_distances=False,return_indices=True)
rgb=a[...,:3][idx[0],idx[1]]
Image.fromarray(rgb.astype(np.uint8)).save('bleed.png')
Image.fromarray(np.repeat(al[...,None],3,2).astype(np.uint8)).save('alpha3.png')
