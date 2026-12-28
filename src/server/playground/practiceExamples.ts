import { practice, practiceSlug } from "#/features/studio/practice";
import type { ProjectCategory } from "#/server/db/generated/enums";

import { createBundledProblem, offlineExamples } from "./offlineExamples";

type Program = {
  category: ProjectCategory;
  description: string;
  code: string;
  pythonCode: string;
};
function original(slug: string, description: string): Program {
  const problem = offlineExamples.find((item) => item.project.slug === slug)!;
  const { code, pythonCode } = problem.solutions[0]!;
  return { category: problem.project.category, description, code, pythonCode };
}

const programs: Record<string, Program> = {
  "invert-binary-tree": original(
    "invert-binary-tree",
    "Mirror the tree. Watch each parent exchange its two branches. O(n) time and O(height) recursive space.",
  ),
  "two-sum": original(
    "two-sum",
    "Return two distinct indices whose values add to the target. Watch for a complement before storing each index. O(n) expected time and space.",
  ),
  "same-tree": original(
    "same-tree",
    "Compare both shape and values. Watch how a missing branch stops the search. O(n) time and O(height) recursive space.",
  ),
  "leaf-similar-trees": {
    category: "BINARY_TREE",
    description:
      "Compare the two sequences of leaves from left to right. Predict whether a different root matters. O(n) time and space.",
    code: `return function compare(first, second) {
  function leaves(root, result) {
    if (!root) return;
    if (!root.left && !root.right) result.push(root.val);
    leaves(root.left, result);
    leaves(root.right, result);
  }
  const a = [], b = [];
  leaves(first, a);
  leaves(second, b);
  return a.length === b.length && a.every((value, i) => value === b[i]);
}`,
    pythonCode: `def compare(first, second):
    def leaves(root, result):
        if not root:
            return
        if not root.left and not root.right:
            result.append(root.val)
        leaves(root.left, result)
        leaves(root.right, result)
    a, b = [], []
    leaves(first, a)
    leaves(second, b)
    return a == b`,
  },
  "subtree-of-another-tree": {
    category: "BINARY_TREE",
    description:
      "Find a complete copy of the second tree inside the first. Try adding one more child. O(nm) worst-case time and O(height) space.",
    code: `return function contains(root, target) {
  function equal(a, b) {
    if (!a || !b) return !a && !b;
    return a.val === b.val && equal(a.left, b.left) && equal(a.right, b.right);
  }
  if (!root) return !target;
  return equal(root, target) || contains(root.left, target) || contains(root.right, target);
}`,
    pythonCode: `def contains(root, target):
    def equal(a, b):
        if not a or not b:
            return a is b
        return a.val == b.val and equal(a.left, b.left) and equal(a.right, b.right)
    if not root:
        return not target
    return equal(root, target) or contains(root.left, target) or contains(root.right, target)`,
  },
  "reverse-linked-list": {
    category: "LINKED_LIST",
    description:
      "Reverse all links and return the new head. Watch where the remaining chain is saved. O(n) time and O(1) auxiliary space.",
    code: `return function reverse(head) {
  let prev = null;
  while (head) {
    const next = head.next;
    head.next = prev;
    prev = head;
    head = next;
  }
  return prev;
}`,
    pythonCode: `def reverse(head):
    prev = None
    while head:
        nxt = head.next
        head.next = prev
        prev = head
        head = nxt
    return prev`,
  },
  "reverse-linked-list-ii": {
    category: "LINKED_LIST",
    description:
      "Reverse positions left through right, numbered from one, inclusive. Which two links reconnect the ends? O(n) time and O(1) auxiliary space.",
    code: `return function reverse(head, left, right) {
  let before = null, node = head;
  for (let i = 1; i < left; i++) {
    before = node;
    node = node.next;
  }
  const tail = node;
  let previous = null;
  for (let i = left; i <= right; i++) {
    const next = node.next;
    node.next = previous;
    previous = node;
    node = next;
  }
  tail.next = node;
  if (!before) return previous;
  before.next = previous;
  return head;
}`,
    pythonCode: `def reverse(head, left, right):
    before, node = None, head
    for _ in range(1, int(left)):
        before, node = node, node.next
    tail, previous = node, None
    for _ in range(int(left), int(right)+1):
        nxt = node.next
        node.next = previous
        previous, node = node, nxt
    tail.next = node
    if not before:
        return previous
    before.next = previous
    return head`,
  },
  "binary-tree-level-order-traversal": {
    category: "BINARY_TREE",
    description:
      "Group the values by depth from left to right. Watch the queue grow by one level at a time. O(n) time and space.",
    code: `return function levels(root) {
  let row = root ? [root] : [];
  const result = [];
  while (row.length) {
    const next = [];
    result.push(row.map(node => node.val));
    for (const node of row) {
      if (node.left) next.push(node.left);
      if (node.right) next.push(node.right);
    }
    row = next;
  }
  return result;
}`,
    pythonCode: `def levels(root):
    row = [root] if root else []
    result = []
    while row:
        result.append([node.val for node in row])
        row = [child for node in row for child in (node.left, node.right) if child]
    return result`,
  },
  "find-if-path-exists-in-graph": {
    category: "GRAPH",
    description:
      "Can you reach the goal along undirected edges? Vertices are numbered from zero. Watch which vertices enter the stack once. O(V + E) time and space.",
    code: `return function connected(vertices, edges, start, goal) {
  const valid = value => Number.isInteger(value) && value >= 0 && value < vertices;
  if (!valid(start) || !valid(goal)) return false;
  const graph = Array.from({length: vertices}, () => []);
  for (const [a,b] of edges) {
    if (!valid(a) || !valid(b)) return false;
    graph[a].push(b);
    graph[b].push(a);
  }
  const stack = [start], seen = new Set(stack);
  while (stack.length) {
    const node = stack.pop();
    if (node === goal) return true;
    for (const other of graph[node]) {
      if (seen.has(other)) continue;
      seen.add(other);
      stack.push(other);
    }
  }
  return false;
}`,
    pythonCode: `def connected(vertices, edges, start, goal):
    valid = lambda item: int(item) == item and 0 <= item < vertices
    if not valid(start) or not valid(goal):
        return False
    graph = [[] for _ in range(int(vertices))]
    for a, b in edges:
        if not valid(a) or not valid(b):
            return False
        graph[a].append(b)
        graph[b].append(a)
    stack, seen = [int(start)], {int(start)}
    while stack:
        node = stack.pop()
        if node == goal:
            return True
        for other in graph[node]:
            if other not in seen:
                stack.append(other)
                seen.add(other)
    return False`,
  },
  "shortest-path-in-binary-matrix": {
    category: "GRID",
    description:
      "Count open cells along a shortest eight-direction path from top left to bottom right. Return -1 if blocked. A diagonal move counts once. O(rows × columns) time and space.",
    code: `return function shortest(grid) {
  if (!grid.length || !grid[0].length || grid[0][0]) return -1;
  const height = grid.length, width = grid[0].length;
  const queue = [[0,0,1]], seen = new Set([0]);
  for (let i = 0; i < queue.length; i++) {
    const [row,col,distance] = queue[i];
    if (row === height-1 && col === width-1) return distance;
    for (let y = row-1; y <= row+1; y++) {
      for (let x = col-1; x <= col+1; x++) {
        const id = y*width+x;
        if (grid[y]?.[x] !== 0 || seen.has(id)) continue;
        seen.add(id);
        queue.push([y,x,distance+1]);
      }
    }
  }
  return -1;
}`,
    pythonCode: `def shortest(grid):
    from collections import deque
    if not grid or not grid[0] or grid[0][0]:
        return -1
    height, width = len(grid), len(grid[0])
    queue, seen = deque([(0,0,1)]), {(0,0)}
    while queue:
        row, col, distance = queue.popleft()
        if row == height-1 and col == width-1:
            return distance
        for y in range(max(row-1,0),min(row+2,height)):
            for x in range(max(col-1,0),min(col+2,width)):
                if grid[y][x] == 0 and (y,x) not in seen:
                    seen.add((y,x))
                    queue.append((y,x,distance+1))
    return -1`,
  },
};

export const practiceExamples = practice.map(
  ({ slug, title, types, cases }) => {
    const id = "studio:practice-v1:" + slug;
    const entries = cases.map(([values], index) => {
      const args = Object.fromEntries(
        Object.entries(types).map(([name, type], order) => [
          name,
          { name, type, order, input: JSON.stringify(values[order]) },
        ]),
      );
      const example = createBundledProblem(
        {
          ...programs[slug]!,
          slug: practiceSlug(slug),
          title,
          args,
          isPublic: true,
          offlinePublication: true,
        },
        id,
        "2026-12-28T00:00:00.000Z",
      );
      const number = index + 1;
      return {
        ...example,
        entry: {
          ...example.cases[0]!,
          id: id + ":case-" + number,
          order: index,
          slug: "case-" + number,
          title: "Case " + number,
        },
      };
    });
    const { project, solutions } = entries[0]!;
    return { project, solutions, cases: entries.map((item) => item.entry) };
  },
);
