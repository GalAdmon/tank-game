// Remembers, on this device only, that the player has been through the practice (Gal 2026-12-27): no sign-up, no server.
// localStorage and not a cookie: it has no expiry date and is never sent anywhere. The one limit is Safari, which clears both
// kinds after 7 days of use without a visit to the site, unless the game was added to the home screen.
const KEY = "tankTrained";
const read = (k) => { try { return localStorage.getItem(k); } catch { return null; } }; // storage may be blocked: then every visit is a first one
let done = read(KEY) === "1";
export const trained = () => done;
export function setTrained() { if (done) return; done = true; try { localStorage.setItem(KEY, "1"); } catch { /* until the page closes */ } }
// whoever has already met the RPG teams got past the practice before this was remembered
if (!done && /"(squad|rpg)"/.test(read("tankLearned") || "")) setTrained();
