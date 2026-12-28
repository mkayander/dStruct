import { expect, test } from "@playwright/test";

import { dismissCookieBannerIfVisible } from "./helpers/dismissCookieBanner";

test.skip(
  process.env.DSTRUCT_LOCAL_RUNNER !== "1",
  "Requires isolated loopback origins",
);

// Reviewed regression cases only. Keep the independent holdout in #260 separate.
type Case = [entry: string, source: string, args: unknown[], result: string];
const cases: Record<"JavaScript" | "Python", Case[]> = {
  JavaScript: [
    [
      "pair",
      "function pair(s) { let i=0, j=s.length-1; while(i<j) { if(s[i++]!==s[j--])return false; } return true; }",
      ["abba"],
      "true",
    ],
    [
      "locate",
      "function locate(a,k) { let l=0,r=a.length; while(l<r){ const mid=(l+r)>>1; if(a[mid]<k)l=mid+1; else r=mid; } return l; }",
      [[1, 4, 4, 8], 4],
      "1",
    ],
    [
      "factorial",
      "function factorial(n){ return n<=1?1:n*factorial(n-1); }",
      [5],
      "120",
    ],
    [
      "windowSum",
      "const windowSum=(xs)=>{ let best=-Infinity; for(let i=1;i<xs.length;i++) best=Math.max(best,xs[i-1]+xs[i]); return best; };",
      [[-4, -3, -1]],
      "-4",
    ],
    [
      "mutate",
      "function mutate(xs){ const alias=xs; alias.push(0); xs[0]++; return alias; }",
      [[5, 1]],
      "[6, 1, 0]",
    ],
    [
      "size",
      "function size(values){ const ids=new Set(values); return ids.size; }",
      [[1, 2, 2]],
      "2",
    ],
    [
      "total",
      "function total(rows){ let n=0; for(const row of rows){ for(const cost of row) n+=cost; } return n; }",
      [
        [
          [1, 2],
          [3, 4],
        ],
      ],
      "10",
    ],
    [
      "pick",
      "function pick(records){ return records.filter(item=>item.open).map(item=>item.id); }",
      [
        [
          { id: 2, open: true },
          { id: 4, open: false },
        ],
      ],
      "[2]",
    ],
    [
      "walk",
      "function walk(key){ class Node { constructor(k){this.key=k;} } const start=new Node(key); start.next=start; return start.next===start; }",
      [8],
      "true",
    ],
    [
      "broken",
      "function broken(xs){ let t=0; for(let i=1;i<xs.length;i++)t+=xs[i]; return t; }",
      [[9, 1, 3]],
      "4",
    ],
  ],
  Python: [
    [
      "Solution.longest",
      "class Solution:\n    def longest(self,words):\n        return max(map(len,words))",
      [["hi", "seven"]],
      "5",
    ],
    [
      "fib",
      "def fib(n):\n    memo={0:0,1:1}\n    def f(i):\n        if i not in memo: memo[i]=f(i-1)+f(i-2)\n        return memo[i]\n    return f(n)",
      [8],
      "21",
    ],
    [
      "edges",
      "def edges(g):\n    return sum(len(row) for row in g.values())",
      [{ A: ["B", "C"], B: ["C"] }],
      "3",
    ],
    [
      "evens",
      "def evens(xs):\n    return [x for x in xs if x%2==0]",
      [[1, 2, 5, 8]],
      "[2, 8]",
    ],
    [
      "reverse",
      "def reverse(xs):\n    i,j=0,len(xs)-1\n    while i<j:\n        xs[i],xs[j]=xs[j],xs[i]\n        i+=1\n        j-=1\n    return xs",
      [[3, 5, 2]],
      "[2, 5, 3]",
    ],
    [
      "words",
      "def words(s):\n    groups={}\n    for w in s.split(): groups[w]=1+groups.get(w,0)\n    return groups['red']",
      ["red red blue"],
      "2",
    ],
    [
      "read",
      "class Box:\n    def __init__(self,v): self.v=v\ndef read(x):\n    box=Box(x)\n    box.next=box\n    return box.next.v",
      [13],
      "13",
    ],
    [
      "count",
      "def count(grid):\n    return sum(sum(row) for row in grid)",
      [
        [
          [0, 1, 0],
          [1, 1, 0],
        ],
      ],
      "3",
    ],
    [
      "push",
      "def push(items):\n    q=items\n    q.append(42)\n    return items",
      [[2]],
      "[2, 42]",
    ],
    ["broken", "def broken(xs):\n    return sum(xs[:-1])", [[3, 4, 7]], "7"],
  ],
};
for (const language of ["JavaScript", "Python"] as const) {
  test(
    language +
      " regression cases keep source and cursor, including intentional bugs",
    async ({ page }) => {
      test.setTimeout(280000);
      await page.goto("http://localhost:3113/sandbox-local");
      await dismissCookieBannerIfVisible(page);
      await page.getByRole("button", { name: language, exact: true }).click();
      const editor = page.getByLabel("Source code");
      const slider = page.getByRole("slider", { name: "Step" });
      for (const [entry, source, args, expected] of cases[language]) {
        await test.step(entry, async () => {
          await editor.fill(source);
          await page.getByLabel("Arguments").fill(JSON.stringify(args));
          await page.getByLabel("Entry point").fill(entry);
          await page.getByRole("button", { name: "Run", exact: true }).click();
          await expect(page.locator("output")).not.toHaveText(/^(Running…)?$/, {
            timeout: 35000,
          });
          await expect
            .soft(page.locator("output"), entry)
            .toHaveText("Result · " + expected);
          await expect(editor).toHaveValue(source);
          await expect(slider).toBeEnabled();
          await slider.press("Home");
          const start = await page
            .getByRole("region", { name: "Replay" })
            .locator("pre")
            .first()
            .innerText();
          await slider.press("End");
          await slider.press("Home");
          await expect(slider).toHaveValue("0");
          await expect(
            page.getByRole("region", { name: "Replay" }).locator("pre").first(),
          ).toHaveText(start);
          await expect(
            page.locator('iframe[title="Isolated execution"]'),
          ).toHaveCount(0);
        });
      }
    },
  );
}
