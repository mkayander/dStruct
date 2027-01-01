// @vitest-environment-options {"url":"https://dstruct.pro/"}
import { afterEach, expect, it, vi } from "vitest";

afterEach(() => {
  vi.resetModules();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

it.each([
  {},
  { version: 2, languages: ["javascript"], tracing: true, graphics: true },
  { version: 3, languages: ["python"] },
  { version: 3, languages: ["javascript"], tracing: false },
  { version: 3, languages: ["javascript"], tracing: true, graphics: false },
])(
  "withholds source when production gates change after opening the editor",
  async (release) => {
    vi.stubGlobal("crossOriginIsolated", true);
    const { execute } = await import("../client");
    const check = vi.fn().mockResolvedValue(Response.json(release));
    vi.stubGlobal("fetch", check);
    const result = execute(
      {
        id: crypto.randomUUID(),
        language: "javascript",
        version: 3,
        code: "return 31415",
        entry: "",
        input: "[]",
        stdin: "",
      },
      new AbortController().signal,
      vi.fn(),
      { graphics: true },
    );
    const frame = document.querySelector("iframe")!;
    const source = frame.contentWindow!;
    const send = vi.spyOn(source, "postMessage").mockImplementation(() => {});
    const origin = "https://dstruct-runner.vercel.app";
    expect(frame.src).toEqual(origin + "/#javascript");
    window.dispatchEvent(
      new MessageEvent("message", {
        source,
        origin,
        data: {
          version: 3,
          type: "ready",
          language: "javascript",
          interruptible: true,
        },
      }),
    );
    await expect(result).rejects.toThrow("settings changed");
    expect(check).toHaveBeenCalledWith(
      "/api/sandbox/availability",
      expect.objectContaining({
        cache: "no-store",
        credentials: "omit",
        referrerPolicy: "no-referrer",
      }),
    );
    expect(send).not.toHaveBeenCalled();
    expect(frame.isConnected).toBe(false);
  },
);

it("starts a prepared production VM without a Run request and expires the permission", async () => {
  vi.useFakeTimers();
  try {
    vi.stubGlobal("crossOriginIsolated", true);
    const { execute, prepare } = await import("../client");
    const release = {
      version: 3,
      languages: ["javascript"],
      tracing: true,
      graphics: true,
    };
    const check = vi
      .fn()
      .mockResolvedValueOnce(Response.json(release))
      .mockResolvedValueOnce(new Response(null, { status: 404 }));
    vi.stubGlobal("fetch", check);
    const origin = "https://dstruct-runner.vercel.app";
    function handshake(interruptible: boolean | null = true) {
      const source = document.querySelector("iframe")!.contentWindow!;
      const send = vi.spyOn(source, "postMessage").mockImplementation(() => {});
      window.dispatchEvent(
        new MessageEvent("message", {
          source,
          origin,
          data: {
            version: 3,
            type: "ready",
            language: "javascript",
            ...(interruptible === null ? {} : { interruptible }),
          },
        }),
      );
      return send;
    }
    for (const [isolated, interruptible] of [
      [false, true],
      [true, false],
      [true, null],
    ] as const) {
      vi.stubGlobal("crossOriginIsolated", isolated);
      const denied = Promise.withResolvers<string>();
      prepare("javascript", denied.resolve);
      const blocked = handshake(interruptible);
      expect(await denied.promise).toContain("Isolated execution unavailable");
      expect(blocked).not.toHaveBeenCalled();
      expect(document.querySelector("iframe")).toBeNull();
    }
    const ready = Promise.withResolvers<string>();
    const prepared = prepare("javascript", ready.resolve);
    expect(document.querySelector("iframe")!.allow).toBe(
      "cross-origin-isolated " + origin,
    );
    const send = handshake();
    expect(await ready.promise).toBe("Ready");
    expect(check).toHaveBeenCalledOnce();
    const controller = new AbortController();
    const job = {
      id: crypto.randomUUID(),
      language: "javascript",
      version: 3,
      code: "return 31415",
      entry: "",
      input: "[]",
      stdin: "",
    } as const;
    const run = execute(job, controller.signal, vi.fn(), { prepared });
    expect(check).toHaveBeenCalledOnce();
    expect(send).toHaveBeenCalledOnce();
    controller.abort();
    vi.advanceTimersByTime(100);
    await expect(run).rejects.toThrow("Stopped");
    vi.advanceTimersByTime(61000);
    const denied = execute(job, new AbortController().signal, vi.fn());
    const blocked = handshake();
    await expect(denied).rejects.toThrow("settings changed");
    expect(check).toHaveBeenCalledTimes(2);
    expect(blocked).not.toHaveBeenCalled();
  } finally {
    vi.useRealTimers();
  }
});

it.each([undefined, "obsolete", "algorithms-v1"])(
  "requires an approved hosted Python profile (%s)",
  async (pythonProfile) => {
    vi.stubGlobal("crossOriginIsolated", true);
    vi.stubGlobal(
      "fetch",
      vi
        .fn()
        .mockResolvedValue(
          Response.json({ version: 3, languages: ["python"] }),
        ),
    );
    const { prepare } = await import("../client");
    const ready = Promise.withResolvers<string>();
    const prepared = prepare("python", ready.resolve);
    const source = document.querySelector("iframe")!.contentWindow!;
    window.dispatchEvent(
      new MessageEvent("message", {
        source,
        origin: "https://dstruct-runner.vercel.app",
        data: {
          version: 3,
          type: "ready",
          language: "python",
          pythonProfile,
          interruptible: true,
        },
      }),
    );
    expect(await ready.promise).toContain(
      pythonProfile === "algorithms-v1"
        ? "Ready"
        : "Isolated execution unavailable",
    );
    expect(prepared.available).toBe(pythonProfile === "algorithms-v1");
    prepared.close();
  },
);
