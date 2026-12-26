# MakeHuman (CC0) body, clothes and rig, read from their data files
import gzip,json,struct,glob,os,numpy as np
A='/tmp/w/ara/x/package/assets/'; M='/tmp/w/anny/anny/data/mpfb2/'
def pack(f):
    b=gzip.decompress(open(A+f,'rb').read()); n=struct.unpack('<I',b[4:8])[0]; h=json.loads(b[8:8+n].decode().rstrip('\0 ')); o=8+n; r={}
    T={'Uint32Array':'<u4','Float32Array':'<f4','Uint8Array':'u1','Uint16Array':'<u2','Int16Array':'<i2','Int32Array':'<i4'}
    for a in h['arrays']: r[a['name']]=np.frombuffer(b,T[a['type']],a['length'],o+a['offset'])
    return h['meta'],r
def obj(f=M+'3dobjs/base.obj'):
    V=[];U=[];F=[];FU=[];G=[];g=''
    for l in open(f):
        s=l.split()
        if not s: continue
        if s[0]=='v':V.append([float(x) for x in s[1:4]])
        elif s[0]=='vt':U.append([float(x) for x in s[1:3]])
        elif s[0]=='g':g=s[1]
        elif s[0]=='f':
            q=[x.split('/') for x in s[1:]];F.append([int(x[0])-1 for x in q]);FU.append([int(x[1])-1 for x in q]);G.append(g)
    return np.array(V),np.array(U),F,FU,G
def target(V,name,w):
    for l in gzip.open(M+'targets/'+name+'.target.gz','rt'):
        s=l.split()
        if len(s)==4 and s[0][0]!='#':V[int(s[0])]+=w*np.array([float(x) for x in s[1:]])
def fit(V,f):
    m,r=pack(f); ref=r['refs'].reshape(-1,3); w=r['weights'].reshape(-1,3); off=r['offsets'].reshape(-1,3)
    sc=np.array([abs(V[a][i]-V[b][i])/d for i,(a,b,d) in enumerate([m['scale'][0],m['scale'][1],m['scale'][2]])])
    P=(V[ref]*w[:,:,None]).sum(1)+off*sc
    F=[];FU=[];k=0
    for n in r['faceSizes'].tolist(): F.append(r['faceVerts'][k:k+n].tolist());FU.append(r['faceUVs'][k:k+n].tolist());k+=n
    return dict(meta=m,P=P,F=F,FU=FU,UV=r['uvs'].reshape(-1,2),ref=ref,w=w,delete=set(r['deleteVerts'].tolist()))
