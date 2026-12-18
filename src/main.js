import {
  Engine, Scene, Vector3, Color3, Color4, HemisphericLight, DirectionalLight,
  UniversalCamera, Quaternion, Scalar, ImageProcessingConfiguration, MeshBuilder, Mesh, StandardMaterial,
} from "@babylonjs/core";
import { Terrain } from "./terrain.js";
import { Tank } from "./tank.js";
import { TrackDust, TrackMarks, airDust, windWisps, makeBlobShadow } from "./effects.js";

const canvas = document.getElementById("game");
const engine = new Engine(canvas, true, { stencil: true }, true);
const scene = new Scene(engine);
scene.useRightHandedSystem = true;

// ---------- the dusty air ----------
const DUST = new Color3(0.80, 0.74, 0.63);
scene.clearColor = new Color4(DUST.r, DUST.g, DUST.b, 1);
scene.fogMode = Scene.FOGMODE_EXP2;
scene.fogColor = DUST;
scene.fogDensity = 0.013;
scene.ambientColor = new Color3(0.3, 0.28, 0.25);
const ip = scene.imageProcessingConfiguration;
ip.toneMappingEnabled = true;
ip.toneMappingType = ImageProcessingConfiguration.TONEMAPPING_ACES;
ip.exposure = 1.1;
ip.contrast = 1.05;

// soft hazy light: strong sky fill, a sun dimmed by the dust
const sky = new HemisphericLight("sky", new Vector3(0, 1, 0), scene);
sky.intensity = 0.6;
sky.diffuse = new Color3(1.0, 0.96, 0.88);
sky.groundColor = new Color3(0.62, 0.55, 0.45);
const sun = new DirectionalLight("sun", new Vector3(-0.7, -0.5, -0.5).normalize(), scene);
sun.intensity = 1.9;
sun.diffuse = new Color3(1.0, 0.93, 0.80);

// a big dome that is fully swallowed by the fog, so sky and far ground blend with no horizon line
const skyDome = MeshBuilder.CreateSphere("skyDome", { diameter: 700, segments: 16, sideOrientation: Mesh.BACKSIDE }, scene);
const skyMat = new StandardMaterial("skyMat", scene);
skyMat.disableLighting = true;
skyMat.emissiveColor = DUST;
skyMat.backFaceCulling = false;
skyDome.material = skyMat;
skyDome.isPickable = false;
skyDome.infiniteDistance = false;

// ---------- camera ----------
const camera = new UniversalCamera("cam", new Vector3(0, 6, -14), scene);
camera.minZ = 0.2;
camera.maxZ = 600;
camera.fov = 0.9;
camera.inputs.clear();

// ---------- ground ----------
const terrain = new Terrain(scene);

// ---------- input ----------
const keys = new Set();
addEventListener("keydown", (e) => { keys.add(e.code); if (e.code.startsWith("Arrow") || e.code === "Space") e.preventDefault(); });
addEventListener("keyup", (e) => keys.delete(e.code));
addEventListener("blur", () => keys.clear());
const down = (...c) => c.some((k) => keys.has(k));

const view = { yaw: 0, pitch: 0.28, dist: 13 }; // camera heading, height angle, distance
const hint = document.getElementById("hint");
canvas.addEventListener("click", () => canvas.requestPointerLock?.());
document.addEventListener("pointerlockchange", () => { hint.style.opacity = document.pointerLockElement ? 0 : 1; });
addEventListener("mousemove", (e) => {
  if (document.pointerLockElement !== canvas) return;
  view.yaw -= e.movementX * 0.0025;
  view.pitch = Scalar.Clamp(view.pitch + e.movementY * 0.002, -0.05, 1.2);
});
addEventListener("wheel", (e) => { view.dist = Scalar.Clamp(view.dist + e.deltaY * 0.01, 7, 30); }, { passive: true });

