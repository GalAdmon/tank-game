from parts import *
k_=lambda *n:[KEEP.index(x) for x in n]
def norms(P,F):
    N=np.zeros_like(P)
    for f in F:
        a,b,c=P[f[0]],P[f[1]],P[f[2]];N[f]+=np.cross(b-a,c-a)
    return N/(np.linalg.norm(N,axis=1,keepdims=True)+1e-12)
def thick(P,F,uv,d): # turns every open edge inwards by d, so a sheet looks like a thick plate
    P=np.array(P);N=norms(P,F);cnt={}
    for f in F:
        for a,b in zip(f,f[1:]+f[:1]):cnt[(a,b)]=1
    op=[e for e in cnt if (e[1],e[0]) not in cnt];vs=sorted({v for e in op for v in e});m={v:len(P)+i for i,v in enumerate(vs)}
    P2=np.r_[P,P[vs]-N[vs]*d]; return P2,F+[[b,a,m[a],m[b]] for a,b in op],None
def flip(P,F,out): # make faces look away from a point/line
    P=np.array(P);c=0
    for f in F:
        n=np.cross(P[f[1]]-P[f[0]],P[f[2]]-P[f[0]]);c+=np.sign(n@(P[f].mean(0)-out))
    return F if c>0 else [f[::-1] for f in F]
def sub(P,W,F,FU,UV,keep):
    F2=[f for f,k in zip(F,keep) if k];vs=sorted({v for f in F2 for v in f});m={v:i for i,v in enumerate(vs)}
    return P[vs],[[m[v] for v in f] for f in F2],W[vs],[[tuple(UV[u]) for u in fu] for fu,k in zip(FU,keep) if k]
arm=k_('upperarm_l','upperarm_r','lowerarm_l','lowerarm_r','hand_l','hand_r')
C=lambda P,F:np.array([P[f].mean(0) for f in F])
# ---- shirt and trousers: rolled sleeves, trousers tucked into the boots
fc=C(SP,shirt['F']); 
def along_arm(P): # 0 at the elbow, 1 at the wrist
    o=np.where(P[:,:1]>0,1,-1);e,h=J['lowerarm_l'];q=P*np.c_[o,np.ones((len(P),2))];return (q-e)@(h-e)/((h-e)@(h-e))
fw=np.array([SW[f].mean(0) for f in shirt['F']]); isarm=fw[:,arm].sum(1)>.5; ta=along_arm(fc)
CUFF,TUCK=.38,.27
# the sheet's trousers are loose: let the legs out a little, and gather them above the boot
P=SP.copy()
for s,sd in((1,'l'),(-1,'r')):
    k,a=J['calf_'+sd]; t=J['thigh_'+sd][0]
    m=(P[:,0]*s>0.0)&(P[:,1]<.86); y=P[m,1]; ax=np.where(y[:,None]>k[1],t+(k-t)*((t[1]-y)/(t[1]-k[1]))[:,None],k+(a-k)*((k[1]-y)/(k[1]-a[1]))[:,None])
    r=P[m]-ax;r[:,1]=0; bl=np.exp(-((y-TUCK-.085)/.05)**2)*.16+.15*np.clip((.86-y)/.22,0,1)-.62*np.clip((TUCK+.045-y)/.06,0,1); fold=.05*np.sin(y*95+r[:,0]*30)*np.clip((.60-y)/.1,0,1)*np.clip((y-TUCK-.03)/.04,0,1)
    P[m]+=r*(bl+fold)[:,None]
