# reads the CC0 Universal Animation Library GLB into plain arrays: world matrices per clip/frame/bone
import json,struct,glob,numpy as np
F=glob.glob('/tmp/w/ual/a/*/Godot/*.glb')[0]
def load():
    b=open(F,'rb').read();n=struct.unpack('<I',b[12:16])[0];g=json.loads(b[20:20+n]);B=b[28+n:]
    def acc(i):
        a=g['accessors'][i];v=g['bufferViews'][a['bufferView']];c={'SCALAR':1,'VEC3':3,'VEC4':4,'MAT4':16}[a['type']];t={5126:'<f4',5123:'<u2',5121:'u1'}[a['componentType']]
        return np.frombuffer(B,t,a['count']*c,v.get('byteOffset',0)+a.get('byteOffset',0)).reshape(-1,c).astype(float)
    N=g['nodes'];par={c:i for i,x in enumerate(N) for c in x.get('children',[])};J=g['skins'][0]['joints'];ibm=acc(g['skins'][0]['inverseBindMatrices']).reshape(-1,4,4).transpose(0,2,1)
    def M(t,q,s):
        x,y,z,w=q;R=np.array([[1-2*(y*y+z*z),2*(x*y-z*w),2*(x*z+y*w)],[2*(x*y+z*w),1-2*(x*x+z*z),2*(y*z-x*w)],[2*(x*z-y*w),2*(y*z+x*w),1-2*(x*x+y*y)]]);m=np.eye(4);m[:3,:3]=R*np.array(s);m[:3,3]=t;return m
    order=[];
    def walk(i):
        order.append(i);[walk(c) for c in N[i].get('children',[])]
    for i in range(len(N)):
        if i not in par:walk(i)
    def samp(T,Vv,t,quat):
        i=np.clip(np.searchsorted(T,t)-1,0,len(T)-2) if len(T)>1 else 0
        if len(T)==1:return Vv[0]
        f=np.clip((t-T[i])/(T[i+1]-T[i]),0,1);a,c=Vv[i],Vv[i+1]
        if quat and a@c<0:c=-c
        r=a*(1-f)+c*f;return r/np.linalg.norm(r) if quat else r
    def clip(name,fps=30):
        A=next(a for a in g['animations'] if a['name']==name);ch={}
        for c in A['channels']:
            s=A['samplers'][c['sampler']];ch[(c['target']['node'],c['target']['path'])]=(acc(s['input'])[:,0],acc(s['output']))
        D=max(v[0][-1] for v in ch.values());out=[]
        for k in range(int(round(D*fps))+1):
            t=k/fps;W={}
            for i in order:
                n=N[i];p=[]
                for path,key,d in(('translation','translation',[0,0,0]),('rotation','rotation',[0,0,0,1]),('scale','scale',[1,1,1])):
                    p.append(samp(*ch[(i,path)],t,path=='rotation') if (i,path) in ch else np.array(n.get(key,d),float))
                m=M(*p);W[i]=W[par[i]]@m if i in par else m
            out.append({N[j]['name'][4:] if N[j]['name'].startswith('DEF-') else N[j]['name']:W[j] for j in J})
        return out
    rest={(N[j]['name'][4:] if N[j]['name'].startswith('DEF-') else N[j]['name']):np.linalg.inv(ibm[k]) for k,j in enumerate(J)}
    return rest,clip
if __name__=='__main__':
    r,c=load()
    for k in['hips','spine.003','head','upper_arm.L','forearm.L','hand.L','thigh.L','shin.L','foot.L','toe.L']:print(k,r[k][:3,3].round(3),r[k][:3,1].round(2))
    f=c('Walk_Loop');print(len(f),f[0]['hips'][:3,3],f[10]['foot.L'][:3,3]);d=c('Death01');print(d[-1]['head'][:3,3],d[-1]['hips'][:3,3])
