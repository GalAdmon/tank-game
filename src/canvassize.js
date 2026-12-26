// The size of the game's canvas on the page. Asking the page itself makes it lay everything out again, and several things
// ask every frame, so it is measured once and again only when it changes.
const sizes = new WeakMap();
export function canvasSize(el) {
  let s = sizes.get(el);
  if (!s) {
    s = { w: el.clientWidth, h: el.clientHeight }; sizes.set(el, s);
    new ResizeObserver(() => { s.w = el.clientWidth; s.h = el.clientHeight; }).observe(el);
  }
  return s;
}
