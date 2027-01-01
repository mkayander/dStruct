import init, { PositionEncoding, Workspace } from "@astral-sh/ruff-wasm-web";

self.addEventListener(
  "message",
  async ({ data }: MessageEvent<{ code: string }>) => {
    try {
      await init();
      const workspace = new Workspace(
        { "line-length": 80 },
        PositionEncoding.Utf16,
      );
      try {
        self.postMessage({
          type: "FORMAT_RESULT",
          formatted: workspace.format(data.code),
        });
      } catch {
        self.postMessage({ type: "ERROR" });
      } finally {
        workspace.free();
      }
    } catch {
      self.postMessage({ type: "UNAVAILABLE" });
    }
  },
);