SPd=P
add('Uniform',*(lambda q:(q[0],q[1]))(q:=sub(SPd,SW,shirt['F'],shirt['FU'],shirt['UV'],~((isarm&(ta>CUFF))|(fc[:,1]<TUCK)|((fc[:,1]>1.53))))),'cloth',q[2],q[3])
torsoT=bvh(SPd,[f for f,a in zip(shirt['F'],isarm) if not a]); leg={s:bvh(SPd,[f for f,c in zip(shirt['F'],fc) if c[1]<.95 and c[0]*(1 if s=='l' else -1)>0]) for s in'lr'}
shin={s:bvh(BV,[f for f,c in zip(body,C(BV,body)) if c[1]<.6 and c[0]*(1 if s=='l' else -1)>0]) for s in'lr'}
for s,o in(('l',1),('r',-1)):
    e,h=J['lowerarm_'+s];ax=(h-e)/np.linalg.norm(h-e);fr=np.cross(ax,[0,1,0]);fr/=np.linalg.norm(fr);armT=bvh(SPd,[f for f,a,c in zip(shirt['F'],isarm,fc) if a and c[0]*o>0])
    P,F,uv,n=wrap([(e+(h-e)*t,0,d) for t,d in((CUFF-.17,.004),(CUFF-.16,.012),(CUFF-.08,.014),(CUFF,.013),(CUFF+.02,-.004))],0,2*np.pi,10,[armT],1,fr,ax)
    add('Uniform',P,flip(P,F,e+(h-e)*(CUFF-.08)),'cuff',near(P,['lowerarm_'+s,'upperarm_'+s]))
# ---- skin and gloves
bc=C(BV,body); bw=np.array([CW[f].mean(0) for f in body]); tb=along_arm(bc); hand=bw[:,k_('hand_l','hand_r')].sum(1)
isA=bw[:,k_('lowerarm_l','lowerarm_r')].sum(1)+hand>.6
tip=np.zeros(len(BV));  # finger ends stay bare, like the sheet's half-finger gloves
for f in('index','middle','ring','pinky','thumb'):
    for s in'lr':tip+=WB[:,ni[f'{f}_03_{s}']]+ (WB[:,ni[f'{f}_02_{s}']]*.45 if f!='thumb' else 0)
ft=np.array([tip[f].mean() for f in body]); glove=isA&(tb>.86)&(ft<.55)
q=sub(BV,CW,body,bodyU,U,isA&(tb>CUFF-.12)&~glove);add('Body',q[0],q[1],'skin',q[2],q[3])
BN=norms(BV,body);q=sub(BV+BN*.0035,CW,body,bodyU,U,glove);add('Gloves',q[0],q[1],'glove',q[2],q[3])
for s in'lr':
    e,h=J['lowerarm_'+s];ax=(h-e)/np.linalg.norm(h-e);fr=np.cross(ax,[0,1,0]);fr/=np.linalg.norm(fr);T=bvh(BV,[f for f,a,c in zip(body,isA,bc) if a and c[0]*(1 if s=='l' else -1)>0])
    P,F,uv,n=wrap([(e+(h-e)*t,0,d) for t,d in((.80,0),(.805,.007),(.93,.008),(.95,.002))],0,2*np.pi,10,[T],1,fr,ax);add('Gloves',P,flip(P,F,e+(h-e)*.87),'glove',near(P,['hand_'+s,'lowerarm_'+s]))
# ---- head: the eyes and the bridge of the nose, the hood, the mask, the headband
headT=bvh(BV,[f for f,c,w in zip(body,bc,bw) if c[1]>1.44 and w[arm].sum()<.2]); hc=np.array([0,1.70,.055])
EYE=np.array([list(cube['joint-l-eye'])]).ravel(); eye=BV[EYE].mean(0) if len(EYE) else np.array([.03,1.68,.13]); ey=eye[1]; print('eye',eye)
sk=(bc[:,1]>ey-.045)&(bc[:,1]<ey+.05)&(bc[:,2]>.07)&np.array([abs((cast([headT],np.array([c[0],c[1],0.]),np.array([0,0,1.])) or 9)-c[2])<.006 for c in bc]); q=sub(BV,CW,body,bodyU,U,sk);add('Head',q[0],q[1],'face',q[2],q[3])
top=BV[:13380,1].max(); hd=['head']
rows=[((0,ey+y,.05),0,d) for y,d in((.012,.004),(.03,.006),(.055,.007),(.078,.007),(.095,.007),(.105,.007))]
P,F,uv,n=wrap(rows,0,2*np.pi,18,[headT],2); P=np.r_[P,[[0,top+.008,.045]]]; m=len(P)-1; F=F+[[m-n+j,m-n+(j+1)%n,m] for j in range(n)]
add('FaceCovering',P,flip(P,F,np.array([0,ey+.03,.05])),'hood',near(P,hd))
# back and sides of the hood beside the eyes
P,F,uv,n=wrap([((0,ey+y,.05),0,.005) for y in(-.05,-.02,.014)],.95,2*np.pi-.95,14,[headT],1,closed=False);add('FaceCovering',P,flip(P,F,np.array([0,ey,.05])),'hood',near(P,hd))
# the mask: over the nose, down the jaw, loose folds on the neck
fold=lambda k:(lambda a:.010+.006*np.sin(a*3+k*2.1)+.004*np.cos(a*5+k))
rows=[((0,ey-.016,.05),.012,.006),((0,ey-.035,.05),.004,.008),((0,ey-.065,.05),0,.009),((0,ey-.095,.045),0,.010),((0,ey-.125,.04),0,.012)]
P,F,uv,n=wrap(rows,0,2*np.pi,18,[headT],3)
P2,F2,_,_=wrap([((0,1.555,.035),-.0,lambda a:.022+.008*np.cos(a)),((0,1.535,.03),-.0,lambda a:.036+.012*np.cos(a)+.005*np.sin(3*a)),((0,1.512,.025),-.01,lambda a:.030+.012*np.cos(a)),((0,1.495,.02),-.02,lambda a:.040+.016*np.cos(a)+.004*np.sin(4*a)),((0,1.47,.015),-.03,lambda a:.028+.012*np.cos(a))],0,2*np.pi,18,[headT],3,maxr=.085)
P=np.r_[P,P2];F=[];m=len(P)//18
for i in range(m-1):
    for j in range(18):F.append([i*18+j,i*18+(j+1)%18,(i+1)*18+(j+1)%18,(i+1)*18+j])
