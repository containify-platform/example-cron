# Example: cron jobs

[![Deploy on Containify](https://containify.cloud/deploy-button.svg)](https://containify.cloud/templates/example-cron)

An uptime checker built on a [cron job](https://containify.cloud/docs/apps/jobs): every 5 minutes a job starts, checks a few URLs, saves the results to Postgres and exits, and a small dashboard shows them. A [Containify](https://containify.cloud) example.

- **Checker** (`src/check.ts`): the cron job. Checks each URL in `URLS` once, records its status and response time, removes checks older than `KEEP_DAYS` (7) and exits. Between runs nothing is running, and nothing is billed.
- **Dashboard** (`src/server.ts`): reads the results: each URL's latest status, its last 48 checks and its average response time.
- **Postgres**: where the checks are kept.

Both apps take `URLS` (separated by spaces, commas or new lines) from a shared variable, so you change the list in one place.

## What it shows

- A job with a schedule: `*/5 * * * *` in the template, with a time zone if you set one. Deploying it doesn't run it; it runs at its next scheduled time.
- Runs never overlap: if one is still going when the next is due, the next waits.
- Each run's output is in the Checker's **Logs**.

## Run locally

You need Node.js 24 and Postgres.

```bash
npm install
export DATABASE_URL=postgres://postgres:postgres@localhost:5432/postgres URLS="https://example.com https://containify.cloud"
npm run check        # one run, like the schedule would
npm run dashboard    # http://localhost:3000
```

## Deploy on Containify

[![Deploy on Containify](https://containify.cloud/deploy-button.svg)](https://containify.cloud/templates/example-cron)

Deploy the **Example: cron jobs** template from the [catalogue](https://containify.cloud/templates/example-cron), or with `containify templates deploy example-cron`. To make it your own, fork this repository and point the apps' source at your fork.

## License

MIT

---

Made by [Containify](https://containify.cloud): deploy apps, databases and workers from a Git repo or an image, with per-second billing. [Docs](https://containify.cloud/docs) · [Templates](https://containify.cloud/templates)
