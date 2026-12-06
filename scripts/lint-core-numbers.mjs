import { readFileSync, readdirSync, statSync } from 'node:fs';
import { basename, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../core/src/', import.meta.url));
const allowFiles = new Set(['math.ts', 'patterns.ts']);
const allowLiterals = new Set(['0', '1', '2', '-1']);
const banned = ['850', '950', '0.95', '0.85', '0.82', '0.207', '0.28', '0.05', '250000', '0.70'];

function walk(dir, out = []) {
  for (const name of readdirSync(dir)) {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) {
      walk(path, out);
    } else if (name.endsWith('.ts')) {
      out.push(path);
    }
  }
  return out;
}

function strip(source) {
  return source
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .replace(/(^|[^:])\/\/.*$/gm, '$1')
    .replace(/`(?:\\.|[^`])*`/g, '""')
    .replace(/'(?:\\.|[^'])*'/g, '""')
    .replace(/"(?:\\.|[^"])*"/g, '""');
}

const failures = [];
for (const file of walk(root)) {
  const text = readFileSync(file, 'utf8');
  const base = basename(file);
  for (const token of banned) {
    if (text.includes(token)) {
      failures.push(`${file} contains banned figure ${token}`);
    }
  }
  if (allowFiles.has(base)) {
    continue;
  }
  const code = strip(text);
  const pattern = /(?<![\w.])-?\d+(?:\.\d+)?(?:[eE][+-]?\d+)?/g;
  for (const match of code.matchAll(pattern)) {
    if (!allowLiterals.has(match[0])) {
      failures.push(`${file} numeric literal ${match[0]}`);
    }
  }
}

if (failures.length) {
  console.error(failures.join('\n'));
  process.exit(1);
}
console.log('core numeric lint passed');
