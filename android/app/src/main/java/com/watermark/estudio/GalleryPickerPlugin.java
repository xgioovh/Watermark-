package com.watermark.estudio;

import android.Manifest;
import android.app.Activity;
import android.content.ActivityNotFoundException;
import android.content.ClipData;
import android.content.ContentResolver;
import android.content.ContentUris;
import android.content.ContentValues;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.pm.PackageManager;
import android.database.Cursor;
import android.graphics.Bitmap;
import android.graphics.Color;
import android.graphics.drawable.ColorDrawable;
import android.media.MediaScannerConnection;
import android.net.Uri;
import android.os.Build;
import android.os.Environment;
import android.provider.MediaStore;
import android.provider.OpenableColumns;
import android.provider.Settings;
import android.util.Base64;
import android.util.LruCache;
import android.util.Size;
import android.view.View;
import android.view.Window;
import android.webkit.MimeTypeMap;
import androidx.activity.result.ActivityResult;
import androidx.core.content.ContextCompat;
import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.PermissionState;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.ActivityCallback;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.getcapacitor.annotation.Permission;
import com.getcapacitor.annotation.PermissionCallback;
import com.watermark.estudio.editor.EditorWatermarkHandoff;
import com.watermark.estudio.editor.ExifSnapshot;
import com.watermark.estudio.editor.PhotoEditorActivity;
import java.io.ByteArrayOutputStream;
import kotlin.Triple;
import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.InputStream;
import java.io.OutputStream;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

@CapacitorPlugin(
    name = "GalleryPicker",
    permissions = {
        @Permission(
            alias = "mediaImages",
            strings = { Manifest.permission.READ_MEDIA_IMAGES }
        ),
        @Permission(
            alias = "mediaVideo",
            strings = { Manifest.permission.READ_MEDIA_VIDEO }
        ),
        @Permission(
            alias = "legacyStorage",
            strings = { Manifest.permission.READ_EXTERNAL_STORAGE }
        )
    }
)
public class GalleryPickerPlugin extends Plugin {

    private static final String GOOGLE_PHOTOS_PKG = "com.google.android.apps.photos";

    private final ExecutorService ioExecutor = Executors.newSingleThreadExecutor();
    private final ExecutorService thumbExecutor = Executors.newFixedThreadPool(4);
    private final LruCache<String, String> thumbCache = new LruCache<>(240);

    private boolean isGranted(String permission) {
        return ContextCompat.checkSelfPermission(getContext(), permission) == PackageManager.PERMISSION_GRANTED;
    }

