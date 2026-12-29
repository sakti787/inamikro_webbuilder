<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Requests\Api\UploadMediaRequest;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Storage;
use Illuminate\Validation\ValidationException;

class MediaApiController extends Controller
{
    /**
     * Maximum number of uploaded image files allowed per UMKM account.
     */
    public const int MAX_FILES_PER_USER = 50;

    /**
     * Maximum combined storage size (in bytes) allowed per UMKM account (50 MB).
     */
    public const int MAX_TOTAL_BYTES_PER_USER = 50 * 1024 * 1024;

    /**
     * Store an uploaded image in the authenticated UMKM user's tenant directory on the public disk.
     */
    public function store(UploadMediaRequest $request): JsonResponse
    {
        $userId = $request->user()->id;
        $directory = 'sites/'.$userId;
        $disk = Storage::disk('public');
        $incomingBytes = (int) ($request->file('image')->getSize() ?: 0);

        $existingFiles = $disk->files($directory);
        $totalBytes = 0;

        foreach ($existingFiles as $existingFile) {
            $totalBytes += (int) $disk->size($existingFile);
        }

        if (count($existingFiles) >= self::MAX_FILES_PER_USER) {
            throw ValidationException::withMessages([
                'image' => [
                    'Kuota jumlah gambar Anda sudah mencapai batas maksimal ('.self::MAX_FILES_PER_USER.' file). Hapus foto lama yang tidak terpakai terlebih dahulu.',
                ],
            ]);
        }

        if (($totalBytes + $incomingBytes) > self::MAX_TOTAL_BYTES_PER_USER) {
            throw ValidationException::withMessages([
                'image' => [
                    'Kuota penyimpanan gambar Anda sudah mencapai batas maksimal (50 MB). Hapus foto lama yang tidak terpakai terlebih dahulu.',
                ],
            ]);
        }

        $path = $request->file('image')->store($directory, 'public');

        return response()->json([
            'url' => '/storage/'.$path,
        ], 201);
    }

    /**
     * Delete a media file owned by the authenticated UMKM user after enforcing strict path checks.
     */
    public function destroy(Request $request): JsonResponse
    {
        $validated = $request->validate(
            [
                'url' => ['required', 'string', 'max:1000'],
            ],
            [
                'url.required' => 'URL gambar wajib diisi.',
                'url.string' => 'URL gambar harus berupa teks.',
                'url.max' => 'URL gambar maksimal 1000 karakter.',
            ],
        );

        $url = $validated['url'];
        $expectedPrefix = '/storage/sites/'.$request->user()->id.'/';

        if ($this->hasUnsafePath($url) || ! str_starts_with($url, $expectedPrefix)) {
            abort(403, 'Akses ditolak.');
        }

        $filename = substr($url, strlen($expectedPrefix));

        if ($filename === '.' || $filename === '..' || preg_match('/^[A-Za-z0-9._-]+$/', $filename) !== 1) {
            abort(403, 'Akses ditolak.');
        }

        $relativePath = substr($url, strlen('/storage/'));
        Storage::disk('public')->delete($relativePath);

        return response()->json([
            'deleted' => true,
        ]);
    }

    /**
     * Detect directory traversal tokens, backslashes, null bytes, or URL-encoded traversal sequences.
     */
    private function hasUnsafePath(string $url): bool
    {
        if (str_contains($url, '..') || str_contains($url, '\\') || str_contains($url, "\0")) {
            return true;
        }

        if (preg_match('/%(?:2e|5c|00)/i', $url) === 1) {
            return true;
        }

        $decoded = rawurldecode($url);

        return str_contains($decoded, '..') || str_contains($decoded, '\\') || str_contains($decoded, "\0");
    }
}