W=near(P,['head','neck_01','spine_03']);
for i in range(5):W[i*18:(i+1)*18]=0;W[i*18:(i+1)*18,KEEP.index('head')]=1
add('FaceCovering',P,flip(P,F,np.array([0,1.6,.04])),'mask',W)
hb=[((0,ey+y,.05),t,d) for y,t,d in((.0195,.006,.008),(.022,.006,.0135),(.042,.008,.015),(.062,.010,.0135),(.0645,.010,.007))]
P,F,uv,n=wrap(hb,0,2*np.pi,20,[headT],3);add('Headband',P,flip(P,F,np.array([0,ey+.04,.05])),'green',near(P,hd))
bk=np.array([0,ey+.034,.05])-np.array([0,0,(cast([headT],np.array([0,ey+.03,.05]),np.array([0,0,-1.])) or .1)+.02])
P,F=box(bk+[0,-.016,.006],np.array([-1.,0,0]),np.array([0,1.,0]),np.array([0,0,-1.]),.036,.034,.022,.35);add('Headband',P,flip(P,F,bk+[0,-.016,.01]),'green',near(P,hd))
for sx,L,z in((1,.17,.10),(-1,.13,.07)): # the two loose ends, a touch bigger than life: they are what is seen from the side
    pts=np.array([bk+[0,-.012,-.012],bk+[sx*.02,-.03,-.035],bk+[sx*.035,-.03-L*.45,-.04-z*.3],bk+[sx*.045,-.03-L,-.035-z*.45]]);wd=np.array([.72*sx,-.12,.68]);P=[]
    for p,w_ in zip(pts,(.014,.019,.023,.028)):P+=[p+wd*w_,p-wd*w_]
    P=np.array(P);F=[[2*i,2*i+1,2*i+3,2*i+2] for i in range(3)];n=len(P);P=np.r_[P,P];F=F+[[a+n for a in f[::-1]] for f in F];add('Headband',P,F,'green',near(P,hd))
