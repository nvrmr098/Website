import subprocess, numpy as np
from PIL import Image
def c(w, h, seed, kind): return np.frombuffer(subprocess.run(['./cloud', str(w), str(h), str(seed), str(kind)], capture_output=True).stdout, np.uint8).reshape(h, w, 4)
A = np.zeros((1024, 1536, 4), np.uint8)
A[0:640, 0:768] = c(768, 640, 11, 0); A[0:320, 768:1536] = c(768, 320, 5, 1); A[320:640, 768:1536] = c(768, 320, 23, 1); A[640:1024, 0:768] = c(768, 384, 41, 1); A[640:1024, 768:1536] = c(768, 384, 57, 1)
im = Image.fromarray(A); im.save('../assets/clouds.webp', quality=86, method=6, exact=True)
f = A.astype(float) / 255; bg = np.array([.17, .47, .82]); lit = (f[..., :1] ** 2) * np.array([1.1, 1.02, .95]) + f[..., 1:2] * np.array([.42, .55, .78]) * .6
o = bg * (1 - f[..., 3:]) + lit * f[..., 3:]; Image.fromarray((np.clip(o, 0, 1) ** (1 / 1.6) * 255).astype(np.uint8)).resize((1152, 768)).save('out/clouds_prev.png')
