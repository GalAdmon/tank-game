// The steps of the automatic graphics, best first. Sharpness goes first, because it is hardly noticed and is what costs most on a
// phone; shadows and the amount of dust (the levels in quality.js) change only at both ends.
// scale = points drawn for every point of the page (a phone's own screen has 3)
export const STEPS = [
  { level: "high", scale: 2 },
  { level: "medium", scale: 1.75 },
  { level: "medium", scale: 1.5 },
  { level: "medium", scale: 1.3 },
  { level: "medium", scale: 1.15 },
  { level: "medium", scale: 1 },
  { level: "low", scale: 1 },
  { level: "low", scale: 0.85 },
  { level: "low", scale: 0.72 },
];
