package id.my.bayubmtr.dompet;

import android.app.Activity;
import android.content.ClipData;
import android.content.ContentResolver;
import android.content.ContentValues;
import android.content.Context;
import android.content.Intent;
import android.net.Uri;
import android.os.Build;
import android.os.Environment;
import android.print.PrintAttributes;
import android.print.PrintDocumentAdapter;
import android.print.PrintManager;
import android.provider.MediaStore;
import android.webkit.WebView;
import android.webkit.WebViewClient;

import androidx.core.content.FileProvider;

import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

import java.io.File;
import java.io.FileOutputStream;
import java.io.OutputStream;
import java.nio.charset.StandardCharsets;

@CapacitorPlugin(name = "NativeExport")
public class NativeExportPlugin extends Plugin {
    private WebView activePrintWebView;

    @PluginMethod
    public void saveAndShareFile(PluginCall call) {
        String rawFilename = call.getString("filename", "laporan-dompet-bersama.txt");
        String rawMimeType = call.getString("mimeType", "text/plain");
        String content = call.getString("content");

        if (content == null) {
            call.reject("Konten file kosong", "INVALID_CONTENT");
            return;
        }

        Activity activity = getActivity();
        Context context = getContext();
        if (activity == null || context == null) {
            call.reject("Context aplikasi tidak tersedia", "UNAVAILABLE");
            return;
        }

        String safeName = sanitizeFilename(rawFilename);
        String cleanMime = rawMimeType.split(";")[0].trim();
        if (cleanMime.isEmpty()) {
            cleanMime = "text/plain";
        }
        byte[] bytes = content.getBytes(StandardCharsets.UTF_8);

        boolean savedToDownloads = false;
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
            savedToDownloads = writeToDownloads(context, safeName, cleanMime, bytes);
        }

        try {
            File cacheFile = new File(context.getCacheDir(), safeName);
            try (FileOutputStream fos = new FileOutputStream(cacheFile)) {
                fos.write(bytes);
                fos.flush();
            }

            Uri contentUri = FileProvider.getUriForFile(
                context,
                context.getPackageName() + ".fileprovider",
                cacheFile
            );

            final String shareMime = cleanMime;
            activity.runOnUiThread(() -> {
                Intent shareIntent = new Intent(Intent.ACTION_SEND);
                shareIntent.setType(shareMime);
                shareIntent.putExtra(Intent.EXTRA_STREAM, contentUri);
                shareIntent.putExtra(Intent.EXTRA_SUBJECT, safeName);
                shareIntent.setClipData(ClipData.newRawUri(safeName, contentUri));
                shareIntent.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);

                Intent chooser = Intent.createChooser(shareIntent, "Simpan / Bagikan " + safeName);
                chooser.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
                activity.startActivity(chooser);
            });

            JSObject result = new JSObject();
            result.put("filename", safeName);
            result.put("savedToDownloads", savedToDownloads);
            result.put("shared", true);
            call.resolve(result);
        } catch (Exception e) {
            call.reject("Gagal mengekspor file: " + e.getMessage(), "EXPORT_FAILED", e);
        }
    }

    @PluginMethod
    public void printHtml(PluginCall call) {
        String title = call.getString("title", "Laporan Dompet Bersama");
        String html = call.getString("html");
        if (html == null || html.isEmpty()) {
            call.reject("Konten HTML kosong", "INVALID_HTML");
            return;
        }

        Activity activity = getActivity();
        if (activity == null || activity.isFinishing()) {
            call.reject("Activity tidak tersedia", "UNAVAILABLE");
            return;
        }

        String jobName = sanitizeJobName(title);
        activity.runOnUiThread(() -> {
            try {
                WebView webView = new WebView(activity);
                webView.getSettings().setJavaScriptEnabled(false);
                webView.setWebViewClient(new WebViewClient() {
                    @Override
                    public void onPageFinished(WebView view, String url) {
                        if (activity.isFinishing() || activity.isDestroyed()) {
                            call.reject("Activity ditutup sebelum cetak", "CANCELLED");
                            return;
                        }
                        PrintManager printManager =
                            (PrintManager) activity.getSystemService(Context.PRINT_SERVICE);
                        if (printManager == null) {
                            call.reject("Layanan cetak PDF tidak tersedia di perangkat ini", "UNSUPPORTED");
                            return;
                        }
                        PrintDocumentAdapter adapter = view.createPrintDocumentAdapter(jobName);
                        printManager.print(jobName, adapter, new PrintAttributes.Builder().build());
                        JSObject result = new JSObject();
                        result.put("printed", true);
                        call.resolve(result);
                    }
                });
                if (activePrintWebView != null) {
                    activePrintWebView.destroy();
                    activePrintWebView = null;
                }
                activePrintWebView = webView;
                webView.loadDataWithBaseURL(null, html, "text/html", "UTF-8", null);
            } catch (Exception e) {
                call.reject("Gagal membuka dialog cetak PDF: " + e.getMessage(), "PRINT_FAILED", e);
            }
        });
    }

    private boolean writeToDownloads(Context context, String safeName, String mimeType, byte[] bytes) {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.Q) {
            return false;
        }
        ContentResolver resolver = context.getContentResolver();
        ContentValues values = new ContentValues();
        values.put(MediaStore.Downloads.DISPLAY_NAME, safeName);
        values.put(MediaStore.Downloads.MIME_TYPE, mimeType);
        values.put(MediaStore.Downloads.RELATIVE_PATH, Environment.DIRECTORY_DOWNLOADS);
        values.put(MediaStore.Downloads.IS_PENDING, 1);

        Uri uri = null;
        try {
            uri = resolver.insert(MediaStore.Downloads.EXTERNAL_CONTENT_URI, values);
            if (uri == null) {
                return false;
            }
            try (OutputStream os = resolver.openOutputStream(uri)) {
                if (os == null) {
                    return false;
                }
                os.write(bytes);
                os.flush();
            }
            values.clear();
            values.put(MediaStore.Downloads.IS_PENDING, 0);
            resolver.update(uri, values, null, null);
            return true;
        } catch (Exception ignored) {
            if (uri != null) {
                try {
                    resolver.delete(uri, null, null);
                } catch (Exception deleteIgnored) {
                    // ignore cleanup failure
                }
            }
            return false;
        }
    }

    private String sanitizeFilename(String raw) {
        String name = raw == null ? "export.txt" : raw.trim();
        name = name.replace("\\", "/");
        int slash = name.lastIndexOf('/');
        if (slash >= 0) {
            name = name.substring(slash + 1);
        }
        name = name.replace("..", "").replaceAll("[^a-zA-Z0-9._-]", "-");
        return name.isEmpty() ? "export.txt" : name;
    }

    private String sanitizeJobName(String raw) {
        String title = raw == null ? "Laporan Dompet Bersama" : raw.trim();
        return title.isEmpty() ? "Laporan Dompet Bersama" : title;
    }
}
