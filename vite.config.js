import { readFileSync, writeFileSync, rmSync } from "node:fs";

// The built game is meant to be hosted anywhere (e.g. a phone preview link): relative paths, one
// script file, and the model stored as base64 text because some hosts don't serve .glb files.
let out = "dist";
const modelAsText = {
  name: "model-as-text",
  apply: "build",
  configResolved(config) { out = config.build.outDir; },
  closeBundle() {
    for (const f of ["tank-web.glb", "tank-lite.glb"]) {
      writeFileSync(`${out}/${f}.txt`, readFileSync(`public/${f}`).toString("base64"));
      rmSync(`${out}/${f}`);
    }
  },
};

export default {
  base: "./",
  assetsInclude: ["**/*.glb"], // the wrecks on the range go inside the script (src/vehicles.js)
  plugins: [modelAsText],
  build: { target: "esnext", chunkSizeWarningLimit: 20000, rolldownOptions: { output: { codeSplitting: false } } },
  optimizeDeps: { esbuildOptions: { target: "esnext" } },
};
