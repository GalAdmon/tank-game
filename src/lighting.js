// Sun, shadows and dust on the tank.
//
// The sun: Shizafon is at about 29.9°N. On a summer afternoon (about 15:30 in July) the sun stands about
// 50° up, in the west-south-west. (Gal asked for a Middle East summer sky.) In this world +Z is north and +X is east. Hazy dusty air makes shadows soft and
// not very dark, because the bright sky fills them in.
import { Q } from "./quality.js";
import {
  Vector3, Color3, Color4, ShadowGenerator, MaterialPluginBase, Matrix, MeshBuilder, StandardMaterial,
  DynamicTexture, Mesh, Quaternion,
} from "@babylonjs/core";

const SUN_ELEVATION = 50, SUN_AZIMUTH = 255; // degrees; azimuth clockwise from north

export function sunDirection() {
  const el = (SUN_ELEVATION * Math.PI) / 180, az = (SUN_AZIMUTH * Math.PI) / 180;
  const toSun = new Vector3(Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el));
  return toSun.scale(-1).normalize(); // light travels from the sun down to the ground
}

// ---------------------------------------------------------------- real shadow of the tank
export function tankShadows(scene, sun, tank, ground) {
  sun.direction = sunDirection();
  const sg = new ShadowGenerator(2048, sun);
  // soft shadows that get blurrier further from the object, like under a hazy sun
  sg.useContactHardeningShadow = true;
  sg.contactHardeningLightSizeUVRatio = 0.025; // summer sun through light haze: crisp near the tank, softer further out
  sg.filteringQuality = ShadowGenerator.QUALITY_HIGH;
  sg.bias = 0.0015; sg.normalBias = 0.02;
  sg.setDarkness(0.12);                           // clear summer sky: shadows fairly dark, a little filled in by sky and sand
  sg.transparencyShadow = true;
  const casters = tank.root.getChildMeshes(false).filter((m) => m.getTotalVertices() > 0 && !/blobShadow|crater|treadMark/.test(m.name));
  for (const m of casters) { sg.addShadowCaster(m, false); m.receiveShadows = true; }
  ground.receiveShadows = true;
  // keep the shadow camera tight around the tank so the shadow stays sharp
  sun.autoUpdateExtends = false;
  sun.shadowMinZ = 1; sun.shadowMaxZ = 80;
  sun.orthoLeft = -14; sun.orthoRight = 14; sun.orthoTop = 14; sun.orthoBottom = -14;
  scene.onBeforeRenderObservable.add(() => {
    sun.position.copyFrom(tank.root.position.subtract(sun.direction.scale(40)));
  });
  return sg;
}

// The tank's shadow is cast by the plain copy of its shape that the outline uses (halo.js: hull, turret and gun, details under 5 cm
// left out): three draws for the whole shadow instead of about a hundred. One point of the shadow covers about 3 cm of sand, so it
// looks the same. The antennas keep their own; the small chains lie inside the tank's shadow anyway.
export function castSimply(sg, tank, shape) {
  const map = sg.getShadowMap();
  map.renderList = [...map.renderList.filter((m) => !m.isDisposed() && (!m.isDescendantOf(tank.root) || /^(whip|pennant)$/.test(m.name) || m.name === "mortarTube")), ...shape];
}

// ---------------------------------------------------------------- dust on the tank (material plugin)
// Mixes fine powder into every painted surface: heaviest on the tracks, wheels and lower hull,
// a layer on flat tops where dust settles, less on the steep sides, broken up by noise so it's uneven.
// Driving adds fresh powder to the running gear.
class DustPlugin extends MaterialPluginBase {
  constructor(material, state) {
    super(material, "TankDust", 300, { TANKDUST: false });
    this.state = state;
    this._enable(true);
  }
  prepareDefines(defines) { defines.TANKDUST = true; }
  getClassName() { return "DustPlugin"; }
  getUniforms() {
    return {
      ubo: [{ name: "dustInvWorld", size: 16, type: "mat4" }, { name: "dustFresh", size: 1, type: "float" }],
      fragment: "#ifdef TANKDUST\nuniform mat4 dustInvWorld;\nuniform float dustFresh;\n#endif\n",
    };
  }
  bindForSubMesh(ubo) {
    ubo.updateMatrix("dustInvWorld", this.state.invWorld);
    ubo.updateFloat("dustFresh", this.state.fresh);
  }
  getCustomCode(shaderType) {
    if (shaderType !== "fragment") return null;
    return {
      CUSTOM_FRAGMENT_DEFINITIONS: `
        #ifdef TANKDUST
        float dHash(vec3 p) { p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
        float dNoise(vec3 x) {
          vec3 i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f);
          return mix(mix(mix(dHash(i), dHash(i + vec3(1,0,0)), f.x), mix(dHash(i + vec3(0,1,0)), dHash(i + vec3(1,1,0)), f.x), f.y),
                     mix(mix(dHash(i + vec3(0,0,1)), dHash(i + vec3(1,0,1)), f.x), mix(dHash(i + vec3(0,1,1)), dHash(i + vec3(1,1,1)), f.x), f.y), f.z);
        }
        #endif`,
      CUSTOM_FRAGMENT_BEFORE_LIGHTS: `
        #ifdef TANKDUST
        {
          vec3 lp = (dustInvWorld * vec4(vPositionW, 1.0)).xyz;      // position on the tank (metres)
          vec3 ln = normalize((dustInvWorld * vec4(normalW, 0.0)).xyz);
          float n = dNoise(lp * 2.3) * 0.6 + dNoise(lp * 9.0) * 0.4;
          float low = 1.0 - smoothstep(0.45, 1.55, lp.y);              // running gear and lower hull
          float top = smoothstep(0.5, 0.92, ln.y);                       // flat surfaces collect dust
          float under = smoothstep(0.2, 0.8, -ln.y);                     // undersides stay darker, less dust
          float d = 0.04 + low * (0.45 + 0.4 * dustFresh) + top * 0.22 - under * 0.1;
          d *= smoothstep(0.15, 0.85, n) * 1.3;            // patchy: thick in places, almost clean in others
          d = clamp(d, 0.0, 0.9);
          vec3 powder = vec3(0.60, 0.53, 0.41);                          // poodra, linear colour
          surfaceAlbedo = mix(surfaceAlbedo, powder, d);
        }
        #endif`,
    };
  }
}

