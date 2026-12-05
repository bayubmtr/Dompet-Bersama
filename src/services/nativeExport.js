import { Capacitor, registerPlugin } from '@capacitor/core';

const NativeExport = registerPlugin('NativeExport');

/**
 * Save/download a text file (CSV, JSON, etc.) across Web and Capacitor Android.
 * On Android, saves into Downloads (API 29+) and opens the system share/save sheet.
 */
export async function exportTextFile({
  filename,
  mimeType = 'text/plain;charset=utf-8',
  content,
}) {
  if (Capacitor.getPlatform() === 'android') {
    const res = await NativeExport.saveAndShareFile({
      filename,
      mimeType,
      content,
    });
    return {
      platform: 'android',
      savedToDownloads: Boolean(res?.savedToDownloads),
      shared: Boolean(res?.shared),
    };
  }

  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.setAttribute('download', filename);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);

  return {
    platform: 'web',
    savedToDownloads: true,
    shared: false,
  };
}

/**
 * Open native Print / Save-as-PDF dialog on Android, or window.print() on Web.
 */
export async function printHtmlDocument({ title = 'Laporan Dompet Bersama', html }) {
  if (Capacitor.getPlatform() === 'android') {
    return NativeExport.printHtml({ title, html });
  }
  window.print();
  return { printed: true };
}
