from PIL import Image;import numpy as np
c=np.array(Image.open('C4.png').convert('RGB'));a=np.array(Image.open('A4.png').convert('L')).astype(float)
a=np.clip((a-24)/(236-24),0,1)*255
Image.fromarray(np.dstack([c,a.astype(np.uint8)])).save('S4.png')
