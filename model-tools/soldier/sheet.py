import bpy,sys,numpy as np
bpy.ops.wm.open_mainfile(filepath='/tmp/w/rigged.blend');sc=bpy.context.scene;rig=bpy.data.objects['Soldier'];src=[o for o in sc.objects if o.type=='MESH']
SH=eval(sys.argv[1]);yaw=float(sys.argv[2]);x=0;dg=[]
for n,f,*yy in SH:
    ac=bpy.data.actions[n];rig.animation_data.action=ac;rig.animation_data.action_slot=ac.slots[0];sc.frame_set(f);dp=bpy.context.evaluated_depsgraph_get();e=bpy.data.objects.new('e',None);dg.append(e)
    for o in src:c=bpy.data.objects.new('c',bpy.data.meshes.new_from_object(o.evaluated_get(dp)));c.parent=e;sc.collection.objects.link(c)
    e.rotation_euler[2]=yy[0] if yy else yaw;e.location[0]=x;sc.collection.objects.link(e);x+=1.35 if not yy else 1.1
for o in src:o.hide_render=True
bpy.ops.mesh.primitive_plane_add(size=60)
sc.render.engine='CYCLES';sc.cycles.samples=8;sc.render.resolution_x=1800;sc.render.resolution_y=int(1800*2.3/(x+.3))
c=bpy.data.cameras.new('c');co=bpy.data.objects.new('c',c);sc.collection.objects.link(co);c.type='ORTHO';c.ortho_scale=x+.3;co.location=((x-1.35)/2,-20,.95+20*np.tan(.1));co.rotation_euler=(1.5708-.1,0,0);sc.camera=co
l=bpy.data.lights.new('s','SUN');l.energy=3;lo=bpy.data.objects.new('s',l);lo.rotation_euler=(.7,.5,0);sc.collection.objects.link(lo);sc.world.node_tree.nodes['Background'].inputs[0].default_value=(.8,.75,.65,1)
sc.view_settings.view_transform='Standard';sc.render.filepath=sys.argv[3];bpy.ops.render.render(write_still=True)
