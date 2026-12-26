# joins the parts, lightens them, lays out one picture and bakes the colours into it -> source.blend, soldier.png
import sys; from gear import *
SZ=1024
bpy.ops.wm.read_factory_settings(use_empty=True);sc=bpy.context.scene;sc.unit_settings.system='METRIC'
OFF={'gun':(-.15,1.0,.75),'tube':(0,1.0,1.7),'shell':(0,1.0,1.7),'pack':(0,0,-1.2)} # where loose things float while everything is painted: clear of the body
BONE={'gun':'weapon','tube':'launcher','shell':'rocket','pack':'pack'}
B=lambda q:(q[0],-q[2],q[1])
def lin(h):
    v=np.array([int(h[i:i+2],16)/255 for i in(0,2,4)]);return tuple(np.where(v<=.04045,v/12.92,((v+.055)/1.055)**2.4))
# as on the sheet, a step lighter: small and far away under a desert sun, true black turns into a hole
COL=dict(cloth='3f3e40',cloth2='3a393b',cuff='4a494b',skin='a87c5e',face='a87c5e',glove='1f1f21',hood='26262a',mask='1e1e21',green='1c7d37',vest='5b6040',plate='646946',web='7d7650',pouch='696e48',flap='757a52',mag='232326',pad='1d1d1f',boot='1f1e1e',gun='26272a',guard='303134',wood='85492f',shell='75693a',helmet='586440',kef='c9c4b8',kefred='c9b8ae',bag='5f573c')
DUST=dict(cloth=.24,cloth2=.24,cuff=.2,skin=.1,face=.05,glove=.2,hood=.16,mask=.1,green=.10,vest=.2,plate=.18,web=.22,pouch=.2,flap=.22,mag=.15,pad=.16,boot=.15,gun=.12,guard=.12,wood=.12,shell=.12,helmet=.2,kef=.1,kefred=.1,bag=.2)
MT={}
def mat(k):
    if k in MT:return MT[k]
    m=bpy.data.materials.new(k);MT[k]=m;t=m.node_tree;N=t.nodes;L=t.links;N.clear();out=N.new('ShaderNodeOutputMaterial');em=N.new('ShaderNodeEmission');L.new(em.outputs[0],out.inputs[0])
    col=N.new('ShaderNodeRGB');col.outputs[0].default_value=(*lin(COL[k]),1);cur=col.outputs[0]
    def mul(a,b):n=N.new('ShaderNodeMix');n.data_type='RGBA';n.blend_type='MULTIPLY';n.inputs[0].default_value=1;L.new(a,n.inputs[6]);L.new(b,n.inputs[7]);return n.outputs[2]
    def ramp(f,lo,hi,a,b):n=N.new('ShaderNodeMapRange');n.inputs[1].default_value=lo;n.inputs[2].default_value=hi;n.inputs[3].default_value=a;n.inputs[4].default_value=b;L.new(f,n.inputs[0]);return n.outputs[0]
    geo=N.new('ShaderNodeNewGeometry');xyz=N.new('ShaderNodeSeparateXYZ');L.new(geo.outputs['Position'],xyz.inputs[0]);nx=N.new('ShaderNodeSeparateXYZ');L.new(geo.outputs['Normal'],nx.inputs[0])
    if k=='cloth': # the real creases and seams photographed for the shirt and trousers, without their colour
        uv=N.new('ShaderNodeUVMap');uv.uv_map='src';im=N.new('ShaderNodeTexImage');im.image=bpy.data.images.load(A+'textures/outfit_male_casualsuit01.jpg');L.new(uv.outputs[0],im.inputs[0]);bw=N.new('ShaderNodeRGBToBW');L.new(im.outputs[0],bw.inputs[0])
        cur=mul(cur,ramp(ramp(bw.outputs[0],.01,.16,0,1),0,1,.62,1.38))
    if k=='face':
        uv=N.new('ShaderNodeUVMap');uv.uv_map='src';im=N.new('ShaderNodeTexImage');im.image=bpy.data.images.load(A+'textures/skin_middleage_caucasian_male.jpg');L.new(uv.outputs[0],im.inputs[0]);cur=mul(im.outputs[0],(lambda n:(setattr(n.outputs[0],'default_value',(.62,.50,.42,1)),n.outputs[0])[1])(N.new('ShaderNodeRGB')))
    if k in('kef','kefred'): # the woven check: dark crosses on white
        tx=N.new('ShaderNodeTexChecker');tx.inputs['Scale'].default_value=52;rt=N.new('ShaderNodeMapping');rt.inputs['Rotation'].default_value=(.6,.5,.78);L.new(geo.outputs['Position'],rt.inputs[0]);L.new(rt.outputs[0],tx.inputs[0]);tx.inputs[1].default_value=(1,1,1,1);tx.inputs[2].default_value=(.045,.045,.05,1) if k=='kef' else (.42,.035,.04,1);cur=mul(cur,tx.outputs[0])
    if k in('vest','plate'): # rows of webbing
        w=N.new('ShaderNodeMath');w.operation='FRACT';d=N.new('ShaderNodeMath');d.operation='MULTIPLY';d.inputs[1].default_value=1/.05;L.new(xyz.outputs[2],d.inputs[0]);L.new(d.outputs[0],w.inputs[0])
        cur=mul(cur,ramp(ramp(w.outputs[0],.10,.16,0,1),0,1,.55,1.0))
    ns=N.new('ShaderNodeTexNoise');ns.inputs['Scale'].default_value=14;ns.inputs['Detail'].default_value=4;cur=mul(cur,ramp(ns.outputs[0],.3,.7,.86,1.14))
    ao=N.new('ShaderNodeAmbientOcclusion');ao.samples=16;ao.inputs['Distance'].default_value=.12;p=N.new('ShaderNodeMath');p.operation='POWER';p.inputs[1].default_value=1.25;L.new(ao.outputs['AO'],p.inputs[0]);cur=mul(cur,ramp(p.outputs[0],0,1,.30,1.05))
    # poodra: thick on the boots and knees, thinner up the legs, a film on whatever faces the sky
    dn=N.new('ShaderNodeTexNoise');dn.inputs['Scale'].default_value=9;dn.inputs['Detail'].default_value=5
    low=ramp(xyz.outputs[2],0,.75,1,0);up=ramp(nx.outputs[2],.35,1,0,.55)
    if k in('gun','guard','mag','wood','shell','bag'):low=ramp(xyz.outputs[2],0,1,.2,.2)
    a=N.new('ShaderNodeMath');a.operation='MAXIMUM';L.new(low,a.inputs[0]);L.new(up,a.inputs[1]);b=N.new('ShaderNodeMath');b.operation='MULTIPLY';L.new(a.outputs[0],b.inputs[0]);L.new(ramp(dn.outputs[0],.32,.62,.45,1.25),b.inputs[1]);c=N.new('ShaderNodeMath');c.operation='MULTIPLY';c.inputs[1].default_value=DUST[k];c.use_clamp=True;L.new(b.outputs[0],c.inputs[0])
    n=N.new('ShaderNodeMix');n.data_type='RGBA';L.new(c.outputs[0],n.inputs[0]);L.new(cur,n.inputs[6]);n.inputs[7].default_value=(.55,.47,.35,1);L.new(n.outputs[2],em.inputs[0])
    return m
