import { expect, test } from "@playwright/test";

import { dismissCookieBannerIfVisible } from "./helpers/dismissCookieBanner";

test.skip(process.env.DSTRUCT_LOCAL_RUNNER !== "1", "Two local origins only");

// Public development cases, separate from the historical catalog and the
// independent holdout. Small complete previews let us compare all arguments.
type Sample = {
  entry: string;
  JavaScript: string;
  Python: string;
  input: unknown[] | Record<string, unknown>;
  result: string;
  after: string;
  pythonAfter?: string;
};

const prefix: Sample = {
  entry: "prefix",
  JavaScript:
    "function prefix(nums){ for(let pos=1;pos<nums.length;pos++) nums[pos]+=nums[pos-1]; return nums.at(-1) }",
  Python:
    "def prefix(nums):\n    for pos in range(1,len(nums)):\n        nums[pos]+=nums[pos-1]\n    return nums[-1]",
  input: [[2, -1, 4]],
  result: "5",
  after: "[[2, 1, 5]]",
};

const samples: Sample[] = [
  prefix,
  {
    entry: "outgoing",
    JavaScript:
      "function outgoing(edges){ const graph=[[],[],[]]; for(const [src,dest] of edges) graph[src].push(dest); return graph.map(row=>row.length) }",
    Python:
      "def outgoing(edges):\n    graph=[[],[],[]]\n    for src,dest in edges: graph[src].append(dest)\n    return [len(row) for row in graph]",
    input: [
      [
        [0, 1],
        [0, 2],
        [1, 2],
      ],
    ],
    result: "[2, 1, 0]",
    after: "[[[0, 1], [0, 2], [1, 2]]]",
  },
  {
    entry: "gcd",
    JavaScript:
      "function gcd(left,right){ if(!right)return left; return gcd(right,left%right) }",
    Python:
      "def gcd(left,right):\n    if not right: return left\n    return gcd(right,left%right)",
    input: [84, 30],
    result: "6",
    after: "[84, 30]",
  },
  {
    entry: "diagonal",
    JavaScript:
      "function diagonal(size){ const grid=Array.from({length:size},()=>Array(size).fill(0)); for(let row=0;row<size;row++) grid[row][row]=1; return grid }",
    Python:
      "def diagonal(size):\n    grid=[[0]*size for row in range(size)]\n    for row in range(size): grid[row][row]=1\n    return grid",
    input: [3],
    result: "[[1, 0, 0], [0, 1, 0], [0, 0, 1]]",
    after: "[3]",
  },
  {
    entry: "rotate",
    JavaScript:
      "const rotate = items => { const alias=items; alias.push(alias.shift()); return items[0] }",
    Python:
      "def rotate(items):\n    alias=items\n    alias.append(alias.pop(0))\n    return items[0]",
    input: [[3, 5, 8]],
    result: "5",
    after: "[[5, 8, 3]]",
  },
  {
    entry: "Solution.scale",
    JavaScript:
      "class Solution { scale(items,factor=2){ for(let pos=0;pos<items.length;pos++)items[pos]*=factor; return items } }",
    Python:
      "class Solution:\n    def scale(self,items,*,factor=2):\n        for pos in range(len(items)): items[pos]*=factor\n        return items",
    input: { factor: 3, items: [4, -2] },
    result: "[12, -6]",
    after: "[[12, -6], 3]",
    pythonAfter: "{factor = 3, items = [12, -6]}",
  },
  {
    entry: "frequency",
    JavaScript:
      "function frequency(word){ const counts=new Map(); for(const ch of word) counts.set(ch,(counts.get(ch)||0)+1); return counts.get('a') }",
    Python:
      "def frequency(word):\n    counts={}\n    for ch in word: counts[ch]=counts.get(ch,0)+1\n    return counts['a']",
    input: ["papaya"],
    result: "3",
    after: "[papaya]",
  },
  {
    entry: "recover",
    JavaScript:
      "function recover(items){ try { items.pop(); throw Error('retry') } catch {items.push(9)} return items.length }",
    Python:
      "def recover(items):\n    try:\n        items.pop()\n        raise ValueError('retry')\n    except ValueError: items.append(9)\n    return len(items)",
    input: [[1, 8, 4]],
    result: "3",
    after: "[[1, 8, 9]]",
  },
  {
    entry: "capture",
    JavaScript:
      "function capture(size){ const reads=[]; for(let index=0;index<size;index++) reads.push(()=>index); return reads.map(read=>read()) }",
    Python:
      "def capture(size):\n    reads=[]\n    for index in range(size): reads.append(lambda index=index: index)\n    return [read() for read in reads]",
    input: [3],
    result: "[0, 1, 2]",
    after: "[3]",
  },
  // Edit an earlier solution to skip a write. Preserve the resulting bug.
  {
    ...prefix,
    JavaScript: prefix.JavaScript.replace("pos=1", "pos=2"),
    Python: prefix.Python.replace("range(1", "range(2"),
    result: "3",
    after: "[[2, -1, 3]]",
  },
];

for (const language of ["JavaScript", "Python"] as const) {
  test(
    language +
      " Playground preserves results and side effects with recording on and off",
    async ({ page }) => {
      test.setTimeout(300_000);
      const button = (name: string) =>
        page.getByRole("button", { name, exact: true });
      await page.goto("http://localhost:3113/playground?view=sandbox", {
        waitUntil: "domcontentloaded",
      });
      await expect(
        page.getByRole("heading", { name: "Trace your code" }),
      ).toBeVisible();
      await dismissCookieBannerIfVisible(page);
      await button(language).click();
      await button("Plain text").click();
      await page
        .getByText("Inputs, limits and runtime", { exact: true })
        .click();
      const editor = page.getByLabel("Source code", { exact: true });
      const input = page.getByLabel(/Arguments · JSON/);
      const output = page.locator("output");
      const slider = page.getByRole("slider", { name: "Step" });
      const frame = page.locator('iframe[title="Isolated execution"]');
      for (const [index, sample] of samples.entries()) {
        await test.step(index + 1 + " · " + sample.entry, async () => {
          await editor.fill(sample[language]);
          await input.fill(JSON.stringify(sample.input));
          await expect(
            page.getByLabel("Entry point", { exact: true }),
          ).toHaveValue(sample.entry);
          await expect(input).toHaveAttribute("aria-invalid", "false");
          await expect(frame).toHaveCount(
            language === "Python" && index === 0 ? 1 : 0,
          );
          const after =
            language === "Python"
              ? (sample.pythonAfter ?? sample.after)
              : sample.after;
          for (const recording of [false, true]) {
            const toggle = button("Record steps");
            await toggle.click();
            await expect(toggle).toHaveAttribute(
              "aria-pressed",
              String(recording),
            );
            await expect(output).toBeEmpty();
            await button("Run").click();
            await expect(output).toHaveText("Result · " + sample.result, {
              timeout: 35000,
            });
            await page
              .getByText("Arguments after execution", { exact: true })
              .click();
            await expect(page.locator("details code")).toHaveText(after);
            await expect(editor).toHaveValue(sample[language]);
            await expect(input).toHaveValue(JSON.stringify(sample.input));
            await expect(frame).toHaveCount(0);
            if (recording) await expect(slider).toBeEnabled();
            else await expect(slider).toBeDisabled();
          }
        });
      }
    },
  );
}
