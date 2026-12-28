# Public playground reads and outage behavior

## Data flow

The route and metadata share the public catalog. A request-scoped React cache keeps one session, one tRPC caller and one lookup for each caller and slug through canonicalization and rendering. Redirects still honor localized base paths, saved case and solution segments, mobile view parameters and missing slugs. The client redirect and loading effects run inside the hydration boundary. The server timestamp and exact tRPC keys seed the list, project and selected child records before the split panels mount. A viewer change discards the old query client and UI state. Initial props for another viewer are ignored.

- Anonymous list, search, sort, filter, pagination, sitemap and SEO read one Next.js `use cache: remote` index per build. Prisma selects only public projects and the author display fields already present in the UI. Anonymous browsing uses the index in memory. Private and personalized reads use uncached session checks and Prisma filters.
- Detail cache keys include project ID and slug. The query requires a still-public matching parent and projects explicit child fields. It checks each child’s project ID. The project endpoint exposes only child summaries. Full code and arguments are returned by their respective endpoints. Date fields remain ISO strings.
- The index and detail entries use `playground-public-projects-brief`. Details also use `playground-project-seo:<slug>`. Successful public creation, edit, rename, visibility changes, deletion and bulk deletion expire the index and details immediately via `revalidateTag(tag, { expire: 0 })`. Child creation, update, reordering and deletion follow the same policy. Renames expire both names.
- Next handles cache misses. React memoization coalesces identical reads within one render. Different server instances may each issue a cold query. Server refresh is at 300 seconds with a hard expiry at 301. Cache misses require no separate database-dependent authorization query. Changes made outside tRPC require a fresh deployment or invalidation. Verify propagation across deployment instances before relying on distributed invalidation. Already downloaded data cannot be recalled.
- `/sitemap.xml` builds XML at request time from the same index, with short public URLs aligned with canonical metadata. Static pages omit synthetic modification dates. Dynamic entries use stored timestamps. Invalid and duplicate slugs are filtered. `public/robots.txt` permits these pages and disallows API paths.

## Outages

The two cache scopes use the [Vercel runtime cache](https://vercel.com/docs/runtime-cache) to share tag invalidation between instances. A single local Next server uses its built-in memory handler. A multi-instance self-hosted deployment must provide a shared cache handler. A cache timeout or quota error retries the live public query. Access denials propagate. Cache failures never trigger a lookup of a stale copy.

Connection and quota failures select a versioned, schema-checked set of two independently authored exercises. Both have explicit offline publication approval and synthetic IDs. No database dump or account record enters this snapshot. No missing row, permission failure or schema error triggers substitution. The offline sitemap lists static pages only. A missing or malformed snapshot yields no fallback records.

The example notice explains that edits remain in the tab. Offline IDs cannot activate saves. Running code still uses browser workers. The server retries after four seconds and expires the outage result after five. Keep any local edits before reloading a recovered problem. No changes are queued for replay. Signed-in data and saves require the live database.

## Reproducing the checks

Use a disposable local PostgreSQL database with `pg_stat_statements` loaded, the Prisma schema and the public seed. Set `DATABASE_URL` and `DIRECT_DATABASE_URL` only for this fixture. Build with `pnpm exec next build`, start with `pnpm start` and set `PLAYWRIGHT_BASE_URL` to the loopback origin. Keep unrelated traffic off this database during measurement.

1. Run `pnpm exec tsx src/scripts/measurePlaygroundReads.ts --assert-warm`. The script reads aggregate SELECT counters for the application tables before and after each request. It checks XML and rendered editor visibility. No counter reset or SQL values are needed.
2. On a disposable loopback database named `dstruct_dev`, `dstruct_test` or `dstruct_public_reads`, set `PLAYGROUND_CACHE_FIXTURE=true` and run `pnpm exec playwright test e2e/playground-cache.spec.ts`. Synthetic session fixtures exercise private, owner and non-owner reads, publication, child edits, renaming, revocation and sitemap changes. The test removes its own records.
3. Start a fresh production server with both PostgreSQL URLs pointing at an unused loopback port, change `PLAYWRIGHT_BASE_URL` to its origin, set `PLAYGROUND_OUTAGE=true`, and run `pnpm exec playwright test e2e/playground-outage.spec.ts`. The test exercises list, sitemap, English short and canonical paths, a German deep link and a JavaScript run with output `[1, 2]`.
4. To exercise recovery, route the app through a stopped local database proxy. Check the two sample IDs, restore the proxy, wait over five seconds and fetch the list and canonical URL again. Confirm the live count and absence of sample IDs. Run the authenticated edit fixture against the restored app.

## Local production build results

The prior #211 baseline was 13 SELECTs per canonical server request and 43 for a Chromium visit including the first six seconds after DOMContentLoaded. A dedicated 400-project local database produced the following results. HTTP timings include reading the response body and report decoded bytes. Browser timing ends at DOMContentLoaded and sums Resource Timing transfer sizes including the subsequent six seconds.

| Request                            | SELECTs |      ms |       bytes |
| ---------------------------------- | ------: | ------: | ----------: |
| Canonical cold                     |       5 |    1324 |      214496 |
| Canonical warm, two requests       |  0 each | 65 / 49 | 212234 each |
| Short URL                          |       0 |      45 |      108405 |
| Saved last visit                   |       0 |      46 |      111661 |
| Unknown slug                       |       3 |      66 |      109822 |
| German canonical                   |       0 |      60 |      207188 |
| List warm                          |       0 |      26 |       88158 |
| Sitemap warm, two requests         |  0 each |   7 / 7 |  73933 each |
| Chromium warm, including hydration |       0 |     303 |     2730815 |

The unknown slug selected a different, cold fallback project and fetched its parent and both child collections. The initial canonical request populated the shared catalog, so the first sitemap request also performed zero SELECTs. Concurrent tests on a shared fixture made aggregate browser counts unreliable, so the table uses the dedicated fixture only. These measurements do not identify production traffic sources.

The local proxy recovery check returned two bundled records during the outage. Seven seconds after reconnection it returned 399 public records out of 400, and the canonical render no longer referenced any offline ID. A separate local PostgreSQL error fixture returned the reported project quota error on connection. The app returned the two samples and rendered the outage notice.
