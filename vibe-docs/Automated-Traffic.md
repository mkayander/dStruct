# Distinguishing automated traffic

The preview suite identifies browser and API requests with `dStruct-Playwright/1.0`. The readiness poll uses `dStruct-PreviewWait/1.0` and the CLI smoke check uses `dStruct-PreviewSmoke/1.0`. These public labels are hints only. Never grant access, bypass a firewall or exempt requests from limits based on them.

On matched-path preview runs, twelve marketing metadata checks load the document and redirects without downloading scripts, fonts and other assets. The interactive navigation, profile and playground checks still load their assets normally.

## Compare a preview with production

Run this from the linked app directory. Repeat for the production deployment with the same time window.

```sh
vercel logs --deployment DEPLOYMENT_ID --since 20m --json --records-only --fields 'environment,domain' | pnpm exec tsx src/scripts/trafficReport.ts
```

The report groups JSON Lines by environment and declared client type. Standard runtime records lack user agents, so these rows show an unknown client. When an HTTP access log is available, pipe its JSON Lines into the same command with `environment` or `domain` and `userAgent` or `user_agent`. Only counts are printed. Empty input and invalid records yield a nonzero exit.

Compare sample times with preview workflow runs and the daily totals in `vercel billing usage --breakdown daily`. One request can generate several log messages and static CDN hits can generate none. Use the billing meters for quotas. Neither a gap between analytics and request counts nor a regular browser user agent establishes the number of people or bots.

## Hobby usage alerts

From the linked checkout with the Vercel CLI signed in, run the read-only check below. The local Codex schedule runs it daily. It uses the team's rolling 30-day usage for the threshold and shows dStruct's contribution separately. Exit 2 means at least one of the six metered allowances reached 70%. Exit 1 indicates an invalid or unavailable report. No Vercel credentials belong in the repository or CI.

```sh
vercel billing usage --group-by project --json | node scripts/vercel-budget.mjs
```
