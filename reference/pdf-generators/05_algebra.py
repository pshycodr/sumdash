import random
from math import gcd
from reportlab.lib.pagesizes import A4
from reportlab.pdfgen import canvas
random.seed(41)
R=random.randint
def co(a,v="x",first=True):
    if a==1: s=v
    elif a==-1: s="−"+v
    else: s=f"{a}{v}".replace("-","−")
    return s
def lin(a,b,v="x"):
    s=co(a,v)
    if b>0: s+=f" + {b}"
    elif b<0: s+=f" − {-b}"
    return s
def sg(n): return f"{n}" if n>=0 else f"−{-n}"
def tw(p,q,v="x"):  # v² + p v + q
    s=f"{v}²"
    if p>0: s+=f" + {co(p,v)}" if p!=1 else f" + {v}"
    elif p<0: s+=f" − {co(-p,v)}" if p!=-1 else f" − {v}"
    if q>0: s+=f" + {q}"
    elif q<0: s+=f" − {-q}"
    return s
def qd(a,b,c,v="x"):
    s=(f"{a}{v}²" if a!=1 else f"{v}²")
    if b>0: s+=f" + {co(b,v)}"
    elif b<0: s+=f" − {co(-b,v)}"
    if c>0: s+=f" + {c}"
    elif c<0: s+=f" − {-c}"
    return s
def nz(lo,hi):
    while True:
        n=R(lo,hi)
        if n!=0: return n
# simple
def s1(): x=R(1,15);a=R(2,20);return f"Solve: x + {a} = {x+a}"
def s2(): x=R(5,30);a=R(2,15);return f"Solve: x − {a} = {x-a}"
def s3(): x=R(2,15);a=R(2,12);return f"Solve: {a}x = {a*x}"
def s4(): x=R(1,12);a=R(2,9);b=R(1,20);return f"Solve: {a}x + {b} = {a*x+b}"
def s5(): x=R(2,12);a=R(2,9);b=R(1,20);return f"Solve: {a}x − {b} = {a*x-b}"
def s6(): x=R(2,12);a=R(2,9);return f"Solve: x/{a} = {x}"
def s7(): k=R(2,9);a=R(2,9);b=R(1,15);return f"If x = {k}, find {a}x + {b}"
def s8(): a,b,c=R(5,12),R(3,12),R(2,8);return f"Simplify: {a}x + {b}x − {c}x"
def s9():
    a,b,c,d=R(5,9),R(2,9),R(2,4),R(2,8);return f"Simplify: {a}x + {b}y − {c}x + {d}y"
def s10():
    a,b=R(2,9),R(2,12);return f"Expand: {a}(x {'+' if R(0,1) else '−'} {b})"
# medium
def m1():
    while True:
        a,c=R(3,12),R(1,9)
        if a>c: break
    x=nz(-10,12);b=R(-15,15);d=b+(a-c)*x
    return f"Solve: {lin(a,b)} = {lin(c,d)}"
def m2(): x=nz(-9,12);a=R(2,9);b=nz(-9,9);return f"Solve: {a}(x {'+' if b>0 else '−'} {abs(b)}) = {a*(x+b)}"
def m3():
    x=R(-5,12);a=R(2,8);b=nz(-8,8);c=nz(-12,12);d=a*(x-b)+c
    return f"Solve: {a}(x {'+' if -b>0 else '−'} {abs(b)}) {'+' if c>0 else '−'} {abs(c)} = {d}"
def m4():
    k=R(2,12);a=R(2,9);b=R(1,12);return f"Solve: x/{a} + {b} = {k+b}"
def m5(): x=R(2,20);a=R(1,9);b=R(2,6);c=(x+a)//1;return None
def m5b():
    b=R(2,9);c=R(2,9);a=R(1,12);x=b*c-a;return f"Solve: (x + {a})/{b} = {c}"
def m6():
    a,b=nz(-9,9),nz(-9,9);return f"Expand: (x {'+' if a>0 else '−'} {abs(a)})(x {'+' if b>0 else '−'} {abs(b)})"
def m7():
    r,s=nz(-9,9),nz(-9,9);return f"Factorise: {tw(r+s,r*s)}"
def m8():
    x,y=R(1,15),R(-5,10);return f"Solve: x + y = {x+y} and x − y = {x-y}"
def m9():
    a=R(2,8);x=R(-5,10);b=nz(-12,12);c=a*x+b;op=random.choice([">","<","≥","≤"]);return f"Solve: {lin(a,b)} {op} {c}"
def m10():
    k,m=R(2,6),R(-5,-1);a,b=R(2,5),R(1,4);return f"If x = {k} and y = {m}, find {a}x² − {co(b,'xy')} + y²"
