# Builds every part of the soldier as its own mesh, in metres, MakeHuman axes (x = his left, y = up, z = forward), soles at y = 0
import bpy,sys,numpy as np; sys.path.insert(0,'/tmp/w/build')
from mhlib import *
from mathutils import Vector as Vec
from mathutils.bvhtree import BVHTree
rng=np.random.default_rng(3)
V,U,F0,FU0,G0=obj()
target(V,'macrodetails/caucasian-male-young',1)
target(V,'macrodetails/universal-male-young-maxmuscle-averageweight',.45); target(V,'macrodetails/universal-male-young-averagemuscle-averageweight',.55)
shirt=fit(V,'proxies/outfit_male_casualsuit01.pack'); shoe=fit(V,'proxies/shoes_shoes03.pack')
SOLE=min(shoe['P'][:,1].min(),V[:13380,1].min()); S=1.79/ (V[:13380,1].max()-SOLE)
nz=lambda P:(P-np.array([0,SOLE,0]))*S
RIG=json.load(open(M+'rigs/standard/rig.game_engine.json')); W0=json.load(open(M+'rigs/standard/weights.game_engine.json'))['weights']
cube={}
for f,g in zip(F0,G0):
    if g.startswith('joint'): cube.setdefault(g,set()).update(f)
BV=nz(V); J={}; PAR={}
def pos(e):
    if e['strategy']=='CUBE':return BV[list(cube[e['cube_name']])].mean(0)
    if e['strategy']=='VERTEX':return BV[e['vertex_index']]
    if e['strategy']=='MEAN':return BV[e['vertex_indices']].mean(0)
    raise Exception(e['strategy'])
for k,b in RIG.items():
    if k!='Root':J[k]=(pos(b['head']),pos(b['tail']));PAR[k]=b['parent']
# ---- weights of the body, fingers folded into the hand (after the hands are closed round the rifle)
names=[k for k in J]; ni={k:i for i,k in enumerate(names)}
WB=np.zeros((len(BV),len(names)))
for k,l in W0.items():
    if k in ni:
        for v,w in l:WB[v,ni[k]]=w
s=WB.sum(1,keepdims=True); WB/=np.where(s>0,s,1)
def rot(axis,a):
    a_=axis/np.linalg.norm(axis);K=np.array([[0,-a_[2],a_[1]],[a_[2],0,-a_[0]],[-a_[1],a_[0],0]]);return np.eye(3)+np.sin(a)*K+(1-np.cos(a))*K@K
HANDS={}
def close(side,curl,thumb):
    global BV
    T={k:np.eye(4) for k in names}
    h=J['hand_'+side][0]; mid=J['middle_01_'+side][0]; along=mid-h; across=J['index_01_'+side][0]-J['pinky_01_'+side][0]
    ax=across/np.linalg.norm(across); palm=np.cross(along,ax); palm/=np.linalg.norm(palm)
    # which way closes the hand: towards the palm. In this rest pose the palms face down
    if palm[1]>0: palm=-palm
    HANDS[side]=(along/np.linalg.norm(along),palm)
    test=rot(ax,.3)@along; sg=1 if (test-along)@palm>0 else -1
    for f in('index','middle','ring','pinky','thumb'):
        par=np.eye(4)
        for i in(1,2,3):
            k=f'{f}_0{i}_{side}'; o=J[k][0]; a=curl[i-1] if f!='thumb' else thumb[i-1]
            if f=='index' and side=='r':a*=.45
            R=np.eye(4)
            axx=ax if f!='thumb' else along/np.linalg.norm(along)
            sgn=sg if f!='thumb' else (1 if (rot(axx,.3)@(J['thumb_03_'+side][1]-o)-(J['thumb_03_'+side][1]-o))@palm>0 else -1)
            R[:3,:3]=rot(axx,sgn*a); R[:3,3]=o-R[:3,:3]@o; par=par@R; T[k]=par
    A=np.stack([T[k] for k in names]); P=np.c_[BV,np.ones(len(BV))]
    BV=np.einsum('vb,bij,vj->vi',np.where(WB.sum(1,keepdims=True)>0,WB,0),A,P)[:,:3]*(WB.sum(1,keepdims=True)>0)+BV*(WB.sum(1,keepdims=True)==0)
close('r',[1.0,1.15,.7],[.5,.35,.3]); close('l',[.75,.9,.6],[.35,.3,.2])
KEEP=[k for k in names if not any(k.startswith(f) for f in('index','middle','ring','pinky','thumb'))]
CW=np.zeros((len(BV),len(KEEP)))
for k in names: CW[:,KEEP.index(k if k in KEEP else 'hand_'+k[-1])]+=WB[:,ni[k]]
def cloth(z):
    w=(CW[z['ref']]*z['w'][:,:,None]).sum(1); w=np.clip(w,0,None); return nz(z['P']),w/w.sum(1,keepdims=True)
SP,SW=cloth(shirt); BP,BW=cloth(shoe)
body=[f for f,g in zip(F0,G0) if g=='body']; bodyU=[f for f,g in zip(FU0,G0) if g=='body']
# ---- cast rays at the dressed body to lay gear on it
def bvh(P,F):return BVHTree.FromPolygons([Vec(p) for p in P],F)
skinT=bvh(BV,body); coatT=bvh(SP,shirt['F'])
from scipy.spatial import cKDTree
allP=np.r_[BV[:13380],SP]; allW=np.r_[CW[:13380],SW]; KD=cKDTree(allP)
def near(P,only=None,k=6):
    d,i=KD.query(P,k=k); w=1/(d+.01); r=(allW[i]*w[:,:,None]).sum(1)
    if only is not None: r*=np.array([1. if n in only else 0 for n in KEEP]); 
    q=r.sum(1,keepdims=True)
    if only is not None:r=np.where(q>1e-6,r,np.array([1. if n==only[0] else 0 for n in KEEP]))
    return r/r.sum(1,keepdims=True)
