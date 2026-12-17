package com.watermark.estudio;

import android.app.Activity;
import android.content.ClipData;
import android.content.ContentResolver;
import android.content.ContentValues;
import android.content.Intent;
import android.database.Cursor;
import android.media.MediaScannerConnection;
import android.net.Uri;
import android.os.Build;
import android.os.Environment;
import android.provider.MediaStore;
import android.provider.OpenableColumns;
import android.webkit.MimeTypeMap;
import androidx.activity.result.ActivityResult;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.ActivityCallback;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.InputStream;
import java.io.OutputStream;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

@CapacitorPlugin(name = "GalleryPicker")
public class GalleryPickerPlugin extends Plugin {

    private final ExecutorService ioExecutor = Executors.newSingleThreadExecutor();

    @PluginMethod
    public void pickMedia(PluginCall call) {
        String mode = call.getString("mode", "photo");
        boolean isVideo = "video".equals(mode);

        Uri collection = isVideo
            ? MediaStore.Video.Media.EXTERNAL_CONTENT_URI
            : MediaStore.Images.Media.EXTERNAL_CONTENT_URI;
        String mime = isVideo ? "video/*" : "image/*";

        Intent pickIntent = new Intent(Intent.ACTION_PICK);
        pickIntent.setDataAndType(collection, mime);
        pickIntent.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);

        Intent launchIntent;
        if (pickIntent.resolveActivity(getContext().getPackageManager()) != null) {
            String chooserTitle = isVideo
                ? "Elegir video"
                : "Elegir foto";
            launchIntent = Intent.createChooser(pickIntent, chooserTitle);
        } else {
            Intent fallback = new Intent(Intent.ACTION_GET_CONTENT);
            fallback.addCategory(Intent.CATEGORY_OPENABLE);
            fallback.setType(mime);
            fallback.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
            launchIntent = fallback;
        }

