# Public playground reads and outage behavior

## Data flow

The route and metadata share the public catalog. A request-scoped React cache keeps one session, one tRPC caller and one lookup for each caller and slug through canonicalization and rendering. Redirects still honor localized base paths, saved case and solution segments, mobile view parameters and missing slugs. The client redirect and loading effects run inside the hydration boundary. The server timestamp and exact tRPC keys seed the list, project and selected child records before the split panels mount. A viewer change discards the old query client and UI state. Initial props for another viewer are ignored.

- The list, search, filters, sitemap and SEO share a Next.js `use cache: remote` index. Prisma selects only public projects and the author display fields shown in the UI. The server calculates the new-project badge at read time.
- Signed-in lists query the viewer's own rows and merge them with the public index before sorting, filtering and pagination. Live rows supersede cached copies by owner, ID and slug. “Only mine” skips the index. Session checks and personal data stay outside shared caches. Owners and admins use authorized live detail queries. Other readers share public details.
- Detail cache keys include project ID and slug. The query requires a still-public matching parent and projects explicit child fields. It checks each child’s project ID. The project endpoint exposes only child summaries. Full code and arguments are returned by their respective endpoints. Date fields remain ISO strings.
- The index uses `playground-public-projects-brief`. Each detail entry uses `playground-public-details:<projectId>`, which covers every slug for that ID. A successful public project change expires the index and the affected details via `revalidateTag(tag, { expire: 0 })`. Bulk deletion reads published IDs and deletes from the same database snapshot. Public case and solution changes expire only the parent detail tag. Author image changes expire only the index.
- Live cache entries have a 24-hour hard expiry, with refresh eligible one second earlier. Next may evict them sooner. React memoization coalesces identical reads within one render. Different server instances may each issue a cold query. For direct database imports or visibility changes outside tRPC, invalidate the index and affected project tags or deploy a fresh build before serving traffic. Verify propagation across deployment instances. Already downloaded data cannot be recalled.
- `/sitemap.xml` builds XML at request time from the same index, with short public URLs aligned with canonical metadata. Static pages omit synthetic modification dates. Dynamic entries use stored timestamps. Invalid and duplicate slugs are filtered. `public/robots.txt` permits these pages and disallows API paths.

## Outages

The two cache scopes use the [Vercel runtime cache](https://vercel.com/docs/runtime-cache) to share tag invalidation between instances. A single local Next server uses its built-in memory handler. A multi-instance self-hosted deployment must provide a shared cache handler. A cache timeout or quota error retries the live public query. Access denials propagate. Cache failures never trigger a lookup of a stale copy.

Connection and quota failures can serve 50 independently authored exercises across 16 categories. Two retain their original v1 IDs and 48 use v2 IDs. Each edition must match its approved content and pass schema validation. No database dump or account record enters the snapshot. The remote cache stores a short-lived outage marker. A missing row, permission failure or schema error never triggers substitution. The offline sitemap lists static pages only. A missing or malformed edition yields no records from that edition.

The example notice explains that edits remain in the tab. Offline IDs cannot activate saves. Running code still uses browser workers. The server retries after four seconds and expires the outage result after five. Keep any local edits before reloading a recovered problem. No changes are queued for replay. Signed-in data and saves require the live database.

## Reproducing the checks

Use a disposable local PostgreSQL database with `pg_stat_statements` loaded, the Prisma schema and the public seed. Set `DATABASE_URL` and `DIRECT_DATABASE_URL` only for this fixture. Build with `pnpm exec next build`, start with `pnpm start` and set `PLAYWRIGHT_BASE_URL` to the loopback origin. Keep unrelated traffic off this database during measurement.

1. Run `pnpm exec tsx src/scripts/measurePlaygroundReads.ts --assert-warm`. The script reads aggregate SELECT counters for the application tables before and after each request. It checks XML and rendered editor visibility. No counter reset or SQL values are needed.
2. On a disposable loopback database named `dstruct_dev`, `dstruct_test` or `dstruct_public_reads`, set `PLAYGROUND_CACHE_FIXTURE=true` and run `pnpm exec playwright test e2e/playground-cache.spec.ts`. Synthetic session fixtures exercise private, owner and non-owner reads, publication, child edits, renaming, revocation and sitemap changes. The test removes its own records.
3. Start a fresh production server with both PostgreSQL URLs pointing at an unused loopback port, change `PLAYWRIGHT_BASE_URL` to its origin, set `PLAYGROUND_OUTAGE=true`, and run `pnpm exec playwright test e2e/playground-outage.spec.ts`. The test exercises list, sitemap, English short and canonical paths, a German deep link and a JavaScript run with output `[1, 2]`.
4. To exercise recovery, route the app through a stopped local database proxy. Check all 50 sample IDs, restore the proxy, wait over five seconds and fetch the list and canonical URL again. Confirm the live count and absence of sample IDs. Run the authenticated edit fixture against the restored app.

## Local production build results

The prior #211 baseline was 13 SELECTs per canonical server request and 43 for a Chromium visit including the first six seconds after DOMContentLoaded. A dedicated 400-project local database produced the following results. HTTP timings include reading the response body and report decoded bytes. Browser timing ends at DOMContentLoaded and sums Resource Timing transfer sizes including the subsequent six seconds.

| Request                            | SELECTs |      ms |       bytes |
| ---------------------------------- | ------: | ------: | ----------: |
| Canonical cold                     |       5 |    1347 |      214496 |
| Canonical warm, two requests       |  0 each | 75 / 70 | 212234 each |
| Short URL                          |       0 |      57 |      108405 |
| Saved last visit                   |       0 |      69 |      111661 |
| Unknown slug                       |       3 |      56 |      109822 |
| German canonical                   |       0 |      75 |      207188 |
| List warm                          |       0 |      12 |       88158 |
| Sitemap warm, two requests         |  0 each |   8 / 7 |  73933 each |
| Chromium warm, including hydration |       0 |     285 |     2730914 |

The unknown slug selected a different, cold fallback project and fetched its parent and both child collections. The initial canonical request populated the shared catalog, so the first sitemap request also performed zero SELECTs. Concurrent tests on a shared fixture made aggregate browser counts unreliable, so the table uses the dedicated fixture only. These measurements do not identify production traffic sources.

With the public exercise warm and one private project on a synthetic account, both a signed-in brief list request and a signed-in Two Sum page request issued one playground SELECT each, returning one personal row. The subsequent anonymous page request issued zero playground SELECTs. These signed-in measurements exclude authentication queries.

The disconnected local proxy returned 50 bundled exercises. Seven seconds after reconnection, the same server returned all 399 public projects, with no sample IDs in the list or Two Sum page.
