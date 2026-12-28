# Visualization inputs and playback

The editor already had a rename popover, graph JSON input, and a node drag mode. The changes here keep the stored argument IDs and case format compatible. The viewer can now render annotations from a running solution, and a case can retain the positions of multiple graphs.

## Using the controls

- **Argument labels (#47)**. Open the rename control next to an input. An explicit label takes precedence over the solution parameter. Clearing the label restores the inferred name or argument number. Labels do not change argument order or execution IDs.
- **Graph input (#22)**. Paste a JSON edge list or select **Edit graph edges** to add and remove rows. Each row has numeric endpoints and an optional numeric weight. For example, `[[0,1],[1,2,0]]` includes vertex zero and a zero-weight edge. The editor leaves malformed JSON untouched until corrected. One visual edge is shown per ordered pair.
- **Graph layout (#33)**. Select **Edit positions**, drag a node, then select **Save positions**. Pointer capture keeps a drag active when the cursor moves beyond the viewer. Screen deltas are divided by the current zoom. The viewer separates disconnected components and preserves saved coordinates, including the origin. **Reset layout** recomputes positions.
- **Diagnostics (#40)**. Monaco errors trigger a red border. Warnings alone leave it clear. Editing clears the runtime marker from the previous run without removing language diagnostics.
- **Console (#58)**. **Show elapsed time** displays each log relative to the execution start in milliseconds. **Follow playback** shows only entries reached by the current frame. The controls work independently. JavaScript console logs and Python print calls use the clock of their own worker. Python CLI callers retain the combined output format by default.
- **Object display (#73)**. Object arguments use JSON input and a braced property list with quoted keys. Maps retain their arrow notation. JavaScript tracks top-level property reads, assignments and deletions. Nested plain JSON is displayed as a value. The runtime keeps tracking metadata separate from user properties such as `name` and `meta`.

## Programmatic labels (#20)

In JavaScript, call `root.setInfo({ depth: 0 })` on a binary tree or linked-list node, or `edges.setInfo(0, { distance: 4 })` on a graph argument. Python tracked tree and list nodes support `root.setInfo({"depth": 0})`. Pass an empty object to clear a label. Each frame replaces the current fields. Stepping backward restores the previous fields.

## State and execution

Only editable cases use the existing server autosave. The graph save action updates all graph arguments in Redux in the same event, so the case editor submits their positions together. For a read-only project, edits are local to the loaded case and may be discarded on reload. Saving a local layout does not grant write access.

Binary tree parsing (#49) runs in a batch worker per case revision. It uses a queue with a moving head to generate nodes and edges. A new edit, navigation or unmount cancels the previous batch. Structure execution waits for the current batch, including empty trees. If the browser rejects a worker, the same parser runs synchronously. A worker adds startup and structured-clone overhead, but keeps large tree parsing off the rendering thread.

## Verification

Run the focused checks with `pnpm exec vitest run src/features/treeViewer src/features/argsEditor src/features/output src/features/codeRunner/ui src/entities/argument src/features/codeRunner/hooks/__tests__/useCodeExecution.test.ts src/features/codeRunner/lib/workers/codeExec.worker.spec.ts` and `pnpm test:python`.

For a browser check, open Invert Binary Tree, run the example, introduce a syntax error, then replace the code with the following and run it again.

```js
return function inspect(root) {
  root.setInfo({ depth: 0 });
  console.log("ready");
  return root.val;
};
```

Check the border clears, the root shows its label and elapsed time can be toggled. On Find the City With the Smallest Number of Neighbors at a Threshold Distance, drag vertex zero, save positions, and add an edge in the row editor. The saved vertex should stay in place when the graph is redrawn.