G=KEEP+list(BONE.values())
KEEPN=dict(cloth=.21,skin=.16,face=.07,glove=.19,boot=.17) # the bought-in MakeHuman meshes are far too fine for a figure this small
WANT=dict(cloth=1.,face=1.6,green=1.5)
obs={}
for name,ps in PARTS.items():
    lst=[]
    for i,p in enumerate(ps):
        P=p['P']+(np.array(OFF[p['tag']]) if p['tag'] else 0);m=bpy.data.meshes.new(name);m.from_pydata([B(q) for q in P],[],p['F']);o=bpy.data.objects.new(f'{name}{i}',m);sc.collection.objects.link(o);m.materials.append(mat(p['mat']))
        for j,g in enumerate(G):
            w=(np.ones(len(P)) if BONE[p['tag']]==g else np.zeros(len(P))) if p['tag'] else (np.zeros(len(P)) if j>=len(KEEP) else p['W'][:,j]);vg=o.vertex_groups.new(name=g)
            for v in np.where(w>.02)[0]:vg.add([int(v)],float(w[v]),'REPLACE')
        ul=m.uv_layers.new(name='src')
        if p['uv'] is not None and p['mat'] in('cloth','face','skin','glove','boot') and len(p['uv'])==len(p['F']):
            k=0
            for f in p['uv']:
                for u in f:ul.data[k].uv=u;k+=1
        bpy.context.view_layer.objects.active=o;o.select_set(True)
        if len(p['F'])>400:
            bpy.ops.object.mode_set(mode='EDIT');bpy.ops.mesh.select_all(action='SELECT');bpy.ops.mesh.remove_doubles(threshold=.0004);bpy.ops.object.mode_set(mode='OBJECT')
            d=o.modifiers.new('d','DECIMATE');d.ratio=KEEPN[p['mat']];d.use_collapse_triangulate=True;bpy.ops.object.modifier_apply(modifier='d')
        a=m.uv_layers.new(name='atlas');m.uv_layers.active=a
        bpy.ops.object.mode_set(mode='EDIT');bpy.ops.mesh.select_all(action='SELECT');bpy.ops.uv.smart_project(angle_limit=1.15,island_margin=.0);bpy.ops.object.mode_set(mode='OBJECT')
        m.shade_smooth(); 
        if p['mat'] not in('cloth','skin','face','glove','boot','hood','mask','green'):m.shade_smooth();m.set_sharp_from_angle(angle=.75)
        lst.append(o);o.select_set(False)
    for o in lst:o.select_set(True)
    bpy.context.view_layer.objects.active=lst[0];bpy.ops.object.join();o=bpy.context.object;o.name=o.data.name=name;obs[name]=o;o.select_set(False);o.data.calc_loop_triangles();print(name,len(o.data.loop_triangles))
