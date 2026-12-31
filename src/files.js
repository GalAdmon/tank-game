// The game's files: models and sounds, each fetched once and on its own, so the game opens before all of them are here.
// On the road a phone loses its connection for a moment now and then: a file that failed is asked for again.
import { SceneLoader } from "./babylon.js";

const files = new Map();
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
async function get(url, options) {
  for (let left = 4; ; left--) {
    try {
      const r = await fetch(url, options); if (!r.ok) throw new Error(`${r.status} ${url}`);
      return await r.arrayBuffer();
    } catch (e) { if (!left) { files.delete(url); throw e; } await wait((5 - left) * 1500); }
  }
}
export function file(url, options) { if (!files.has(url)) files.set(url, get(url, options)); return files.get(url); }

// -> what is in the model; the file itself is let go of
export async function openModel(url, scene) {
  const data = new Uint8Array(await file(url)); files.delete(url);
  return SceneLoader.ImportMeshAsync("", "", data, scene, null, ".glb");
}

// sounds: they can only be prepared after the first touch, but by then they should already be here. Then they are let go of.
const used = new Set(); // a sound taken before its turn came is not fetched again
export async function sound(url) { used.add(url); const b = await file(url, { priority: "low" }); files.delete(url); return b; }
export async function fetchAhead(urls) { for (const u of urls) if (!used.has(u)) await file(u, { priority: "low" }).catch(() => {}); }

// the recorded voices, ready to be played: asked for by a line that is being said now, or ahead of time
const voices = new Map();
export function spoken(url, ctx) {
  if (!voices.has(url)) { const v = file(url).then((b) => { files.delete(url); used.add(url); return ctx.decodeAudioData(b); }); v.catch(() => voices.delete(url)); voices.set(url, v); }
  return voices.get(url);
}
