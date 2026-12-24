// STUB (boxes) until the real models are in
import { MeshBuilder, Mesh, StandardMaterial, Color3 } from "@babylonjs/core";
export async function loadVehicles(scene, terrain, spots) {
  return spots.map((s) => {
    const soft = s.kind === "soft", B = (w, h, d, x, y, z) => { const b = MeshBuilder.CreateBox("v", { width: w, height: h, depth: d }, scene); b.position.set(x, y, z); return b; };
    const l = soft ? [B(1.7, 0.9, 4.2, 0, 0.75, 0), B(1.5, 0.06, 1.2, 0, 1.25, 1.4), B(0.06, 0.9, 1.1, 0.9, 0.9, 0), B(0.06, 0.9, 1.1, -0.9, 0.9, 0), B(1.6, 0.25, 0.1, 0, 0.5, 2.2)] : [B(2.6, 1.8, 4.8, 0, 1.2, 0), B(0.8, 0.08, 0.8, 0, 2.2, 0)];
    let n = 0; const parts = l.map((m, i) => { const c = m.getTotalVertices(), p = { name: i ? "part" + i : "body", start: n, count: c }; n += c; return p; });
    const m = Mesh.MergeMeshes(l, true, true); m.position.set(s.x, terrain.heightAt(s.x, s.z), s.z); m.rotation.y = s.yaw; m.bakeCurrentTransformIntoVertices();
    const mat = new StandardMaterial("veh", scene); mat.diffuseColor = soft ? new Color3(0.6, 0.6, 0.65) : new Color3(0.35, 0.35, 0.25); m.material = mat;
    return { mesh: m, parts };
  });
}
