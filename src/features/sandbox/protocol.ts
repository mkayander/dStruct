import { z } from "zod";

export const PROTOCOL_VERSION = 3 as const;
const common = { id: z.string().uuid(), version: z.literal(PROTOCOL_VERSION) };
const position = z.number().int().min(1).max(32769);
const frameId = z.number().int().min(1).max(256);
export const requestSchema = z.strictObject({
  ...common,
  language: z.enum(["javascript", "python"]),
  code: z.string().min(1).max(32768),
  entry: z
    .string()
    .max(80)
    .regex(/^(?:[a-zA-Z_$][\w$]*(?:\.[a-zA-Z_$][\w$]*)?)?$/),
  input: z.string().max(8192),
  stdin: z.string().max(4096),
  trace: z.boolean().optional(),
  helpers: z.boolean().optional(),
  pip: z.enum(["grid", "flood"]).optional(),
});
export const eventSchema = z.strictObject({
  line: z.number().int().min(0).max(32769),
  scope: z.string().max(100),
  kind: z.enum([
    "call",
    "line",
    "return",
    "exception",
    "output",
    "gap",
    "highlight",
  ]),
  value: z.string().max(2000),
  // Only runtime probes carry attribution. Console output and legacy
  // annotations must not be interpreted as a completed instruction.
  // At a throw, value describes the error and locals contains any visible
  // earlier writes within the interrupted statement.
  locals: z.string().max(2000).optional(),
  frame: frameId.optional(),
  parent: frameId.optional(),
  callLine: position.optional(),
  column: position.optional(),
  endLine: position.optional(),
  endColumn: position.optional(),
  phase: z.enum(["enter", "after", "return", "throw", "unwind"]).optional(),
  bindings: z
    .record(z.string().max(80), z.string().max(100))
    .refine((items) => Object.keys(items).length <= 16)
    .optional(),
  removed: z.array(z.string().max(80)).max(16).optional(),
});
export const responseSchema = z.discriminatedUnion("type", [
  z.strictObject({
    ...common,
    type: z.literal("batch"),
    start: z.number().int().min(0).max(255),
    events: z.array(eventSchema).min(1).max(4),
  }),
  z.strictObject({
    ...common,
    type: z.literal("done"),
    value: z.string().max(4096),
    limited: z.boolean(),
    argumentsAfter: z.string().max(4096),
    stdout: z.string().max(2000).optional(),
  }),
  z.strictObject({
    ...common,
    type: z.literal("error"),
    message: z.string().max(1000),
  }),
]);
export type Job = z.infer<typeof requestSchema>;
export type Observation = z.infer<typeof eventSchema>;
export type Reply = z.infer<typeof responseSchema>;
