# thanos-disintegrate

Browser-only DOM disintegration with a framework-independent entry point.

```ts
import { runThanosDisintegrate } from "thanos-disintegrate";

await runThanosDisintegrate(element, {
  maskMode: "chunks",
  maskStrategy: "sand",
});
element.remove();
```

Attach the target before starting and keep it mounted until the promise settles.
Reduced-motion users skip the animation. The caller handles dismissal even on
failure. Use `radial` for a continuous wave or `chunks` for a grid dissolve.
The grid worker falls back to cooperative work on the main thread.

The fast capture uses SVG foreignObject. Quality capture uses the optional
`@zumer/snapdom` 2.x peer. If capture is unavailable the effect can approximate
particles from the element. Bundle with ESM worker URL support.

React 18+ users can import `useThanosDisintegrate` from
`thanos-disintegrate/react`. Attach `targetRef` to a div, call
`invalidateCapture()` after changing its contents and await `disintegrate()`
before unmount. React is optional for the core entry.

Catch `ThanosDisintegrateError` and inspect `code`. The possible codes are
`no_target` (missing ref), `zero_size_surface` (empty bounds),
`canvas_unavailable` (no drawing context), and `no_particles` (empty sample).

Run `pnpm test` and `pnpm build` here. The workspace uses the TypeScript
sources. The build emits ESM, a worker and declarations into `dist`.
