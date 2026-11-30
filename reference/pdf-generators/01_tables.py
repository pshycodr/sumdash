import random
from reportlab.lib.pagesizes import A4
from reportlab.pdfgen import canvas
random.seed(7)
W,H=A4
c=canvas.Canvas("multiplication_practice.pdf",pagesize=A4)
cols,rows=3,20
def page(probs):
    c.setFont("Helvetica",15)
    top=H-60; step=(H-120)/rows
    for i,(a,b) in enumerate(probs):
        col=i//rows; r=i%rows
        x=60+col*175
        c.drawString(x,top-r*step,f"{a} × {b} =")
    c.showPage()
def pool(nums):
    p=[(a,b) for a in nums for b in range(2,11)]
    if random.random()<.5: pass
    return p
n=cols*rows
for d in range(1,10):
    nums=[d*10+k for k in range(1,10)] if d>1 else list(range(11,20))
    p=pool(nums)
    for _ in range(4):
        s=[]
        while len(s)<n:
            q=p[:]; random.shuffle(q); s+=q
        page(s[:n])
allp=[(a,b) for d in range(1,10) for a in ([x for x in range(11,20)] if d==1 else [d*10+k for k in range(1,10)]) for b in range(2,11)]
for _ in range(8):
    q=random.sample(allp,n)
    page(q)
c.save()
