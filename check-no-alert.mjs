#!/usr/bin/env node
/**
 * Guard: no native `alert()` in the frontend. It is blocking, unstyled and
 * inconsistent with the toast system (see context/ToastContext.jsx). Use
 * `toast.error(...)` / `toast.success(...)` / `toast.info(...)` instead.
 *
 * Comment lines and test files are ignored so the note in ToastContext.jsx and
 * the `javascript:alert(1)` string in landing.test.js do not trip it.
 */
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(fileURLToPath(import.meta.url), '..', 'src');
const PATTERN = /\balert\s*\(/;

const walk = (dir) =>
  readdirSync(dir).flatMap((entry) => {
    const full = join(dir, entry);
    return statSync(full).isDirectory() ? walk(full) : [full];
  });

const violations = [];
for (const file of walk(ROOT)) {
  if (!/\.(js|jsx)$/.test(file)) continue;
  if (/\.test\.jsx?$/.test(file)) continue;
  const rel = relative(ROOT, file).replace(/\\/g, '/');
  const lines = readFileSync(file, 'utf8').split('\n');
  lines.forEach((line, i) => {
    const trimmed = line.trim();
    if (trimmed.startsWith('*') || trimmed.startsWith('//')) return;
    if (PATTERN.test(line)) violations.push(`${rel}:${i + 1}: ${trimmed}`);
  });
}

if (violations.length) {
  console.error(
    'Native alert() detected. Use the toast system (toast.error / toast.success / toast.info) instead:'
  );
  for (const v of violations) console.error('  ' + v);
  process.exit(1);
}

console.log('No native alert() calls found.');