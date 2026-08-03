import { lstat, unlink } from 'node:fs/promises';
import { resolve } from 'node:path';

const distDirectory = resolve(process.cwd(), 'dist');
const downloadableApk = resolve(distDirectory, 'dompet-bersama.apk');

if (!downloadableApk.startsWith(`${distDirectory}/`)) {
  throw new Error('Refusing to modify a file outside the generated dist directory.');
}

try {
  const file = await lstat(downloadableApk);
  if (!file.isFile() || file.isSymbolicLink()) {
    throw new Error('The generated APK download asset is not a regular file.');
  }
  await unlink(downloadableApk);
} catch (error) {
  if (error?.code !== 'ENOENT') {
    throw error;
  }
}
