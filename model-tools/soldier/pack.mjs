// soldier-raw.glb -> small soldier.glb (shape, skeleton, movements) + soldier.webp
import {NodeIO} from '@gltf-transform/core';import {ALL_EXTENSIONS} from '@gltf-transform/extensions';import {quantize,prune,dedup,resample} from '@gltf-transform/functions';import sharp from 'sharp';import fs from 'fs';
const io=new NodeIO().registerExtensions(ALL_EXTENSIONS);const d=await io.read(process.argv[2]);const r=d.getRoot();
for(const m of r.listMaterials())m.setBaseColorTexture(null);for(const t of r.listTextures())t.dispose();
for(const a of r.listAnimations())for(const c of a.listChannels()){const n=c.getTargetNode()?.getName(),p=c.getTargetPath();if(p==='scale'||(p==='translation'&&!['pelvis','weapon','launcher','rocket','pack'].includes(n))||!n||n==='Soldier'){const s=c.getSampler();c.dispose();if(s&&!s.listParents().some(x=>x.propertyType==='AnimationChannel'))s.dispose()}}
await d.transform(resample({tolerance:2e-4}),dedup(),prune({keepAttributes:true}),quantize({quantizePosition:14,quantizeNormal:8,quantizeTexcoord:12,quantizeWeight:8}));
await io.write('soldier.glb',d);const w=await sharp(process.argv[3]).resize(+process.argv[4]||1024).webp({quality:80}).toFile('soldier.webp');
console.log('glb KB',fs.statSync('soldier.glb').size>>10,'webp KB',w.size>>10);for(const m of r.listMeshes())console.log(m.getName(),m.listPrimitives().map(p=>[p.getAttribute('POSITION').getCount(),p.getIndices().getCount()/3]));console.log(r.listAnimations().map(a=>a.getName()),r.listSkins().map(s=>s.listJoints().length));