# ---- vest
tor=['spine_01','spine_02','spine_03','pelvis']; mid=np.array([0,1.27,0.])
row=lambda ys,off:[((0,y,-.005),0,o) for y,o in zip(ys,off)]
P,F,uv,n=wrap(row((1.09,1.095,1.20,1.285,1.29),(.006,.024,.026,.024,.006)),0,2*np.pi,24,[torsoT],3);add('TacticalVest',P,flip(P,F,mid),'vest',near(P,tor))
def plate(sg,ys,w,off): # narrower towards the top, like a plate carrier
    Ps=[];n=9
    for y,wi,o in zip(ys,w,off):
        for x in np.linspace(-wi,wi,n):
            c=np.array([x,y,-.005]);r=cast([torsoT],c,np.array([0,0,float(sg)]));Ps.append(c+[0,0,sg*((r or .1))])
    Ps=np.array(Ps).reshape(len(ys),n,3)
    z=Ps[:,:,2]*sg
    for _ in range(3): z=np.maximum(z,np.c_[z[:,:1],(z[:,:-2]+z[:,2:])/2,z[:,-1:]]); z=np.maximum(z,np.r_[z[:1],(z[:-2]+z[2:])/2,z[-1:]])
    Ps[:,:,2]=(z+np.array(off)[:,None])*sg;P=Ps.reshape(-1,3);F=[[i*n+j,i*n+j+1,(i+1)*n+j+1,(i+1)*n+j] for i in range(len(ys)-1) for j in range(n-1)]
    F=flip(P,F,mid);P,F,_=thick(P,F,None,.028);return P,F
FP,F=plate(1,(1.085,1.18,1.30,1.385,1.44),(.150,.152,.150,.128,.100),(.038,.040,.036,.034,.030));add('TacticalVest',FP,F,'plate',near(FP,tor))
BPl,F=plate(-1,(1.085,1.18,1.30,1.40,1.475),(.150,.155,.155,.140,.105),(.040,.042,.040,.036,.028));add('TacticalVest',BPl,F,'plate',near(BPl,tor))
frontT=bvh(FP,[[i*9+j,i*9+j+1,(i+1)*9+j+1,(i+1)*9+j] for i in range(4) for j in range(8)]);backT=bvh(BPl,[[i*9+j,i*9+j+1,(i+1)*9+j+1,(i+1)*9+j] for i in range(4) for j in range(8)])
for s in(1,-1):
    x=s*.083;pts=[]
    f0=cast([frontT],np.array([x,1.41,0.]),np.array([0,0,1.])) or .13; b0=cast([backT],np.array([x,1.44,0.]),np.array([0,0,-1.])) or .13
    pts.append(np.array([x,1.385,f0+.006]))
    for z in(.10,.06,.02,-.02,-.06):
        h=cast([torsoT],np.array([x+s*.012,1.1,z]),np.array([0,1.,0]));pts.append(np.array([x+s*.012,1.1+(h or .35)+.016,z]))
    pts.append(np.array([x,1.43,-b0-.006]))
    P,F=tube(pts,0,flat=(.031,.009),up=(0,0,1));t=np.array(pts);
    P=[];
    for i,p in enumerate(t):
        g=t[min(i+1,len(t)-1)]-t[max(i-1,0)];g/=np.linalg.norm(g);X=np.array([1.,0,0]);Yn=np.cross(g,X);Yn/=np.linalg.norm(Yn);Yn=Yn if Yn@(p-np.array([x,1.3,0]))>0 else -Yn
        for u,v in((.031,.009),(-.031,.009),(-.031,-.009),(.031,-.009)):P.append(p+X*u+Yn*v)
    P=np.array(P);F=[[i*4+k,i*4+(k+1)%4,(i+1)*4+(k+1)%4,(i+1)*4+k] for i in range(len(t)-1) for k in(0,1,3)];F=flip(P,F,np.array([x,1.3,0]));add('TacticalVest',P,F,'web',near(P,['spine_03','clavicle_l' if s>0 else 'clavicle_r']))
def pouch(T,a,y,w,h,d,mat='pouch',flap=True,part='TacticalVest',c=(0,0,0),rig=tor,front=(0,0,1),mag=False,sink=.004):
    o,X,Y,Z=on(a,y,np.array(c,float),T,front);Y=np.array([0,1.,0]);Z[1]=0;Z/=np.linalg.norm(Z);X=np.cross(Y,Z);o=o-Z*sink;P,F=box(o,X,Y,Z,w,h,d,.22);add(part,P,flip(P,F,o-Z*.05+Z*d*.4),mat,near(np.repeat(o[None],len(P),0),rig))
    if flap: P,F=box(o+Y*(h*.5-h*.17),X,Y,Z,w*1.07,h*.36,d*1.13,.2);add(part,P,flip(P,F,o+Y*(h*.33)+Z*d*.3),'flap',near(np.repeat(o[None],len(P),0),rig))
    if mag: P,F=box(o+Y*(h*.5+.022)+Z*.006,X,Y,Z,w*.74,.075,d*.62,.15);P=np.array(P);add(part,P,flip(P,F,o+Y*(h*.5+.02)+Z*d*.2),'mag',near(np.repeat(o[None],len(P),0),rig))