def cast(tr,o,d,far=1.):
    best=None
    for t in tr:
        h=t.ray_cast(Vec(o+d*far),Vec(-d),far)
        if h[0] is not None:
            r=far-h[3]
            best=r if best is None else max(best,r)
    return best
PARTS={}
def add(name,P,F,mat,W,uv=None,tag=None):
    PARTS.setdefault(name,[]).append(dict(P=np.array(P,float),F=[list(f) for f in F],mat=mat,W=np.array(W),uv=uv,tag=tag))
# a band round something: rows (centre, tilt, offset), directions from front (0) towards his left; a0..a1 the part of the turn covered
def wrap(rows,a0,a1,n,trees,smooth=0,front=(0,0,1),up=(0,1,0),closed=None,maxr=None):
    front=np.array(front,float);up=np.array(up,float);left=np.cross(up,front); closed=(a1-a0>6.28) if closed is None else closed
    A=np.linspace(a0,a1,n,endpoint=not closed); R=np.zeros((len(rows),n))
    for i,(c,tilt,off) in enumerate(rows):
        for j,a in enumerate(A):
            d=front*np.cos(a)+left*np.sin(a); r=cast(trees,np.array(c)+up*tilt*np.cos(a),d); R[i,j]=np.nan if r is None else r
        q=R[i]; bad=np.isnan(q)
        if bad.any() and not bad.all():q[bad]=np.interp(np.where(bad)[0],np.where(~bad)[0],q[~bad])
        if maxr:np.minimum(q,maxr,out=q)
        for _ in range(smooth): q=R[i]=np.maximum(q,(np.roll(q,1)+np.roll(q,-1))/2 if closed else np.r_[q[0],(q[:-2]+q[2:])/2,q[-1]])
        R[i]=q
    P=[];
    for i,(c,tilt,off) in enumerate(rows):
        for j,a in enumerate(A):
            o=off(a) if callable(off) else off
            P.append(np.array(c)+up*tilt*np.cos(a)+(front*np.cos(a)+left*np.sin(a))*(R[i,j]+o))
    m=len(rows);F=[];uv=[]
    for i in range(m-1):
        for j in range(n if closed else n-1):
            k=(j+1)%n; F.append([i*n+j,i*n+k,(i+1)*n+k,(i+1)*n+j]); uv.append([(j/n,i/m),((j+1)/n,i/m),((j+1)/n,(i+1)/m),(j/n,(i+1)/m)])
    return np.array(P),F,uv,n
def rim(P,F,uv,n,inward,ends=False): # turns the open edges in, so a plate looks thick
    P=list(P);m=len(P)//n; c=np.mean(P,0)
    return np.array(P),F,uv
def box(c,X,Y,Z,w,h,d,bev=.25,taper=1.): # Z points out; bevelled outer face, no back face
    P=[];b=bev*min(w,h,d*1.6)
    for (z,ins) in((0,0),(d-b*.8,0),(d,b)):
        for sx,sy in((-1,-1),(1,-1),(1,1),(-1,1)):
            t=taper if sy>0 else 1.
            P.append(c+X*sx*(w/2-ins)*t+Y*sy*(h/2-ins)+Z*z)
    F=[]
    for r in(0,4):
        for i in range(4):F.append([r+i,r+(i+1)%4,r+4+(i+1)%4,r+4+i])
    F.append([8,9,10,11]);return np.array(P),F
def on(a,y,c,trees,front=(0,0,1)): # a spot on the body at turn a, height y: place, and its own axes
    f=np.array(front,float);l=np.cross([0,1,0],f)
    def p(a,y): d=f*np.cos(a)+l*np.sin(a);o=np.array([c[0],y,c[2]]);return o+d*(cast(trees,o,d) or .15)
    o=p(a,y);X=p(a+.12,y)-p(a-.12,y);X/=np.linalg.norm(X);Y=p(a,y+.03)-p(a,y-.03);Y/=np.linalg.norm(Y);Z=np.cross(X,Y);Z/=np.linalg.norm(Z);return o,X,np.cross(Z,X),Z
def tube(path,r,n=6,cap=True,up=(0,1,0),flat=None): # flat: (half width, half thickness) of a strap instead of a round
    path=np.array(path,float);P=[];F=[];m=len(path);rr=r if hasattr(r,'__len__') else [r]*m
    for i,p in enumerate(path):
        t=path[min(i+1,m-1)]-path[max(i-1,0)];t/=np.linalg.norm(t);x=np.cross(t,up);x/=np.linalg.norm(x)+1e-9;y=np.cross(x,t)
        if flat: q=[(flat[0],flat[1]),(-flat[0],flat[1]),(-flat[0],-flat[1]),(flat[0],-flat[1])];n=4
        else:q=[(rr[i]*np.cos(2*np.pi*k/n+.4),rr[i]*np.sin(2*np.pi*k/n+.4)) for k in range(n)]
        for u,v in q:P.append(p+x*u+y*v)
    for i in range(m-1):
        for k in range(n):F.append([i*n+k,i*n+(k+1)%n,(i+1)*n+(k+1)%n,(i+1)*n+k])
    if cap:F+=[list(range(n))[::-1],[(m-1)*n+k for k in range(n)]]
    return np.array(P),F
