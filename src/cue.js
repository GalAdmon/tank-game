// The weapon being taught (the range, the turret spin): its button, or on a computer its row in the list of keys, glows,
// and the others dim a little but work as ever. null: everything back to normal. now: this is the moment, the glow quickens
// While a lesson on the range is waiting for one button, the others are switched off (Gal 2027-01-01). allow: the ids that
// still work, null = all. A finger on a button that is off aims, like anywhere else on the screen
let only = null, kept = [];
export const may = (id) => !kept.includes(id) && (!only || only.includes(id));
// weapons that have not been met yet are not on the screen at all, and each comes up when its turn does (Gal 2027-01-01). ids: what is still kept back
export const met = (id) => !kept.includes(id);
export function keepBack(ids) {
  if (String(ids) === String(kept)) return; const come = kept.filter((id) => !ids.includes(id)); kept = ids;
  for (const el of document.querySelectorAll("#btns button, #btnSight, #hud [data-btn]")) {
    const id = el.dataset.btn || el.id; el.classList.toggle("unmet", ids.includes(id));
    if (come.includes(id)) { el.classList.add("arrive"); setTimeout(() => el.classList.remove("arrive"), 900); }
  }
}
export function lock(allow) {
  if (String(allow) === String(only)) return; only = allow;
  for (const el of document.querySelectorAll("#btns button, #btnSight, #hud [data-btn]")) el.classList.toggle("off", !!only && !only.includes(el.dataset.btn || el.id));
}
// light: only a suggestion, the others stay as bright as ever
export function cue(id, now = false, light = false) {
  for (const box of ["btns", "hud"]) document.getElementById(box)?.classList.toggle("teach", !!id && !light);
  for (const el of document.querySelectorAll("#btns button, #btnSight, #btnThermal, #hud [data-btn]")) {
    const on = !!id && (el.dataset.btn || el.id) === id;
    el.classList.toggle("cue", on); el.classList.toggle("now", on && now);
  }
}
