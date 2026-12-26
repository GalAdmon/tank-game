# the movements: legs and body from the CC0 Universal Animation Library, arms solved so both hands stay on the rifle
from gear import *
import anim_src
from scipy.spatial.transform import Rotation as Ro, Slerp
rest,clip=anim_src.load()
SRC={'pelvis':'hips','spine_01':'spine.001','spine_02':'spine.002','spine_03':'spine.003','neck_01':'neck','head':'head'}
for s,L in(('l','L'),('r','R')):SRC.update({f'clavicle_{s}':f'shoulder.{L}',f'upperarm_{s}':f'upper_arm.{L}',f'lowerarm_{s}':f'forearm.{L}',f'hand_{s}':f'hand.{L}',f'thigh_{s}':f'thigh.{L}',f'calf_{s}':f'shin.{L}',f'foot_{s}':f'foot.{L}',f'ball_{s}':f'toe.{L}'})
ORDER=['pelvis','spine_01','spine_02','spine_03','neck_01','head']+[f'{b}_{s}' for s in'lr' for b in('clavicle','upperarm','lowerarm','hand','thigh','calf','foot','ball')]
R3=lambda m:Ro.from_matrix(m[:3,:3]/np.linalg.norm(m[:3,:3],axis=0))
u=lambda v:np.array(v,float)/np.linalg.norm(v)
def between(a,b):
    a,b=u(a),u(b);c=np.cross(a,b);n=np.linalg.norm(c);return Ro.identity() if n<1e-8 else Ro.from_rotvec(c/n*np.arctan2(n,a@b))
def frame(a,n):a=u(a);n=u(np.array(n)-a*(np.array(n)@a));return Ro.from_matrix(np.c_[a,n,np.cross(a,n)])
NEXT={'upperarm':'lowerarm','lowerarm':'hand','thigh':'calf','calf':'foot'}
AL={}
for b in ORDER:
    k=b[:-2]
    if k in NEXT:
        n=NEXT[k]+b[-2:];AL[b]=between(J[n][0]-J[b][0],rest[SRC[n]][:3,3]-rest[SRC[b]][:3,3])
    else:AL[b]=Ro.identity()
for s in'lr':AL['hand_'+s]=AL['lowerarm_'+s]
LEG=(J['pelvis'][0][1]-J['foot_l'][0][1]+.012)/(rest['hips'][1,3]-rest['foot.L'][1,3])
def pose(src): # one frame of the library -> world turn of every bone, and where the hips are
    D={b:R3(src[SRC[b]])*R3(rest[SRC[b]]).inv()*AL[b] for b in ORDER}
    h=src['hips'][:3,3];hr=rest['hips'][:3,3];p=np.array([h[0]*LEG,J['foot_l'][0][1]+(h[1]-rest['foot.L'][1,3])*LEG,(h[2]-hr[2])*LEG+J['pelvis'][0][2]]);return D,p
def fk(D,p):
    X={'pelvis':p}
    for b in ORDER[1:]:X[b]=X[PAR[b]]+D[PAR[b]].apply(J[b][0]-J[PAR[b]][0])
    return X
def arms(D,X,Wp,Wr,l=1.,r=1.): # both hands to the rifle; l, r: how firmly each one holds
    for s,k in(('r',r),('l',l)):
        if k<=0:continue
        o=1 if s=='l' else -1; al0,pa0=HANDS[s]
        if s=='r':al,pa,g=u([.12,-.42,.9]),np.array([1.,0,0]),np.array([-.018,-.012,-.022])
        else:al,pa,g=u([-.55,.28,.80]),np.array([-.25,1.,0]),np.array([.012,.030,.255])
        H=Wr*frame(al,pa)*frame(al0,pa0).inv(); hl=np.linalg.norm(J['middle_01_'+s][0]-J['hand_'+s][0])
        T=Wp+Wr.apply(g)-H.apply(al0)*hl*.95-H.apply(pa0)*.030
        a=X['upperarm_'+s];L1=np.linalg.norm(J['lowerarm_'+s][0]-J['upperarm_'+s][0]);L2=np.linalg.norm(J['hand_'+s][0]-J['lowerarm_'+s][0]);d=T-a;q=np.linalg.norm(d)
        if q>(L1+L2)*.995: REACH.append((s,q-(L1+L2)));T=a+d/q*(L1+L2)*.995;d=T-a;q=np.linalg.norm(d)
        e=d/q;c=(L1*L1+q*q-L2*L2)/(2*L1*q);h=L1*np.sqrt(max(0,1-c*c));pole=np.array([o*.75,-1.,-.25]) if s=='r' else np.array([.45,-1.,.0]);pole=u(pole-e*(pole@e));E=a+e*L1*c+pole*h
        n0=np.cross(J['lowerarm_'+s][0]-J['upperarm_'+s][0],J['hand_'+s][0]-J['lowerarm_'+s][0]);n1=np.cross(E-a,T-E)
        U=frame(E-a,n1)*frame(J['lowerarm_'+s][0]-J['upperarm_'+s][0],n0).inv();Lw=frame(T-E,n1)*frame(J['hand_'+s][0]-J['lowerarm_'+s][0],n0).inv()
        # share the hand's twist with the forearm
        tw=(H*Lw.inv()).as_rotvec();ax=u(T-E);Lw=Ro.from_rotvec(ax*(tw@ax)*.45)*Lw
        for b,q_ in(('upperarm_',U),('lowerarm_',Lw),('hand_',H)):D[b+s]=q_ if k>=1 else Slerp([0,1],Ro.concatenate([D[b+s],q_]))(k)
