# Featured exercise verification

The gallery now opens versioned first-party cases. Editing a user project or publishing a replacement under the same public name cannot change the approved source. The direct links in this review always select `solution-1`. The unversioned connected catalog remains outside the approval.

## Publication decision

The local production build at `d5f9cdce` ran all 44 linked cases in Chromium with the JavaScript worker and browser Pyodide. **84 matches and four deliberate debugging mismatches**, with both ends of replay reachable in all 88 runs. No unavailable language variants among these published targets. The two debugging cases intentionally retain the skipped root swap. Their correct results are the first two practice inversion answers.

Use [the fixture ledger](promotion-fixtures.json) for the exact expected values and revisions. Each row keys a source edition and case by slug, pins the ordered inputs and gives separate JavaScript and Python source revisions. Revisions are the first 16 hexadecimal characters of SHA-256 over LF-normalized source or the JSON list of argument input strings in order. The ledger contains first-party fixtures only. Each language compared its normalized actual output to the same fixed answer. The debugging rows pin the deliberately incorrect output as a teaching fixture.

### Original six tasks

The table distinguishes the checked-in public **sample** from the **connected** catalog. The sample is revision `672c7c38`, case 1. Its solution 1 was inspected before local execution using the parsed tracked worker and native Python harness. The malformed graph was rejected before execution. No public sample program is automatically executed by CI. The live catalog was unavailable for this review, leaving 12 live language variants unverified. Neither sample failures nor fallback successes establish a live outcome.

| Public slug | Independent answer | Sample JS actual | Sample Python actual | Connected JS / Python | Reviewed replacement |
| --- | --- | --- | --- | --- | --- |
| invert-binary-tree | [1,3,2,7,6,5,4] | Pass, same | Pass, same | unavailable / unavailable | practice-v1-invert-binary-tree |
| find-if-path-exists-in-graph | Invalid input, vertices 4 and 5 exceed 0…3 | Fail, rejected | Fail, rejected | unavailable / unavailable | practice-v1-find-if-path-exists-in-graph |
| shortest-path-in-binary-matrix | 2 cells | Pass, 2 | Fail, adds a row to an integer | unavailable / unavailable | practice-v1-shortest-path-in-binary-matrix |
| replace-words | the cat was rat by the bat | Pass, same | Fail, returns the dictionary | unavailable / unavailable | studio-prefix-v1 |
| two-sum | [0,1] in either order | Pass, [0,1] | Fail, counts occurrences and returns 0 | unavailable / unavailable | practice-v1-two-sum |
| reverse-linked-list | [3,2,1] | Pass, same | Fail, returns the middle suffix [2,3] | unavailable / unavailable | practice-v1-reverse-linked-list |

The Trie gallery card maps to Replace Words. Sample Python failures came from unrelated solution templates. Preserve the connected records until their actual inputs, code and publication permissions are reviewed. Keep failed or unavailable variants out of the featured manifest.

### Outage fallback

The following first-party offline cases use their own inputs at `d5f9cdce`. Case 1 passed in the tracked JS worker and native Python harness wherever listed. This table makes no browser trace claim.

| Offline source and slug | Expected and actual | JS | Python |
| --- | --- | --- | --- |
| v1 invert-binary-tree | [8,10,4,13,9,6,1] | Pass | Pass |
| v1 two-sum | [1,2] for [4,3,6,8], target 9 | Pass | Pass |
| v2 find-if-path-exists-in-graph | true | Pass | Pass |
| v2 replace-words | run in snow rain | Pass | Pass |
| shortest-path-in-binary-matrix | Use the reviewed practice replacement above | unavailable | unavailable |
| reverse-linked-list | Use the reviewed practice replacement above | unavailable | unavailable |
| v2 get-middle-node-in-linked-list | 7, second middle of six | Pass | Pass |
| v2 array-bubble-sort | [1,2,3,7,9] | Pass | Pass |

### Featured browser results

Each language cell gives the observed final replay index. Every listed run returned to index 0. Outputs are normalized for Python booleans, string quotes, tree prefixes and linked-list delimiters. The exact ordered results of both languages matched the ledger in each row. This is a replay navigation check. It cannot certify every runtime source line. The separate recording checks below validate source mapping independently.

