// Loads the Merkava model and wires up its moving parts:
// 20 spinning wheels, two scrolling tracks, a turning turret and a gun that tilts.
// Coordinates are the model's own (scene is right-handed): front = +Z, left = +X, up = +Y.
import { SceneLoader, TransformNode, Vector3, Quaternion, Axis, VertexBuffer, DracoDecoder, Mesh } from "@babylonjs/core";
import "@babylonjs/loaders/glTF";

// unpack the compressed model with our own copy of the decoder (no internet needed)
const base = new URL("draco/", document.baseURI).href;
// some hosted pages don't allow WebAssembly; then use the plain-JavaScript decoder instead
let wasmOk = false;
try { new WebAssembly.Module(new Uint8Array([0, 97, 115, 109, 1, 0, 0, 0])); wasmOk = true; } catch {}
DracoDecoder.DefaultConfiguration = wasmOk
  ? { wasmUrl: base + "draco_wasm_wrapper_gltf.js", wasmBinaryUrl: base + "draco_decoder_gltf.wasm", fallbackUrl: base + "draco_decoder_gltf.js" }
  : { fallbackUrl: base + "draco_decoder_gltf.js" };

const TURRET_MIN_Y = 1.7;                        // parts that start above this height ride on the turret
const TURRET_PIVOT = new Vector3(0, 1.75, -0.9);  // centre of the turret ring
const GUN_PIVOT = new Vector3(0, 2.3, 1.0);       // where the gun tilts
const GUN_PARTS = ["barrel", "barrel_2", "barrel_tip", "Object_4", "Object_5", "Object_11"];
const SPLIT_PARTS = ["Object_20"];               // mixed hull+turret pieces, split by height
const TRACK_UV_PER_M = 1.55;

// Phones get a lighter copy of the same tank: what it leaves out is smaller than one point of their screen (model-tools/tank-lite.mjs)
export const LITE = matchMedia("(pointer: coarse)").matches;
const MODEL = LITE ? "tank-lite.glb" : "tank-web.glb";

// download a text file, reporting progress
async function fetchText(url, onProgress) {
  const r = await fetch(url);
  const total = (!r.headers.get("content-encoding") && +r.headers.get("content-length")) || (LITE ? 5.5e6 : 10.4e6);
  const reader = r.body.getReader(), parts = [];
  let got = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    parts.push(value); got += value.length;
    onProgress?.(Math.min(1, got / total));
  }
  return new TextDecoder().decode(await new Blob(parts).arrayBuffer());
}

export class Tank {
  static async load(scene, onProgress) {
    const t = new Tank();
    await t._load(scene, onProgress);
    return t;
  }

  async _load(scene, onProgress) {
    this.root = new TransformNode("tank", scene);
    const progress = (e) => { if (e.lengthComputable && onProgress) onProgress(e.loaded / e.total); };
    let res;
    if (import.meta.env.PROD) {
      // the hosted (phone) build keeps the model as text, since the host only serves web file types
      const b64 = await fetchText(MODEL + ".txt", onProgress);
      res = await SceneLoader.ImportMeshAsync("", "", "data:model/gltf-binary;base64," + b64, scene, null, ".glb");
    } else {
      res = await SceneLoader.ImportMeshAsync("", "./", MODEL, scene, progress);
    }
    const modelRoot = res.meshes[0];
    modelRoot.parent = this.root;
    modelRoot.position.y = 0.03; // track bottoms sit on the ground
    this.meshes = res.meshes.filter((m) => m.getTotalVertices() > 0);
    scene.updateTransformMatrix?.();
    modelRoot.computeWorldMatrix(true);
    res.transformNodes.forEach((n) => n.computeWorldMatrix(true));
    this.meshes.forEach((m) => m.computeWorldMatrix(true));

    const byName = (name) => scene.getNodeByName(name);

    // ----- wheels -----
    this.wheels = [];
    const tankX = Vector3.TransformNormal(Axis.X, this.root.getWorldMatrix());
    for (const node of [...res.meshes, ...res.transformNodes]) {
      const r = node.metadata?.gltf?.extras?.spinRadius;
      if (!r) continue;
      if (!node.rotationQuaternion) node.rotationQuaternion = Quaternion.FromEulerVector(node.rotation);
      const axis = Vector3.TransformNormal(Axis.X, node.getWorldMatrix()).normalize();
      // spin so the top of the wheel moves forward when the tank moves forward
      const sign = Vector3.Dot(axis, tankX) >= 0 ? 1 : -1;
      const left = node.name.includes("left");
      this.wheels.push({ node, r, sign, left, base: node.rotationQuaternion.clone(), angle: 0 });
    }

    // ----- tracks: give each side its own textures so they can scroll at different speeds -----
    this.tracks = [];
    for (const side of ["track_left", "track_right"]) {
      const mesh = byName(side);
      if (!mesh) continue;
      const mat = mesh.material.clone(side + "_mat");
      const texProps = ["albedoTexture", "bumpTexture", "metallicTexture", "ambientTexture", "emissiveTexture", "diffuseTexture", "reflectivityTexture"];
      const texs = [];
      for (const p of texProps) {
        if (mat[p]) { mat[p] = mat[p].clone(); texs.push(mat[p]); }
      }
      mesh.material = mat;
      this.tracks.push({ left: side === "track_left", texs, offset: 0 });
    }

    // ----- turret and gun -----
    this.turret = new TransformNode("turretPivot", scene);
    this.turret.parent = this.root;
    this.turret.position.copyFrom(TURRET_PIVOT);
    this.gun = new TransformNode("gunPivot", scene);
    this.gun.parent = this.turret;
    this.gun.position.copyFrom(GUN_PIVOT.subtract(TURRET_PIVOT));
    this.turret.computeWorldMatrix(true);
    this.gun.computeWorldMatrix(true);

    const skip = (m) => /wheel|roller|track/.test(m.name) || /wheel|roller/.test(m.parent?.name || "");
    for (const name of SPLIT_PARTS) {
      const m = byName(name);
      if (m) { const top = splitByHeight(m, TURRET_MIN_Y); if (top) top.setParent(this.turret); }
    }
    for (const m of this.meshes) {
      if (skip(m) || SPLIT_PARTS.includes(m.name)) continue;
      if (GUN_PARTS.includes(m.name)) { m.setParent(this.gun); continue; }
      if (m.getBoundingInfo().boundingBox.minimumWorld.y >= TURRET_MIN_Y) m.setParent(this.turret);
    }

    this.allMeshes = this.root.getChildMeshes(false);
    for (const m of this.allMeshes) m.isPickable = false;

    this.turretYaw = 0;  // relative to hull
    this.gunPitch = 0;   // up = positive
    this.barrelTip = byName("barrel_tip");
  }

