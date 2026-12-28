import type { ProjectCategory } from "#/server/db/generated/enums";

type ExampleInput =
  | { type: "number"; value: number }
  | { type: "string"; value: string }
  | { type: "binaryTree"; value: (number | null)[] }
  | { type: "array" | "linkedList"; value: (number | string)[] }
  | { type: "matrix" | "graph"; value: number[][] };

const number = (value: number): ExampleInput => ({ type: "number", value });
const string = (value: string): ExampleInput => ({ type: "string", value });
const tree = (...value: (number | null)[]): ExampleInput => ({
  type: "binaryTree",
  value,
});
const list = (...value: number[]): ExampleInput => ({
  type: "linkedList",
  value,
});
const array = (...value: (number | string)[]): ExampleInput => ({
  type: "array",
  value,
});
const matrix = (...value: number[][]): ExampleInput => ({
  type: "matrix",
  value,
});
const graph = (...value: number[][]): ExampleInput => ({
  type: "graph",
  value,
});

// These programs and fixtures are authored for this edition. The slug is the
// only link to a live problem. Never generate this collection from live rows.
const exercise = (
  category: ProjectCategory,
  slug: string,
  title: string,
  description: string,
  inputs: Record<string, ExampleInput>,
  expected: string | number | boolean | number[] | string[],
  javascript: string,
  python: string,
) => {
  const parameters = Object.keys(inputs).join(", ");
  const args = Object.fromEntries(
    Object.entries(inputs).map(([name, { type, value }], order) => [
      name,
      {
        name,
        type,
        input: typeof value === "string" ? value : JSON.stringify(value),
        order,
      },
    ]),
  );
  const indent = (body: string, padding: string) =>
    body
      .trim()
      .split("\n")
      .map((line) => padding + line)
      .join("\n");
  return {
    expected,
    example: {
      category,
      slug,
      title,
      description,
      args,
      isPublic: true,
      offlinePublication: true,
      code: `return function solve(${parameters}) {\n${indent(javascript, "  ")}\n};`,
      pythonCode: `def solve(${parameters}):\n${indent(python, "    ")}`,
    },
  };
};

