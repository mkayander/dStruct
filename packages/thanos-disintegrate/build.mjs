import { build } from "esbuild";

await build({
  entryPoints: [
    "src/index.ts",
    "src/useThanosDisintegrate.ts",
    "src/chunkMaskWorker.ts",
  ],
  bundle: true,
  splitting: true,
  format: "esm",
  platform: "browser",
  target: "es2022",
  outdir: "dist",
  external: ["react", "@zumer/snapdom"],
  plugins: [
    {
      name: "worker-url",
      setup(builder) {
        builder.onLoad(
          { filter: /buildChunkMaskSequenceAsync\.ts$/ },
          async (args) => {
            const { readFile } = await import("node:fs/promises");
            const source = await readFile(args.path, "utf8");
            return {
              loader: "ts",
              contents: source.replace(
                "./chunkMaskWorker.ts",
                "./chunkMaskWorker.js",
              ),
            };
          },
        );
      },
    },
  ],
});
