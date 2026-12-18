import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS);
const doc = await io.read(process.argv[2]);
const root = doc.getRoot(); const buf = root.listBuffers()[0];
const meshNodes = root.listNodes().filter(n=>n.getMesh());
const parent = meshNodes[0].getParentNode();
// 1. islands per primitive
function islands(p){ const pos=p.getAttribute('POSITION'); const idx=p.getIndices().getArray(); const N=pos.getCount();
 const par=new Int32Array(N).map((_,i)=>i); const f=i=>{while(par[i]!==i){par[i]=par[par[i]];i=par[i];}return i;}; const u=(a,b)=>{a=f(a);b=f(b);if(a!==b)par[a]=b;};
 const key=new Map(), v=[0,0,0];
 for(let i=0;i<N;i++){pos.getElement(i,v);const k=v.map(x=>Math.round(x*1e4)).join(',');if(key.has(k))u(i,key.get(k));else key.set(k,i);}
 for(let i=0;i<idx.length;i+=3){u(idx[i],idx[i+1]);u(idx[i],idx[i+2]);}
 const isl=new Map(); for(let i=0;i<N;i++){const r=f(i);pos.getElement(i,v);let b=isl.get(r);if(!b){b={verts:[],mn:[...v],mx:[...v]};isl.set(r,b);}b.verts.push(i);for(let a=0;a<3;a++){b.mn[a]=Math.min(b.mn[a],v[a]);b.mx[a]=Math.max(b.mx[a],v[a]);}}
 return {root:f, isl}; }
const info = meshNodes.map(n=>{const p=n.getMesh().listPrimitives()[0]; return {n,p,...islands(p)};});
// 2. find wheel definitions: round islands near ground on the sides
const cands=[];
for(const I of info) for(const b of I.isl.values()){ const d=[0,1,2].map(a=>b.mx[a]-b.mn[a]); const c=[0,1,2].map(a=>(b.mx[a]+b.mn[a])/2);
 if(Math.abs(c[0])>1.0 && Math.abs(c[0])<1.8 && c[2]<1.4 && d[1]>0.14 && Math.abs(d[1]-d[2])<0.03 && d[0]<0.6 && b.verts.length>60) cands.push({c,r:Math.max(d[1],d[2])/2,x0:b.mn[0],x1:b.mx[0]}); }
const wheels=[];
for(const k of cands.sort((a,b)=>b.r-a.r)){ const w=wheels.find(w=>Math.sign(w.c[0])===Math.sign(k.c[0])&&Math.hypot(w.c[1]-k.c[1],w.c[2]-k.c[2])<0.05);
 if(w){w.x0=Math.min(w.x0,k.x0);w.x1=Math.max(w.x1,k.x1);w.r=Math.max(w.r,k.r);} else wheels.push({...k,c:[...k.c]}); }
// 3. assign islands into wheels
for(let i=wheels.length-1;i>=0;i--) if(wheels[i].r<0.15) wheels.splice(i,1);
const parts=wheels.map(()=>[]); let moved=0;
for(const I of info) for(const [r,b] of I.isl){ for(let wi=0;wi<wheels.length;wi++){const w=wheels[wi];
  if(b.mn[0]<w.x0-0.06||b.mx[0]>w.x1+0.06) continue;
  if(Math.max(Math.abs(b.mn[1]-w.c[1]),Math.abs(b.mx[1]-w.c[1]),Math.abs(b.mn[2]-w.c[2]),Math.abs(b.mx[2]-w.c[2]))>w.r*1.03+0.005) continue;
  const pos=I.p.getAttribute('POSITION'); const v=[0,0,0]; let far=0; for(const i of b.verts){pos.getElement(i,v); far=Math.max(far,Math.hypot(v[1]-w.c[1],v[2]-w.c[2]));}
  if(far<=w.r*1.03+0.005){parts[wi].push({I,r,b});moved++;break;} } }
