// The built game can be put anywhere: all its addresses are relative. The script holds only code; models, pictures and sounds are files
// of their own next to it, so the game opens before the last of them has arrived (src/files.js).
export default {
  base: "./",
  assetsInclude: ["**/*.glb"],
  build: { target: "esnext", chunkSizeWarningLimit: 5000, assetsInlineLimit: 0, rolldownOptions: { output: { codeSplitting: false } } },
  optimizeDeps: { esbuildOptions: { target: "esnext" } },
};
