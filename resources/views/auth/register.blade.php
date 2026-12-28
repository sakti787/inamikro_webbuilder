<!DOCTYPE html>
<html lang="id">
<head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <title>Daftar Akun UMKM — INAweb Studio</title>
    <link rel="preconnect" href="https://fonts.googleapis.com">
    <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
    <link href="https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@400;500;600;700;800&display=swap" rel="stylesheet">
    <style>
        :root {
            --page-bg: #fff8f7;
            --surface-strong: #ffffff;
            --border-soft: rgba(148, 163, 184, .18);
            --border-mid: rgba(148, 163, 184, .34);
            --text-main: #0f172a;
            --text-muted: #475569;
            --text-faint: #94a3b8;
            --brand: #dc2626;
            --brand-dark: #991b1b;
            --brand-soft: #fee2e2;
            --shadow-soft: 0 18px 45px rgba(15, 23, 42, .08);
            --r-lg: 24px;
            --font: "Plus Jakarta Sans", ui-sans-serif, system-ui, sans-serif;
        }

        * { box-sizing: border-box; }
        html, body { min-height: 100%; }
        body {
            margin: 0;
            font-family: var(--font);
            color: var(--text-main);
            background:
                radial-gradient(1100px 480px at 82% -10%, #ffe7e1 0%, rgba(255, 231, 225, 0) 60%),
                radial-gradient(760px 420px at 4% 108%, #fdece5 0%, rgba(253, 236, 229, 0) 62%),
                var(--page-bg);
            -webkit-font-smoothing: antialiased;
            display: flex;
            flex-direction: column;
        }
        a { color: inherit; text-decoration: none; }
        button { font: inherit; cursor: pointer; }

        .topbar {
            height: 72px;
            display: flex;
            align-items: center;
            justify-content: space-between;
            padding: 0 28px;
            background: rgba(255, 248, 247, .78);
            backdrop-filter: blur(14px);
            border-bottom: 1px solid var(--border-soft);
        }
        .brand {
            display: flex;
            align-items: center;
            gap: 10px;
        }
        .brand-logo {
            height: 36px;
            width: auto;
            max-width: 180px;
            object-fit: contain;
            display: block;
            mix-blend-mode: multiply;
        }
        .brand-mark {
            width: 34px;
            height: 34px;
            border-radius: 11px;
            display: grid;
            place-items: center;
            background: linear-gradient(150deg, var(--brand), #b91c1c);
            color: #fff;
            font-weight: 800;
            font-size: 19px;
            box-shadow: 0 8px 18px rgba(220, 38, 38, .28);
        }
        .brand-text {
            font-weight: 600;
            font-size: 16px;
            letter-spacing: -.01em;
        }
        .brand-text strong { font-weight: 800; }
        .brand-text em {
            font-style: normal;
            color: var(--text-faint);
            font-weight: 500;
            margin-left: 2px;
        }
        .pill {
            display: inline-flex;
            align-items: center;
            padding: 6px 12px;
            border-radius: 999px;
            font-size: 12px;
            font-weight: 700;
            background: var(--brand-soft);
            color: var(--brand-dark);
        }

        .auth-shell {
            flex: 1;
            display: grid;
            place-items: center;
            padding: 32px 20px 48px;
        }
        .auth-card {
            width: 100%;
            max-width: 480px;
            background: var(--surface-strong);
            border: 1px solid var(--border-soft);
            border-radius: var(--r-lg);
            box-shadow: var(--shadow-soft);
            padding: 32px;
        }
        .eyebrow {
            display: inline-block;
            font-size: 11px;
            font-weight: 800;
            letter-spacing: .14em;
            text-transform: uppercase;
            color: var(--brand);
            margin-bottom: 8px;
        }
        .auth-card h1 {
            margin: 0;
            font-size: 24px;
            font-weight: 800;
            letter-spacing: -.02em;
            line-height: 1.2;
        }
        .lead {
            margin: 8px 0 24px;
            font-size: 13.5px;
            color: var(--text-muted);
            line-height: 1.55;
        }

        .field { margin-bottom: 16px; }
        .field label {
            display: block;
            font-size: 12px;
            font-weight: 700;
            color: var(--text-muted);
            margin-bottom: 6px;
        }
        .input {
            width: 100%;
            font: inherit;
            font-size: 13.5px;
            color: var(--text-main);
            background: #fff;
            border: 1px solid var(--border-mid);
            border-radius: 10px;
            padding: 10px 12px;
            transition: .16s;
            outline: 0;
        }
        .input:focus {
            border-color: var(--brand);
            box-shadow: 0 0 0 3px rgba(220, 38, 38, .10);
        }
        .input.is-invalid {
            border-color: var(--brand);
        }
        .hint {
            margin: 5px 0 0;
            font-size: 11px;
            color: var(--text-faint);
            line-height: 1.45;
        }
        .field-error {
            margin: 5px 0 0;
            font-size: 11.5px;
            font-weight: 600;
            color: var(--brand);
        }

        .row2 {
            display: grid;
            grid-template-columns: 1fr 1fr;
            gap: 12px;
        }

        .btn-primary {
            width: 100%;
            border: 0;
            border-radius: 12px;
            padding: 12px 18px;
            margin-top: 6px;
            font-size: 14px;
            font-weight: 700;
            background: var(--brand);
            color: #fff;
            box-shadow: 0 10px 22px rgba(220, 38, 38, .28);
            transition: .18s;
        }
        .btn-primary:hover { background: var(--brand-dark); }

        .auth-footer {
            margin-top: 22px;
            padding-top: 18px;
            border-top: 1px solid var(--border-soft);
            text-align: center;
            font-size: 13px;
            color: var(--text-muted);
        }
        .auth-footer a {
            color: var(--brand);
            font-weight: 700;
        }
        .auth-footer a:hover { text-decoration: underline; }

        @media (max-width: 560px) {
            .topbar { padding: 0 16px; }
            .brand-logo { height: 28px; max-width: 145px; }
            .pill { display: none; }
            .auth-card { padding: 24px 20px; }
            .row2 { grid-template-columns: 1fr; gap: 0; }
        }
    </style>
</head>
<body>
    <header class="topbar">
        <a class="brand" href="{{ route('login') }}">
            <img src="{{ asset('images/logo.png') }}" alt="INAmikro" class="brand-logo" />
        </a>
        <span class="pill">Gratis untuk anggota INAmikro</span>
    </header>

    <main class="auth-shell">
        <section class="auth-card" aria-labelledby="register-heading">
            <span class="eyebrow">Pendaftaran UMKM</span>
            <h1 id="register-heading">Daftar Akun UMKM</h1>
            <p class="lead">Buat website usaha Anda dalam hitungan menit tanpa perlu keahlian teknis.</p>

            <form method="POST" action="{{ route('register') }}" novalidate>
                @csrf

                <div class="field">
                    <label for="name">Nama Lengkap</label>
                    <input
                        id="name"
                        name="name"
                        type="text"
                        class="input @error('name') is-invalid @enderror"
                        value="{{ old('name') }}"
                        placeholder="Contoh: Sari Dewi"
                        required
                        autofocus
                        autocomplete="name"
                    >
                    @error('name')
                        <p class="field-error">{{ $message }}</p>
                    @enderror
                </div>

                <div class="field">
                    <label for="business_name">Nama Usaha</label>
                    <input
                        id="business_name"
                        name="business_name"
                        type="text"
                        class="input @error('business_name') is-invalid @enderror"
                        value="{{ old('business_name') }}"
                        placeholder="Contoh: Warung Mbak Sari"
                        required
                    >
                    <p class="hint">Alamat situs (/inamikro/...) dibuat otomatis dan unik oleh sistem berdasarkan nama usaha Anda.</p>
                    @error('business_name')
                        <p class="field-error">{{ $message }}</p>
                    @enderror
                </div>

                <div class="field">
                    <label for="email">Email</label>
                    <input
                        id="email"
                        name="email"
                        type="email"
                        class="input @error('email') is-invalid @enderror"
                        value="{{ old('email') }}"
                        placeholder="nama@usaha.com"
                        required
                        autocomplete="email"
                    >
                    @error('email')
                        <p class="field-error">{{ $message }}</p>
                    @enderror
                </div>

                <div class="row2">
                    <div class="field">
                        <label for="password">Kata Sandi</label>
                        <input
                            id="password"
                            name="password"
                            type="password"
                            class="input @error('password') is-invalid @enderror"
                            placeholder="Minimal 8 karakter"
                            required
                            autocomplete="new-password"
                        >
                        @error('password')
                            <p class="field-error">{{ $message }}</p>
                        @enderror
                    </div>

                    <div class="field">
                        <label for="password_confirmation">Konfirmasi Kata Sandi</label>
                        <input
                            id="password_confirmation"
                            name="password_confirmation"
                            type="password"
                            class="input"
                            placeholder="Ulangi kata sandi"
                            required
                            autocomplete="new-password"
                        >
                    </div>
                </div>

                <button type="submit" class="btn-primary">Daftar Sekarang</button>
            </form>

            <p class="auth-footer">
                Sudah punya akun?
                <a href="{{ route('login') }}">Masuk di sini</a>
            </p>
        </section>
    </main>
</body>
</html>
