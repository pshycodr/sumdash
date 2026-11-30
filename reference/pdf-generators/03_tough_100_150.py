import random
from reportlab.lib.pagesizes import A4
from reportlab.pdfgen import canvas
random.seed(23)
W,H=A4
c=canvas.Canvas("tough_math_100_150.pdf",pagesize=A4)
rows,cols=20,2
def num(lo,hi):
    while True:
        n=random.randint(lo,hi)
        if n%10!=0: return n
def gen(lo,hi,hard):
    t=random.choice(range(10 if hard else 8))
    a,b,c2,d=num(lo,hi),num(lo,hi),num(lo,hi),num(lo,hi)
    s,s2=random.randint(3,9),random.randint(3,9)
    m=random.randint(11,29)
    if t==0: return f"{a} × {s} + {b} × {s2} ="
    if t==1:
        x,y=a*s,b*s2
        return f"{a} × {s} − {b} × {s2} =" if x>=y else f"{b} × {s2} − {a} × {s} ="
    if t==2: return f"{a} × {m} ="
    if t==3: return f"{a}² ="
    if t==4: return f"({a} + {b}) × {s} ="
    if t==5: return f"{a} × {s} × {s2} ="
    if t==6: return f"{a*m} ÷ {a} ="
    if t==7: return f"? × {m} = {a*m}"
    if t==8: return f"{a} × {b} ="
    return f"({a} + {b}) × {m} − {c2} ="
def page(lo,hi,hard):
    c.setFont("Helvetica",15)
    top=H-60; step=(H-120)/rows
    seen=set(); L=[]
    while len(L)<rows*cols:
        g=gen(lo,hi,hard)
        if g in seen: continue
        seen.add(g); L.append(g)
    for i,g in enumerate(L):
        c.drawString(60+(i//rows)*270,top-(i%rows)*step,g)
    c.showPage()
for lo,hi,hard in [(101,129,False)]*6+[(101,150,True)]*12+[(101,150,True)]*6:
    page(lo,hi,hard)
c.save()
