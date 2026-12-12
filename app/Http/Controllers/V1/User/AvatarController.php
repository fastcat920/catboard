<?php

namespace App\Http\Controllers\V1\User;

use App\Models\User;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\RateLimiter;
use Illuminate\Support\Facades\Storage;

class AvatarController
{
    public function show(string $name)
    {
        abort_unless(preg_match('/^[a-f0-9]{32}\.webp$/D', $name), 404);
        $bytes = Storage::disk('local')->get('avatars/' . $name);
        abort_unless($bytes, 404);
        return response($bytes, 200, [
            'Content-Type' => 'image/webp',
            'Cache-Control' => 'private, max-age=3600',
            'X-Content-Type-Options' => 'nosniff',
        ]);
    }

    public function upload(Request $request)
    {
        $key = 'avatar:' . $request->user['id'];
        abort_if(RateLimiter::tooManyAttempts($key, 5), 429);
        RateLimiter::hit($key, 60);
        $request->validate(['avatar' => 'required|file|max:5120|mimes:jpg,jpeg,png,webp|dimensions:max_width=4096,max_height=4096']);
        abort_unless(function_exists('imagewebp'), 503, 'WebP encoding unavailable');
        $image = @imagecreatefromstring($request->file('avatar')->get());
        abort_unless($image, 422);
        $size = min(imagesx($image), imagesy($image));
        $thumb = imagecreatetruecolor(256, 256);
        imagealphablending($thumb, false);
        imagesavealpha($thumb, true);
        imagecopyresampled($thumb, $image, 0, 0, intdiv(imagesx($image)-$size, 2),
            intdiv(imagesy($image)-$size, 2), 256, 256, $size, $size);
        ob_start();
        try {
            $ok = imagewebp($thumb, null, 85);
            $bytes = ob_get_contents();
        } finally {
            ob_end_clean();
        }
        abort_unless($ok && $bytes, 500);
        $name = bin2hex(random_bytes(16)) . '.webp';
        $disk = Storage::disk('local');
        abort_unless($disk->put('avatars/' . $name, $bytes), 500);
        try {
            $this->replace($request, $name);
        } catch (\Throwable $error) {
            $disk->delete('avatars/' . $name);
            throw $error;
        }
        return response(['data' => '/api/v1/guest/avatar/' . $name]);
    }

    public function remove(Request $request)
    {
        $this->replace($request, null);
        return response(['data' => null]);
    }

    private function replace(Request $request, ?string $name): void
    {
        $old = DB::transaction(function () use ($request, $name) {
            $user = User::whereKey($request->user['id'])->lockForUpdate()->firstOrFail();
            abort_if($user->deleted_at, 403);
            $old = $user->avatar_path;
            $user->avatar_path = $name;
            $user->saveOrFail();
            return $old;
        });
        if ($old) {
            rescue(fn () => Storage::disk('local')->delete('avatars/' . $old));
        }
    }
}
