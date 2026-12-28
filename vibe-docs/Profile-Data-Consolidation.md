# Profile data consolidation (#204)

## Decision

Use protected tRPC procedures for the profile route. Keep LeetCode GraphQL behind a server-only adapter using the existing generated operations. React Query already lives in the app shell and owns dStruct writes. This approach gives the dashboard and settings one query key, one invalidation policy and no browser dependency on the upstream schema. A GraphQL-first alternative would need a new authenticated dStruct schema and resolvers for local settings and account mutations. The daily route can migrate separately.

## Inventory at the start of the work

| Caller | Operation | What the UI needs |
| --- | --- | --- |
| `ProfilePageContent` → `getProfileInitialData` | Server GraphQL `getUserProfile(username)` | Session-linked account statistics. The existing prefetch uses `no-cache` before extracting Apollo state. An empty extraction can trigger another read on hydration. |
| `ProfilePageView` → `LeetCodeStats` | Apollo `useGetUserProfileQuery` | Counts by difficulty, accepted submissions and profile rank. The session supplies the username. The route ID currently only changes the navigation prompt. |
| `UserSettings` | tRPC `user.getById` | The current viewer's linked username. The current public procedure returns a broader user row than settings needs. |
| `UserSettings` link form | Apollo lazy `globalData`, then `getUserProfile` | Confirm the upstream identity and get its avatar. The current code writes a browser cookie before checking the identity. |
| `UserSettings` | tRPC `leetcode.linkUser`, `leetcode.unlinkUser` | Persist or remove the link, then refresh settings. Awaiting `mutate` does not wait for a successful write. |
| Existing router | tRPC `leetcode.getProfile` | Reads the linked database relation. It does not retrieve upstream statistics. Replace the broad return shape with a selected public projection. |
| Shared header | tRPC `user.setBucketImage` | Profile image synchronization remains independent of the dashboard. |

## Staged delivery

1. **Define the boundary.** Use server session identity for every self-service operation. On a mismatched route, offer a link to the current viewer's profile and skip prefetch. Signed-out visits should return only the sign-in prompt. Test those paths and two distinct owners with synthetic fixtures. Audit other callers before tightening or removing generic user procedures.
2. **Implement a protected read.** Have `profile.me` select the linked username and allowed profile fields, then call a bounded server-only GraphQL adapter once. Return a plain object containing display name, linked status, username, rank and aggregate counts. Distinguish an unlinked account from an unavailable upstream. Keep tokens, provider headers, raw errors and encrypted columns out of the result, logs and query keys.
3. **Hydrate one query.** In the existing profile Suspense boundary create a per-request caller and QueryClient. Prefetch the exact `profile.me` tRPC key, dehydrate only that query into the existing provider, and render the dashboard from the matching hook. Use a short stale time, clear the profile cache when identity changes and never place personalized data in the shared Next.js cache. Count server requests and browser refetches on initial load and client navigation.
4. **Unify writes.** Validate the supplied token against upstream identity and avatar inside the protected link mutation. Remove the intermediate client cookie and lazy queries. Use `mutateAsync`, report errors before showing success, and invalidate `profile.me` once after a successful link or unlink. Refresh the session when linked identity changes. Test invalid credentials, upstream timeouts, retries and account isolation.
5. **Remove the profile Apollo provider.** Switch stats to a narrow data type and remove `getProfileInitialData` once the replacement passes the dashboard and navigation checks. Retain the daily provider. Roll back by restoring the old profile boundary if supported session paths regress. No schema change is required for the switch.

## Bundle impact and verification

The profile path loses one Apollo provider and its normalized cache. A local production-mode esbuild probe of ApolloClient, ApolloProvider, InMemoryCache, createHttpLink, setContext, useQuery and useLazyQuery with React external produced 174,765 minified bytes and 52,326 gzip bytes. This is an estimate of the library footprint. Shared daily chunks, tree shaking and the new hydration payload affect actual savings. Expect little change on marketing routes, which already avoid Apollo.

Compare cold profile navigation and navigation after visiting daily on identical production builds. Record compressed JS bytes, RSC payload size and the number of upstream profile queries. A linked owner should need at most one upstream stats call before interaction. Check that the signed-out shell sends none and that expired sessions cannot see cached account data.
