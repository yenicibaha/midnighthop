# Draws the Draw War cover and poster with round brush strokes: python3 tools/draw-cover.py
from PIL import Image, ImageDraw
import math
K = 3
def scene(w, h, out, at):
    im = Image.new('RGB', (w*K, h*K), '#ffffff'); d = ImageDraw.Draw(im)
    def st(c, r, pts):
        P = [(x*K, y*K) for x, y in pts]; d.line(P, fill=c, width=round(r*K), joint='curve'); q = r*K/2
        for x, y in P: d.ellipse([x-q, y-q, x+q, y+q], fill=c)
    def zig(c, r, x, y, a, b, n): st(c, r, [(x + (a if i % 2 else 0), y + b*i/n) for i in range(n+1)])
    def arc(cx, cy, r, a0, a1, n=40): return [(cx+math.cos(a0+(a1-a0)*i/n)*r, cy+math.sin(a0+(a1-a0)*i/n)*r) for i in range(n+1)]
    def tr(x, y): st('#5b666b', 9, [(x-18, y-20), (x-18, y+250)]); zig('#c5202e', 26, x, y, 210, 128, 9); st('#ffffff', 11, arc(x+80, y+64, 32, .75, 5.5)); st('#ffffff', 6, [(x+142+math.cos(i*2.5133-2.8)*19, y+64+math.sin(i*2.5133-2.8)*19) for i in range(6)]); st('#ffffff', 12, [(x+142, y+64), (x+142, y+64)])
    def jp(x, y): st('#b9c3c7', 9, [(x, y), (x+200, y), (x+200, y+126), (x, y+126), (x, y)]); [st('#c5202e', 14, arc(x+100, y+63, r, 0, 6.3)) for r in (34, 22, 9, 2)]
    def de(x, y): [zig(c, 18, x, y+i*46, 200, 34, 3) for i, c in enumerate(['#10181c', '#c5202e', '#ffd93b'])]
    def br(x, y): zig('#2f9e58', 26, x, y, 200, 120, 9); st('#ffd93b', 16, [(x+100, y+8), (x+180, y+60), (x+100, y+112), (x+20, y+60), (x+100, y+8)]); [st('#1f5fd0', 14, arc(x+100, y+60, r, 0, 6.3)) for r in (20, 8)]
    def heart(cx, cy, s): st('#ff8fc0', 24, [(cx+16*math.sin(a)**3*s, cy-(13*math.cos(a)-5*math.cos(2*a)-2*math.cos(3*a)-math.cos(4*a))*s) for a in [i/60*6.2832 for i in range(61)]])
    def spark(cx, cy, r, c): [st(c[i % 2], 10, [(cx+math.cos(i*math.pi/6)*r*.35, cy+math.sin(i*math.pi/6)*r*.35), (cx+math.cos(i*math.pi/6)*r, cy+math.sin(i*math.pi/6)*r)]) for i in range(12)]
    def curl(x, y, n, c): st(c, 14, [(x+i*n/160+math.cos(i*.32)*20, y+math.sin(i*.32)*24) for i in range(161)])
    def pen(x, y, s):
        a = .62; R = lambda px, py: ((x+(px*math.cos(a)-py*math.sin(a))*s)*K, (y+(px*math.sin(a)+py*math.cos(a))*s)*K)
        for c, p in [('#f3c9a5', [(0, 0), (-22, -52), (22, -52)]), ('#ff6b3d', [(0, 0), (-9, -21), (9, -21)]), ('#ffb347', [(-22, -52), (-22, -210), (22, -210), (22, -52)]), ('#e0902a', [(6, -52), (6, -210), (22, -210), (22, -52)]), ('#b9c3c7', [(-22, -210), (-22, -228), (22, -228), (22, -210)]), ('#ff8fc0', [(-22, -228), (-22, -262), (22, -262), (22, -228)])]: d.polygon([R(*q) for q in p], fill=c)
    f = dict(tr=tr, jp=jp, de=de, br=br, heart=heart, spark=spark, curl=curl, pen=pen, st=st)
    for name, *a in at: f[name](*a)
    im.resize((w, h), Image.LANCZOS).save(out, quality=90, method=6)
B = ['#ffb347', '#1f5fd0']; C = ['#7a4fd0', '#59d8ff']
scene(960, 600, 'public/covers/draw.webp', [('br', 60, 36), ('jp', 690, 40), ('tr', 70, 250), ('de', 690, 250), ('spark', 380, 110, 74, B), ('spark', 592, 118, 66, C), ('heart', 480, 262, 5.6), ('curl', 300, 470, 260, '#ff6b3d'), ('pen', 576, 462, 1.05)])
scene(720, 1000, 'public/covers/p-draw.webp', [('tr', 70, 70), ('jp', 440, 80), ('spark', 130, 420, 80, B), ('spark', 600, 400, 80, C), ('heart', 360, 420, 8), ('br', 50, 560), ('de', 460, 580), ('curl', 190, 690, 250, '#ff6b3d'), ('pen', 452, 680, 1.15)])