export function dustyTank(scene, tank) {
  const state = { invWorld: Matrix.Identity(), fresh: 0 };
  const mats = new Set();
  for (const m of tank.root.getChildMeshes(false)) if (m.material && m.material.getClassName() === "PBRMaterial") mats.add(m.material);
  for (const mat of mats) {
    new DustPlugin(mat, state);
    // dusty paint and steel: matte, hardly any shine
    mat.roughness = 1;
    mat.metallic = Math.min(mat.metallic ?? 1, 0.25);
    mat.environmentIntensity = 0.4;
    mat.specularIntensity = 0.6;
  }
  return {
    // speed in m/s; fresh powder builds up on the running gear while driving and slowly settles off
    update(dt, speed) {
      tank.root.computeWorldMatrix(true);
      tank.root.getWorldMatrix().invertToRef(state.invWorld);
      const target = Math.min(1, Math.abs(speed) / 8);
      state.fresh += (target - state.fresh) * (1 - Math.exp(-dt * (target > state.fresh ? 0.25 : 0.03)));
    },
  };
}

// ---------------------------------------------------------------- shadows of dust clouds on the ground
// Particles can't cast real shadows cheaply, so each frame the densest puffs are projected along the
// sunlight onto the sand as soft dark patches.
export function dustShadows(scene, terrain, sun) {
  const S = 64;
  const tex = new DynamicTexture("dustShadowTex", { width: S, height: S }, scene, false);
  const c = tex.getContext();
  c.clearRect(0, 0, S, S);
  const g = c.createRadialGradient(S / 2, S / 2, 0, S / 2, S / 2, S / 2);
  g.addColorStop(0, "rgba(150,128,96,0.9)"); g.addColorStop(0.5, "rgba(150,128,96,0.45)"); g.addColorStop(1, "rgba(150,128,96,0)");
  c.fillStyle = g; c.fillRect(0, 0, S, S);
  tex.hasAlpha = true; tex.update();
  const mat = new StandardMaterial("dustShadowMat", scene);
  mat.diffuseTexture = tex; mat.useAlphaFromDiffuseTexture = true;
  mat.disableLighting = true; mat.emissiveColor = new Color3(1, 1, 1);
  mat.zOffset = -1; mat.backFaceCulling = false;
  mat.alpha = 0.1; // dust shadows are faint and warm, never dark blotches; overlapping patches build up where the cloud is thick
  const mesh = MeshBuilder.CreateGround("dustShadow", { width: 1, height: 1 }, scene);
  mesh.material = mat; mesh.isPickable = false; mesh.alwaysSelectAsActiveMesh = true;
  const MAX = 260;
  const mBuf = new Float32Array(16 * MAX), cBuf = new Float32Array(4 * MAX);
  mesh.thinInstanceSetBuffer("matrix", mBuf, 16, false);
  mesh.thinInstanceSetBuffer("color", cBuf, 4, false);
  mesh.thinInstanceCount = 0;
  const NAMES = /^(dustL|dustR|blastDust|blast|impact|wpTrail|wpCore)$/;
  const m = new Matrix(), scale = new Vector3(), pos = new Vector3();
  const yaw = Quaternion.RotationAxis(Vector3.Up(), Math.atan2(sun.direction.x, sun.direction.z));
  scene.onBeforeRenderObservable.add(() => {
    mesh.setEnabled(Q.dustShadows);
    if (!Q.dustShadows) return;
    const d = sun.direction;
    let n = 0;
    for (const ps of scene.particleSystems) {
      if (!NAMES.test(ps.name) || !ps.particles) continue;
      const parts = ps.particles;
      const step = Math.max(1, Math.ceil(parts.length / 60));
      for (let i = 0; i < parts.length && n < MAX; i += step) {
        const p = parts[i];
        const a = p.color.a;
        if (a < 0.12) continue;
        const gy = terrain.heightAt(p.position.x, p.position.z);
        const h = p.position.y - gy;
        if (h < -0.5) continue;
        const t = Math.max(0, h) / -d.y;
        pos.set(p.position.x + d.x * t, 0, p.position.z + d.z * t);
        pos.y = terrain.heightAt(pos.x, pos.z) + 0.04;
        const sz = p.size * 0.9 * (1 + h * 0.04); // a little softer the higher the cloud
        scale.set(sz, 1, sz * (1 + (1 - Math.abs(d.y)) * 0.8)); // stretched along the low sun
        Matrix.ComposeToRef(scale, yaw, pos, m);
        m.copyToArray(mBuf, n * 16);
        const k = Math.min(0.35, a * 0.45) * Math.min(1, step / 2 + 0.5);
        cBuf[n * 4] = 1; cBuf[n * 4 + 1] = 1; cBuf[n * 4 + 2] = 1; cBuf[n * 4 + 3] = k;
        n++;
      }
    }
    mesh.thinInstanceCount = n;
    mesh.thinInstanceBufferUpdated("matrix");
    mesh.thinInstanceBufferUpdated("color");
  });
  return mesh;
}