// ---------- touch (phone): left thumb drives, right thumb looks ----------
if (matchMedia("(pointer: coarse)").matches) document.body.classList.add("touch");
const touch = { throttle: 0, steer: 0, joyId: null, jx: 0, jy: 0, lookId: null, lx: 0, ly: 0 };
const joyBase = document.getElementById("joy"), joyKnob = document.getElementById("joyKnob");
const JOY_R = 55;
canvas.addEventListener("pointerdown", (e) => {
  if (e.pointerType !== "touch") return;
  document.body.classList.add("touch");
  if (e.clientX < innerWidth / 2 && touch.joyId === null) {
    touch.joyId = e.pointerId; touch.jx = e.clientX; touch.jy = e.clientY;
    joyBase.style.left = `${e.clientX}px`; joyBase.style.top = `${e.clientY}px`; joyBase.style.opacity = 1;
    joyKnob.style.transform = "translate(-50%,-50%)";
  } else if (touch.lookId === null) {
    touch.lookId = e.pointerId; touch.lx = e.clientX; touch.ly = e.clientY;
  }
});
addEventListener("pointermove", (e) => {
  if (e.pointerId === touch.joyId) {
    let dx = e.clientX - touch.jx, dy = e.clientY - touch.jy;
    const d = Math.hypot(dx, dy);
    if (d > JOY_R) { dx *= JOY_R / d; dy *= JOY_R / d; }
    joyKnob.style.transform = `translate(calc(-50% + ${dx}px), calc(-50% + ${dy}px))`;
    const dead = (v) => (Math.abs(v) < 0.15 ? 0 : v);
    touch.throttle = dead(-dy / JOY_R); touch.steer = dead(-dx / JOY_R);
  } else if (e.pointerId === touch.lookId) {
    view.yaw -= (e.clientX - touch.lx) * 0.006;
    view.pitch = Scalar.Clamp(view.pitch + (e.clientY - touch.ly) * 0.004, -0.05, 1.2);
    touch.lx = e.clientX; touch.ly = e.clientY;
  }
});
const touchEnd = (e) => {
  if (e.pointerId === touch.joyId) { touch.joyId = null; touch.throttle = touch.steer = 0; joyBase.style.opacity = 0; }
  if (e.pointerId === touch.lookId) touch.lookId = null;
};
addEventListener("pointerup", touchEnd);
addEventListener("pointercancel", touchEnd);

// ---------- tank ----------
const loadbar = document.getElementById("loadbar");
const tank = await Tank.load(scene, (p) => (loadbar.style.width = `${Math.round(p * 100)}%`));
const blobShadow = makeBlobShadow(scene, tank);

const dust = new TrackDust(scene, tank);
const marks = new TrackMarks(scene, terrain);
airDust(scene, camera);
const wispCentre = new Vector3(0, 0, 0);
windWisps(scene, wispCentre);

// ---------- driving ----------
const MAX_FWD = 16;     // m/s (~58 km/h)
const MAX_REV = 6;
const ACCEL = 5.5;
const BRAKE = 12;
const DRAG = 4;
const TURN_RATE = 0.85; // rad/s at a standstill
const HALF_TRACK = 1.52;
const TURRET_SPEED = 0.9;  // rad/s
const GUN_SPEED = 0.35;

const state = {
  pos: new Vector3(0, 0, 0), heading: 0, speed: 0, turn: 0,
  y: terrain.heightAt(0, 0), pitch: 0, roll: 0, lean: 0,
  turretYaw: 0, gunPitch: 0,
};

function wrapAngle(a) { return Math.atan2(Math.sin(a), Math.cos(a)); }
function approach(v, target, rate) { return v < target ? Math.min(target, v + rate) : Math.max(target, v - rate); }