allT=[torsoT,frontT,backT]
for x in(-.098,0,.098): pouch([frontT],np.arctan2(x,.15),1.165,.080,.135,.042,flap=False,mag=True)
P,F=box(np.array([0,1.335,cast([frontT],np.array([0,1.335,0.]),np.array([0,0,1.]))-.002]),np.array([1.,0,0]),np.array([0,1.,0]),np.array([0,0,1.]),.20,.07,.014,.3);add('TacticalVest',P,flip(P,F,np.array([0,1.335,0])),'flap',near(P,tor))
vestT=bvh(np.r_[PARTS['TacticalVest'][0]['P']],PARTS['TacticalVest'][0]['F'])
for a in(1.42,-1.42): pouch([vestT],a,1.175,.095,.14,.055)
P,F=box(np.array([0,1.27,-cast([backT],np.array([0,1.27,0.]),np.array([0,0,-1.]))+.002]),np.array([-1.,0,0]),np.array([0,1.,0]),np.array([0,0,-1.]),.20,.24,.022,.3);add('TacticalVest',P,flip(P,F,np.array([0,1.27,0])),'plate',near(P,tor))
# the sling's strap across the back
pts=[];
for t in np.linspace(0,1,6):
    x=.10-.23*t;y=1.47-.36*t;r=max(filter(None,[cast([z],np.array([x,y,0.]),np.array([0,0,-1.])) for z in(torsoT,backT)]),default=.12);pts.append(np.array([x,y,-max(r,.205 if .1<t<.8 else 0)-.012]))
P=[];g=(pts[-1]-pts[0])/np.linalg.norm(pts[-1]-pts[0]);X=np.cross(g,[0,0,1]);
for p in pts:P+= [p+X*.022,p-X*.022]
P=np.array(P);F=flip(P,[[2*i,2*i+1,2*i+3,2*i+2] for i in range(5)],mid);P,F,_=thick(P,F,None,.012);add('VestStrap',P,F,'web',near(P,tor))
# ---- belt and its pouches
hip=['pelvis','spine_01'];P,F,uv,n=wrap([((0,y,-.005),0,o) for y,o in((1.0,.002),(1.003,.014),(1.043,.014),(1.046,.002))],0,2*np.pi,20,[torsoT],3);add('Belt',P,flip(P,F,np.array([0,1.02,0])),'web',near(P,hip))
beltT=bvh(P,F)
for a,w,h,d in((1.35,.09,.12,.05),(-1.35,.085,.12,.05),(-2.35,.12,.13,.06),(2.5,.085,.10,.045)): pouch([beltT],a,.985 if h>.11 else 1.0,w,h,d,part='Belt',rig=['pelvis'])
# ---- cargo pockets, knee pads, boots
for s,o in(('l',1),('r',-1)):
    t,k=J['thigh_'+s];a=J['calf_'+s][1];c=t+(k-t)*.52;pouch([leg[s]],o*1.45,c[1],.105,.16,.030,mat='cloth2',part='CargoPockets',c=c,rig=['thigh_'+s],flap=False,sink=.026)
    rows=[]; ks=[(.092,-.004),(.085,.014),(.045,.024),(0,.030),(-.045,.024),(-.082,.013),(-.09,-.004)]
    for dy,off in ks:
        y=k[1]+dy; c=(t+(k-t)*((t[1]-y)/(t[1]-k[1])) if dy>0 else k+(a-k)*((k[1]-y)/(k[1]-a[1])));rows.append((c,0,(lambda a_,off=off:off*np.clip(1.25-abs(a_)/1.25,.12,1))))
    P,F,uv,n=wrap(rows,-1.15,1.15,8,[leg[s]],1,closed=False);W=near(P,['calf_'+s,'thigh_'+s]);add('KneePads',P,flip(P,F,k),'pad',W)
    for dy in(.055,-.055):
        y=k[1]+dy;c=t+(k-t)*((t[1]-y)/(t[1]-k[1])) if dy>0 else k+(a-k)*((k[1]-y)/(k[1]-a[1]))
        P,F,uv,n=wrap([(c+[0,d_,0],0,o_) for d_,o_ in((-.012,.004),(.012,.004))],1.1,2*np.pi-1.1,8,[leg[s]],1,closed=False);add('KneePads',P,flip(P,F,c),'pad',near(P,['calf_'+s,'thigh_'+s]))
    # the boot's shaft
    ys=(.075,.10,.14,.18,.22,.26,.298,.302);of=(.020,.022,.021,.019,.019,.020,.024,.004)
    P,F,uv,n=wrap([(k+(a-k)*((k[1]-y)/(k[1]-a[1])),0,o_) for y,o_ in zip(ys,of)],0,2*np.pi,12,[shin[s]],1);add('Boots',P,flip(P,F,k+(a-k)*.8),'boot',near(P,['calf_'+s,'foot_'+s]))
