<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Symfony\Component\HttpFoundation\Response;

class EnsureRole
{
    /**
     * Handle an incoming request and verify the authenticated user's role.
     *
     * @param  Closure(Request): Response  $next
     */
    public function handle(Request $request, Closure $next, string $role): Response
    {
        $user = $request->user();

        if ($user === null) {
            if ($request->expectsJson() || $request->is('api/*')) {
                abort(401);
            }

            return redirect()->route('login');
        }

        if ($user->isSuspended()) {
            $reason = trim((string) ($user->suspended_reason ?? ''));
            $message = $reason !== ''
                ? "Akun Anda sedang dibekukan oleh admin INAmikro. Alasan: {$reason}"
                : 'Akun Anda sedang dibekukan oleh admin INAmikro.';

            if ($request->expectsJson() || $request->is('api/*')) {
                abort(403, $message);
            }

            Auth::logout();
            $request->session()->invalidate();
            $request->session()->regenerateToken();

            return redirect()->route('login')->withErrors(['email' => $message]);
        }

        if ($user->role !== $role) {
            if ($request->expectsJson() || $request->is('api/*')) {
                abort(403, 'Akses ditolak.');
            }

            if ($role === 'umkm' && $user->role === 'admin') {
                return redirect()->route('admin');
            }

            abort(403, 'Akses ditolak.');
        }

        return $next($request);
    }
}
