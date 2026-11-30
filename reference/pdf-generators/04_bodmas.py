import random
from fractions import Fraction
from reportlab.lib.pagesizes import A4
from reportlab.pdfgen import canvas
random.seed(31)
W,H=A4
class Fail(Exception): pass
def gen(n,lo,hi,sq):
    # returns (kind, op, children/val, value)
    if n==0:
        v=random.randint(lo,hi); return ("n",v,v)
    ops=["+","-","*","/"]+(["^"] if sq else [])
    op=random.choice(ops)
    if op=="^":
        ch=gen(n-1,2,12,sq)
        if ch[-1]>14 or ch[-1]<2: raise Fail
        return ("^",ch,ch[-1]**2)
    k=random.randint(0,n-1)
    a=gen(k,lo,hi,sq); 
    if op=="/":
        va=a[-1]
        nb=n-1-k
        if nb==0:
            ds=[d for d in range(2,16) if va%d==0 and d<va]
            if not ds: raise Fail
            b=("n",random.choice(ds),0); b=("n",b[1],b[1])
        else:
            b=gen(nb,lo,min(hi,20),sq)
            if b[-1]<2 or b[-1]>=va or va%b[-1]: raise Fail
        return ("/",(a,b),va//b[-1])
    b=gen(n-1-k,lo,hi,sq)
    va,vb=a[-1],b[-1]
    if op=="+": return ("+",(a,b),va+vb)
    if op=="-":
        if va==vb: raise Fail
        if va<vb: a,b=b,a
        return ("-",(a,b),a[-1]-b[-1])
    return ("*",(a,b),va*vb)
PREC={"+":1,"-":1,"*":2,"/":2,"^":3,"n":4}
BR=["(","[","{"]; CL=[")","]","}"]
def render(t):
    # returns (string, paren depth)
    k=t[0]
    if k=="n": return str(t[1]),0
    if k=="^":
        s,d=render(t[1])
        if t[1][0]!="n":
            b=min(d,2); s=BR[b]+s+CL[b]; d+=1
        return s+"²",d
    a,b=t[1]
    sa,da=render(a); sb,db=render(b)
    p=PREC[k]
    na=PREC[a[0]]<p
    nb=PREC[b[0]]<p or (PREC[b[0]]==p and k in "-/") or (k=="*" and b[0]=="/")
    if na:
        i=min(da,2); sa=BR[i]+sa+CL[i]; da+=1
    if nb:
        i=min(db,2); sb=BR[i]+sb+CL[i]; db+=1
    sym={"+":"+","-":"−","*":"×","/":"÷"}[k]
    return f"{sa} {sym} {sb}",max(da,db)
def check(s,v):
    e=s.replace("×","*").replace("÷","/").replace("−","-").replace("²","**2")
    e=e.replace("[","(").replace("]",")").replace("{","(").replace("}",")")
    import re
    e=re.sub(r"(\d+)",r"Fraction(\1)",e)
    assert eval(e)==v,(s,v)
def make(nops,lo,hi,sq,need_paren=True):
    while True:
        try:
            t=gen(nops,lo,hi,sq)
        except Fail: continue
        v=t[-1]
        if v<2 or v>20000: continue
        s,d=render(t)
        if len(s)>58: continue
        if need_paren and d==0: continue
        check(s,v); return s
stages=[(8,(3,4),(2,20),False),(8,(4,5),(2,30),True),(8,(5,7),(2,40),True),(8,(7,9),(2,50),True)]
c=canvas.Canvas("tough_bodmas.pdf",pagesize=A4)
rows=16
for np_,(lo_o,hi_o),(lo,hi),sq in stages:
    for _ in range(np_):
        seen=set(); L=[]
        while len(L)<rows:
            s=make(random.randint(lo_o,hi_o),lo,hi,sq)
            if s in seen: continue
            seen.add(s); L.append(s)
        c.setFont("Helvetica",14)
        top=H-70; step=(H-140)/rows
        for i,s in enumerate(L):
            c.drawString(50,top-i*step,s+" =")
        c.showPage()
c.save()
