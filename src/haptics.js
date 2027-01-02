// Phone vibration when the tank is hit (Gal 2026-12-21).
// Android: the browser can vibrate the phone for real (navigator.vibrate).
// iPhone: Safari gives web pages no vibration. Since iOS 18 a "switch" checkbox gives a small haptic tick
// when toggled, so a hit plays a few quick ticks. Not a full rumble; that needs a real app.
export function initHaptics(game) {
  let sw = null;
  const iosTick = () => {
    if (!sw) {
      const label = document.createElement("label");
      label.setAttribute("aria-hidden", "true");
      label.style.cssText = "position:fixed;left:-100px;top:-100px;width:1px;height:1px;overflow:hidden;opacity:0;pointer-events:none";
      const inp = document.createElement("input"); inp.type = "checkbox"; inp.setAttribute("switch", "");
      label.appendChild(inp); document.body.appendChild(label); sw = label;
    }
    sw.click();
  };
  const canVibrate = typeof navigator.vibrate === "function";
  game.haptic = (strength = 1) => {
    try {
      if (canVibrate) navigator.vibrate(strength > 0.6 ? [90, 40, 140] : [60]);
      else { iosTick(); if (strength > 0.6) { setTimeout(iosTick, 70); setTimeout(iosTick, 150); } }
    } catch { /* no haptics on this device */ }
  };
}