P=BP.copy(); keep=C(BP,shoe['F'])[:,1]<.125; low=P[:,1]<.03; mx=np.where(P[:,0]>0,1,-1); cx=J['foot_l'][0][0]
P[:,0]+= (P[:,0]-mx*cx)*np.where(low,.24,.18); P[low,2]+=np.where(P[low,2]>.1,.006,-.004)
q=sub(P,BW,shoe['F'],shoe['FU'],shoe['UV'],keep);add('Boots',q[0],q[1],'boot',q[2],q[3])
# ---- the other looks on Gal's second sheet: chequered scarf (round the face, or the whole head), old steel helmet, open jacket hem
def scarf(face,head,mat): # both pieces a size bigger than the mask and hood they cover
    fo=lambda b,k:(lambda a:b+.008*np.sin(a*3+k*2.1)+.005*np.cos(a*5+k))
    if face:
        P,F,uv,n=wrap([((0,ey-.018,.05),.012,.004),((0,ey-.020,.05),.012,.017),((0,ey-.06,.05),0,.020),((0,ey-.10,.045),0,.022),((0,ey-.13,.04),0,.026)],0,2*np.pi,20,[headT],3)
        # thick rolls round the neck, then a cloth that hangs to a point on the chest
        P2,F2,_,_=wrap([((0,1.555,.035),0,fo(.040,0)),((0,1.525,.03),0,fo(.062,1)),((0,1.495,.025),-.02,fo(.056,2)),((0,1.475,.02),-.03,fo(.072,3))],0,2*np.pi,20,[headT],3,maxr=.10)
        P=np.r_[P,P2];m=len(P)//20;F=[[i*20+j,i*20+(j+1)%20,(i+1)*20+(j+1)%20,(i+1)*20+j] for i in range(m-1) for j in range(20)];W=near(P,['head','neck_01','spine_03']);W[:80]=0;W[:80,KEEP.index('head')]=1
        add(face,P,flip(P,F,np.array([0,1.6,.04])),mat,W)
        Q=[]
        for y,w in((1.50,.115),(1.44,.125),(1.38,.085),(1.32,.040),(1.285,.006)):
            for x in np.linspace(-1,1,5):
                r=max(filter(None,[cast([t],np.array([x*w,y,0.]),np.array([0,0,1.])) for t in(torsoT,frontT)]),default=.12);Q.append([x*w,y+.012*abs(x),r+.022+.010*np.cos(x*5)])
        Q=np.array(Q);F=flip(Q,[[i*5+j,i*5+j+1,(i+1)*5+j+1,(i+1)*5+j] for i in range(4) for j in range(4)],mid);Q,F,_=thick(Q,F,None,.02);add(face,Q,F,mat,near(Q,['spine_03']))
    if head:
        P,F,uv,n=wrap([((0,ey+y,.05),0,d) for y,d in((.012,.006),(.014,.020),(.035,.024),(.06,.021),(.085,.018),(.105,.012))],0,2*np.pi,18,[headT],2);P=np.r_[P,[[0,top+.022,.045]]];m=len(P)-1;F=F+[[m-n+j,m-n+(j+1)%n,m] for j in range(n)];add(head,P,flip(P,F,np.array([0,ey+.03,.05])),mat,near(P,hd))
        P,F,uv,n=wrap([((0,y,.045),0,o) for y,o in((ey+.03,.022),(ey-.05,.026),(ey-.11,.045),(ey-.17,.055),(ey-.20,.05))],1.0,2*np.pi-1.0,12,[headT],2,closed=False,maxr=.10);F=flip(P,F,np.array([0,1.6,.05]));P,F,_=thick(P,F,None,.014);W=near(P,['head','neck_01','spine_03']);add(head,P,F,mat,W)