# one picture for everything
for o in obs.values():
    o.select_set(True)
    for l in o.data.uv_layers:l.active_render=l.name=='atlas'
    o.data.uv_layers.active=o.data.uv_layers['atlas']
bpy.context.view_layer.objects.active=obs['Uniform'];bpy.ops.object.mode_set(mode='EDIT');bpy.ops.mesh.select_all(action='SELECT');bpy.ops.uv.select_all(action='SELECT');bpy.ops.uv.average_islands_scale();bpy.ops.object.mode_set(mode='OBJECT')
SC=dict(Headband=1.5,Head=1.8,FaceCovering=1.15,TacticalVest=1.25,Gloves=.8,Boots=.9,Weapon=1.0,Launcher=.8,RocketPack=.8,Keffiyeh=1.1,KeffiyehHead=1.1,KeffiyehRed=1.1,Helmet=.8,JacketHem=.8,Body=.8)
for k,s in SC.items():
    u=obs[k].data.uv_layers['atlas'].data;a=np.zeros(len(u)*2);u.foreach_get('uv',a);u.foreach_set('uv',a*s)
bpy.ops.object.mode_set(mode='EDIT');bpy.ops.mesh.select_all(action='SELECT');bpy.ops.uv.select_all(action='SELECT');bpy.ops.uv.pack_islands(rotate=True,margin=.0035,margin_method='FRACTION');bpy.ops.object.mode_set(mode='OBJECT')
img=bpy.data.images.new('soldier',SZ,SZ)
for m in MT.values():
    n=m.node_tree.nodes.new('ShaderNodeTexImage');n.image=img;m.node_tree.nodes.active=n
sc.render.engine='CYCLES';sc.cycles.samples=12;sc.render.bake.margin=6;w=bpy.data.worlds.new('w');sc.world=w
# pieces that some men go without must leave no shadow on what is under them: the man himself first, then each piece on him alone
OPT=[n for n in obs if n in('Belt','TacticalVest','VestStrap','KneePads','CargoPockets','Headband','Keffiyeh','KeffiyehHead','KeffiyehRed','Helmet','JacketHem')]
sc.render.bake.margin=1
for i,grp in enumerate([[n for n in obs if n not in OPT],['Belt','TacticalVest','VestStrap']]+[[n] for n in OPT if n not in('Belt','TacticalVest','VestStrap')]):
    for n,o in obs.items():o.select_set(n in grp);o.hide_render=n in OPT and n not in grp
    bpy.context.view_layer.objects.active=obs[grp[0]];sc.render.bake.use_clear=i==0;bpy.ops.object.bake(type='EMIT',use_clear=i==0)
for o in obs.values():o.hide_render=False
img.filepath_raw='/tmp/w/soldier.png';img.file_format='PNG';img.save()
bpy.ops.wm.save_as_mainfile(filepath='/tmp/w/source.blend');print('total',sum(len(o.data.loop_triangles) for o in obs.values()))
