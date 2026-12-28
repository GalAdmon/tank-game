import { fileURLToPath } from "node:url";

// The built game can be put anywhere: all its addresses are relative. The script holds only code; models, pictures and sounds are files
// of their own next to it, so the game opens before the last of them has arrived (src/files.js).
export default {
  base: "./",
  // the whole engine is 6 MB of code: an import that asks for all of it gets only the parts listed in src/babylon.js
  resolve: { alias: [{ find: /^@babylonjs\/core$/, replacement: fileURLToPath(new URL("./src/babylon.js", import.meta.url)) }] },
  assetsInclude: ["**/*.glb"],
  build: { target: "esnext", chunkSizeWarningLimit: 5000, assetsInlineLimit: 0, rolldownOptions: { output: { codeSplitting: false } } },
  optimizeDeps: { esbuildOptions: { target: "esnext" } },
};
