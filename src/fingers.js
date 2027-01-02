// A finger that has left the screen must always let go of what it was holding. The browser sometimes never says so (the
// "pointerup" of a held button gets lost): the mortar then stayed in aiming for good, and its button ignored every new
// press (Gal 2027-01-01, on an iPhone). Every touch event also carries the list of fingers really on the screen, so any
// later touch or move, such as the driving thumb's, shows who is gone. For him the missing event is sent here, and every
// control (mortar, machine gun, drive ring, aiming) lets go through its usual code.
const held = new Map(); // pointerId -> { target, x, y, touch }
let fresh = [];         // touches that have not been matched to a pointer yet

// the two kinds of events number the same finger differently: matched by where it landed
function pair() {
  for (const t of fresh.slice()) {
    let best = null, near = 30;
    for (const h of held.values()) { const d = Math.hypot(h.x - t.clientX, h.y - t.clientY); if (h.touch === null && d < near) { near = d; best = h; } }
    if (best) { best.touch = t.identifier; fresh.splice(fresh.indexOf(t), 1); }
  }
}
function letGo(id, type) {
  const h = held.get(id); if (!h) return; held.delete(id);
  const e = new PointerEvent(type, { pointerId: id, pointerType: "touch", bubbles: true, clientX: h.x, clientY: h.y });
  (h.target.isConnected ? h.target : window).dispatchEvent(e);
}
function check(e) {
  const on = new Set(Array.from(e.touches, (t) => t.identifier)), ended = e.type === "touchend" ? new Set(Array.from(e.changedTouches, (t) => t.identifier)) : null;
  fresh = fresh.filter((t) => on.has(t.identifier));
  // lifted just now: an ordinary release. Gone without a word: called off, so nothing is fired long after
  for (const [id, h] of [...held]) if (h.touch !== null && !on.has(h.touch)) letGo(id, ended?.has(h.touch) ? "pointerup" : "pointercancel");
}

export function watchFingers() {
  const o = { capture: true, passive: true };
  addEventListener("pointerdown", (e) => { if (e.pointerType !== "touch") return; held.set(e.pointerId, { target: e.target, x: e.clientX, y: e.clientY, touch: null }); pair(); }, o);
  for (const ev of ["pointerup", "pointercancel"]) addEventListener(ev, (e) => held.delete(e.pointerId), o);
  addEventListener("touchstart", (e) => { check(e); fresh.push(...e.changedTouches); pair(); }, o);
  for (const ev of ["touchmove", "touchend", "touchcancel"]) addEventListener(ev, check, o);
  const all = () => { for (const id of [...held.keys()]) letGo(id, "pointercancel"); fresh = []; }; // the game went to the background
  document.addEventListener("visibilitychange", () => { if (document.hidden) all(); }); addEventListener("pagehide", all);
}
