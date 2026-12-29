// Synthetic development workloads only. Independent holdout selection belongs to #260.
const stack = {
  args: ["abbaca"],
  result: "ca",
  write: "[] → [a]",
  line: 5,
  javascript: `function compact(text) {
  const shelf = [];
  for (const token of text) {
    if (shelf.at(-1) === token) shelf.pop();
    else shelf.push(token);
  }
  return shelf.join("");
}`,
  python: `def compact(text):
    shelf = []
    for token in text:
        if shelf and shelf[-1] == token: shelf.pop()
        else: shelf.append(token)
    return "".join(shelf)`,
};

export const workloads = {
  stack,
  scalar: {
    args: [9],
    result: "45",
    javascript:
      "function sum(depth) { if(!depth)return 0; let total=sum(depth-1); total+=depth; return total; }",
    python:
      "def sum(depth):\n    if not depth: return 0\n    total=sum(depth-1)\n    total+=depth\n    return total",
  },
  sort: {
    args: [Array.from({ length: 60 }, (_, index) => 60 - index)],
    result: "1",
    javascript:
      "function order(items) { items.sort((left,right)=>left-right); return items[0] }",
    python: "def order(items):\n    items.sort()\n    return items[0]",
  },
  grid: {
    args: [Array.from({ length: 15 }, () => Array(15).fill(0))],
    result: "1",
    javascript: "function mark(grid) { grid[7][7]=1; return grid[7][7] }",
    python: "def mark(grid):\n    grid[7][7]=1\n    return grid[7][7]",
  },
  graph: {
    args: [
      [
        [0, 1, 7],
        [1, 2, 2],
        [0, 2, 10],
      ],
    ],
    result: "6",
    javascript:
      "function discount(links) { links[0][2]-=1; return links[0][2] }",
    python: "def discount(links):\n    links[0][2]-=1\n    return links[0][2]",
  },
  error: {
    args: [],
    error: true,
    javascript:
      "function fail() { let count=0; count++; throw Error('expected') }",
    python:
      "def fail():\n    count=0\n    count+=1\n    raise ValueError('expected')",
  },
  long: {
    args: [1500],
    result: "1124250",
    javascript:
      "function count(size){ let total=0; for(let index=0;index<size;index++)total+=index; return total }",
    python:
      "def count(size):\n    total=0\n    for index in range(size): total+=index\n    return total",
  },
  stop: {
    args: [],
    cancel: true,
    javascript: "function loop(){ let total=0; while(true) total++ }",
    python: "def loop():\n    total=0\n    while True: total+=1",
  },
};
