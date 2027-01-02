# source.blend + movements -> soldier-parts.glb (every component separate, for future variations) and soldier-raw.glb (three merged levels of detail)
import sys; from anim import *
from mathutils import Matrix as Mx
bpy.ops.wm.open_mainfile(filepath='/tmp/w/source.blend');sc=bpy.context.scene;sc.render.fps=30
Q=np.array([[1,0,0],[0,0,-1],[0,1,0]],float) # MakeHuman axes -> Blender's
LOOSE=['weapon','launcher','rocket','pack']
ar=bpy.data.armatures.new('Rig');rig=bpy.data.objects.new('Soldier',ar);sc.collection.objects.link(rig);bpy.context.view_layer.objects.active=rig;bpy.ops.object.mode_set(mode='EDIT')
heads={b:J[b][0] for b in ORDER};heads.update(weapon=np.array([-.15,1.0,.75]),launcher=np.array([0,1.0,1.7]),rocket=np.array([0,1.0,1.7]),pack=J['spine_03'][0]+np.array([0,0,-1.2]))
r=ar.edit_bones.new('root');r.head=(0,0,0);r.tail=(0,0,.1)
for b in ORDER+LOOSE: # every bone points straight up at rest: simple numbers, small file
    e=ar.edit_bones.new(b);e.head=Q@heads[b];e.tail=e.head+Vec((0,0,.08));e.parent=ar.edit_bones['root' if b in['pelvis']+LOOSE else PAR[b]]
bpy.ops.object.mode_set(mode='OBJECT')
REST={b.name:np.array(b.matrix_local) for b in ar.bones}
mt=bpy.data.materials.new('Soldier');t=mt.node_tree;b=t.nodes['Principled BSDF'];b.inputs['Roughness'].default_value=.9;b.inputs['Metallic'].default_value=0;im=t.nodes.new('ShaderNodeTexImage');im.image=bpy.data.images.load('/tmp/w/soldier.png');t.links.new(im.outputs[0],b.inputs['Base Color'])
parts=[o for o in sc.objects if o.type=='MESH']
for o in parts:
    m=o.data;m.uv_layers.remove(m.uv_layers['src']);m.uv_layers['atlas'].name='UVMap'
    while len(m.materials)>1:m.materials.pop()
    m.materials[0]=mt
    for p in m.polygons:p.material_index=0
    o.parent=rig;a=o.modifiers.new('rig','ARMATURE');a.object=rig
rig.animation_data_create()
for pb in rig.pose.bones:pb.rotation_mode='QUATERNION'
for name,fr in CL.items():
    ac=bpy.data.actions.new(name);ac.use_fake_user=True;rig.animation_data.action=ac;last={};K={}
    for i,f in enumerate(fr):
        PW={'root':REST['root']}
        for b in ORDER+LOOSE:
            if b not in f:continue
            D,p=f[b];m=np.eye(4);m[:3,:3]=Q@D.as_matrix()@Q.T@REST[b][:3,:3];m[:3,3]=Q@p;PW[b]=m
            q='root' if b in['pelvis']+LOOSE else PAR[b];loc=np.linalg.inv(np.linalg.inv(REST[q])@REST[b])@np.linalg.inv(PW[q])@m
            x=Mx(loc).to_quaternion();
            if b in last and last[b].dot(x)<0:x.negate()
            last[b]=x;K.setdefault((b,'rotation_quaternion'),[]).append(list(x))
            if b in['pelvis']+LOOSE:K.setdefault((b,'location'),[]).append(list(loc[:3,3]))
    cb=ac.layers.new('L').strips.new(type='KEYFRAME').channelbag(ac.slots.new('OBJECT',name),ensure=True) if hasattr(ac,'layers') else ac
    if hasattr(ac,'slots'):rig.animation_data.action_slot=ac.slots[0]
    for (b,ch),v in K.items():
        v=np.array(v)
        for c in range(v.shape[1]):
            fc=cb.fcurves.new(f'pose.bones["{b}"].{ch}',index=c);fc.keyframe_points.add(len(v));fc.keyframe_points.foreach_set('co',np.c_[np.arange(len(v)),v[:,c]].ravel());[setattr(k,'interpolation','LINEAR') for k in fc.keyframe_points];fc.update()
