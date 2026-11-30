import random
from reportlab.lib.pagesizes import A4
from reportlab.pdfgen import canvas
random.seed(11)
W,H=A4
c=canvas.Canvas("real_math_practice.pdf",pagesize=A4)
rows,cols=20,2
def num(lo,hi):
    while True:
        n=random.randint(lo,hi)
        if n%10!=0: return n
def gen(lo,hi):
    t=random.choice(range(9))
    a,b,c2,d=num(lo,hi),num(lo,hi),num(lo,hi),num(lo,hi)
    s,s2=random.randint(2,9),random.randint(2,9)
    if t==0: return f"{a} × {s} + {c2} × {s2} ="
    if t==1:
        x,y=a*s,c2*s2
        if x<y: return f"{c2} × {s2} − {a} × {s} ="
        return f"{a} × {s} − {c2} × {s2} ="
    if t==2: return f"{a} × {b} ="
    if t==3: return f"{a}² ="
    if t==4: return f"({a} + {c2}) × {s} ="
    if t==5: return f"{a} × {s} × {s2} ="
    if t==6: return f"{a*s} ÷ {a} ="
    if t==7: return f"? × {s} = {a*s}"
    return f"{a} × {s} + {b} × {s2} − {c2} ="
def page(lo,hi):
    c.setFont("Helvetica",15)
    top=H-60; step=(H-120)/rows
    seen=set(); L=[]
    while len(L)<rows*cols:
        g=gen(lo,hi)
        if g in seen: continue
        seen.add(g); L.append(g)
    for i,g in enumerate(L):
        col=i//rows; r=i%rows
        c.drawString(60+col*270,top-r*step,g)
    c.showPage()
levels=[(11,19)]*8+[(11,29)]*8+[(11,49)]*8+[(11,99)]*8
for lo,hi in levels: page(lo,hi)
c.save()
