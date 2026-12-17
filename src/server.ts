import { db, ensureSchema, urls } from "./db.ts";
import { esc, html, page, send, serve } from "./http.ts";

// The Dashboard app: shows what the Checker job has recorded. It doesn't
// check anything itself; the job does that on its schedule.

await ensureSchema();

type Check = { checked_at: Date; status: number | null; ms: number | null; error: string | null };

const isUp = (c: Check) => c.status !== null && c.status < 400;
const ago = (d: Date) => {
	const s = Math.round((Date.now() - d.getTime()) / 1000);
	return s < 90 ? `${s}s ago` : s < 5400 ? `${Math.round(s / 60)} min ago` : `${Math.round(s / 3600)} h ago`;
};

serve(
	async (req, res, url) => {
		if (url.pathname === "/health") return send(res, 200, "ok");
		if (url.pathname !== "/") return send(res, 404, "Not found");

		const cards = await Promise.all(
			urls().map(async (target) => {
				const { rows } = await db.query<Check>(
					"SELECT checked_at, status, ms, error FROM checks WHERE url = $1 ORDER BY checked_at DESC LIMIT 48",
					[target],
				);
				if (!rows.length) {
					return `<div class="card"><b>${esc(target)}</b><p class="muted">Not checked yet. The Checker job runs on its schedule; the first run is at most 5 minutes away.</p></div>`;
				}
				const last = rows[0];
				const upCount = rows.filter(isUp).length;
				const times = rows.filter(isUp).map((c) => c.ms ?? 0);
				const avg = times.length ? Math.round(times.reduce((a, b) => a + b, 0) / times.length) : null;
				// Oldest first, one bar per check, height by response time.
				const max = Math.max(...times, 1);
				const bars = [...rows]
					.reverse()
					.map((c) => {
						const h = isUp(c) ? 6 + Math.round(((c.ms ?? 0) / max) * 26) : 32;
						const title = `${c.checked_at.toISOString()}: ${c.error ?? `${c.status} in ${c.ms} ms`}`;
						return `<span title="${esc(title)}" style="display:inline-block;width:6px;height:${h}px;margin-right:2px;border-radius:2px;background:var(${isUp(c) ? "--ok" : "--bad"})"></span>`;
					})
					.join("");
				return `<div class="card">
<b>${esc(target)}</b> <span class="${isUp(last) ? "ok" : "bad"}">${isUp(last) ? "up" : "down"}</span>
<span class="muted">· checked ${ago(last.checked_at)} · ${last.error ? esc(last.error) : `${last.status} in ${last.ms} ms`}</span>
<div style="display:flex;align-items:flex-end;height:36px;margin-top:10px">${bars}</div>
<p class="muted">Up in ${upCount} of the last ${rows.length} checks${avg !== null ? `, ${avg} ms on average` : ""}.</p>
</div>`;
			}),
		);

		html(
			res,
			200,
			page(
				"Cron job example",
				`<h1>Uptime, from a cron job</h1>
<p class="muted">The <b>Checker</b> app is a cron job: every 5 minutes it starts, checks each URL, saves the results to Postgres and exits. This page only reads them.</p>
${cards.join("")}
<h2>Things to try</h2>
<ul>
<li>Open the Checker's <b>Logs</b>: one line per URL, per run.</li>
<li>Change its schedule on the Checker's <b>Settings</b> tab, under <b>Runs</b>: <code>*/15 * * * *</code> or <code>@hourly</code>, say, with a time zone if you like.</li>
<li>Check your own sites: change the environment's shared variable <code>URLS</code>, which both apps reference, and apply.</li>
</ul>`,
			),
		);
	},
	{ port: 3000, onStop: () => db.end() },
);
