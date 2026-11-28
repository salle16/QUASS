# Case de la classification périodique : lithium (A=7, Z=3)
from PIL import Image, ImageDraw, ImageFont
import sys
out = sys.argv[1]
S = 2; W, H = 520*S, 420*S
im = Image.new('RGB', (W, H), 'white'); d = ImageDraw.Draw(im)
F = '/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf'; FB = '/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf'
f = lambda p, s: ImageFont.truetype(p, s*S)
x0, y0, x1, y1 = 130*S, 40*S, 390*S, 380*S
d.rounded_rectangle((x0+8*S, y0+8*S, x1+8*S, y1+8*S), 22*S, fill='#d9dde4')
d.rounded_rectangle((x0, y0, x1, y1), 22*S, fill='#fde8c8', outline='#1a2433', width=5*S)
d.text((x0+28*S, y0+22*S), '7', font=f(FB, 50), fill='#1a2433')
d.text((x0+28*S, y1-92*S), '3', font=f(FB, 50), fill='#1a2433')
d.text(((x0+x1)//2+18*S, (y0+y1)//2-20*S), 'Li', font=f(FB, 130), fill='#1a2433', anchor='mm')
d.text(((x0+x1)//2+18*S, y1-40*S), 'lithium', font=f(F, 34), fill='#3b4657', anchor='mm')
im.resize((W//S, H//S), Image.LANCZOS).save(out)