scarf('Keffiyeh','KeffiyehHead','kef');scarf('KeffiyehRed','KeffiyehRed','kefred')
P=[];n=18
for y,rx,rz in((-.006,.134,.158),(.004,.138,.162),(.018,.124,.146),(.05,.119,.139),(.085,.104,.121),(.112,.075,.088),(.126,.035,.042)): # brim, bowl
    for j in range(n):a=j/n*2*np.pi;P.append([rx*np.sin(a),ey+.036+y+.010*np.cos(a),.045+rz*np.cos(a)])
P+=[[0,ey+.166,.045]];m=len(P)-1;F=[[i*n+j,i*n+(j+1)%n,(i+1)*n+(j+1)%n,(i+1)*n+j] for i in range(6) for j in range(n)]+[[m-n+j,m-n+(j+1)%n,m] for j in range(n)]
P=np.array(P);add('Helmet',P,flip(P,F,np.array([0,ey+.03,.045])),'helmet',near(P,hd))
P,F,uv,n=wrap([((0,1.10,-.005),0,.006),((0,1.05,-.005),0,.018),((0,.97,-.005),0,.024),((0,.885,-.005),0,lambda a:.036+.006*np.sin(4*a))],0,2*np.pi,20,[torsoT],2);F=flip(P,F,np.array([0,1.,0]));P,F,_=thick(P,F,None,.02);add('JacketHem',P,F,'cloth2',near(P,['spine_01','pelvis']))
# ---- the rifle: M4/M16 shape. Its own axes: z to the muzzle, y up, origin in the right hand
RP=[]
X,Y,Z=np.eye(3)
def rb(c,w,h,l,mat='gun',tb=1.,b=.004): # a bevelled bar along z
    P=[]
    for z,t in((-l/2,1),(l/2,tb)):
        for x,y in((-w/2+b,-h/2),(w/2-b,-h/2),(w/2,-h/2+b),(w/2,h/2-b),(w/2-b,h/2),(-w/2+b,h/2),(-w/2,h/2-b),(-w/2,-h/2+b)):P.append(np.array(c)+[x*t,y*t,z])
    F=[[i,(i+1)%8,8+(i+1)%8,8+i] for i in range(8)]+[list(range(8))[::-1],list(range(8,16))];P=np.array(P);RP.append((P,flip(P,F,np.array(c,float)),mat))
def cyl(p0,p1,r,n=8,mat='gun',r1=None):P,F=tube([p0,p1],[r,r if r1 is None else r1],n);RP.append((P,flip(P,F,(np.array(p0)+p1)/2),mat))
def slab(pts,w,mat='gun'): # an outline in the (z, y) plane, w thick
    n=len(pts);P=np.array([[sx*w/2,y,z] for sx in(-1,1) for z,y in pts]);F=[list(range(n))[::-1],list(range(n,2*n))]+[[i,(i+1)%n,n+(i+1)%n,n+i] for i in range(n)]
    c=P.mean(0);bad=[]
    for i,f in enumerate(F):
        nn=np.cross(P[f[1]]-P[f[0]],P[f[2]]-P[f[0]])
        if i<2 and nn[0]*(-1 if i==0 else 1)<0:F[i]=f[::-1]
    # sides follow the outline's direction
    a=sum(pts[i][0]*pts[(i+1)%n][1]-pts[(i+1)%n][0]*pts[i][1] for i in range(n))
    if a>0:F[2:]=[f[::-1] for f in F[2:]]
    RP.append((P,F,mat))
