import { readFileSync, writeFileSync, rmSync } from "node:fs";

// The built game is meant to be hosted anywhere (e.g. a phone preview link): relative paths, one
// script file, and the model stored as base64 text because some hosts don't serve .glb files.
const modelAsText = {
  name: "model-as-text",
  apply: "build",
  closeBundle() {
    writeFileSync("dist/tank-web.glb.txt", readFileSync("public/tank-web.glb").toString("base64"));
    rmSync("dist/tank-web.glb");
  },
};

export default {
  base: "./",
  plugins: [modelAsText],
  build: { target: "esnext", chunkSizeWarningLimit: 20000, rolldownOptions: { output: { codeSplitting: false } } },
  optimizeDeps: { esbuildOptions: { target: "esnext" } },
};
