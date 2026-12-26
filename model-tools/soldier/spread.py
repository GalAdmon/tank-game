# fills the empty space of the picture with the nearest colour, so nothing dark creeps in when it is drawn small
import numpy as np;from PIL import Image;from scipy.ndimage import distance_transform_edt as d
a=np.array(Image.open('/tmp/w/soldier.png').convert('RGB'));e=a.max(2)<4;i=d(e,return_distances=False,return_indices=True);Image.fromarray(a[i[0],i[1]]).save('/tmp/w/soldier-full.png')
