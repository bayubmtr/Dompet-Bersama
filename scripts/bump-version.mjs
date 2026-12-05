import { readFileSync, writeFileSync } from 'node:fs';

const rawArgs = process.argv.slice(2);
const hasForce = rawArgs.includes('--force') || rawArgs.includes('--required');
const hasModal = rawArgs.includes('--modal');
const hasNotify = rawArgs.includes('--notify');

const updateType = hasForce
  ? 'required'
  : hasModal
  ? 'modal'
  : hasNotify
  ? 'notify'
  : 'auto';

const cleanArgs = rawArgs.filter(
  (a) => !['--force', '--required', '--modal', '--notify'].includes(a)
);
const nextVersion = cleanArgs[0];

if (!nextVersion || !/^\d+\.\d+\.\d+$/.test(nextVersion)) {
  console.error(
    'Usage: npm run version:bump -- <major.minor.patch> ["changelog 1" "changelog 2"...] [--notify|--modal|--required|--force]'
  );
  process.exit(1);
}

const changelogItems = cleanArgs.slice(1).filter(Boolean);

const pkgUrl = new URL('../package.json', import.meta.url);
const versionUrl = new URL('../public/version.json', import.meta.url);

const pkg = JSON.parse(readFileSync(pkgUrl, 'utf8'));
let currentMeta = {};
try {
  currentMeta = JSON.parse(readFileSync(versionUrl, 'utf8'));
} catch {
  currentMeta = {};
}

const now = new Date();
const ymd = `${now.getFullYear()}${String(now.getMonth() + 1).padStart(2, '0')}${String(now.getDate()).padStart(2, '0')}`;
const prevBuildStr = String(currentMeta.build || '');
let seq = 1;
if (prevBuildStr.startsWith(ymd)) {
  seq = (Number(prevBuildStr.slice(8)) || 0) + 1;
}
const nextBuild = Number(`${ymd}${String(seq).padStart(2, '0')}`);

pkg.version = nextVersion;
writeFileSync(pkgUrl, `${JSON.stringify(pkg, null, 2)}\n`, 'utf8');

const nextMeta = {
  version: nextVersion,
  build: nextBuild,
  minSupportedVersion: currentMeta.minSupportedVersion || '1.0.0',
  releasedAt: now.toISOString(),
  updateType,
  forceUpdate: updateType === 'required',
  title: `Dompet Bersama v${nextVersion}`,
  changelog: changelogItems.length > 0
    ? changelogItems
    : (Array.isArray(currentMeta.changelog) ? currentMeta.changelog : [`Pembaruan aplikasi ke versi ${nextVersion}`]),
};

writeFileSync(versionUrl, `${JSON.stringify(nextMeta, null, 2)}\n`, 'utf8');
console.log(`Version bumped to v${nextVersion} (build ${nextBuild}) [updateType=${updateType}]`);
