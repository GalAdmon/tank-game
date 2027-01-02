// The vehicles: the ammunition thief's pickup (thief.js) and the old ones on the target range: real models (see credits.js), prepared offline as wrecks: real size, tyres flat,
// paint faded and rusted through, poodra lying on everything that faces up. The files hold one mesh per part ("body"
// first, then bonnet, doors, boot, wheels; on the APC hatches, ramp, wheels, lengths of track, and an inside), nose toward +Z, standing on y = 0; here they are set down on the sand and
// joined into one mesh per vehicle, so a vehicle is one draw call and hulk.js can still throw its parts about.
import { Texture, Mesh, VertexData, StandardMaterial, Color3, Matrix, Vector3, VertexBuffer } from "./babylon.js";
import { ROOM } from "./breach.js";
import { openModel } from "./files.js";
import m113Url from "./assets/wreck-m113.glb?url";
import sedanUrl from "./assets/wreck-sedan.glb?url";
import unoUrl from "./assets/wreck-uno.glb?url";
import m113Pic from "./assets/wreck-m113.webp?url";
import sedanPic from "./assets/wreck-sedan.webp?url";
import unoPic from "./assets/wreck-uno.webp?url";
import pickupUrl from "./assets/pickup.glb?url";
import pickupPic from "./assets/pickup.webp?url";
import ambushUrl from "./assets/ambush-props.glb?url";
import ambushPic from "./assets/ambush-props.webp?url";
import barrierUrl from "./assets/barrier.glb?url";
import barrierPic from "./assets/barrier.webp?url";
import blockUrl from "./assets/block.glb?url";
import blockPic from "./assets/block.webp?url";
import hogUrl from "./assets/hedgehog.glb?url";
import hogPic from "./assets/hedgehog.webp?url";
import wallUrl from "./assets/wall.glb?url";
import wallPic from "./assets/wall.webp?url";

const MODELS = { m113: [m113Url, m113Pic], sedan: [sedanUrl, sedanPic], uno: [unoUrl, unoPic], pickup: [pickupUrl, pickupPic], ambush: [ambushUrl, ambushPic], barrier: [barrierUrl, barrierPic], block: [blockUrl, blockPic], wall: [wallUrl, wallPic], hedgehog: [hogUrl, hogPic] };

export async function open(scene, name) { // -> { parts: [{ name, pos, nor, uv, idx }]}
  const res = await openModel(MODELS[name][0], scene);
  const parts = [], v = new Vector3();
  for (const m of res.meshes) {
    if (!m.getTotalVertices()) continue;
    m.computeWorldMatrix(true); const W = m.getWorldMatrix(), P = m.getVerticesData(VertexBuffer.PositionKind), N = m.getVerticesData(VertexBuffer.NormalKind), pos = new Float32Array(P.length), nor = new Float32Array(N.length);
    for (let i = 0; i < P.length; i += 3) {
      Vector3.TransformCoordinatesFromFloatsToRef(P[i], P[i + 1], P[i + 2], W, v); v.toArray(pos, i);
      Vector3.TransformNormalFromFloatsToRef(N[i], N[i + 1], N[i + 2], W, v); v.normalize().toArray(nor, i);
    }
    parts.push({ name: m.name.replace(/_\d+$/, ""), pos, nor, uv: Float32Array.from(m.getVerticesData(VertexBuffer.UVKind)), idx: Array.from(m.getIndices()).reverse() }); // the file is right-handed, the game left-handed: turn the triangles round
  }
  for (const m of res.meshes) m.dispose(false, true);
  for (const t of res.transformNodes || []) t.dispose();
  parts.sort((a, b) => (b.name === "body") - (a.name === "body"));
  return { parts, texture: new Texture(MODELS[name][1], scene, false, false) };
}

// the parts joined into one mesh, each moved by M first -> { mesh, parts: [{ name, start, count }], room, bodyI }
// spare: how many free corners to leave right behind the body, for the holes shells will cut (breach.js)
export function join(scene, name, list, M, spare = 0) {
  const v = new Vector3(), vd = new VertexData(), pos = [], nor = [], uv = [], idx = [], parts = []; let room = null;
  for (const p of list) {
    const start = pos.length / 3; parts.push({ name: p.name, start, count: p.pos.length / 3 });
    for (let i = 0; i < p.pos.length; i += 3) {
      Vector3.TransformCoordinatesFromFloatsToRef(p.pos[i], p.pos[i + 1], p.pos[i + 2], M, v); pos.push(v.x, v.y, v.z);
      Vector3.TransformNormalFromFloatsToRef(p.nor[i], p.nor[i + 1], p.nor[i + 2], M, v); nor.push(v.x, v.y, v.z);
    }
    for (const q of p.uv) uv.push(q);
    for (const q of p.idx) idx.push(q + start);
    if (p === list[0] && spare) {
      const v0 = pos.length / 3; room = { v: v0, vEnd: v0 + spare };
      for (let i = 0; i < spare; i++) { pos.push(pos[0], pos[1], pos[2]); nor.push(0, 1, 0); uv.push(0, 0); }
    }
  }
  if (room) { room.i = room.iStart = idx.length; room.iEnd = idx.length + spare * 3; for (let i = 0; i < spare * 3; i++) idx.push(0); }
  vd.positions = pos; vd.normals = nor; vd.uvs = uv; vd.indices = idx;
  const mesh = new Mesh(name, scene); vd.applyToMesh(mesh, true); mesh.isPickable = false;
  return { mesh, parts, room, bodyI: list[0].idx.length };
}

export async function loadVehicles(scene, terrain, spots) {
  const files = {};
  await Promise.all([...new Set(spots.map((s) => s.model))].map(async (n) => { files[n] = await open(scene, n); }));
  return spots.map((s) => {
    const f = files[s.model], { mesh, parts, room, bodyI } = join(scene, "wreck-" + s.model, f.parts, place(terrain, s), s.kind === "armor" ? ROOM : 0);
    const mat = f.mat ||= new StandardMaterial("wreck-" + s.model, scene);
    mat.diffuseTexture = f.texture; const e = s.kind === "soft" ? 1 : 1.1; mat.emissiveColor = new Color3(0.2 * e, 0.185 * e, 0.155 * e); mat.specularColor = new Color3(0.09, 0.085, 0.075); mat.specularPower = 22; mat.backFaceCulling = false; mat.twoSidedLighting = true;
    mesh.material = mat;
    return { mesh, parts, room, bodyI };
  });
}

// standing on the sand and leaning with it
export function place(terrain, s) {
  const c = Math.cos(s.yaw), n = Math.sin(s.yaw), h = (l, w) => terrain.heightAt(s.x + n * l + c * w, s.z + c * l - n * w), a = 1.7, b = 0.9;
  const pitch = -Math.atan2((h(a, 0) - h(-a, 0)) / 2, a), roll = Math.atan2((h(0, b) - h(0, -b)) / 2, b);
  return Matrix.RotationYawPitchRoll(s.yaw, pitch, roll + (s.lean || 0)).multiply(Matrix.Translation(s.x, h(0, 0) - (s.sink || 0.03), s.z));
}
