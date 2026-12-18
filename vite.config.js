// base "./" and one bundled file so the built game can be hosted anywhere (e.g. a phone preview link)
export default {
  base: "./",
  build: { target: "esnext", chunkSizeWarningLimit: 20000, rolldownOptions: { output: { codeSplitting: false } } },
  optimizeDeps: { esbuildOptions: { target: "esnext" } },
};
