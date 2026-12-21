#!/usr/bin/env node
// Minimal, dependency-free secret scanner for tracked files. It catches common token shapes and committed .env files;
// it is a safety net, NOT a substitute for a full scanner (e.g. GitHub secret scanning, gitleaks).
import { execFileSync } from 'node:child_process';
import { readFileSync, statSync } from 'node:fs';

const RULES = [
  ['Private key block', /-----BEGIN (?:RSA |EC |OPENSSH |DSA |PGP )?PRIVATE KEY-----/],
  ['AWS access key id', /\bAKIA[0-9A-Z]{16}\b/],
  ['GitHub token', /\bgh[pousr]_[A-Za-z0-9]{36,}\b/],
  ['GitHub fine-grained token', /\bgithub_pat_[A-Za-z0-9_]{50,}\b/],
  ['Resend API key', /\bre_[A-Za-z0-9]{20,}\b/],
  ['Slack token', /\bxox[abprs]-[A-Za-z0-9-]{10,}\b/],
  ['Stripe live key', /\b[sr]k_live_[A-Za-z0-9]{16,}\b/],
  ['Cloudflare API token (40 chars after "token")', /cloudflare[_-]?api[_-]?token\s*[:=]\s*['"]?[A-Za-z0-9_-]{40}\b/i],
  ['Generic secret assignment', /\b(?:secret|password|passwd|api[_-]?key)\s*[:=]\s*['"][A-Za-z0-9+/_=-]{24,}['"]/i],
];
const ALLOW_FILES = [/^package-lock\.json$/, /^test\//, /^scripts\/secret-scan\.mjs$/, /\.(png|jpg|jpeg|webp|pdf|ico|woff2?)$/i];
const BAD_NAMES = [/(^|\/)\.env(\..+)?$/, /(^|\/)\.dev\.vars$/, /\.pem$/, /\.p12$/];
const OK_NAMES = [/\.example$/, /\.sample$/];

const files = execFileSync('git', ['ls-files', '-z'], { encoding: 'utf8' }).split('\0').filter(Boolean);
const hits = [];
for (const f of files) {
  if (BAD_NAMES.some((r) => r.test(f)) && !OK_NAMES.some((r) => r.test(f))) hits.push(`${f}: file that should not be committed`);
  if (ALLOW_FILES.some((r) => r.test(f))) continue;
  let st; try { st = statSync(f); } catch { continue; }
  if (!st.isFile() || st.size > 1_500_000) continue;
  const text = readFileSync(f, 'utf8');
  const lines = text.split('\n');
  lines.forEach((line, i) => { for (const [name, re] of RULES) if (re.test(line)) hits.push(`${f}:${i + 1}: ${name}`); });
}
if (hits.length) { console.error(`Possible secrets found (${hits.length}):\n` + hits.join('\n')); process.exit(1); }
console.log(`secret-scan: ${files.length} tracked files checked, nothing found.`);
