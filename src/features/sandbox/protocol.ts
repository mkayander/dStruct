import { z } from "zod";

const common = { id: z.string().uuid(), version: z.literal(2) };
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
