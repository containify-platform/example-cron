import pg from "pg";
import { waitForDatabase } from "./wait.ts";

// What the Checker job and the Dashboard share: the database and its one table.

export const db = new pg.Pool({ connectionString: process.env.DATABASE_URL, max: 5 });

/** Creates the checks table if it isn't there yet. Both apps call it, so either can start first. */
export async function ensureSchema() {
	await waitForDatabase(db);
	await db.query(`
		CREATE TABLE IF NOT EXISTS checks (
			id bigserial PRIMARY KEY,
			url text NOT NULL,
			checked_at timestamptz NOT NULL DEFAULT now(),
			status integer,
			ms integer,
			error text
		);
		CREATE INDEX IF NOT EXISTS checks_url_time ON checks (url, checked_at DESC);`);
}

/** The URLs to check, from URLS: separated by spaces, commas or new lines. */
export const urls = () =>
	(process.env.URLS ?? "https://example.com")
		.split(/[\s,]+/)
		.map((u) => u.trim())
		.filter(Boolean);