// name wheels
const sideName=x=>x>0?'left':'right';
for(const side of [1,-1]){ const ws=wheels.map((w,i)=>({w,i})).filter(o=>Math.sign(o.w.c[0])===side);
 const road=ws.filter(o=>o.w.r>0.3&&o.w.c[2]<0.6).sort((a,b)=>a.w.c[1]-b.w.c[1]); road.forEach((o,k)=>o.w.name=`wheel_${sideName(side)}_${k+1}`);
 const rest=ws.filter(o=>!o.w.name).sort((a,b)=>a.w.c[1]-b.w.c[1]);
 let rk=0; for(const o of rest){ if(o.w.r>0.3) o.w.name = o.w.c[1]<0?`wheel_front_${sideName(side)}`:`wheel_back_${sideName(side)}`; else o.w.name=`roller_${sideName(side)}_${++rk}`; } }
for(let i=0;i<wheels.length;i++) console.log(wheels[i].name, 'c',wheels[i].c.map(x=>x.toFixed(2)).join(','),'r',wheels[i].r.toFixed(2),'pieces',parts[i].length,'verts',parts[i].reduce((s,q)=>s+q.b.verts.length,0));
if(process.argv[4]==='dry') process.exit();
// 4. build new meshes per wheel (one primitive per source material), remove those triangles from source
const removeSets=new Map(); // primitive -> Set of island roots
for(let wi=0;wi<wheels.length;wi++){ const w=wheels[wi]; const byPrim=new Map();
 for(const q of parts[wi]){ if(!byPrim.has(q.I)) byPrim.set(q.I,new Set()); byPrim.get(q.I).add(q.r); if(!removeSets.has(q.I)) removeSets.set(q.I,new Set()); removeSets.get(q.I).add(q.r);}
 const mesh=doc.createMesh(w.name);
 for(const [I,roots] of byPrim){ const src=I.p; const idx=src.getIndices().getArray(); const map=new Map(); const tris=[];
  for(let t=0;t<idx.length;t+=3) if(roots.has(I.root(idx[t]))){ for(let k=0;k<3;k++){const o=idx[t+k]; if(!map.has(o)) map.set(o,map.size); tris.push(map.get(o));} }
  const order=[...map.keys()]; const prim=doc.createPrimitive().setMaterial(src.getMaterial());
  for(const sem of src.listSemantics()){ const a=src.getAttribute(sem); const sz=a.getElementSize(); const out=new Float32Array(order.length*sz); const e=[];
   order.forEach((o,j)=>{a.getElement(o,e); if(sem==='POSITION'){e[0]-=w.c[0];e[1]-=w.c[1];e[2]-=w.c[2];} out.set(e,j*sz);});
   prim.setAttribute(sem, doc.createAccessor().setType(a.getType()).setArray(out).setBuffer(buf)); }
  prim.setIndices(doc.createAccessor().setType('SCALAR').setArray(new Uint32Array(tris)).setBuffer(buf)); mesh.addPrimitive(prim); }
 parent.addChild(doc.createNode(w.name).setMesh(mesh).setTranslation(w.c).setExtras({spinRadius:+w.r.toFixed(3)})); }
for(const [I,roots] of removeSets){ const idx=I.p.getIndices().getArray(); const keep=[]; for(let t=0;t<idx.length;t+=3) if(!roots.has(I.root(idx[t]))) keep.push(idx[t],idx[t+1],idx[t+2]);
 I.p.setIndices(doc.createAccessor().setType('SCALAR').setArray(new Uint32Array(keep)).setBuffer(buf)); }
// 5. friendly names
const ren={Object_7:'track_left',Object_9:'track_right',Object_31:'barrel',Object_32:'barrel_2',Object_6:'barrel_tip'};
for(const n of meshNodes){ if(ren[n.getName()]) n.setName(ren[n.getName()]); }
const mat=n=>root.listNodes().find(x=>x.getName()===n)?.getMesh().listPrimitives()[0].getMaterial();
mat('track_left')?.setName('track_left'); mat('track_right')?.setName('track_right');
await io.write(process.argv[3], doc); console.log('moved islands', moved);
