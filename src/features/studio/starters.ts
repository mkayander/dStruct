import type { Scene } from "./manifest";
import type { Operation } from "./scene/traces";

const starters = [
  {
    category: "ARRAY",
    name: "values",
    type: "array",
    description:
      "Sort the 60 bars in ascending order using the middle value as pivot. Return the sorted array.",
    pythonCode: `def run(values):
    def sort(lo, hi):
        if lo >= hi:
            return
        pivot = values[(lo + hi) // 2]
        i, j = lo, hi
        while i <= j:
            while values[i] < pivot:
                i += 1
            while values[j] > pivot:
                j -= 1
            if i <= j:
                if i < j:
                    values[i], values[j] = values[j], values[i]
                i += 1
                j -= 1
        sort(lo, j)
        sort(i, hi)
    sort(0, len(values) - 1)
    return values`,
  },
  {
    category: "BINARY_TREE",
    name: "root",
    type: "binaryTree",
    description:
      "Visit each subtree before swapping the children. Return the root of the mirrored tree.",
    pythonCode: `def run(root):
    if root is None:
        return None
    run(root.left)
    run(root.right)
    root.left, root.right = root.right, root.left
    return root`,
  },
  {
    category: "GRID",
    name: "maze",
    type: "matrix",
    description:
      "Return a shortest path from top left to bottom right as zero-based row-major cell IDs. Zero is open. Visit right, down, left, up. Return [] when blocked.",
    pythonCode: `def run(maze):
    from collections import deque
    if not maze or not maze[0]:
        return []
    width = len(maze[0])
    goal = len(maze) * width - 1
    if maze[0][0] or maze[-1][-1]:
        return []
    queue = deque([0])
    prev = {0: None}
    while queue:
        cell = queue.popleft()
        if cell == goal:
            path = []
            while cell is not None:
                path.append(cell)
                cell = prev[cell]
            return path[::-1]
        for other in (cell + 1, cell + width, cell - 1, cell - width):
            if 0 <= other <= goal and abs(other % width - cell % width) + abs(other // width - cell // width) == 1:
                if other not in prev and not maze[other // width][other % width]:
                    prev[other] = cell
                    queue.append(other)
    return []`,
  },
] as const;

const variants: Record<string, { description: string; pythonCode: string }> = {
  "bubble-v1": {
    description:
      "Sort the same ring by repeatedly exchanging adjacent out-of-order values.",
    pythonCode: `def run(values):
    for end in range(len(values)-1, 0, -1):
        for i in range(end):
            if values[i] > values[i+1]:
                values[i], values[i+1] = values[i+1], values[i]
    return values`,
  },
  "selection-v1": {
    description: "Move the smallest remaining value into each position.",
    pythonCode: `def run(values):
    for i in range(len(values)-1):
        smallest = i
        for j in range(i+1, len(values)):
            if values[j] < values[smallest]:
                smallest = j
        if smallest != i:
            values[i], values[smallest] = values[smallest], values[i]
    return values`,
  },
  "insertion-v1": {
    description: "Insert each value in the sorted prefix by swapping it left.",
    pythonCode: `def run(values):
    for i in range(1, len(values)):
        j = i
        while j > 0 and values[j-1] > values[j]:
            values[j-1], values[j] = values[j], values[j-1]
            j -= 1
    return values`,
  },
  "maze-dfs-v1": {
    description:
      "Use a stack to find a path through open cells. Push neighbors right, down, left, up. Return the path as row-major cell IDs or [] if blocked.",
    pythonCode: starters[2].pythonCode
      .replace("    from collections import deque\n", "")
      .replace("deque([0])", "[0]")
      .replaceAll("queue", "stack")
      .replace("popleft()", "pop()"),
  },
};

export function starter(scene: Scene) {
  return { ...starters[scene.mode], ...variants[scene.id] };
}

// Match statements rather than fixed line offsets so formatting the starters
// doesn't shift playback onto a different instruction.
export function pythonStep(scene: Scene, operation: Operation) {
  const source = starter(scene).pythonCode;
  let statement: string;
  if (scene.mode === 0)
    statement = operation.done ? "return values" : "values[";
  else if (scene.mode === 1)
    statement =
      operation.done || operation.line === 8
        ? "return root"
        : operation.visit
          ? "run(root.left)"
          : "root.left,";
  else
    statement = operation.done
      ? "return path"
      : operation.pathAt !== undefined
        ? "cell = prev"
        : scene.id === "maze-dfs-v1"
          ? "cell = stack.pop"
          : operation.line === 7
            ? "if cell == goal"
            : "queue.append";
  return {
    source,
    line:
      source
        .split("\n")
        .findIndex((row) => row.trimStart().startsWith(statement)) + 1,
  };
}
