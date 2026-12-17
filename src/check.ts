import { db, ensureSchema, urls } from "./db.ts";

// The Checker app: a cron job. Containify starts it on its schedule (every
// 5 minutes in the template), it checks each URL once, records the results
// and exits. Nothing runs between checks, so you pay only for the seconds
// each run takes.
//
// A site being down is a result, not a failure: the run records it and exits
// 0. It exits non-zero only when the job itself can't do its work, such as
// when the database can't be reached, and the next run is at the next
// scheduled time as usual.

const TIMEOUT_MS = Number(process.env.TIMEOUT_MS ?? 10_000);
const KEEP_DAYS = Number(process.env.KEEP_DAYS ?? 7);

await ensureSchema();

const results = await Promise.all(
	urls().map(async (url) => {
		const started = performance.now();
		try {
			const res = await fetch(url, { redirect: "follow", signal: AbortSignal.timeout(TIMEOUT_MS) });
			await res.body?.cancel();
			return { url, status: res.status, ms: Math.round(performance.now() - started), error: null };
		} catch (err) {
			const e = err as Error & { cause?: Error };
			const error = e.name === "TimeoutError" ? `no answer in ${TIMEOUT_MS / 1000}s` : (e.cause?.message ?? e.message);
			return { url, status: null, ms: null, error };
		}
	}),
);

for (const r of results) {
	await db.query("INSERT INTO checks (url, status, ms, error) VALUES ($1, $2, $3, $4)", [r.url, r.status, r.ms, r.error]);
	const up = r.status !== null && r.status < 400;
	console.log(`${up ? "up  " : "DOWN"} ${r.url}  ${r.error ?? `${r.status} in ${r.ms} ms`}`);
}

const pruned = await db.query("DELETE FROM checks WHERE checked_at < now() - make_interval(days => $1)", [KEEP_DAYS]);
if (pruned.rowCount) console.log(`removed ${pruned.rowCount} checks older than ${KEEP_DAYS} days`);
await db.end();

