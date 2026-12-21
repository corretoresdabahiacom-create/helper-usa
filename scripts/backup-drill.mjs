#!/usr/bin/env node
// LOCAL backup/restore drill. Builds a database from the migrations, adds sample rows, copies every table into a fresh
// database built from the same migrations (the "restore"), then compares row counts and runs integrity/foreign-key checks.
// This proves the schema can be exported and re-imported without losing rows. It does NOT test Cloudflare D1 Time Travel
// or `wrangler d1 export` on a real database: do that in staging (docs/RUNBOOK.md).
import { DatabaseSync } from 'node:sqlite';
import { readdirSync, readFileSync } from 'node:fs';

const mk = () => { const db = new DatabaseSync(':memory:'); db.exec('PRAGMA foreign_keys = ON'); for (const f of readdirSync('migrations').filter((x) => x.endsWith('.sql')).sort()) db.exec(readFileSync(`migrations/${f}`, 'utf8')); return db; };
const src = mk();
const NOW = '2026-01-01T00:00:00.000Z';
src.prepare("INSERT INTO users (id, email, password_hash, status, created_at, updated_at) VALUES ('u1','a@example.com','x','active',?,?)").run(NOW, NOW);
const tables = src.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%' AND name NOT LIKE '_cf_%' ORDER BY name").all().map((r) => r.name);
const dst = mk();
dst.exec('PRAGMA foreign_keys = OFF');
for (const t of tables) {
  const rows = src.prepare(`SELECT * FROM ${t}`).all(); if (!rows.length) continue;
  const cols = Object.keys(rows[0]); const ins = dst.prepare(`INSERT OR REPLACE INTO ${t} (${cols.join(',')}) VALUES (${cols.map(() => '?').join(',')})`);
  for (const r of rows) ins.run(...cols.map((c) => r[c]));
}
dst.exec('PRAGMA foreign_keys = ON');
let bad = 0;
for (const t of tables) { const a = src.prepare(`SELECT COUNT(*) n FROM ${t}`).get().n; const b = dst.prepare(`SELECT COUNT(*) n FROM ${t}`).get().n; if (a !== b) { bad++; console.error(`MISMATCH ${t}: ${a} vs ${b}`); } }
const ic = dst.prepare('PRAGMA integrity_check').get().integrity_check; const fk = dst.prepare('PRAGMA foreign_key_check').all();
console.log(`tables: ${tables.length}, row-count mismatches: ${bad}, integrity_check: ${ic}, foreign_key violations: ${fk.length}`);
if (bad || ic !== 'ok' || fk.length) process.exit(1);
console.log('backup-drill (LOCAL ONLY): OK');