REACH=[]
gun=lambda d,roll=0.:frame(d,[0,1,0])*frame([0,0,1],[0,1,0]).inv()*Ro.from_euler('z',roll,degrees=True)
CH=J['spine_03'][0]
def carry(D,X,pos,d,roll,k=1.): # the rifle rides on the chest
    C=Ro.from_rotvec(D['spine_03'].as_rotvec()*k);return X['spine_03']+C.apply(np.array(pos)-CH),C*gun(d,roll)
def turn(D,bones,e): # an extra turn, handed down to everything that hangs on these bones
    for b,r in zip(bones,e):D[b]=Ro.from_euler('YXZ',r,degrees=True)*D[b]
UP=['spine_01','spine_02','spine_03','neck_01','head','clavicle_l','clavicle_r']
def pack_(D,X,Wp,Wr):return {**{b:(D[b],X[b]) for b in ORDER},'weapon':(Wr,np.array(Wp))}
def loop(name,pos,d,roll,lean=0,head=0,k=1.):
    out=[]
    for f in clip(name):
        D,p=pose(f);turn(D,UP,[(0,lean*.4,0),(0,lean*.7,0),(0,lean,0),(0,lean*.6+head*.5,0),(0,head,0),(0,lean,0),(0,lean,0)]);X=fk(D,p);Wp,Wr=carry(D,X,pos,d,roll,k);arms(D,X,Wp,Wr);X=fk(D,p);out.append(pack_(D,X,Wp,Wr))
    return out
LOW=((-.115,1.17,.285),(.74,-.50,.34),12)
CL={}
CL['idle']=loop('Idle_Loop',*LOW,lean=2)
CL['walk']=loop('Walk_Loop',(-.115,1.17,.29),(.76,-.42,.36),12,lean=5,head=-3)
CL['run']=loop('Jog_Fwd_Loop',(-.12,1.20,.30),(.78,.24,.42),8,lean=-9,head=2)
# standing with the left foot forward, the body turned a little to his right, the cheek on the stock
def aimed(f,kick=0.,up=0.,hit=None):
    D,p=pose(f)
    yaw=-24
    for b in('pelvis',):D[b]=Ro.from_euler('Y',yaw*.6,degrees=True)*D[b]
    turn(D,UP,[(yaw*.8,5,0),(yaw,8,0),(yaw,10-up*30,0),(-6,14,3),(0,13,9),(yaw*.8,8,0),(yaw*1.5,8,0)])
    p=p+[0,-.035,.02]
    # feet: left forward, right back, knees soft
    X=fk(D,p)
    for s,t,yw in(('l',np.array([.10,0,.20]),8),('r',np.array([-.13,0,-.20]),-38)):
        A=J['foot_l'][0][1];T=np.array([t[0],A,t[2]]);a=X['thigh_'+s];L1=np.linalg.norm(J['calf_'+s][0]-J['thigh_'+s][0]);L2=np.linalg.norm(J['foot_'+s][0]-J['calf_'+s][0]);d=T-a;q=min(np.linalg.norm(d),(L1+L2)*.998);e=u(d);c=(L1*L1+q*q-L2*L2)/(2*L1*q)
        pl=Ro.from_euler('Y',yw,degrees=True).apply([0,0,1.]);pl=u(pl-e*(pl@e));E=a+e*L1*c+pl*L1*np.sqrt(max(0,1-c*c));T=a+e*q
        r0=[0,0,1.];Fd=Ro.from_euler('Y',yw,degrees=True)
        D['thigh_'+s]=frame(E-a,pl)*frame(J['calf_'+s][0]-J['thigh_'+s][0],r0).inv();D['calf_'+s]=frame(T-E,pl)*frame(J['foot_'+s][0]-J['calf_'+s][0],r0).inv();D['foot_'+s]=D['ball_'+s]=Fd
    X=fk(D,p);sh=X['upperarm_r'];Wr=Ro.from_euler('X',-up*57.3,degrees=True)*gun((0,0,1),4);Wp=sh+np.array([.055,.005,.315-kick]);arms(D,X,Wp,Wr);X=fk(D,p);return pack_(D,X,Wp,Wr)