scene.onBeforeRenderObservable.add(() => {
  const dt = Math.min(engine.getDeltaTime() / 1000, 1 / 20);

  // throttle and steering
  const throttle = Scalar.Clamp((down("KeyW", "ArrowUp") ? 1 : 0) - (down("KeyS", "ArrowDown") ? 1 : 0) + touch.throttle, -1, 1);
  const steer = Scalar.Clamp((down("KeyA", "ArrowLeft") ? 1 : 0) - (down("KeyD", "ArrowRight") ? 1 : 0) + touch.steer, -1, 1);
  const prevSpeed = state.speed;
  if (throttle > 0) state.speed = state.speed < 0 ? approach(state.speed, 0, BRAKE * dt) : approach(state.speed, MAX_FWD * throttle, ACCEL * dt);
  else if (throttle < 0) state.speed = state.speed > 0 ? approach(state.speed, 0, BRAKE * dt) : approach(state.speed, MAX_REV * throttle, ACCEL * 0.7 * dt);
  else state.speed = approach(state.speed, 0, DRAG * dt);
  // turning is slower at high speed; steering reverses naturally when backing up like a real tank's hull
  const turnTarget = steer * TURN_RATE * (1 - 0.45 * Math.min(1, Math.abs(state.speed) / MAX_FWD));
  state.turn = approach(state.turn, turnTarget, 2.5 * dt);
  state.heading += state.turn * dt;
  view.yaw += state.turn * dt; // the view turns with the hull; the mouse adds to it

  const fwd = new Vector3(Math.sin(state.heading), 0, Math.cos(state.heading));
  state.pos.addInPlace(fwd.scale(state.speed * dt));

  // sit on the sand: sample under the front, back and both sides
  const right = new Vector3(-fwd.z, 0, fwd.x); // points to the tank's right (-X local)
  const h = (o) => terrain.heightAt(state.pos.x + o.x, state.pos.z + o.z);
  const hF = h(fwd.scale(3.3)), hB = h(fwd.scale(-3.3));
  const hL = h(right.scale(-1.5)), hR = h(right.scale(1.5));
  const targetY = (hF + hB + hL + hR) / 4;
  const targetPitch = Math.atan2(hB - hF, 6.6);
  const targetRoll = Math.atan2(hL - hR, 3.0);
  const k = 1 - Math.exp(-dt * 8);
  state.y += (targetY - state.y) * k;
  state.pitch += (targetPitch - state.pitch) * k;
  state.roll += (targetRoll - state.roll) * k;
  // body rocks back when speeding up and dips when braking
  const acc = (state.speed - prevSpeed) / Math.max(dt, 1e-4);
  state.lean += (Scalar.Clamp(-acc * 0.006, -0.04, 0.04) - state.lean) * (1 - Math.exp(-dt * 4));

  tank.root.position.set(state.pos.x, state.y, state.pos.z);
  tank.root.rotationQuaternion = Quaternion.RotationYawPitchRoll(state.heading, state.pitch + state.lean, state.roll);

  // wheels and tracks
  const vL = state.speed - state.turn * HALF_TRACK; // left track is on the inside of a left turn
  const vR = state.speed + state.turn * HALF_TRACK;
  tank.animate(vL * dt, vR * dt);
  dust.update(vL, vR);
  tank.root.computeWorldMatrix(true);
  marks.update(tank, state.heading);

  // turret follows where the camera looks, at a real turret's speed
  const wantYaw = wrapAngle(view.yaw - state.heading);
  const diff = wrapAngle(wantYaw - state.turretYaw);
  state.turretYaw = wrapAngle(state.turretYaw + Scalar.Clamp(diff, -TURRET_SPEED * dt, TURRET_SPEED * dt));
  const wantGun = Scalar.Clamp(0.22 - view.pitch * 0.8, -0.08, 0.3);
  state.gunPitch = approach(state.gunPitch, wantGun, GUN_SPEED * dt);
  tank.setAim(state.turretYaw, state.gunPitch);

  // follow camera
  const target = new Vector3(state.pos.x, state.y + 2.6, state.pos.z);
  const back = new Vector3(-Math.sin(view.yaw) * Math.cos(view.pitch), Math.sin(view.pitch), -Math.cos(view.yaw) * Math.cos(view.pitch));
  const camPos = target.add(back.scale(view.dist));
  camPos.y = Math.max(camPos.y, terrain.heightAt(camPos.x, camPos.z) + 0.8);
  camera.position.copyFrom(camPos);
  camera.setTarget(target.add(new Vector3(Math.sin(view.yaw), 0, Math.cos(view.yaw)).scale(4)));

  // keep the ground under the tank
  terrain.update(state.pos.x, state.pos.z);
  skyDome.position.copyFrom(camera.position);
  wispCentre.set(state.pos.x - 20, state.y - 0.3, state.pos.z - 8); // upwind of the tank

  kmh.textContent = Math.round(Math.abs(state.speed) * 3.6);
});

const kmh = document.getElementById("kmh");
const loading = document.getElementById("loading");
loading.style.opacity = 0;
setTimeout(() => loading.remove(), 700);
canvas.focus();

engine.runRenderLoop(() => scene.render());
addEventListener("resize", () => engine.resize());
window.__game = { scene, tank, state, terrain, view, keys, touch };