        try {
            startActivityForResult(call, launchIntent, "onPickResult");
        } catch (Exception e) {
            call.reject("PICK_LAUNCH_FAILED: " + e.getMessage(), e);
        }
    }

    @ActivityCallback
    private void onPickResult(PluginCall call, ActivityResult result) {
        if (call == null) return;
        if (result.getResultCode() != Activity.RESULT_OK || result.getData() == null) {
            call.reject("CANCELLED");
            return;
        }

        Intent data = result.getData();
        Uri uri = data.getData();
        if (uri == null) {
            ClipData clip = data.getClipData();
            if (clip != null && clip.getItemCount() > 0) {
                uri = clip.getItemAt(0).getUri();
            }
        }
        if (uri == null) {
            call.reject("NO_URI");
            return;
        }

        final Uri pickedUri = uri;
        ioExecutor.execute(() -> {
            try {
                ContentResolver resolver = getContext().getContentResolver();
                String mimeType = resolver.getType(pickedUri);
                String displayName = queryDisplayName(resolver, pickedUri);

                if (mimeType == null || mimeType.isEmpty()) {
                    String lower = displayName != null ? displayName.toLowerCase() : "";
                    if (lower.endsWith(".mp4") || lower.endsWith(".mov") || lower.endsWith(".webm")) {
                        mimeType = "video/mp4";
                    } else if (lower.endsWith(".png")) {
                        mimeType = "image/png";
                    } else if (lower.endsWith(".webp")) {
                        mimeType = "image/webp";
                    } else {
                        mimeType = "image/jpeg";
                    }
                }

                if (displayName == null || displayName.trim().isEmpty()) {
                    String ext = MimeTypeMap.getSingleton().getExtensionFromMimeType(mimeType);
                    if (ext == null || ext.isEmpty()) {
                        ext = mimeType.startsWith("video/") ? "mp4" : "jpg";
                    }
                    displayName = "media_" + System.currentTimeMillis() + "." + ext;
                }

                File cacheDir = getContext().getCacheDir();
                File[] existing = cacheDir.listFiles();
                if (existing != null) {
                    for (File f : existing) {
                        if (f.getName().startsWith("picked_")) {
                            //noinspection ResultOfMethodCallIgnored
                            f.delete();
                        }
                    }
                }

                String safeExt = "";
                int dot = displayName.lastIndexOf('.');
                if (dot >= 0 && dot < displayName.length() - 1) {
                    safeExt = displayName.substring(dot);
                } else {
                    String ext = MimeTypeMap.getSingleton().getExtensionFromMimeType(mimeType);
                    safeExt = "." + (ext != null ? ext : (mimeType.startsWith("video/") ? "mp4" : "jpg"));
                }

                File outFile = new File(cacheDir, "picked_" + System.currentTimeMillis() + safeExt);
                try (InputStream in = resolver.openInputStream(pickedUri); OutputStream out = new FileOutputStream(outFile)) {
                    if (in == null) {
                        call.reject("OPEN_FAILED");
                        return;
                    }
                    byte[] buffer = new byte[32768];
                    int read;
                    while ((read = in.read(buffer)) != -1) {
                        out.write(buffer, 0, read);
                    }
                    out.flush();
                }

                JSObject ret = new JSObject();
                ret.put("path", outFile.getAbsolutePath());
                ret.put("cacheName", outFile.getName());
                ret.put("name", displayName);
                ret.put("mimeType", mimeType);
                ret.put("size", outFile.length());
                call.resolve(ret);
            } catch (Exception e) {
                call.reject("READ_ERROR: " + e.getMessage(), e);
            }
        });
    }

    @PluginMethod
    public void saveToGallery(PluginCall call) {
        String filePath = call.getString("filePath");
        String fileName = call.getString("fileName", "watermark_" + System.currentTimeMillis() + ".jpg");
        String mimeType = call.getString("mimeType", "image/jpeg");

        if (filePath == null || filePath.isEmpty()) {
            call.reject("Missing filePath");
            return;
        }

        ioExecutor.execute(() -> {
            try {
                Uri srcUri = Uri.parse(filePath);
                String cleanPath = srcUri.getPath() != null ? srcUri.getPath() : filePath;
                File srcFile = new File(cleanPath);
                if (!srcFile.exists()) {
                    call.reject("Source file does not exist");
                    return;
                }

                boolean isVideo = mimeType.startsWith("video/");
                ContentResolver resolver = getContext().getContentResolver();

                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
                    ContentValues values = new ContentValues();
                    values.put(MediaStore.MediaColumns.DISPLAY_NAME, fileName);
                    values.put(MediaStore.MediaColumns.MIME_TYPE, mimeType);
                    values.put(
                        MediaStore.MediaColumns.RELATIVE_PATH,
                        (isVideo ? Environment.DIRECTORY_MOVIES : Environment.DIRECTORY_PICTURES) + "/Watermark"
                    );
                    values.put(MediaStore.MediaColumns.IS_PENDING, 1);

                    Uri collection = isVideo
                        ? MediaStore.Video.Media.getContentUri(MediaStore.VOLUME_EXTERNAL_PRIMARY)
                        : MediaStore.Images.Media.getContentUri(MediaStore.VOLUME_EXTERNAL_PRIMARY);

                    Uri itemUri = resolver.insert(collection, values);
                    if (itemUri == null) {
                        call.reject("MediaStore insert failed");
                        return;
                    }

                    try (InputStream in = new FileInputStream(srcFile); OutputStream out = resolver.openOutputStream(itemUri)) {
                        if (out == null) {
                            call.reject("MediaStore stream failed");
                            return;
                        }
                        byte[] buffer = new byte[32768];
                        int read;
                        while ((read = in.read(buffer)) != -1) {
                            out.write(buffer, 0, read);
                        }
                        out.flush();
                    }

                    values.clear();
                    values.put(MediaStore.MediaColumns.IS_PENDING, 0);
                    resolver.update(itemUri, values, null, null);

                    JSObject res = new JSObject();
                    res.put("saved", true);
                    res.put("album", isVideo ? "Movies/Watermark" : "Pictures/Watermark");
                    call.resolve(res);
                } else {
                    File dir = new File(
                        Environment.getExternalStoragePublicDirectory(
                            isVideo ? Environment.DIRECTORY_MOVIES : Environment.DIRECTORY_PICTURES
                        ),
                        "Watermark"
                    );
                    if (!dir.exists()) {
                        //noinspection ResultOfMethodCallIgnored
                        dir.mkdirs();
                    }
                    File dest = new File(dir, fileName);
                    try (InputStream in = new FileInputStream(srcFile); OutputStream out = new FileOutputStream(dest)) {
                        byte[] buffer = new byte[32768];
                        int read;
                        while ((read = in.read(buffer)) != -1) {
                            out.write(buffer, 0, read);
                        }
                        out.flush();
                    }
                    MediaScannerConnection.scanFile(
                        getContext(),
                        new String[]{dest.getAbsolutePath()},
                        new String[]{mimeType},
                        null
                    );

                    JSObject res = new JSObject();
                    res.put("saved", true);
                    res.put("album", isVideo ? "Movies/Watermark" : "Pictures/Watermark");
                    call.resolve(res);
                }
            } catch (Exception e) {
                call.reject("SAVE_ERROR: " + e.getMessage(), e);
            }
        });
    }

    private String queryDisplayName(ContentResolver resolver, Uri uri) {
        try (Cursor cursor = resolver.query(uri, new String[]{OpenableColumns.DISPLAY_NAME}, null, null, null)) {
            if (cursor != null && cursor.moveToFirst()) {
                int idx = cursor.getColumnIndex(OpenableColumns.DISPLAY_NAME);
                if (idx >= 0) return cursor.getString(idx);
            }
        } catch (Exception ignored) {
            // Fall back cleanly
        }
        return null;
    }
}
