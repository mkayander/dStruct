# Guest execution beta

Apply these gates separately to each language on the existing app and static runner. Record the deployed pair, checks, failures and decision in #260. The availability API is authoritative for the current host.

## P0 before admission

- #279 owns origin separation, exact parent and worker policies, no ambient credentials or source transmission, pinned files, fresh state and a compatible protocol. Require independent review. Reject unsupported isolation or interrupts before sending source.
- #252 owns bounded guest memory and transfers, interruption, hard termination, deadlines and immediate clean retry after failure. QuickJS has a 32 MiB heap and 512 KiB stack. These exclude browser and compiler overhead. Require the reviewed algorithms-v1 profile on hosted Pyodide. Its guest namespace excludes files and JS interfaces. Runtime overhead remains outside its 128 MiB linear memory. Keep unrestricted Python off.
- #260 owns accurate results and failures with recording off, preservation of drafts and inputs, both Pip checks, and rollback. A missing trace must never prevent a run. Require accurate attribution, explicit truncation and parity before enabling recording. Never infer observations from an expected answer.
- Rehearse rejection on stale versions and expired permissions. To roll back, restore the previous disabled app deployment, remove the relevant production switches for subsequent builds and verify the disabled API, Home and Pip. Allow up to 60 seconds for an existing lease plus a running job. Keep the runner paired with the app.

## P1 during beta

#310 owns physical Android Chrome and iOS Safari, keyboard and touch, cold and prepared starts, sustained sessions and device-specific limits. Emulation is separate evidence. Device coverage, independent holdouts and new-user studies inform support and broader rollout. They do not replace runtime controls. Promote reproducible hangs, lost drafts, incorrect answers or leaks to P0 immediately.

## P2 after release

Use #251 as the index and #219 for the product journey. Track additional visualizations, inspection depth, frame-rate tuning, broader examples and diagnostics there. Reuse shared checks across surfaces. Keep optional graphics off until fallback and playback checks pass. Do not collect submissions for diagnostics.
