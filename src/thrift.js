// Work saved on the processor in every frame, without a visible change. On a phone it is the processor that runs out first:
// a slowed-down test phone needed about 27 ms a frame, when 60 pictures a second leave 16.
import { ThinParticleSystem } from "@babylonjs/core/Particles/thinParticleSystem.js";
import { ParticleSystem } from "@babylonjs/core";

// ---- smoke and dust move on in every second frame only, half of the clouds in each
// A puff is large, soft and slow, so nobody can tell 30 steps a second from 60, and the camera still sees it in its right place in
// every frame. Sparks and flashes are quick and keep every frame. Moving and uploading the puffs was a quarter of all the work.
const animate = ThinParticleSystem.prototype.animate;
let turn = 0;
export function calmParticles(scene) {
  scene.onBeforeRenderObservable.add(() => { turn++; });
  ThinParticleSystem.prototype.animate = function (warm) {
    if (warm || !this._scene) return animate.call(this, warm);
    if (!this._particles.length && !this.emitRate && this.manualEmitCount <= 0 && !this._stopped && !this.targetStopDuration) return; // nothing there and nothing coming
    const ratio = this._scene.getAnimationRatio(), slow = this.blendMode === ParticleSystem.BLENDMODE_STANDARD && ratio < 1.4; // at a low frame rate every frame counts
    this._owed = Math.min(6, (this._owed || 0) + ratio); this._runs = (this._runs || 0) + 1;
    if (slow && this._runs > 3 && ((turn + this.uniqueId) & 1)) return;
    const speed = this.updateSpeed; this.updateSpeed = speed * this._owed / ratio; this._owed = 0;
    animate.call(this, warm);
    this.updateSpeed = speed;
  };
}

// ---- things that never change their look
// Before every draw the engine checks whether the material has changed and sends all of its numbers again. For whatever is
// painted once and for all, that is skipped. When the graphics level changes, the shadows are drawn another way, so everything
// is checked again for a moment.
const FIXED = /^(sandMat|skyMat|tank|tankCut|tank_.*|chainSteel|ballSteel|flapMat|flapFront|numberMat|chevronMat|chainMat|hookMat|whipMat|ropeMat|pennantMat|louvreSteel|tentCloth|tentInside|campMetal|campRope|flagMat|towerSteel|towerPanel|campShadow|bermsMat|rampsMat|rangeProps|rangeShadow|wreck-.*|dugoutMat|holes|scars|heapShadowMat|oldTreadMat|bushes)$/;
export function settleMaterials(scene, quality) {
  let wait = 0;
  const wake = () => { wait = 40; for (const m of scene.materials) if (m.isFrozen && FIXED.test(m.name)) m.unfreeze(); };
  quality.onChange(wake);
  scene.onAfterRenderObservable.add(() => {
    if (wait > 0) { if (--wait) return; } else if (turn % 120) return; // and now and then, for what was built since
    for (const m of scene.materials) if (!m.isFrozen && FIXED.test(m.name)) m.freeze();
  });
}