rb((0,.062,.045),.036,.052,.205)                       # receiver
slab([(-.02,.045),(.012,.045),(-.012,-.055),(-.046,-.05)],.030) # pistol grip
slab([(.055,.045),(.118,.045),(.128,-.05),(.150,-.128),(.093,-.140),(.070,-.05)],.027,'mag') # curved magazine
slab([(.012,.04),(.055,.04),(.05,.018),(.02,.018)],.012)
cyl((0,.07,-.06),(0,.07,-.20),.016,8)                  # buffer tube
slab([(-.12,.092),(-.12,.045),(-.20,.035),(-.262,-.035),(-.288,-.035),(-.288,.098)],.036) # stock
cyl((0,.07,.147),(0,.07,.36),.029,10,'guard',.026)     # handguard
for z in(.19,.235,.28,.325):cyl((0,.07,z),(0,.07,z+.022),.0325,10,'guard')
cyl((0,.07,.36),(0,.07,.575),.0105,6); cyl((0,.07,.565),(0,.07,.61),.0145,6) # barrel, flash hider
slab([(.375,.075),(.425,.075),(.408,.138),(.395,.138)],.014) # front sight
slab([(-.045,.088),(.12,.088),(.112,.125),(.095,.138),(-.03,.144),(-.045,.13)],.018) # carrying handle, seen as one solid shape from afar
for P,F,m in RP: add('Weapon',P,F,m,np.zeros((len(P),len(KEEP))),tag='gun')
pts=[(.0,.02,.385),(-.012,-.07,.34),(-.016,-.16,.24),(-.016,-.205,.10),(-.014,-.19,-.05),(-.01,-.11,-.19),(0,.0,-.265)]
P=[]
for i,p in enumerate(np.array(pts)):P+=[p+[.017,0,0],p-[.017,0,0]]
P=np.array(P);F=[[2*i,2*i+1,2*i+3,2*i+2] for i in range(len(pts)-1)];n=len(P);P2=np.r_[P,P];F=F+[[a+n for a in f[::-1]] for f in F];add('WeaponSling',P2,F,'web',np.zeros((len(P2),len(KEEP))),tag='gun')
# ---- the anti-tank man's launcher: RPG-7 shape, a little stout so it reads from afar. Same axes, origin in the right hand
def group(name,tag,mats=None):
    for P,F,m in RP:add(name,P,F,m,np.zeros((len(P),len(KEEP))),tag=tag)
RP=[]
cyl((0,.07,-.55),(0,.07,.22),.026,10)                  # tube
cyl((0,.07,-.43),(0,.07,-.08),.039,10,'wood')          # wooden heat guard, where it lies on the shoulder
cyl((0,.07,-.55),(0,.07,-.63),.026,10,'gun',.052); cyl((0,.07,-.63),(0,.07,-.74),.052,10,'gun',.046) # flared back end
cyl((0,.07,.165),(0,.07,.22),.034,10)
for z in(0,-.15):slab([(z-.02,.05),(z+.016,.05),(z-.006,-.055),(z-.042,-.05)],.028)
rb((.045,.115,.0),.034,.05,.12)                        # the sight
group('Launcher','tube')
def warhead(z,ax=lambda p:p): # the grenade: stem, swelling body, pointed nose
    for a,b,r,q in((0,.12,.021,.024),(.12,.23,.026,.056),(.23,.27,.056,.056),(.27,.42,.056,.022),(.42,.47,.014,.010)):cyl(ax((0,.07,z+a)),ax((0,.07,z+b)),r,10,'shell' if a<.42 else 'gun',q)
RP=[];warhead(.22);group('Rocket','shell')
# spare grenades in a bag on his back, noses up over the shoulders
RP=[]
P,F=box(np.array([0,1.27,-.215]),np.array([-1.,0,0]),np.array([0,1.,0]),np.array([0,0,-1.]),.27,.36,.13,.25);RP.append((P,flip(P,F,np.array([0,1.27,-.215])),'bag'))
Q=np.array([[-.13,1.10,-.216],[.13,1.10,-.216],[.13,1.44,-.216],[-.13,1.44,-.216]]);RP.append((Q,[[0,1,2,3]],'bag'))
for x,h in((.075,1.36),(-.07,1.40)):warhead(0,lambda p,x=x,h=h:np.array([x*(1+.5*p[2]),h+p[2],-.265]))
group('RocketPack','pack')
if __name__=='__main__':
    for k,v in PARTS.items():print(k,sum(len(f)-2 for p in v for f in p['F']))
