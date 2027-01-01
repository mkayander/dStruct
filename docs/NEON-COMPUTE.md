# dStruct database activity

## Observations on 2026-12-28

The provider's December counter showed 110.02 CU-hours on the default branch and zero on development. The active compute range was 0.25 to 2 CU. Default storage was 37.99 MB, history 5.44 MB and network transfer 140.4 MB. The last activity shown was December 25 at 17:19 UTC. The project was paused for exhausting the 100 CU-hour allowance. A verified TLS read reproduced an explicit project quota failure. The dashboard gave January 1, 2027 at 00:00 UTC as the reset.

For December 28 10:00–11:00 UTC, the Vercel production request log returned 92 responses. There were 14 playground and 2 daily successes, 74 other successes, one sitemap 5xx and one tRPC 5xx. These are HTTP results after suspension. A successful response does not imply the editor rendered. Requests around the December 25 suspension were outside the available free log window. The provider required a paid upgrade, which was declined.

There is evidence for branch attribution but no matching pre-suspension request trace, per-minute compute series or verified bot, monitor, prefetch, build or job breakdown. At a constant 0.25 CU the observed consumption would imply 440.08 active hours. At 2 CU it would imply 55.01 hours. Neither extreme is an observation. There is no basis to assign a percentage to crawlers or convert SELECT counts directly to uptime.

## Reproduction and follow-up

Use the [local query measurement recipe](../vibe-docs/Public-Playground-Reads.md). For a UTC hour of provider data use the following pipeline and record the time boundaries and any pagination. Do not retain client IPs, cookies, SQL values, raw URLs or account details.

```sh
vercel logs requests --environment production --since 1h --json --records-only --fields 'timestamp,route,httpStatus,cacheResult' --limit 10000 | python scripts/compute_windows.py
python scripts/test_compute_windows.py
```

The counter only models activity when an input explicitly includes `databaseActivity: true` and an anonymous `endpoint` label. Without these flags the reported seconds mean no attributed observations. Supply ISO timestamps with UTC offsets or milliseconds since epoch. Join function-side database activity with provider compute windows in UTC. Split out cache hits, prefetch, verified bots, interactive requests, previews and non-web activity where available. Merge overlapping five-minute windows per endpoint, intersect with the observed CU level and compare to provider totals. Group totals are independent scenarios and overlap. Include startup time and unaccounted windows in the residual.

1. Prioritize anonymous cache hits and the sitemap. A request that no longer opens a database connection can avoid an entire wake period.
2. Remove duplicate reads on a miss to reduce transfer and latency. Multiple reads inside an already active window have less effect on awake time.
3. Isolate preview deployments and CI. Investigate monitors and background work before changing indexing or probe schedules.

After recovery, capture another comparable UTC interval and a seven-day baseline. Compare p50/p95 load latency, transferred bytes, 5xx, rendered failures, provider egress, storage and connections. Keep signed-in and anonymous activity separate. Supabase has different capacity limits, so compare request and transfer rates rather than converting CU-hours to a Supabase quota.

## Compare a provider interval offline

The request-only pipeline above reports counts and unknown CU-hours. For a comparison, normalize a private copy of events and CU observations to JSON Lines. Use a distinct anonymous endpoint label per branch compute or replica and the same label in both sources. These synthetic rows show one endpoint whose size changes midway through a five-minute window.

```jsonl
{"timestamp":0,"endpoint":"primary","databaseActivity":true,"route":"/playground","httpStatus":200,"cacheResult":"MISS","category":"interactive","prefetch":false}
{"timestamp":60000,"endpoint":"primary","kind":"background","databaseActivity":true}
{"timestamp":0,"end":150000,"kind":"compute","endpoint":"primary","cu":0.25}
{"timestamp":150000,"end":450000,"kind":"compute","endpoint":"primary","cu":1}
```

Pipe the normalized stream to `python scripts/compute_windows.py`. The two overlapping events cover 360 seconds. The provider samples total 337.5 CU-seconds. The intersection accounts for 247.5 CU-seconds, leaving 90 CU-seconds (0.025 CU-hours) outside the model. This overlap cannot establish which event kept the endpoint awake.

- Use half-open, non-overlapping compute intervals per endpoint. Include an explicit zero for confirmed suspension. A gap represents missing evidence. With no samples, the CU fields are null. Compare `sampleCUHours` with the dashboard total for exactly the sampled interval before interpreting `overlappingCUHours` or `residualCUHours`.
- Include activity from five minutes before the first sample to capture existing wake windows. Request totals include every supplied request. Run the request-only report separately for the exact comparison period. `unobservedEndpointSeconds` includes tails outside the sampled time range as well as interior gaps.
- Use `kind: "background"` for observed non-HTTP work. Supply `databaseActivity: true` only with independent evidence or in a separately labeled simulation. Unknown request classifications remain unknown. The optional `category` accepts bot, monitor, interactive, preview or build. `prefetch` is a boolean. Cache buckets are hit, miss, stale and bypass.
- Keep the input and detailed aggregates private. Report coverage gaps, comparisons and unexpected changes without endpoint identifiers, individual timestamps or low-volume user segments. Re-run `python scripts/test_compute_windows.py` with synthetic fixtures before using the report.