  // Parts that never move against each other and share a paint become one: every separate part costs the processor time
  // in every frame, twice (picture and shadow). Call it once whoever looks for a part by its name has done so.
  join() {
    const moving = new Set(this.wheels.flatMap((w) => [w.node, ...w.node.getDescendants()])), groups = new Map();
    for (const m of this.root.getChildMeshes(false)) {
      if (!/^Object_|^barrel$/.test(m.name) || moving.has(m) || !m.isEnabled() || !m.isVisible || !m.getTotalVertices() || m.isAnInstance || m.hasThinInstances) continue;
      let pivot = m.parent; while (pivot && pivot !== this.gun && pivot !== this.turret && pivot !== this.root && !/^trophy/.test(pivot.name)) pivot = pivot.parent;
      const key = `${pivot.uniqueId}|${m.material.uniqueId}|${m.getVerticesDataKinds().sort()}`;
      if (!groups.has(key)) groups.set(key, { pivot, list: [] });
      groups.get(key).list.push(m);
    }
    const gone = new Map();
    for (const { pivot, list } of groups.values()) {
      if (list.length < 2) continue;
      list.forEach((m) => m.computeWorldMatrix(true));
      const { material, receiveShadows } = list[0], one = Mesh.MergeMeshes(list, false, true);
      one.name = "tank_joined"; one.material = material; one.receiveShadows = receiveShadows; one.isPickable = false; one.setParent(pivot);
      list.forEach((m) => { gone.set(m, one); m.dispose(); });
    }
    this.allMeshes = this.root.getChildMeshes(false); this.meshes = null;
  }

  // distance each track moved this frame (metres, forward positive)
  animate(distLeft, distRight) {
    for (const w of this.wheels) {
      w.angle += (w.left ? distLeft : distRight) / w.r * w.sign;
      w.base.multiplyToRef(Quaternion.RotationAxis(Axis.X, w.angle), w.node.rotationQuaternion);
    }
    for (const t of this.tracks) {
      t.offset -= TRACK_UV_PER_M * (t.left ? distLeft : distRight);
      t.offset %= 1000;
      for (const tex of t.texs) tex.vOffset = t.offset;
    }
  }

  setAim(turretYaw, gunPitch) {
    this.turretYaw = turretYaw;
    this.gunPitch = gunPitch;
    this.turret.rotationQuaternion = Quaternion.RotationAxis(Axis.Y, turretYaw);
    // positive rotation about +X tips the front (+Z) down, so negate for "up"
    this.gun.rotationQuaternion = Quaternion.RotationAxis(Axis.X, -gunPitch);
  }
}

// Split a mesh in two by triangle height (in world space). The original keeps the low part,
// a new mesh with the high part is returned.
function splitByHeight(mesh, yCut) {
  const pos = mesh.getVerticesData(VertexBuffer.PositionKind);
  const idx = mesh.getIndices();
  if (!pos || !idx) return null;
  const wm = mesh.getWorldMatrix();
  const wy = new Float32Array(pos.length / 3);
  const tmp = new Vector3();
  for (let v = 0; v < wy.length; v++) {
    Vector3.TransformCoordinatesFromFloatsToRef(pos[v * 3], pos[v * 3 + 1], pos[v * 3 + 2], wm, tmp);
    wy[v] = tmp.y;
  }
  const low = [], high = [];
  for (let t = 0; t < idx.length; t += 3) {
    const a = idx[t], b = idx[t + 1], c = idx[t + 2];
    const minY = Math.min(wy[a], wy[b], wy[c]);
    (minY >= yCut ? high : low).push(a, b, c);
  }
  if (!high.length) return null;
  const top = mesh.clone(mesh.name + "_turret", mesh.parent);
  top.makeGeometryUnique();
  top.setIndices(high);
  mesh.setIndices(low);
  top.computeWorldMatrix(true);
  return top;
}