export const authoredExercises = [
  exercise(
    "BINARY_TREE",
    "sum-of-nodes",
    "Sum of Nodes",
    "Add the values in the tree. Empty branches contribute zero.",
    { root: tree(6, 2, 9, null, 3) },
    20,
    `if (!root) return 0;
return root.val + solve(root.left) + solve(root.right);`,
    `if root is None:
    return 0
return root.val + solve(root.left) + solve(root.right)`,
  ),
  exercise(
    "BINARY_TREE",
    "tree-max-depth",
    "Maximum Tree Depth",
    "Count the nodes along the longest path from the root to a leaf.",
    { root: tree(5, 3, 7, 1, null, null, 9, 0) },
    4,
    `if (!root) return 0;
return 1 + Math.max(solve(root.left), solve(root.right));`,
    `if root is None:
    return 0
return 1 + max(solve(root.left), solve(root.right))`,
  ),
  exercise(
    "BINARY_TREE",
    "same-tree",
    "Same Tree",
    "Decide whether two trees match in shape and in every node value.",
    { first: tree(2, 1, 7), second: tree(2, 1, 9) },
    false,
    `if (!first || !second) return !first && !second;
return first.val === second.val &&
  solve(first.left, second.left) &&
  solve(first.right, second.right);`,
    `if first is None or second is None:
    return first is second
return (first.val == second.val
        and solve(first.left, second.left)
        and solve(first.right, second.right))`,
  ),
  exercise(
    "BINARY_TREE",
    "minimum-depth-of-binary-tree",
    "Minimum Depth of Binary Tree",
    "Count the nodes on the shortest path ending at a leaf.",
    { root: tree(9, 4, 8, null, 6) },
    2,
    `if (!root) return 0;
if (!root.left) return 1 + solve(root.right);
if (!root.right) return 1 + solve(root.left);
return 1 + Math.min(solve(root.left), solve(root.right));`,
    `if root is None:
    return 0
if root.left is None:
    return 1 + solve(root.right)
if root.right is None:
    return 1 + solve(root.left)
return 1 + min(solve(root.left), solve(root.right))`,
  ),
  exercise(
    "BST",
    "validate-bst",
    "Validate a Search Tree",
    "Check that every left subtree is strictly smaller than its root and every right subtree is strictly larger.",
    { root: tree(9, 4, 12, 2, 7, 8, 15) },
    false,
    `function check(node, low, high) {
  if (!node) return true;
  const value = node.val;
  return low < value && value < high &&
    check(node.left, low, value) &&
    check(node.right, value, high);
}
return check(root, -Infinity, Infinity);`,
    `def check(node, low, high):
    if node is None:
        return True
    value = node.val
    return (low < value < high
            and check(node.left, low, value)
            and check(node.right, value, high))
return check(root, float("-inf"), float("inf"))`,
  ),
  exercise(
    "BST",
    "kth-smallest-element-in-a-bst",
    "Kth Smallest Element in a BST",
    "Return the value at the given one-based rank in a nonempty binary search tree.",
    { root: tree(8, 3, 12, 1, 7, 11, 15), rank: number(4) },
    8,
    `const values = [];
function visit(node) {
  if (!node) return;
  visit(node.left);
  values.push(node.val);
  visit(node.right);
}
visit(root);
return values[rank - 1];`,
    `values = []
def visit(node):
    if node is not None:
        visit(node.left)
        values.append(node.val)
        visit(node.right)
visit(root)
return values[int(rank) - 1]`,
  ),
  exercise(
    "LINKED_LIST",
    "same-linked-lists",
    "Same Linked Lists",
    "Check that both lists end together and contain matching values in the same order.",
    { first: list(4, 5, 4), second: list(4, 5, 4) },
    true,
    `while (first && second) {
  if (first.val !== second.val) return false;
  first = first.next;
  second = second.next;
}
return !first && !second;`,
    `while first is not None and second is not None:
    if first.val != second.val:
        return False
    first = first.next
    second = second.next
return first is None and second is None`,
  ),
  exercise(
    "LINKED_LIST",
    "get-middle-node-in-linked-list",
    "Middle of a Linked List",
    "Return the middle node's value in a nonempty list. Use the second middle when the length is even.",
    { head: list(2, 3, 5, 7, 11, 13) },
    7,
    `let fast = head;
while (fast && fast.next) {
  fast = fast.next.next;
  head = head.next;
}
return head.val;`,
    `fast = head
while fast is not None and fast.next is not None:
    fast = fast.next.next
    head = head.next
return head.val`,
  ),
  exercise(
    "LINKED_LIST",
    "palindrome-linked-list",
    "Palindrome Linked List",
    "Check whether the list reads the same in both directions.",
    { head: list(8, 1, 5, 1, 8) },
    true,
    `const values = [];
while (head) {
  values.push(head.val);
  head = head.next;
}
return values.every((value, index) =>
  value === values[values.length - 1 - index]);`,
    `values = []
while head is not None:
    values.append(head.val)
    head = head.next
return values == values[::-1]`,
  ),
  exercise(
    "ARRAY",
    "move-zeroes",
    "Move Zeroes",
    "Move zeroes to the end without disturbing the other values.",
    { values: array(0, 4, 0, 9, 3, 0) },
    [4, 9, 3, 0, 0, 0],
    `let write = 0;
for (const value of values) {
  if (value !== 0) values[write++] = value;
}
while (write < values.length) values[write++] = 0;
return values;`,
    `write = 0
for value in values:
    if value != 0:
        values[write] = value
        write += 1
while write < len(values):
    values[write] = 0
    write += 1
return values`,
  ),
  exercise(
    "ARRAY",
    "majority-element",
    "Majority Element",
    "One number occurs more than half the time. Find it with a running vote.",
    { values: array(5, 2, 2, 5, 5, 1, 5) },
    5,
    `let votes = 0;
let leader;
for (const value of values) {
  if (votes === 0) leader = value;
  votes += value === leader ? 1 : -1;
}
return leader;`,
    `votes = 0
for value in values:
    if votes == 0:
        leader = value
    votes += 1 if value == leader else -1
return leader`,
  ),
  exercise(
    "ARRAY",
    "product-of-array-except-self",
    "Product Except Self",
    "For each position, multiply all the values outside that position without division.",
    { values: array(2, 3, 5, 7) },
    [105, 70, 42, 30],
    `const result = [];
let left = 1;
for (const value of values) {
  result.push(left);
  left *= value;
}
let right = 1;
for (let index = values.length - 1; index >= 0; index--) {
  result[index] *= right;
  right *= values[index];
}
return result;`,
    `result = []
left = 1
for value in values:
    result.append(left)
    left *= value
right = 1
for index in range(len(values) - 1, -1, -1):
    result[index] *= right
    right *= values[index]
return result`,
  ),
  exercise(
    "ARRAY",
    "first-missing-positive",
    "First Missing Positive",
    "Return the smallest positive integer absent from the input.",
    { values: array(-8, 3, 2, 3, 1, 6) },
    4,
    `const seen = {};
for (const value of values) seen[value] = true;
let answer = 1;
while (seen[answer]) answer++;
return answer;`,
    `seen = set(values)
answer = 1
while answer in seen:
    answer += 1
return answer`,
  ),
  exercise(
    "ARRAY",
    "the-kth-factor-of-n",
    "Kth Factor",
    "Find the one-based factor in ascending order, or return -1 if it does not exist.",
    { value: number(30), rank: number(6) },
    10,
    `for (let candidate = 1; candidate <= value; candidate++) {
  if (value % candidate === 0 && --rank === 0) return candidate;
}
return -1;`,
    `for candidate in range(1, int(value) + 1):
    if value % candidate == 0:
        rank -= 1
        if rank == 0:
            return candidate
return -1`,
  ),
  exercise(
    "ARRAY",
    "largest-odd-number-in-string",
    "Largest Odd Number in a String",
    "Return the longest odd-valued prefix of a digit string. Return an empty string when there is none.",
    { digits: string("813062") },
    "813",
    `const text = digits.toString();
for (let index = text.length - 1; index >= 0; index--) {
  if (Number(text[index]) % 2) return text.slice(0, index + 1);
}
return "";`,
    `for index in range(len(digits) - 1, -1, -1):
    if int(digits[index]) % 2:
        return digits[:index + 1]
return ""`,
  ),
  exercise(
    "ARRAY",
    "reverse-words-in-a-string",
    "Reverse Words",
    "Reverse the order of the words, separating consecutive words by one space.",
    { text: string("red blue green") },
    "green blue red",
    `return text.toString().trim().split(/\\s+/).reverse().join(" ");`,
    `return " ".join(text.split()[::-1])`,
  ),
  exercise(
    "ARRAY",
    "array-bubble-sort",
    "Bubble Sort",
    "Sort the numbers in ascending order by swapping adjacent out-of-order values.",
    { values: array(7, 3, 9, 2, 1) },
    [1, 2, 3, 7, 9],
    `for (let end = values.length - 1; end > 0; end--) {
  for (let index = 0; index < end; index++) {
    if (values[index] > values[index + 1]) {
      const larger = values[index];
      values[index] = values[index + 1];
      values[index + 1] = larger;
    }
  }
}
return values;`,
    `for end in range(len(values) - 1, 0, -1):
    for index in range(end):
        if values[index] > values[index + 1]:
            values[index], values[index + 1] = values[index + 1], values[index]
return values`,
  ),
  exercise(
    "SLIDING_WINDOW",
    "max-consecutive-ones-ii",
    "Consecutive Ones With One Flip",
    "Find the longest run of ones after changing at most one zero to one.",
    { bits: array(1, 0, 1, 1, 0, 1, 1, 1) },
    6,
    `let left = 0, best = 0, zeros = 0;
for (let right = 0; right < bits.length; right++) {
  if (!bits[right]) zeros++;
  while (zeros > 1) {
    if (!bits[left++]) zeros--;
  }
  best = Math.max(best, right - left + 1);
}
return best;`,
    `left = best = zeros = 0
for right, bit in enumerate(bits):
    zeros += bit == 0
    while zeros > 1:
        zeros -= bits[left] == 0
        left += 1
    best = max(best, right - left + 1)
return best`,
  ),
  exercise(
    "SLIDING_WINDOW",
    "minimum-size-subarray-sum",
    "Minimum Size Subarray Sum",
    "Find the shortest contiguous run of positive numbers with a sum at least the target. Return zero if no run qualifies.",
    { values: array(3, 2, 6, 1, 8, 4), target: number(12) },
    2,
    `let left = 0, sum = 0, best = Infinity;
for (let right = 0; right < values.length; right++) {
  sum += values[right];
  while (sum >= target) {
    best = Math.min(best, right - left + 1);
    sum -= values[left++];
  }
}
return best === Infinity ? 0 : best;`,
    `left = total = 0
best = len(values) + 1
for right, value in enumerate(values):
    total += value
    while total >= target:
        best = min(best, right - left + 1)
        total -= values[left]
        left += 1
return best if best <= len(values) else 0`,
  ),
  exercise(
    "SLIDING_WINDOW",
    "sliding-window-maximum",
    "Sliding Window Maximum",
    "Return the largest number in each full window of the given positive width.",
    { values: array(4, 7, 3, 2, 6, 9), width: number(3) },
    [7, 7, 6, 9],
    `const result = [];
for (let start = 0; start + width <= values.length; start++) {
  let peak = values[start];
  for (let step = 1; step < width; step++) {
    peak = Math.max(peak, values[start + step]);
  }
  result.push(peak);
}
return result;`,
    `width = int(width)
result = []
for start in range(len(values) - width + 1):
    result.append(max(values[start:start + width]))
return result`,
  ),
  exercise(
    "STACK",
    "daily-temperatures",
    "Daily Temperatures",
    "Return the wait for a warmer day at every position. Use zero if none follows.",
    { days: array(70, 73, 71, 69, 75, 74) },
    [1, 3, 2, 1, 0, 0],
    `const pending = [];
const waits = [];
for (let day = 0; day < days.length; day++) {
  waits.push(0);
  while (pending.length && days[pending[pending.length - 1]] < days[day]) {
    const earlier = pending.pop();
    waits[earlier] = day - earlier;
  }
  pending.push(day);
}
return waits;`,
    `pending = []
waits = []
for day, temperature in enumerate(days):
    waits.append(0)
    while pending and days[pending[-1]] < temperature:
        earlier = pending.pop()
        waits[earlier] = day - earlier
    pending.append(day)
return waits`,
  ),
  exercise(
    "STACK",
    "final-prices-with-a-special-discount-in-a-shop",
    "Final Prices With Discounts",
    "Subtract the first later price no greater than the current one. Leave prices without a match unchanged.",
    { prices: array(9, 4, 7, 3, 5) },
    [5, 1, 4, 3, 5],
    `const pending = [];
for (let index = 0; index < prices.length; index++) {
  while (pending.length && prices[pending[pending.length - 1]] >= prices[index]) {
    prices[pending.pop()] -= prices[index];
  }
  pending.push(index);
}
return prices;`,
    `pending = []
for index, price in enumerate(prices):
    while pending and prices[pending[-1]] >= price:
        prices[pending.pop()] -= price
    pending.append(index)
return prices`,
  ),
  exercise(
    "STACK",
    "minimum-string-length-after-removing-substrings",
    "Minimum String Length",
    "Remove adjacent AB or CD pairs until no pair remains. Return the final length.",
    { text: string("ACDBQAB") },
    1,
    `const stack = [];
for (const letter of text.toString()) {
  const pair = stack[stack.length - 1] + letter;
  if (pair === "AB" || pair === "CD") stack.pop();
  else stack.push(letter);
}
return stack.length;`,
    `stack = []
for letter in text:
    if stack and stack[-1] + letter in ("AB", "CD"):
        stack.pop()
    else:
        stack.append(letter)
return len(stack)`,
  ),
  exercise(
    "DYNAMIC_PROGRAMMING",
    "house-robber",
    "House Robber",
    "Maximize the sum of nonadjacent amounts along a street.",
    { amounts: array(8, 3, 7, 4, 6) },
    21,
    `let previous = 0, best = 0;
for (const amount of amounts) {
  const next = Math.max(best, previous + amount);
  previous = best;
  best = next;
}
return best;`,
    `previous = best = 0
for amount in amounts:
    previous, best = best, max(best, previous + amount)
return best`,
  ),
  exercise(
    "DYNAMIC_PROGRAMMING",
    "min-cost-climbing-stairs",
    "Minimum Cost to Climb Stairs",
    "Start on stair zero or one and pay each stair you leave. Take one or two steps to reach the landing above the stairs.",
    { cost: array(3, 10, 1, 1, 8, 2) },
    7,
    `let older = 0, newer = 0;
for (let step = 2; step <= cost.length; step++) {
  const next = Math.min(older + cost[step - 2], newer + cost[step - 1]);
  older = newer;
  newer = next;
}
return newer;`,
    `older = newer = 0
for step in range(2, len(cost) + 1):
    older, newer = newer, min(older + cost[step - 2], newer + cost[step - 1])
return newer`,
  ),
  exercise(
    "DYNAMIC_PROGRAMMING",
    "coin-change",
    "Coin Change",
    "Find the minimum coin count for a nonnegative amount with unlimited positive denominations. Return -1 if impossible.",
    { coins: array(1, 4, 6), amount: number(8) },
    2,
    `const count = [0];
for (let total = 1; total <= amount; total++) {
  let best = Infinity;
  for (const coin of coins) {
    if (coin <= total) best = Math.min(best, count[total - coin] + 1);
  }
  count.push(best);
}
return count[amount] === Infinity ? -1 : count[amount];`,
    `amount = int(amount)
count = [0]
for total in range(1, amount + 1):
    best = amount + 1
    for coin in coins:
        if coin <= total:
            best = min(best, count[total - coin] + 1)
    count.append(best)
return count[amount] if count[amount] <= amount else -1`,
  ),
  exercise(
    "DYNAMIC_PROGRAMMING",
    "unique-paths",
    "Unique Paths",
    "Count routes from the top left of a rectangular grid to the bottom right, moving only down or right.",
    { rows: number(4), columns: number(5) },
    35,
    `const ways = [];
for (let column = 0; column < columns; column++) ways.push(1);
for (let row = 1; row < rows; row++) {
  for (let column = 1; column < columns; column++) {
    ways[column] += ways[column - 1];
  }
}
return ways[columns - 1];`,
    `ways = [1] * int(columns)
for row in range(1, int(rows)):
    for column in range(1, int(columns)):
        ways[column] += ways[column - 1]
return ways[-1]`,
  ),
  exercise(
    "DYNAMIC_PROGRAMMING",
    "maximum-product-subarray",
    "Maximum Product Subarray",
    "Return the largest product of a nonempty contiguous run.",
    { values: array(-2, 4, -3, 0, 9) },
    24,
    `let high = values[0], low = high, best = high;
for (let index = 1; index < values.length; index++) {
  const value = values[index];
  const nextHigh = Math.max(value, high * value, low * value);
  low = Math.min(value, high * value, low * value);
  high = nextHigh;
  best = Math.max(best, high);
}
return best;`,
    `high = low = best = values[0]
for value in values[1:]:
    options = (value, high * value, low * value)
    low, high = min(options), max(options)
    best = max(best, high)
return best`,
  ),
  exercise(
    "GRAPH",
    "find-if-path-exists-in-graph",
    "Find a Path in a Graph",
    "Check whether the two vertices are connected. Treat each edge as bidirectional.",
    {
      edges: graph([0, 2], [2, 4], [1, 3], [4, 3]),
      start: number(0),
      goal: number(1),
    },
    true,
    `const stack = [start];
const visited = {};
while (stack.length) {
  const vertex = stack.pop();
  if (vertex === goal) return true;
  if (visited[vertex]) continue;
  visited[vertex] = true;
  for (const [from, to] of edges) {
    if (from === vertex) stack.push(to);
    if (to === vertex) stack.push(from);
  }
}
return false;`,
    `stack = [start]
visited = set()
while stack:
    vertex = stack.pop()
    if vertex == goal:
        return True
    if vertex in visited:
        continue
    visited.add(vertex)
    for left, right in edges:
        if left == vertex:
            stack.append(right)
        if right == vertex:
            stack.append(left)
return False`,
  ),
  exercise(
    "GRAPH",
    "number-of-connected-components-in-an-undirected-graph",
    "Connected Components",
    "Count the groups connected by undirected edges, including any isolated vertices numbered from zero.",
    { vertices: number(6), edges: graph([0, 1], [1, 2], [3, 4]) },
    3,
    `const parent = [];
for (let index = 0; index < vertices; index++) parent.push(index);
function find(vertex) {
  while (vertex !== parent[vertex]) vertex = parent[vertex];
  return vertex;
}
let count = vertices;
for (const [left, right] of edges) {
  const first = find(left), second = find(right);
  if (first === second) continue;
  parent[first] = second;
  count--;
}
return count;`,
    `parent = list(range(int(vertices)))
def find(vertex):
    while vertex != parent[vertex]:
        vertex = parent[vertex]
    return vertex
count = int(vertices)
for left, right in edges:
    first, second = find(left), find(right)
    if first != second:
        parent[first] = second
        count -= 1
return count`,
  ),
  exercise(
    "GRID",
    "leftmost-column-with-at-least-a-one",
    "Leftmost Column With a One",
    "Return the first column containing a one in a row-sorted binary matrix. Return -1 if none exists.",
    { grid: matrix([0, 0, 1, 1], [0, 1, 1, 1], [0, 0, 0, 1]) },
    1,
    `let column = grid[0].length;
for (const row of grid) {
  while (column > 0 && row[column - 1] === 1) column--;
}
return column === grid[0].length ? -1 : column;`,
    `column = len(grid[0])
for row in grid:
    while column > 0 and row[column - 1] == 1:
        column -= 1
return column if column < len(grid[0]) else -1`,
  ),
  exercise(
    "GRID",
    "best-meeting-point",
    "Best Meeting Point",
    "Each one is a home. Choose a meeting cell that minimizes the total walking distance along grid lines and return that distance.",
    { grid: matrix([1, 0, 0, 1], [0, 0, 0, 0], [0, 1, 0, 0]) },
    5,
    `const rows = [], columns = [];
for (let row = 0; row < grid.length; row++) {
  for (let column = 0; column < grid[row].length; column++) {
    if (grid[row][column]) {
      rows.push(row);
      columns.push(column);
    }
  }
}
function distance(points) {
  points.sort((left, right) => left - right);
  const middle = points[Math.floor(points.length / 2)];
  let total = 0;
  for (const point of points) total += Math.abs(middle - point);
  return total;
}
return distance(rows) + distance(columns);`,
    `rows = []
columns = []
for row, line in enumerate(grid):
    for column, home in enumerate(line):
        if home:
            rows.append(row)
            columns.append(column)
def distance(points):
    if not points:
        return 0
    middle = sorted(points)[len(points) // 2]
    return sum(abs(point - middle) for point in points)
return distance(rows) + distance(columns)`,
  ),
  exercise(
    "TWO_POINTERS",
    "container-with-most-water",
    "Container With Most Water",
    "Choose two vertical lines that hold the greatest area between them.",
    { heights: array(2, 7, 3, 5, 4, 6) },
    24,
    `let left = 0, right = heights.length - 1, best = 0;
while (left < right) {
  const depth = Math.min(heights[left], heights[right]);
  best = Math.max(best, depth * (right - left));
  if (heights[left] < heights[right]) left++;
  else right--;
}
return best;`,
    `left, right, best = 0, len(heights) - 1, 0
while left < right:
    depth = min(heights[left], heights[right])
    best = max(best, depth * (right - left))
    if heights[left] < heights[right]:
        left += 1
    else:
        right -= 1
return best`,
  ),
  exercise(
    "TWO_POINTERS",
    "trapping-rain-water",
    "Trapping Rain Water",
    "Compute the volume held by a skyline of unit-width bars after rain.",
    { heights: array(4, 1, 2, 0, 3) },
    6,
    `let left = 0, right = heights.length - 1;
let west = 0, east = 0, total = 0;
while (left <= right) {
  if (west <= east) {
    west = Math.max(west, heights[left]);
    total += west - heights[left++];
  } else {
    east = Math.max(east, heights[right]);
    total += east - heights[right--];
  }
}
return total;`,
    `left, right = 0, len(heights) - 1
west = east = total = 0
while left <= right:
    if west <= east:
        west = max(west, heights[left])
        total += west - heights[left]
        left += 1
    else:
        east = max(east, heights[right])
        total += east - heights[right]
        right -= 1
return total`,
  ),
  exercise(
    "TWO_POINTERS",
    "squares-of-a-sorted-array",
    "Sorted Squares",
    "Square every element of the sorted array and return the squares in increasing order.",
    { values: array(-5, -1, 0, 3, 6) },
    [0, 1, 9, 25, 36],
    `let left = 0, right = values.length - 1;
const result = [];
while (left <= right) {
  const value = Math.abs(values[left]) > Math.abs(values[right])
    ? values[left++] : values[right--];
  result.push(value * value);
}
return result.reverse();`,
    `left, right = 0, len(values) - 1
result = []
while left <= right:
    if abs(values[left]) > abs(values[right]):
        value = values[left]
        left += 1
    else:
        value = values[right]
        right -= 1
    result.append(value * value)
return result[::-1]`,
  ),
  exercise(
    "TWO_POINTERS",
    "remove-duplicates-from-sorted-array",
    "Remove Sorted Duplicates",
    "Compact a sorted array in place and return the number of unique values.",
    { values: array(2, 2, 2, 4, 4, 8, 9) },
    4,
    `let count = 0;
for (const value of values) {
  if (count === 0 || value !== values[count - 1]) {
    values[count++] = value;
  }
}
return count;`,
    `count = 0
for value in values:
    if count == 0 or value != values[count - 1]:
        values[count] = value
        count += 1
return count`,
  ),
  exercise(
    "BACKTRACKING",
    "generate-parentheses",
    "Generate Parentheses",
    "Generate all balanced strings with the requested number of pairs.",
    { pairs: number(3) },
    ["((()))", "(()())", "(())()", "()(())", "()()()"],
    `const result = [];
function visit(text, opened, closed) {
  if (closed === pairs) {
    result.push(text);
    return;
  }
  if (opened < pairs) visit(text + "(", opened + 1, closed);
  if (closed < opened) visit(text + ")", opened, closed + 1);
}
visit("", 0, 0);
return result;`,
    `result = []
def visit(text, opened, closed):
    if closed == pairs:
        result.append(text)
        return
    if opened < pairs:
        visit(text + "(", opened + 1, closed)
    if closed < opened:
        visit(text + ")", opened, closed + 1)
visit("", 0, 0)
return result`,
  ),
  exercise(
    "BACKTRACKING",
    "letter-combinations-of-a-phone-number",
    "Phone Keypad Combinations",
    "List the letter combinations for a sequence of phone keypad digits from 2 through 9.",
    { digits: string("27") },
    ["ap", "aq", "ar", "as", "bp", "bq", "br", "bs", "cp", "cq", "cr", "cs"],
    `const keys = ["", "", "abc", "def", "ghi", "jkl", "mno", "pqrs", "tuv", "wxyz"];
const result = [];
function visit(prefix) {
  if (prefix.length === digits.length) {
    result.push(prefix);
    return;
  }
  for (const letter of keys[digits[prefix.length]]) visit(prefix + letter);
}
if (digits.length) visit("");
return result;`,
    `keys = ("", "", "abc", "def", "ghi", "jkl", "mno", "pqrs", "tuv", "wxyz")
result = []
def visit(prefix):
    if len(prefix) == len(digits):
        result.append(prefix)
        return
    for letter in keys[int(digits[len(prefix)])]:
        visit(prefix + letter)
if digits:
    visit("")
return result`,
  ),
  exercise(
    "BINARY_SEARCH",
    "search-in-rotated-sorted-array",
    "Search a Rotated Array",
    "Find the target index after rotating a sorted array of distinct numbers. Return -1 when absent.",
    { values: array(8, 10, 14, 2, 3, 7), target: number(3) },
    4,
    `let left = 0, right = values.length - 1;
while (left <= right) {
  const middle = Math.floor((left + right) / 2);
  if (values[middle] === target) return middle;
  if (values[left] <= values[middle]) {
    if (values[left] <= target && target < values[middle]) right = middle - 1;
    else left = middle + 1;
  } else {
    if (values[middle] < target && target <= values[right]) left = middle + 1;
    else right = middle - 1;
  }
}
return -1;`,
    `left, right = 0, len(values) - 1
while left <= right:
    middle = (left + right) // 2
    if values[middle] == target:
        return middle
    if values[left] <= values[middle]:
        if values[left] <= target < values[middle]:
            right = middle - 1
        else:
            left = middle + 1
    elif values[middle] < target <= values[right]:
        left = middle + 1
    else:
        right = middle - 1
return -1`,
  ),
  exercise(
    "BINARY_SEARCH",
    "element-appearing-more-than-25-in-sorted-array",
    "Frequent Element in a Sorted Array",
    "Find the unique value that accounts for more than a quarter of the sorted array.",
    { values: array(1, 2, 4, 4, 4, 6, 9, 10) },
    4,
    `const gap = Math.floor(values.length / 4);
for (let index = 0; index + gap < values.length; index++) {
  if (values[index] === values[index + gap]) return values[index];
}`,
    `gap = len(values) // 4
for index in range(len(values) - gap):
    if values[index] == values[index + gap]:
        return values[index]`,
  ),
  exercise(
    "HEAP",
    "last-stone-weight",
    "Last Stone Weight",
    "Repeatedly smash the two heaviest stones. Keep their positive difference and return the final weight, or zero.",
    { stones: array(3, 8, 2, 5, 4) },
    0,
    `const pile = [];
for (const stone of stones) pile.push(stone);
while (pile.length > 1) {
  pile.sort((left, right) => left - right);
  const remaining = pile.pop() - pile.pop();
  if (remaining) pile.push(remaining);
}
return pile[0] || 0;`,
    `pile = list(stones)
while len(pile) > 1:
    pile.sort()
    remaining = pile.pop() - pile.pop()
    if remaining:
        pile.append(remaining)
return pile[0] if pile else 0`,
  ),
  exercise(
    "BIT_MANIPULATION",
    "power-of-two",
    "Power of Two",
    "Check whether a signed 32-bit integer equals two raised to a nonnegative integer.",
    { value: number(128) },
    true,
    `return value > 0 && (value & (value - 1)) === 0;`,
    `value = int(value)
return value > 0 and value & (value - 1) == 0`,
  ),
  exercise(
    "BIT_MANIPULATION",
    "missing-number",
    "Missing Number",
    "Find the only missing integer from zero through the length of the array.",
    { values: array(5, 1, 3, 2, 0) },
    4,
    `let answer = values.length;
for (let index = 0; index < values.length; index++) {
  answer ^= index ^ values[index];
}
return answer;`,
    `answer = len(values)
for index, value in enumerate(values):
    answer ^= index ^ value
return answer`,
  ),
  exercise(
    "BIT_MANIPULATION",
    "number-complement",
    "Number Complement",
    "Flip each bit of a positive 31-bit integer up to and including its highest set bit.",
    { value: number(26) },
    5,
    `let width = 1;
while (width <= value) width *= 2;
return (width - 1) ^ value;`,
    `value = int(value)
width = 1
while width <= value:
    width *= 2
return (width - 1) ^ value`,
  ),
  exercise(
    "BIT_MANIPULATION",
    "sum-of-all-subset-xor-totals",
    "Sum of Subset XOR Totals",
    "Add the XOR of every subset of this small array of nonnegative 31-bit integers.",
    { values: array(1, 2, 5) },
    28,
    `function visit(index, total) {
  if (index === values.length) return total;
  return visit(index + 1, total) +
    visit(index + 1, total ^ values[index]);
}
return visit(0, 0);`,
    `def visit(index, total):
    if index == len(values):
        return total
    return visit(index + 1, total) + visit(index + 1, total ^ values[index])
return visit(0, 0)`,
  ),
  exercise(
    "TRIE",
    "replace-words",
    "Replace Words",
    "Replace each lowercase word with its shortest matching dictionary prefix, keeping unmatched words.",
    {
      roots: array("rain", "run", "snow", "runner"),
      text: string("runner in snowfall raincoat"),
    },
    "run in snow rain",
    `const root = {};
for (const prefix of roots) {
  let node = root;
  for (const letter of prefix) {
    if (!node[letter]) node[letter] = {};
    node = node[letter];
  }
  node.word = prefix;
}
function shorten(word) {
  let node = root;
  for (const letter of word) {
    node = node[letter];
    if (!node) break;
    if (node.word) return node.word;
  }
  return word;
}
return text.toString().split(" ").map(shorten).join(" ");`,
    `root = {}
for prefix in roots:
    node = root
    for letter in prefix:
        node = node.setdefault(letter, {})
    node["word"] = prefix
def shorten(word):
    node = root
    for letter in word:
        if letter not in node:
            break
        node = node[letter]
        if "word" in node:
            return node["word"]
    return word
return " ".join(shorten(word) for word in text.split())`,
  ),
  exercise(
    "MATH",
    "powx-n",
    "Integer Powers",
    "Raise a nonzero base to an integer exponent using repeated squaring.",
    { base: number(3), exponent: number(5) },
    243,
    `let result = 1;
let remaining = Math.abs(exponent);
while (remaining > 0) {
  if (remaining % 2) result *= base;
  base *= base;
  remaining = Math.floor(remaining / 2);
}
return exponent < 0 ? 1 / result : result;`,
    `result = 1
remaining = abs(int(exponent))
while remaining:
    if remaining % 2:
        result *= base
    base *= base
    remaining //= 2
return 1 / result if exponent < 0 else result`,
  ),
  exercise(
    "MATH",
    "sum-of-absolute-differences-in-a-sorted-array",
    "Sums of Absolute Differences",
    "For each sorted value, add its absolute distance to every other value.",
    { values: array(2, 5, 9) },
    [10, 7, 11],
    `let right = 0, left = 0;
for (const value of values) right += value;
const result = [];
for (let index = 0; index < values.length; index++) {
  const value = values[index];
  right -= value;
  const before = index * value - left;
  const after = right - (values.length - index - 1) * value;
  result.push(before + after);
  left += value;
}
return result;`,
    `right, left = sum(values), 0
result = []
for index, value in enumerate(values):
    right -= value
    before = index * value - left
    after = right - (len(values) - index - 1) * value
    result.append(before + after)
    left += value
return result`,
  ),
];
