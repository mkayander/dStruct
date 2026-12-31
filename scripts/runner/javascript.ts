import variant from "@jitl/quickjs-singlefile-cjs-release-sync";
import {
  newQuickJSWASMModuleFromVariant,
  type QuickJSWASMModule,
} from "quickjs-emscripten-core";
import { z } from "zod";

import { eventSchema, type Job } from "../../src/features/sandbox/protocol";
import { channel, listen } from "./channel";
import { instrument } from "./instrument";

declare const __GUEST__: string;
const outcome = z.union([
  z.strictObject({
    value: z.string().max(4096),
    argumentsAfter: z.string().max(4096),
    stdout: z.string().max(2000).optional(),
  }),
  z.strictObject({ error: z.string().max(1000) }),
]);

function execute(
  engine: QuickJSWASMModule,
  job: Job,
  interrupt?: Uint8Array<SharedArrayBuffer>,
) {
  const output = channel(job);
  const hook = "__observe" + job.id.replaceAll("-", "");
  const trace = job.trace !== false;
  const compiled = instrument(job.code, job.entry, hook, trace);
  const vm = engine.newContext();
  try {
    const deadline = performance.now() + 4900;
    vm.runtime.setMemoryLimit(32 * 1024 * 1024);
    vm.runtime.setMaxStackSize(512 * 1024);
    vm.runtime.setInterruptHandler(
      () =>
        (interrupt !== undefined && Atomics.load(interrupt, 0) !== 0) ||
        performance.now() >= deadline,
    );
    // The guest can only emit bounded strings. Never convert a guest object
    // to a host object or pass a browser reference into the VM.
    const emit = vm.newFunction("emit", (value) => {
      if (!trace || output.full || !value || vm.typeof(value) !== "string")
        return vm.false;
      const text = vm.getString(value);
      if (text.length > 14000) {
        output.cut();
        return vm.false;
      }
      const event = eventSchema.safeParse(JSON.parse(text));
      if (!event.success) {
        output.cut();
        return vm.false;
      }
      output.record(event.data);
      return vm.true;
    });
    vm.setProp(vm.global, "emit", emit);
    emit.dispose();
    const plan = vm.newString(
      JSON.stringify({
        ...compiled,
        hook,
        input: job.input,
        entry: job.entry,
        stdin: job.stdin,
        helpers: job.helpers === true,
        pip: job.pip,
        trace,
      }),
    );
    vm.setProp(vm.global, "plan", plan);
    plan.dispose();
    const result = vm.evalCode(
      __GUEST__ +
        "\n((config,send)=>{delete globalThis.emit;delete globalThis.plan;return guest.run(JSON.parse(config),send)})(plan,emit)",
      "guest.js",
    );
    if (result.error) {
      result.error.dispose();
      throw Error("JavaScript exceeded its time, memory or stack budget.");
    }
    const promise = result.value;
    try {
      const jobs = vm.runtime.executePendingJobs();
      if (jobs.error) {
        jobs.error.dispose();
        throw Error("JavaScript exceeded its execution budget.");
      }
      const state = vm.getPromiseState(promise);
      if (state.type === "pending")
        throw Error("Promise did not settle. External events are unavailable.");
      if (state.type === "rejected") {
        state.error.dispose();
        throw Error("JavaScript failed or exceeded its execution budget.");
      }
      try {
        if (vm.typeof(state.value) !== "string") throw Error("Missing result");
        const parsed = outcome.parse(JSON.parse(vm.getString(state.value)));
        if ("error" in parsed) output.fail(parsed.error);
        else output.done(parsed.value, parsed.argumentsAfter, parsed.stdout);
      } finally {
        state.value.dispose();
      }
    } finally {
      promise.dispose();
    }
  } catch (error) {
    output.fail(error);
  } finally {
    vm.dispose();
  }
}

listen("javascript", async ({ interrupt }) => {
  const engine = await newQuickJSWASMModuleFromVariant(variant);
  return (job) => execute(engine, job, interrupt);
});