| Edition | Case | Expected and actual | JS end | Python end |
| --- | --- | --- | ---: | ---: |
| studio-quick-sort-v1 | case-1 | 1…60 ascending | 906 | 990 |
| studio-invert-tree-v1 | case-1 | [1,3,2,7,6,5,4,15,14,13,12,11,10,9,8] | 15 | 7 |
| studio-maze-bfs-v1 | case-1 | 29-cell path | 1893 | 1095 |
| studio-bubble-sort-v1 | case-1 | 1…60 ascending | 6041 | 6977 |
| studio-insertion-sort-v1 | case-1 | 1…60 ascending | 5170 | 5237 |
| studio-selection-sort-v1 | case-1 | 1…60 ascending | 3763 | 3825 |
| studio-maze-dfs-v1 | case-1 | 65-cell path | 1638 | 1085 |
| studio-graph-bfs-v1 | case-1 | "S → B → T" | 764 | 196 |
| studio-graph-dfs-v1 | case-1 | "S → A → C → D → T" | 474 | 134 |
| studio-graph-cost-v1 | case-1 | "6 · S → B → C → T" | 420 | 111 |
| studio-graph-toll-v1 | case-1 | "4 · S → A → T" | 327 | 91 |
| practice-v1-invert-binary-tree | case-1 | [1,3,2,7,6,5,4] | 6 | 3 |
| practice-v1-invert-binary-tree | case-2 | [1,null,2,null,3] | 3 | 2 |
| practice-v1-invert-binary-tree | case-3 | [4,4,4] | 2 | 1 |
| practice-v1-two-sum | case-1 | [0,1] | 8 | 9 |
| practice-v1-two-sum | case-2 | [0,1] | 8 | 9 |
| practice-v1-two-sum | case-3 | [0,3] | 12 | 13 |
| practice-v1-same-tree | case-1 | true | 6 | 6 |
| practice-v1-same-tree | case-2 | false | 2 | 2 |
| practice-v1-same-tree | case-3 | false | 4 | 4 |
| practice-v1-leaf-similar-trees | case-1 | true | 14 | 6 |
| practice-v1-leaf-similar-trees | case-2 | false | 12 | 6 |
| practice-v1-leaf-similar-trees | case-3 | true | 8 | 4 |
| practice-v1-subtree-of-another-tree | case-1 | true | 8 | 8 |
| practice-v1-subtree-of-another-tree | case-2 | false | 16 | 16 |
| practice-v1-subtree-of-another-tree | case-3 | true | 4 | 4 |
| practice-v1-reverse-linked-list | case-1 | [3,2,1] | 3 | 3 |
| practice-v1-reverse-linked-list | case-2 | [8] | 1 | 1 |
| practice-v1-reverse-linked-list | case-3 | [2,4,4] | 3 | 3 |
| practice-v1-reverse-linked-list-ii | case-1 | [1,4,3,2,5] | 5 | 5 |
| practice-v1-reverse-linked-list-ii | case-2 | [8] | 2 | 2 |
| practice-v1-reverse-linked-list-ii | case-3 | [7,9,5] | 3 | 3 |
| practice-v1-binary-tree-level-order-traversal | case-1 | [[3],[9,20],[15,7]] | 36 | 27 |
| practice-v1-binary-tree-level-order-traversal | case-2 | [[1]] | 10 | 9 |
| practice-v1-binary-tree-level-order-traversal | case-3 | [[5],[5],[4]] | 26 | 21 |
| practice-v1-find-if-path-exists-in-graph | case-1 | true | 46 | 46 |
| practice-v1-find-if-path-exists-in-graph | case-2 | false | 30 | 32 |
| practice-v1-find-if-path-exists-in-graph | case-3 | true | 16 | 18 |
| practice-v1-shortest-path-in-binary-matrix | case-1 | 2 | 34 | 24 |
| practice-v1-shortest-path-in-binary-matrix | case-2 | -1 | 2 | 10 |
| practice-v1-shortest-path-in-binary-matrix | case-3 | 1 | 16 | 10 |
| studio-prefix-v1 | case-1 | "run in snow rain" | 4 | 58 |
| studio-skip-root-v1 | case-1 | [1,2,3,5,4,7,6] | 5 | 5 |
| studio-skip-root-v1 | case-2 | [1,2,null,null,3] | 3 | 3 |

## Independent checks

- The quicksort recording uses seed 43 and a middle-index pivot with inward scans. The four sort recordings use the same permutation of 1…60. Their common result is ascending 1…60. The offline five-element Bubble Sort row is a separate exercise.
- Mirroring the 15-node tree reverses each level. The starter and sparse practice rows have different inputs. Check both child IDs and their previous values on rewind.
- The 15×15 four-way BFS returns 29 cell IDs including both endpoints. Its 28 moves attain the Manhattan lower bound. Four-way DFS returns a valid route without a shortest-distance claim. Both use zero-based row-major IDs. Four-way BFS returns [] for a blocked start or the diagonal-only grid [[0,1],[1,0]]. The eight-way practice task instead returns 2 cells for the diagonal, −1 for a blocked start and 1 for a single open cell.
- The graph fixtures give BFS two edges via B, DFS four edges via A, C and D, and weighted costs 2+2+2 or 1+3 as the toll changes. The undirected practice fixtures check reachable, disconnected and identical endpoints. Replace Words selects run before runner and preserves in.

## Reproduce

Use Node 24, Python on PATH and an isolated local production build with no user data. Set `PLAYWRIGHT_BASE_URL` to that server. The browser test serves the installed Pyodide distribution locally while keeping the real interpreter and worker.

```sh
pnpm exec vitest run src/server/playground/__tests__/promotion.test.ts src/server/playground/__tests__/offlineExamples.test.tsx src/features/homePage/lib/landingPlaygroundDemos.spec.ts src/features/codeRunner/lib/checkResult.test.ts src/features/studio/source.test.ts src/features/studio/variants.test.ts
pnpm test:python
PLAYWRIGHT_PROMOTION_MATRIX=true pnpm exec playwright test e2e/promotion.spec.ts --project=chromium --workers=2
```

`source.test.ts` checks source mappings for recorded Python operations and both graph languages. `variants.test.ts` checks sorting and maze playback. The browser test runs the editable implementation, checks the language, result and replay boundaries. The native harness covers all approved fallback programs and checks additional blocked maze fixtures. The pre-publication test fails on source or input drift. Withhold the changed edition until the independent answer and browser run have been reviewed. Do not refresh the ledger merely to make a failure pass.