    private String evaluateMediaAccess(boolean isVideo) {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
            String perm = isVideo
                ? Manifest.permission.READ_MEDIA_VIDEO
                : Manifest.permission.READ_MEDIA_IMAGES;
            if (isGranted(perm)) return "granted";
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.UPSIDE_DOWN_CAKE) {
                if (isGranted("android.permission.READ_MEDIA_VISUAL_USER_SELECTED")) {
                    return "limited";
                }
            }
            return "denied";
        }
        return isGranted(Manifest.permission.READ_EXTERNAL_STORAGE) ? "granted" : "denied";
    }

    @PluginMethod
    public void openPhotoEditor(PluginCall call) {
        Intent intent = new Intent(getContext(), PhotoEditorActivity.class);
        String mediaId = call.getString("mediaId", "");
        String fileName = call.getString("name", "");
        if (mediaId != null && !mediaId.isEmpty()) {
            try {
                long id = Long.parseLong(mediaId);
                Uri itemUri = ContentUris.withAppendedId(MediaStore.Images.Media.EXTERNAL_CONTENT_URI, id);
                intent.putExtra(PhotoEditorActivity.EXTRA_INITIAL_URI, itemUri.toString());
                if (fileName != null && !fileName.isEmpty()) {
                    intent.putExtra(PhotoEditorActivity.EXTRA_INITIAL_NAME, fileName);
                }
                intent.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
            } catch (Exception ignored) {
                // Fall back to picker inside PhotoEditorActivity
            }
        }
        try {
            startActivityForResult(call, intent, "onPhotoEditorResult");
        } catch (Exception e) {
            call.reject("EDITOR_LAUNCH_FAILED: " + e.getMessage(), e);
        }
    }

    @ActivityCallback
    private void onPhotoEditorResult(PluginCall call, ActivityResult result) {
        if (call == null) return;
        if (result.getResultCode() != Activity.RESULT_OK || result.getData() == null) {
            JSObject cancelled = new JSObject();
            cancelled.put("sendToWatermark", false);
            call.resolve(cancelled);
            return;
        }
        boolean sendToWm = result.getData().getBooleanExtra(PhotoEditorActivity.EXTRA_SEND_TO_WATERMARK, false);
        if (!sendToWm) {
            JSObject ret = new JSObject();
            ret.put("sendToWatermark", false);
            call.resolve(ret);
            return;
        }

        ioExecutor.execute(() -> {
            Bitmap bmp = null;
            try {
                Triple<Bitmap, ExifSnapshot, String> handoff = EditorWatermarkHandoff.INSTANCE.consume();
                if (handoff == null) {
                    rejectOnUi(call, "NO_HANDOFF_BITMAP", null);
                    return;
                }
                bmp = handoff.getFirst();
                ExifSnapshot exif = handoff.getSecond();
                String fileName = handoff.getThird();

                File cacheDir = getContext().getCacheDir();
                File[] existing = cacheDir.listFiles();
                if (existing != null) {
                    for (File f : existing) {
                        if (f.getName().startsWith("edited_wm_")) {
                            //noinspection ResultOfMethodCallIgnored
                            f.delete();
                        }
                    }
                }

                // Lossless PNG preserves exact edited 1:1 ARGB_8888 pixels with zero JPEG recompression
                File outFile = new File(cacheDir, "edited_wm_" + System.currentTimeMillis() + ".png");
                try (FileOutputStream out = new FileOutputStream(outFile)) {
                    bmp.compress(Bitmap.CompressFormat.PNG, 100, out);
                    out.flush();
                }

                JSObject ret = new JSObject();
                ret.put("sendToWatermark", true);
                ret.put("path", outFile.getAbsolutePath());
                ret.put("cacheName", outFile.getName());
                ret.put("name", fileName != null && !fileName.isEmpty() ? fileName : "editada.png");
                ret.put("mimeType", "image/png");
                ret.put("size", outFile.length());
                ret.put("exif", exif != null ? exif.toJsonSummary() : new JSObject());
                resolveOnUi(call, ret);
            } catch (Exception e) {
                rejectOnUi(call, "HANDOFF_ERROR: " + e.getMessage(), e);
            } finally {
                if (bmp != null && !bmp.isRecycled()) {
                    bmp.recycle();
                }
            }
        });
    }

    @PluginMethod
    public void hasGooglePhotos(PluginCall call) {
        boolean installed = false;
        try {
            getContext().getPackageManager().getPackageInfo(GOOGLE_PHOTOS_PKG, 0);
            installed = true;
        } catch (Exception ignored) {
            installed = false;
        }
        JSObject ret = new JSObject();
        ret.put("installed", installed);
        call.resolve(ret);
    }

    @PluginMethod
    public void ensureMediaPermission(PluginCall call) {
        String mode = call.getString("mode", "photo");
        boolean isVideo = "video".equals(mode);

        String current = evaluateMediaAccess(isVideo);
        if (!"denied".equals(current)) {
            JSObject ret = new JSObject();
            ret.put("status", current);
            call.resolve(ret);
            return;
        }

        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
            String alias = isVideo ? "mediaVideo" : "mediaImages";
            requestPermissionForAlias(alias, call, "onMediaPermissionResult");
        } else {
            requestPermissionForAlias("legacyStorage", call, "onMediaPermissionResult");
        }
    }

    @PermissionCallback
    private void onMediaPermissionResult(PluginCall call) {
        if (call == null) return;
        String mode = call.getString("mode", "photo");
        boolean isVideo = "video".equals(mode);
        String status = evaluateMediaAccess(isVideo);
        if ("denied".equals(status)) {
            String alias = Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU
                ? (isVideo ? "mediaVideo" : "mediaImages")
                : "legacyStorage";
            if (getPermissionState(alias) == PermissionState.GRANTED) {
                status = "granted";
            }
        }
        JSObject ret = new JSObject();
        ret.put("status", status);
        call.resolve(ret);
    }

    @PluginMethod
    public void listMediaAlbums(PluginCall call) {
        final String mode = call.getString("mode", "photo");
        final boolean isVideo = "video".equals(mode);

        ioExecutor.execute(() -> {
            try {
                ContentResolver resolver = getContext().getContentResolver();
                Uri collection = isVideo
                    ? MediaStore.Video.Media.EXTERNAL_CONTENT_URI
                    : MediaStore.Images.Media.EXTERNAL_CONTENT_URI;

                String[] projection = new String[]{
                    MediaStore.MediaColumns._ID,
                    MediaStore.MediaColumns.BUCKET_ID,
                    MediaStore.MediaColumns.BUCKET_DISPLAY_NAME,
                    MediaStore.MediaColumns.DATE_MODIFIED
                };

                String sortOrder = MediaStore.MediaColumns.DATE_MODIFIED + " DESC, " + MediaStore.MediaColumns._ID + " DESC";
                Map<String, JSObject> albumMap = new LinkedHashMap<>();
                Map<String, Integer> counts = new LinkedHashMap<>();
                int totalCount = 0;
                String firstId = null;

                try (Cursor cursor = resolver.query(collection, projection, null, null, sortOrder)) {
                    if (cursor != null) {
                        int idIdx = cursor.getColumnIndex(MediaStore.MediaColumns._ID);
                        int bucketIdIdx = cursor.getColumnIndex(MediaStore.MediaColumns.BUCKET_ID);
                        int bucketNameIdx = cursor.getColumnIndex(MediaStore.MediaColumns.BUCKET_DISPLAY_NAME);

                        while (cursor.moveToNext()) {
                            long itemId = idIdx >= 0 ? cursor.getLong(idIdx) : -1;
                            if (itemId < 0) continue;
                            String itemIdStr = String.valueOf(itemId);
                            if (firstId == null) firstId = itemIdStr;
                            totalCount++;

                            String bucketId = bucketIdIdx >= 0 ? cursor.getString(bucketIdIdx) : null;
                            String bucketName = bucketNameIdx >= 0 ? cursor.getString(bucketNameIdx) : null;
                            if (bucketId == null || bucketId.isEmpty()) bucketId = "other";
                            if (bucketName == null || bucketName.trim().isEmpty()) bucketName = "Otros";

                            if (!albumMap.containsKey(bucketId)) {
                                JSObject album = new JSObject();
                                album.put("id", bucketId);
                                album.put("name", bucketName);
                                album.put("coverId", itemIdStr);
                                album.put("isVideo", isVideo);
                                albumMap.put(bucketId, album);
                                counts.put(bucketId, 1);
                            } else {
                                Integer prev = counts.get(bucketId);
                                counts.put(bucketId, (prev != null ? prev : 0) + 1);
                            }
                        }
                    }
                }

                JSArray albums = new JSArray();
                JSObject allAlbum = new JSObject();
                allAlbum.put("id", "all");
                allAlbum.put("name", "Todo");
                allAlbum.put("count", totalCount);
                allAlbum.put("coverId", firstId != null ? firstId : "");
                allAlbum.put("isVideo", isVideo);
                albums.put(allAlbum);

                for (Map.Entry<String, JSObject> entry : albumMap.entrySet()) {
                    JSObject album = entry.getValue();
                    Integer c = counts.get(entry.getKey());
                    album.put("count", c != null ? c : 0);
                    albums.put(album);
                }

                JSObject res = new JSObject();
                res.put("albums", albums);
                res.put("totalCount", totalCount);
                resolveOnUi(call, res);
            } catch (Exception e) {
                rejectOnUi(call, "ALBUMS_ERROR: " + e.getMessage(), e);
            }
        });
    }

    @PluginMethod
    public void listMediaItems(PluginCall call) {
        final String mode = call.getString("mode", "photo");
        final boolean isVideo = "video".equals(mode);
        final String albumId = call.getString("albumId", "all");
        final int offset = Math.max(0, call.getInt("offset", 0));
        final int limit = Math.max(1, Math.min(200, call.getInt("limit", 90)));

        ioExecutor.execute(() -> {
            try {
                ContentResolver resolver = getContext().getContentResolver();
                Uri collection = isVideo
                    ? MediaStore.Video.Media.EXTERNAL_CONTENT_URI
                    : MediaStore.Images.Media.EXTERNAL_CONTENT_URI;

                List<String> projList = new ArrayList<>();
                projList.add(MediaStore.MediaColumns._ID);
                projList.add(MediaStore.MediaColumns.DISPLAY_NAME);
                projList.add(MediaStore.MediaColumns.MIME_TYPE);
                projList.add(MediaStore.MediaColumns.SIZE);
                projList.add(MediaStore.MediaColumns.DATE_MODIFIED);
                projList.add(MediaStore.MediaColumns.BUCKET_ID);
                projList.add(MediaStore.MediaColumns.BUCKET_DISPLAY_NAME);
                if (isVideo) {
                    projList.add(MediaStore.Video.Media.DURATION);
                }

                String[] projection = projList.toArray(new String[0]);
                String selection = null;
                String[] selectionArgs = null;
                if (albumId != null && !albumId.isEmpty() && !"all".equals(albumId)) {
                    if ("other".equals(albumId)) {
                        selection = MediaStore.MediaColumns.BUCKET_ID + " IS NULL OR " + MediaStore.MediaColumns.BUCKET_ID + " = ''";
                    } else {
                        selection = MediaStore.MediaColumns.BUCKET_ID + " = ?";
                        selectionArgs = new String[]{ albumId };
                    }
                }

                String sortOrder = MediaStore.MediaColumns.DATE_MODIFIED + " DESC, " + MediaStore.MediaColumns._ID + " DESC";
                JSArray items = new JSArray();
                int total = 0;
                int consumed = 0;
                boolean hasMore = false;

                try (Cursor cursor = resolver.query(collection, projection, selection, selectionArgs, sortOrder)) {
                    if (cursor != null) {
                        total = cursor.getCount();
                        int idIdx = cursor.getColumnIndex(MediaStore.MediaColumns._ID);
                        int nameIdx = cursor.getColumnIndex(MediaStore.MediaColumns.DISPLAY_NAME);
                        int mimeIdx = cursor.getColumnIndex(MediaStore.MediaColumns.MIME_TYPE);
                        int sizeIdx = cursor.getColumnIndex(MediaStore.MediaColumns.SIZE);
                        int dateIdx = cursor.getColumnIndex(MediaStore.MediaColumns.DATE_MODIFIED);
                        int bucketIdIdx = cursor.getColumnIndex(MediaStore.MediaColumns.BUCKET_ID);
                        int bucketNameIdx = cursor.getColumnIndex(MediaStore.MediaColumns.BUCKET_DISPLAY_NAME);
                        int durIdx = isVideo ? cursor.getColumnIndex(MediaStore.Video.Media.DURATION) : -1;

                        if (offset < total && cursor.moveToPosition(offset)) {
                            int fetched = 0;
                            do {
                                consumed++;
                                long itemId = idIdx >= 0 ? cursor.getLong(idIdx) : -1;
                                if (itemId < 0) continue;
                                String name = nameIdx >= 0 ? cursor.getString(nameIdx) : "";
                                String mime = mimeIdx >= 0 ? cursor.getString(mimeIdx) : (isVideo ? "video/mp4" : "image/jpeg");
                                long size = sizeIdx >= 0 ? cursor.getLong(sizeIdx) : 0;
                                long dateMod = dateIdx >= 0 ? cursor.getLong(dateIdx) : 0;
                                String bId = bucketIdIdx >= 0 ? cursor.getString(bucketIdIdx) : "";
                                String bName = bucketNameIdx >= 0 ? cursor.getString(bucketNameIdx) : "";
                                long durationMs = durIdx >= 0 ? cursor.getLong(durIdx) : 0;

                                JSObject obj = new JSObject();
                                obj.put("id", String.valueOf(itemId));
                                obj.put("name", name != null ? name : "");
                                obj.put("mimeType", mime != null ? mime : (isVideo ? "video/mp4" : "image/jpeg"));
                                obj.put("size", size);
                                obj.put("dateModified", dateMod);
                                obj.put("durationMs", durationMs);
                                obj.put("albumId", bId != null ? bId : "");
                                obj.put("albumName", bName != null ? bName : "");
                                obj.put("isVideo", isVideo);
                                items.put(obj);
                                fetched++;
                            } while (fetched < limit && cursor.moveToNext());

                            hasMore = (offset + consumed) < total;
                        }
                    }
                }

                JSObject res = new JSObject();
                res.put("items", items);
                res.put("total", total);
                res.put("nextOffset", offset + consumed);
                res.put("hasMore", hasMore);
                resolveOnUi(call, res);
            } catch (Exception e) {
                rejectOnUi(call, "ITEMS_ERROR: " + e.getMessage(), e);
            }
        });
    }

    @PluginMethod
    public void getMediaThumbnail(PluginCall call) {
        final String idStr = call.getString("id", "");
        final String mode = call.getString("mode", "photo");
        final boolean isVideo = "video".equals(mode);
        final int sizePx = Math.max(96, Math.min(480, call.getInt("size", 280)));

        if (idStr == null || idStr.isEmpty()) {
            call.reject("MISSING_ID");
            return;
        }

        final String cacheKey = (isVideo ? "v_" : "i_") + idStr + "_" + sizePx;
        String cached = thumbCache.get(cacheKey);
        if (cached != null) {
            JSObject ret = new JSObject();
            ret.put("dataUrl", cached);
            call.resolve(ret);
            return;
        }

        thumbExecutor.execute(() -> {
            Bitmap bmp = null;
            try {
                long itemId = Long.parseLong(idStr);
                ContentResolver resolver = getContext().getContentResolver();
                Uri base = isVideo
                    ? MediaStore.Video.Media.EXTERNAL_CONTENT_URI
                    : MediaStore.Images.Media.EXTERNAL_CONTENT_URI;
                Uri itemUri = ContentUris.withAppendedId(base, itemId);

                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
                    bmp = resolver.loadThumbnail(itemUri, new Size(sizePx, sizePx), null);
                } else {
                    if (isVideo) {
                        bmp = MediaStore.Video.Thumbnails.getThumbnail(
                            resolver,
                            itemId,
                            MediaStore.Video.Thumbnails.MINI_KIND,
                            null
                        );
                    } else {
                        bmp = MediaStore.Images.Thumbnails.getThumbnail(
                            resolver,
                            itemId,
                            MediaStore.Images.Thumbnails.MINI_KIND,
                            null
                        );
                    }
                }

                if (bmp == null) {
                    rejectOnUi(call, "THUMB_NULL", null);
                    return;
                }

                ByteArrayOutputStream baos = new ByteArrayOutputStream();
                bmp.compress(Bitmap.CompressFormat.JPEG, 68, baos);
                byte[] jpegBytes = baos.toByteArray();
                String dataUrl = "data:image/jpeg;base64," + Base64.encodeToString(jpegBytes, Base64.NO_WRAP);
                thumbCache.put(cacheKey, dataUrl);

                JSObject ret = new JSObject();
                ret.put("dataUrl", dataUrl);
                resolveOnUi(call, ret);
            } catch (Exception e) {
                rejectOnUi(call, "THUMB_ERROR: " + e.getMessage(), e);
            } finally {
                if (bmp != null && !bmp.isRecycled()) {
                    bmp.recycle();
                }
            }
        });
    }

    @PluginMethod
    public void openMediaById(PluginCall call) {
        final String idStr = call.getString("id", "");
        final String mode = call.getString("mode", "photo");
        final boolean isVideo = "video".equals(mode);

        if (idStr == null || idStr.isEmpty()) {
            call.reject("MISSING_ID");
            return;
        }

        ioExecutor.execute(() -> {
            try {
                long itemId = Long.parseLong(idStr);
                Uri base = isVideo
                    ? MediaStore.Video.Media.EXTERNAL_CONTENT_URI
                    : MediaStore.Images.Media.EXTERNAL_CONTENT_URI;
                Uri itemUri = ContentUris.withAppendedId(base, itemId);
                JSObject ret = copyUriToCache(itemUri, call.getString("name"), call.getString("mimeType"));
                resolveOnUi(call, ret);
            } catch (Exception e) {
                rejectOnUi(call, "READ_ERROR: " + e.getMessage(), e);
            }
        });
    }

    @PluginMethod
    public void pickMedia(PluginCall call) {
        String mode = call.getString("mode", "photo");
        boolean isVideo = "video".equals(mode);
        boolean preferGooglePhotos = Boolean.TRUE.equals(call.getBoolean("preferGooglePhotos", false));

        Uri collection = isVideo
            ? MediaStore.Video.Media.EXTERNAL_CONTENT_URI
            : MediaStore.Images.Media.EXTERNAL_CONTENT_URI;
        String mime = isVideo ? "video/*" : "image/*";

        if (preferGooglePhotos) {
            Intent gpIntent = new Intent(Intent.ACTION_PICK);
            gpIntent.setDataAndType(collection, mime);
            gpIntent.setPackage(GOOGLE_PHOTOS_PKG);
            gpIntent.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
            try {
                startActivityForResult(call, gpIntent, "onPickResult");
                return;
            } catch (Exception ignored) {
                // Fall back to standard picker if Google Photos isn't available
            }
        }

        Intent pickIntent = new Intent(Intent.ACTION_PICK);
        pickIntent.setDataAndType(collection, mime);
        pickIntent.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);

        try {
            startActivityForResult(call, pickIntent, "onPickResult");
            return;
        } catch (ActivityNotFoundException ignored) {
            // Try ACTION_PICK with mime only
        } catch (Exception e) {
            call.reject("PICK_LAUNCH_FAILED: " + e.getMessage(), e);
            return;
        }

        Intent mimeOnlyPick = new Intent(Intent.ACTION_PICK);
        mimeOnlyPick.setType(mime);
        mimeOnlyPick.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
        try {
            startActivityForResult(call, mimeOnlyPick, "onPickResult");
            return;
        } catch (ActivityNotFoundException ignored) {
            // Fall through to Android 13+ system photo picker
        } catch (Exception e) {
            call.reject("PICK_LAUNCH_FAILED: " + e.getMessage(), e);
            return;
        }

        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
            Intent photoPicker = new Intent(MediaStore.ACTION_PICK_IMAGES);
            photoPicker.setType(mime);
            try {
                startActivityForResult(call, photoPicker, "onPickResult");
                return;
            } catch (Exception e) {
                call.reject("NO_GALLERY_APP: " + e.getMessage(), e);
                return;
            }
        }

        call.reject("NO_GALLERY_APP");
    }

    private JSObject copyUriToCache(Uri pickedUri, String hintName, String hintMime) throws Exception {
        ContentResolver resolver = getContext().getContentResolver();
        String mimeType = resolver.getType(pickedUri);
        if (mimeType == null || mimeType.isEmpty()) {
            mimeType = hintMime;
        }
        String displayName = queryDisplayName(resolver, pickedUri);
        if (displayName == null || displayName.trim().isEmpty()) {
            displayName = hintName;
        }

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
                throw new Exception("OPEN_FAILED");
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
        return ret;
    }

    private void resolveOnUi(PluginCall call, JSObject data) {
        Activity activity = getActivity();
        if (activity != null) {
            activity.runOnUiThread(() -> call.resolve(data));
        } else {
            call.resolve(data);
        }
    }

    private void rejectOnUi(PluginCall call, String msg, Exception e) {
        Activity activity = getActivity();
        if (activity != null) {
            activity.runOnUiThread(() -> {
                if (e != null) call.reject(msg, e);
                else call.reject(msg);
            });
        } else {
            if (e != null) call.reject(msg, e);
            else call.reject(msg);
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
                JSObject ret = copyUriToCache(pickedUri, null, null);
                resolveOnUi(call, ret);
            } catch (Exception e) {
                rejectOnUi(call, "READ_ERROR: " + e.getMessage(), e);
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
                    rejectOnUi(call, "Source file does not exist", null);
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
                        rejectOnUi(call, "MediaStore insert failed", null);
                        return;
                    }

                    try (InputStream in = new FileInputStream(srcFile); OutputStream out = resolver.openOutputStream(itemUri)) {
                        if (out == null) {
                            rejectOnUi(call, "MediaStore stream failed", null);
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
                    resolveOnUi(call, res);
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
                    resolveOnUi(call, res);
                }
            } catch (Exception e) {
                rejectOnUi(call, "SAVE_ERROR: " + e.getMessage(), e);
            }
        });
    }

    @PluginMethod
    public void getDeviceName(PluginCall call) {
        String name = null;
        try {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.N_MR1) {
                name = Settings.Global.getString(getContext().getContentResolver(), Settings.Global.DEVICE_NAME);
            }
        } catch (Exception ignored) {
            // Fall through
        }

        if (name == null || name.trim().isEmpty()) {
            try {
                name = Settings.Secure.getString(getContext().getContentResolver(), "bluetooth_name");
            } catch (Exception ignored) {
                // Fall through
            }
        }

        if (name == null || name.trim().isEmpty()) {
            String manufacturer = Build.MANUFACTURER != null ? Build.MANUFACTURER.trim() : "";
            String model = Build.MODEL != null ? Build.MODEL.trim() : "";
            if (!manufacturer.isEmpty() && !model.isEmpty()) {
                if (model.toLowerCase().startsWith(manufacturer.toLowerCase())) {
                    name = model;
                } else {
                    String cap = manufacturer.substring(0, 1).toUpperCase() + manufacturer.substring(1);
                    name = cap + " " + model;
                }
            } else {
                name = !model.isEmpty() ? model : manufacturer;
            }
        }

        JSObject ret = new JSObject();
        ret.put("name", name != null ? name.trim() : "");
        call.resolve(ret);
    }

    @PluginMethod
    public void setNativeTheme(PluginCall call) {
        String theme = call.getString("theme", "dark");
        boolean isDark = !"light".equals(theme);
        int bgColor = Color.parseColor(isDark ? "#111214" : "#FAF9F6");

        try {
            SharedPreferences prefs = getContext().getSharedPreferences("wm_prefs", Activity.MODE_PRIVATE);
            prefs.edit().putString("theme", isDark ? "dark" : "light").apply();
        } catch (Exception ignored) {
            // Ignore
        }

        Activity activity = getActivity();
        if (activity != null) {
            activity.runOnUiThread(() -> {
                Window window = activity.getWindow();
                if (window != null) {
                    window.setBackgroundDrawable(new ColorDrawable(bgColor));
                    window.setStatusBarColor(bgColor);
                    window.setNavigationBarColor(bgColor);
                    View decor = window.getDecorView();
                    if (decor != null) {
                        decor.setBackgroundColor(bgColor);
                    }
                }
                if (getBridge() != null && getBridge().getWebView() != null) {
                    getBridge().getWebView().setBackgroundColor(bgColor);
                }
            });
        }

        call.resolve();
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