bpy.ops.wm.save_as_mainfile(filepath='/tmp/w/rigged.blend')
def export(path,objs,anim):
    for o in sc.objects:o.select_set(o in objs or o==rig)
    bpy.ops.export_scene.gltf(filepath=path,use_selection=True,export_animations=anim,export_animation_mode='ACTIONS',export_force_sampling=True,export_optimize_animation_size=False,export_yup=True,export_vertex_color='ACTIVE',export_all_vertex_colors=False,export_image_format='AUTO',export_def_bones=False,export_rest_position_armature=True,export_influence_nb=4)
export('/tmp/w/soldier-parts.glb',parts,True)
# the game's version: one mesh per level of detail
low={ 'lod1':(.34,()),'lod2':(.115,('Head','KneePads'))}
def paint(o,*k): # far away: no picture at all, one plain colour per piece of surface, so nothing smears or flickers
    px=np.array(Image.open('/tmp/w/soldier.png').convert('RGB'))/255.;m=o.data;u=np.zeros(len(m.loops)*2);m.uv_layers[0].data.foreach_get('uv',u);u=u.reshape(-1,2);v=np.zeros(len(m.loops),int);m.loops.foreach_get('vertex_index',v)
    c=np.zeros((len(m.loops),3))
    for p in m.polygons:
        L_=list(p.loop_indices);a,b,d=u[L_[0]],u[L_[1]],u[L_[2]];s_=[a*i+b*j+d*(1-i-j) for i in(.15,.35,.55,.7) for j in(.15,.3,.5) if i+j<.95];c[L_]=np.mean([px[min(SZ-1,max(0,int((1-q[1])*SZ))),min(SZ-1,int(q[0]*SZ))] for q in s_],0)
    n=np.zeros((len(m.vertices),4));np.add.at(n,v,np.c_[c,np.ones(len(c))]);a=np.clip(n[v,:3]/n[v,3:]*np.array(k),0,1)
    ca=m.color_attributes.new('Col','FLOAT_COLOR','CORNER');ca.data.foreach_set('color',np.c_[a,np.ones(len(a))].ravel());m.color_attributes.active_color=ca;m.uv_layers.remove(m.uv_layers[0])
from PIL import Image
SZ=1024
# what each piece is, so the game can show, hide and tint it (src/soldiers.js, same numbers)
KIND=dict(Uniform=1,Boots=3,TacticalVest=4,Belt=4,VestStrap=4,KneePads=5,CargoPockets=6,Headband=7,Keffiyeh=9,Helmet=10,JacketHem=11,Weapon=12,WeaponSling=12,Launcher=13,Rocket=14,RocketPack=15,KeffiyehRed=16,KeffiyehHead=17)
def kinds(o,name):
    m=o.data;k=np.full(len(m.vertices),KIND.get(name,0),float)
    if name=='Uniform': # one garment in the file: below the waist it is trousers (2)
        low=[g.index for g in o.vertex_groups if g.name.split('_')[0] in('pelvis','thigh','calf','foot','ball')]
        for v in m.vertices:
            if sum(g.weight for g in v.groups if g.group in low)>.5:k[v.index]=2
    v=np.zeros(len(m.loops),int);m.loops.foreach_get('vertex_index',v);u=m.uv_layers.new(name='kind');u.data.foreach_set('uv',np.c_[(k[v]+.5)/32,np.full(len(v),.5)].ravel());m.uv_layers.active=m.uv_layers[0]
