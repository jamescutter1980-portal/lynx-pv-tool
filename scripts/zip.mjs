import AdmZip from 'adm-zip';
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));
const plugin = join(root, 'lynx-pv-tool');
const zipName = 'lynx-pv-tool-0.5.0.zip';
const outDir = join(root, 'dist');
const zipPath = join(outDir, zipName);
const required = [
  'lynx-pv-tool.php',
  'uninstall.php',
  'readme.txt',
  'copy/en-GB.json',
  'config/assumptions.json',
  'assets/dist/lynx-pv-tool.js',
  'assets/dist/lynx-pv-tool.css',
  'assets/fonts/comfortaa/OFL.txt',
  'assets/fonts/comfortaa/comfortaa-600.woff2',
];

for (const file of required) {
  if (!existsSync(join(plugin, file))) {
    console.error(`Missing ${file}. Run npm run build first.`);
    process.exit(1);
  }
}

const banned = [/BEGIN (RSA |OPENSSH |EC )?PRIVATE KEY/, /BEGIN SECRET/, /sk_live_[0-9A-Za-z]{8,}/, /AKIA[0-9A-Z]{16}/];
function walk(dir) {
  for (const name of readdirSync(dir)) {
    if (name === 'node_modules' || name === '.git') continue;
    const path = join(dir, name);
    const stat = statSync(path);
    if (stat.isDirectory()) {
      walk(path);
      continue;
    }
    if (stat.size > 2_000_000) continue;
    if (!/\.(php|js|css|json|txt|md)$/.test(name)) continue;
    const text = readFileSync(path, 'utf8');
    for (const pattern of banned) {
      if (pattern.test(text)) {
        console.error(`Secret-like pattern ${pattern} in ${path}`);
        process.exit(1);
      }
    }
  }
}
walk(plugin);

mkdirSync(outDir, { recursive: true });
rmSync(zipPath, { force: true });

const zip = new AdmZip();
function addDir(dir, zipPathName) {
  for (const name of readdirSync(dir)) {
    if (name === 'node_modules' || name === '.git') continue;
    const path = join(dir, name);
    const stat = statSync(path);
    if (stat.isDirectory()) {
      addDir(path, `${zipPathName}/${name}`);
      continue;
    }
    if (name.endsWith('.map')) continue;
    const entry = `${zipPathName}/${name}`.replace(/\\/g, '/');
    zip.addFile(entry, readFileSync(path));
  }
}
addDir(plugin, 'lynx-pv-tool');
zip.writeZip(zipPath);

const written = new AdmZip(zipPath);
const names = written.getEntries().map((entry) => entry.entryName.replace(/\\/g, '/'));
if (!names.includes('lynx-pv-tool/lynx-pv-tool.php')) {
  console.error('Zip root is not the plugin folder.');
  process.exit(1);
}
if (names.some((name) => name.includes('node_modules') || name.endsWith('.map'))) {
  console.error('Zip contains excluded files.');
  process.exit(1);
}
console.log(zipPath);
