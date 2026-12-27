// The weapon being taught (the range, the turret spin): its button, or on a computer its row in the list of keys, glows,
// and the others dim a little but work as ever. null: everything back to normal. now: this is the moment, the glow quickens
export function cue(id, now = false) {
  for (const box of ["btns", "hud"]) document.getElementById(box)?.classList.toggle("teach", !!id);
  for (const el of document.querySelectorAll("#btns button, #btnSight, #hud [data-btn]")) {
    const on = !!id && (el.dataset.btn || el.id) === id;
    el.classList.toggle("cue", on); el.classList.toggle("now", on && now);
  }
}