def merged(name,ratio,drop):
    cs=[]
    for o in parts:
        if o.name in drop:continue
        c=o.copy();c.data=o.data.copy();sc.collection.objects.link(c);cs.append(c);c['part']=o.name
        if ratio<1:
            bpy.context.view_layer.objects.active=c;n=len(c.data.polygons)
            for x in sc.objects:x.select_set(x==c)
            bpy.ops.object.mode_set(mode='EDIT');bpy.ops.mesh.select_all(action='SELECT');bpy.ops.mesh.remove_doubles(threshold=.004 if ratio>.2 else .009);bpy.ops.object.mode_set(mode='OBJECT')
            keep={'Belt':1.9,'Headband':1.9,'Weapon':1.35,'Launcher':4.5,'Rocket':1.6,'RocketPack':9,'Helmet':1.6,'Keffiyeh':1.3,'KeffiyehHead':1.3,'KeffiyehRed':1.3,'FaceCovering':1.15,'TacticalVest':1.25,'Boots':.85,'Gloves':.45,'Body':.7}.get(o.name,1.)
            d=c.modifiers.new('d','DECIMATE');d.ratio=min(1,ratio*keep);bpy.ops.object.modifier_move_to_index(modifier='d',index=0);bpy.ops.object.modifier_apply(modifier='d')
        # seen small, the things he is known by are drawn bolder: a taller headband, a stronger green, a lighter vest
        if ratio<1:
            far=ratio<.2
            if o.name=='Headband':
                mid=np.array([0,-.05,ey+.042])
                for v in c.data.vertices:
                    if v.co.z>ey+.012 and v.co.y<.07: # the band itself, not the loose ends
                        v.co.z=mid[2]+(v.co.z-mid[2])*(2.1 if far else 1.6);v.co.x*=1.07 if far else 1.04;v.co.y=mid[1]+(v.co.y-mid[1])*(1.07 if far else 1.04)
                    elif far:v.co.x*=1.5
            paint(c,*{'Headband':((1.25,1.35,1.25),(1.5,1.7,1.45)),'TacticalVest':((1.25,1.25,1.12),(1.5,1.5,1.25)),'Belt':((1.25,1.25,1.12),(1.5,1.5,1.25)),'Rocket':((1.25,1.25,1.1),(1.5,1.5,1.2)),'RocketPack':((1.2,1.2,1.1),(1.4,1.4,1.2)),'Launcher':((1.2,1.15,1.1),(1.4,1.3,1.2)),'Helmet':((1.15,1.15,1.1),(1.2,1.2,1.1)),'Keffiyeh':((1.35,1.35,1.3),(1.75,1.75,1.65)),'KeffiyehHead':((1.35,1.35,1.3),(1.75,1.75,1.65)),'KeffiyehRed':((1.4,1.1,1.1),(1.9,1.35,1.3)),'VestStrap':((1.2,1.2,1.1),(1.3,1.3,1.1)),'CargoPockets':((1.15,1.13,1.1),(1.2,1.18,1.12)),'JacketHem':((1.15,1.13,1.1),(1.2,1.18,1.12)),'WeaponSling':((1.2,1.2,1.1),(1.3,1.3,1.1)),'Uniform':((1.15,1.13,1.1),(1.2,1.18,1.12)),'Body':((1.15,1.1,1.05),(1.35,1.25,1.15)),'Head':((1.2,1.15,1.1),(1.3,1.2,1.1))}.get(o.name,((1,1,1),(1,1,1)))[1 if far else 0])
    for c in cs:kinds(c,c['part'])
    for x in sc.objects:x.select_set(x in cs)
    bpy.context.view_layer.objects.active=cs[0];bpy.ops.object.join();o=bpy.context.object;o.name=o.data.name=name;o.data.calc_loop_triangles();print(name,len(o.data.loop_triangles),'tris');return o
L=[merged('lod0',1,())]+[merged(k,*v) for k,v in low.items()]
export('/tmp/w/soldier-raw.glb',L,True)