still=clip('Idle_Loop')
CL['aim']=[aimed(f) for f in still]
sh=[]
for i in range(25): # three quick shots, then the sight settles again
    t=i/30;k=sum(np.exp(-(t-t0)/.045) if t>=t0 else 0 for t0 in(.0333,.1333,.2333));m=.5*max(0,1-abs(t-.27)/.22)*0.02;sh.append(aimed(still[0],.020*min(k,1.3),.012*min(k,1.3)+m))
sh[-1]=sh[0];CL['shoot']=sh
# hit: the library's flinch laid over the relaxed stance
hf=clip('Hit_Chest',36);h0,_=pose(hf[0]);out=[]
for i,f in enumerate(hf+[hf[-1]]*3):
    D,p=pose(still[0]);Dh,ph=pose(f);w=1. if i<len(hf)-4 else max(0,1-(i-len(hf)+4)/6)
    for b in['pelvis']+UP:D[b]=Ro.from_rotvec((Dh[b]*h0[b].inv()).as_rotvec()*1.5*w*(.25 if b=='pelvis' else 1))*D[b]
    turn(D,UP,[(0,.8,0),(0,1.4,0),(0,2,0),(0,1.2,0),(0,0,0),(0,2,0),(0,2,0)]);X=fk(D,p);Wp,Wr=carry(D,X,*LOW);arms(D,X,Wp,Wr);X=fk(D,p);out.append(pack_(D,X,Wp,Wr))
CL['hit']=out
# death: the rifle leaves the hands and lands beside him
out=[];rel=None;src=clip('Death01');i0=CL['idle'][0]
for i,f in enumerate(src):
    t=i/30;D,p=pose(f);b=np.clip(t/.25,0,1);b=b*b*(3-2*b)
    D={k:Slerp([0,1],Ro.concatenate([i0[k][0],D[k]]))(b) for k in ORDER};p=i0['pelvis'][1]*(1-b)+p*b;X=fk(D,p)
    if t<=.40:
        Wp,Wr=carry(D,X,*LOW);arms(D,X,Wp,Wr,l=float(np.clip(1-(t-.05)/.2,0,1)),r=float(np.clip(1-(t-.2)/.2,0,1)));X=fk(D,p);rel=(Wp,Wr,t)
    else:
        q=t-rel[2];y=rel[0][1]+.1*q-4.9*q*q;lie=Ro.from_euler('YXZ',[70,0,90],degrees=True);T=.52;k=min(q/T,1)
        Wp=np.array([rel[0][0]-.62*k,max(y,.035) if k<1 else .035,rel[0][2]-.10*k]);Wr=Slerp([0,1],Ro.concatenate([rel[1],lie]))(k)
    out.append(pack_(D,X,Wp,Wr))
CL['death']=out
for k in('idle','walk','run','aim'):CL[k][-1]=dict(CL[k][0])
for f in CL['run']: # the library's run floats a touch: set it down
    for b in f:f[b]=(f[b][0],f[b][1]-np.array([0,.035,0]))
if __name__=='__main__':
    for k,v in CL.items():print(k,len(v),'lowest ankle',round(min(min(f['foot_l'][1][1],f['foot_r'][1][1]) for f in v),3),'hips',v[0]['pelvis'][1].round(2))
    print('out of reach',len(REACH),max(REACH,key=lambda r:r[1]) if REACH else '')