def m11():
    a,b,c,d=R(2,6),R(1,8),R(2,6),R(1,8);return f"Expand and simplify: {a}(x + {b}) + {c}(x − {d})"
def m12(): r=R(4,15);return f"Solve: x² = {r*r}"
# tough
def t1():
    r,s=nz(-12,12),nz(-12,12);return f"Solve: {tw(r+s,r*s)} = 0".replace("x² ","x² ").replace("= 0","= 0") if False else f"Solve: {tw(-(r+s),r*s)} = 0"
def t2():
    while True:
        p,q,r,s=R(2,4),nz(-6,6),R(1,4),nz(-6,6)
        if gcd(p,abs(q))==1 and gcd(r,abs(s))==1: break
    a=p*r;b=p*s+q*r;c=q*s
    return f"Solve: {qd(a,b,c)} = 0"
def t3():
    while True:
        p,q,r,s=R(2,5),nz(-7,7),R(1,5),nz(-7,7)
        if gcd(p,abs(q))==1 and gcd(r,abs(s))==1 and p*s+q*r!=0: break
    return f"Factorise: {qd(p*r,p*s+q*r,q*s)}"
def t4():
    a,b,c,d=R(2,5),nz(-8,8),R(2,5),nz(-8,8)
    return f"Expand: ({lin(a,b)})({lin(c,d)})"
def t5():
    while True:
        x,y=nz(-8,10),nz(-8,10)
        a,b,d,e=R(1,6),nz(-6,6),R(1,6),nz(-6,6)
        if a*e-b*d!=0 and a!=d: break
    return f"Solve: {lin_xy(a,b)} = {a*x+b*y} and {lin_xy(d,e)} = {d*x+e*y}"
def lin_xy(a,b):
    s=co(a,"x")
    if b==1: s+=" + y"
    elif b==-1: s+=" − y"
    elif b>0: s+=f" + {b}y"
    else: s+=f" − {-b}y"
    return s
def t6():
    while True:
        a,c,d,f=nz(-5,6),R(2,6),nz(-5,6),R(2,6)
        sol=nz(-8,10);b=nz(-9,9)
        num=f*(a*sol+b)
        if num%c: continue
        e=num//c-d*sol
        if abs(e)>12 or a*f==d*c or c==f: continue
        return f"Solve: ({lin(a,b)})/{c} = ({lin(d,e)})/{f}"
def t7():
    c=R(2,6);k=R(2,9);b=nz(-6,9);x=k-b
    return f"Solve: {c*k}/(x {'+' if b>0 else '−'} {abs(b)}) = {c}"
def t8():
    r,s=nz(-9,9),nz(-9,9)
    return f"Simplify: ({tw(r+s,r*s)})/(x {'+' if r>0 else '−'} {abs(r)})"
def t9():
    a,b,c=R(2,7),nz(-9,9),R(2,5)
    return random.choice([f"Make x the subject: y = {lin(a,b)}",f"Make x the subject: y = ({lin(a,b)})/{c}",f"Make x the subject: y = {a}x² + {abs(b)}" if b>0 else f"Make x the subject: y = {a}x² − {abs(b)}"])
def t10():
    b=R(-4,-1);p,q,r=R(2,4),R(1,4),R(1,3)
    return f"If a = {R(2,5)} and b = {b}, find {p}a² − {co(q,'ab')} + {co(r,'b')}²"
def t11():
    k=R(2,12)
    if R(0,1): return f"Factorise: x² − {k*k}"
    m=R(2,5);return f"Factorise: {m*m}x² − {k*k}"
def t12():
    p=2*R(1,6);q=R(-6,12)
    return f"Write {tw(p,q)} in the form (x + p)² + q"
S=[s1,s2,s3,s4,s5,s6,s7,s8,s9,s10]
M=[m1,m2,m3,m4,m5b,m6,m7,m8,m9,m10,m11,m12]
T=[t1,t2,t3,t4,t5,t6,t7,t8,t9,t10,t11,t12]
def build(gs,n):
    seen=set();L=[]
    i=0
    while len(L)<n:
        g=gs[i%len(gs)];i+=1
        x=g()
        if x is None or x in seen: continue
        seen.add(x);L.append((gs.index(g)+random.random()*4,x))
    L.sort()
    return [x for _,x in L]
levels=[build(S,72),build(M,72),build(T,72)]
allp=[p.replace('-','−') for p in levels[0]+levels[1]+levels[2]]
W,H=A4
c=canvas.Canvas("algebra_practice.pdf",pagesize=A4)
rows=18
for pg in range(len(allp)//rows):
    c.setFont("Helvetica",15)
    top=H-70;step=(H-140)/rows
    for i,s in enumerate(allp[pg*rows:(pg+1)*rows]):
        c.drawString(55,top-i*step,s)
    c.showPage()
c.save()
