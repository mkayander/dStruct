import type { Scene } from "./manifest";
import type { Moment, Search } from "./routes";
import type { CallSite, Recording, VariableUpdate } from "./scene/traces";

export type Watch = {
  updates: VariableUpdate[];
  functions?: readonly [string, string];
  before?: VariableUpdate;
};

function samples(
  scene: Scene,
  trace: Recording,
  index: number,
): VariableUpdate[] {
  const item = trace.steps[index];
  if (!item) return [];
  if (item.updates) return item.updates;
  if (item.done) return [];
  const { i, j, outer } = item;
  const frame: number[][] = [];
  const callers: CallSite[] = [];
  const values: VariableUpdate["values"] = {};
  if (
    scene.mode === 0 &&
    i !== undefined &&
    j !== undefined &&
    outer !== undefined
  ) {
    if (scene.id === "bubble-v1") Object.assign(values, { end: outer, i });
    else if (scene.id === "selection-v1") Object.assign(values, { i, min: j });
    else Object.assign(values, { i: outer, j });
    values["a[" + i + "]"] = item.a![i]!;
    values["a[" + j + "]"] = item.a![j]!;
  } else if (scene.mode === 1 && i !== undefined && item.a) {
    const nodes = item.a;
    const locals = (pos: number) => ({
      treeNode: nodes[pos]!,
      left: nodes[2 * pos + 1] ?? "–",
      right: nodes[2 * pos + 2] ?? "–",
    });
    Object.assign(values, locals(i));
    frame.push([nodes[i]!]);
    for (let child = i; child > 0;) {
      const parent = Math.floor((child - 1) / 2);
      const left = child % 2 === 1;
      frame.unshift([nodes[parent]!]);
      callers.unshift({
        line: left ? 3 : 4,
        python: left ? 4 : 5,
        values: locals(parent),
      });
      child = parent;
    }
  } else if (scene.mode === 2) {
    if (item.pathAt !== undefined) {
      const path = trace.aux.path!;
      values.cell = path[path.length - 1 - item.pathAt]!;
      values["prev[cell]"] = path[path.length - 2 - item.pathAt] ?? "–";
    } else if (scene.id === "maze-dfs-v1") {
      values.cell = item.group![0]!;
      values["stack.length"] = item.stats[1];
    } else {
      values.depth = item.depth!;
      values["cells"] = item.group!.length;
      values.goal = trace.aux.goal!;
    }
  }
  // A zero line keeps the operation's own source mapping.
  return [{ line: 0, python: 0, values, frame, callers }];
}
export function watchScene(
  scene: Scene,
  trace: Recording,
  index: number,
): Watch {
  return {
    functions: scene.mode === 1 ? ["invert", "run"] : ["quickSort", "sort"],
    updates: samples(scene, trace, index),
    before: samples(scene, trace, index - 1).at(-1),
  };
}
export function variableName(key: string, python: boolean) {
  if (key === "treeNode") return python ? "root" : "node";
  if (!python) return key === "pivot" ? "p" : key;
  if (key === "min") return "smallest";
  if (key === "frontier.length") return "len(frontier)";
  if (key === "stack.length") return "len(stack)";
  return key.replace(/^a\[/, "values[");
}

export function watchGraph(
  moments: Moment[],
  index: number,
  method: Search,
): Watch {
  function snapshot(moment: Moment): VariableUpdate {
    const { node, from, action, distances, frontier } = moment;
    const values: VariableUpdate["values"] = {};
    if (action === "discover") {
      values.node = from!;
      values.other = node;
      values.step = distances.get(node)!;
    } else values[action === "start" ? "start" : "node"] = node;
    if (method !== "DFS") values["frontier.length"] = frontier.length;
    return {
      line: 0,
      python: 0,
      callers:
        method === "DFS"
          ? frontier.slice(0, -1).map((current, depth) => ({
              line: 7,
              python: 9,
              values: { node: current, other: frontier[depth + 1]! },
            }))
          : [],
      frame: method === "DFS" ? frontier.map((value) => [value]) : [],
      values,
    };
  }
  return {
    functions: ["visit", "visit"],
    updates: [snapshot(moments[index]!)],
    before: index ? snapshot(moments[index - 1]!) : undefined,
  };
}
