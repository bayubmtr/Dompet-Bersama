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
 * Open native Print / Save-as-PDF dialog on Android, or print clean HTML via hidden iframe on Web.
 */
export async function printHtmlDocument({ title = 'Laporan Dompet Bersama', html }) {
  if (Capacitor.getPlatform() === 'android') {
    return NativeExport.printHtml({ title, html });
  }

  if (!html || typeof document === 'undefined') {
    window.print();
    return { printed: true };
  }

  return new Promise((resolve) => {
    const iframe = document.createElement('iframe');
    iframe.setAttribute('aria-hidden', 'true');
    iframe.style.position = 'fixed';
    iframe.style.right = '0';
    iframe.style.bottom = '0';
    iframe.style.width = '0';
    iframe.style.height = '0';
    iframe.style.border = '0';
    iframe.style.opacity = '0';
    iframe.style.pointerEvents = 'none';

    let cleaned = false;
    const cleanup = () => {
      if (cleaned) return;
      cleaned = true;
      setTimeout(() => {
        if (iframe.parentNode) {
          iframe.parentNode.removeChild(iframe);
        }
      }, 300);
      resolve({ printed: true });
    };

    const triggerPrint = () => {
      try {
        const win = iframe.contentWindow;
        if (!win) {
          cleanup();
          window.print();
          return;
        }
        win.document.title = title;
        win.addEventListener('afterprint', cleanup, { once: true });
        win.focus();
        win.print();
        setTimeout(cleanup, 1500);
      } catch (err) {
        console.warn('Iframe print fallback:', err);
        cleanup();
        window.print();
      }
    };

    document.body.appendChild(iframe);

    const doc = iframe.contentDocument || iframe.contentWindow?.document;
    if (doc) {
      doc.open();
      doc.write(html);
      doc.close();
      setTimeout(triggerPrint, 60);
    } else {
      iframe.onload = triggerPrint;
      iframe.srcdoc = html;
    }
  });
}
