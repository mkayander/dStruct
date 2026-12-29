import type { CellWave } from "./cells";

export type Cue = {
  t: number;
  kind: string;
  v: number;
  x: number;
  wave?: CellWave;
};
export type VariableUpdate = {
  line: number;
  python: number;
  frame: readonly (readonly (number | string)[])[];
  values: Record<string, number | string>;
};
export type Operation = {
  updates?: VariableUpdate[];
  outer?: number;
  t: number;
  d: number;
  line: number;
  event: string;
  reason: string;
  stats: [number, number];
  done?: boolean;
  a?: number[];
  i?: number;
  j?: number;
  visit?: boolean;
  depth?: number;
  pathAt?: number;
  group?: number[];
};
export type Recording = {
  mode: number;
  steps: Operation[];
  sounds: Cue[];
  time: number;
  feature: number;
  meta: [string, string, string, string, string];
  src: string;
  aux: Partial<{
    n: number;
    walls: boolean[];
    start: number;
    goal: number;
    path: number[];
    dist: number[];
    max: number;
  }>;
};
export function makeTrace(mode: number, seed: number): Recording;
export function lookup(
  trace: Recording,
  at: number,
): { item: Operation; idx: number; f: number };
