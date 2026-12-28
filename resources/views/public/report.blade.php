<!DOCTYPE html>
<html lang="id">
<head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <title>Laporkan Situs — {{ $siteName }} | INAmikro</title>
    <link rel="preconnect" href="https://fonts.googleapis.com">
    <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
    <link href="https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@400;500;600;700;800&display=swap" rel="stylesheet">
    <style>
        :root {
            --page-bg: #fff8f7;
            --surface: #ffffff;
            --border-soft: rgba(148, 163, 184, .22);
            --border-mid: rgba(148, 163, 184, .38);
            --text-main: #0f172a;
            --text-muted: #475569;
            --text-faint: #64748b;
            --brand: #dc2626;
            --brand-dark: #991b1b;
            --brand-soft: #fee2e2;
            --ok-bg: #ecfdf5;
            --ok-border: #a7f3d0;
            --ok-text: #065f46;
            --font: "Plus Jakarta Sans", ui-sans-serif, system-ui, sans-serif;
        }

        * { box-sizing: border-box; }
        html, body { min-height: 100%; }
        body {
            margin: 0;
            font-family: var(--font);
            color: var(--text-main);
            background:
                radial-gradient(960px 440px at 85% -10%, #ffe7e1 0%, rgba(255, 231, 225, 0) 60%),
                var(--page-bg);
            -webkit-font-smoothing: antialiased;
            display: flex;
            flex-direction: column;
        }
        a { color: inherit; text-decoration: none; }
        button { font: inherit; cursor: pointer; }

        .topbar {
            height: 70px;
            display: flex;
            align-items: center;
            justify-content: space-between;
            padding: 0 28px;
            background: rgba(255, 255, 255, .86);
            backdrop-filter: blur(12px);
            border-bottom: 1px solid var(--border-soft);
        }
        .brand-logo {
            height: 34px;
            width: auto;
            max-width: 170px;
            object-fit: contain;
            display: block;
            mix-blend-mode: multiply;
        }
        .back-link {
            display: inline-flex;
            align-items: center;
            gap: 6px;
            padding: 8px 14px;
            border-radius: 10px;
            border: 1px solid var(--border-mid);
            background: #fff;
            font-size: 13px;
            font-weight: 600;
            color: var(--text-main);
            transition: .16s;
        }
        .back-link:hover {
            border-color: var(--brand);
            color: var(--brand);
        }

        .shell {
            flex: 1;
            display: grid;
            place-items: center;
            padding: 32px 20px 56px;
        }
        .card {
            width: 100%;
            max-width: 560px;
            background: var(--surface);
            border: 1px solid var(--border-soft);
            border-radius: 22px;
            box-shadow: 0 18px 44px rgba(15, 23, 42, .07);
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
        h1 {
            margin: 0;
            font-size: 24px;
            font-weight: 800;
            letter-spacing: -.02em;
            line-height: 1.2;
        }
        .lead {
            margin: 8px 0 20px;
            font-size: 13.5px;
            color: var(--text-muted);
            line-height: 1.6;
        }

        .target-box {
            padding: 12px 15px;
            border-radius: 12px;
            background: #f8fafc;
            border: 1px solid var(--border-soft);
            margin-bottom: 22px;
        }
        .target-box small {
            display: block;
            font-size: 11px;
            font-weight: 700;
            text-transform: uppercase;
            letter-spacing: .06em;
            color: var(--text-faint);
            margin-bottom: 3px;
        }
        .target-box b {
            display: block;
            font-size: 15px;
            color: var(--text-main);
        }
        .target-box span {
            display: block;
            font-size: 12px;
            color: var(--text-muted);
            word-break: break-all;
            margin-top: 2px;
        }

        .alert-ok {
            padding: 16px 18px;
            border-radius: 14px;
            background: var(--ok-bg);
            border: 1px solid var(--ok-border);
            color: var(--ok-text);
            margin-bottom: 20px;
        }
        .alert-ok b {
            display: block;
            font-size: 14px;
            margin-bottom: 4px;
        }
        .alert-ok p {
            margin: 0;
            font-size: 13px;
            line-height: 1.55;
        }

        .field { margin-bottom: 16px; }
        .field label {
            display: block;
            font-size: 12.5px;
            font-weight: 700;
            color: var(--text-main);
            margin-bottom: 6px;
        }
        .input, .select, .textarea {
            width: 100%;
            font: inherit;
            font-size: 13.5px;
            color: var(--text-main);
            background: #fff;
            border: 1px solid var(--border-mid);
            border-radius: 11px;
            padding: 10px 13px;
            outline: 0;
            transition: .16s;
        }
        .textarea {
            resize: vertical;
            min-height: 112px;
            line-height: 1.6;
        }
        .input:focus, .select:focus, .textarea:focus {
            border-color: var(--brand);
            box-shadow: 0 0 0 3px rgba(220, 38, 38, .1);
        }
        .is-invalid { border-color: var(--brand); }
        .hint {
            margin: 5px 0 0;
            font-size: 11.5px;
            color: var(--text-faint);
            line-height: 1.45;
        }
        .field-error {
            margin: 5px 0 0;
            font-size: 12px;
            font-weight: 600;
            color: var(--brand);
        }

        .review-note {
            display: flex;
            gap: 10px;
            padding: 12px 14px;
            border-radius: 12px;
            background: #fffbeb;
            border: 1px solid #fde68a;
            color: #92400e;
            font-size: 12px;
            line-height: 1.55;
            margin: 18px 0;
        }

        .actions {
            display: flex;
            gap: 10px;
            flex-wrap: wrap;
        }
        .btn-primary {
            flex: 1;
            min-width: 180px;
            border: 0;
            border-radius: 12px;
            padding: 12px 18px;
            font-size: 14px;
            font-weight: 700;
            background: var(--brand);
            color: #fff;
            box-shadow: 0 10px 22px rgba(220, 38, 38, .24);
            transition: .16s;
        }
        .btn-primary:hover { background: var(--brand-dark); }
        .btn-secondary {
            display: inline-flex;
            align-items: center;
            justify-content: center;
            padding: 12px 18px;
            border-radius: 12px;
            border: 1px solid var(--border-mid);
            background: #fff;
            color: var(--text-main);
            font-size: 13.5px;
            font-weight: 600;
        }
        .btn-secondary:hover {
            border-color: var(--text-main);
        }

        .hp-field {
            position: absolute;
            left: -9999px;
            width: 1px;
            height: 1px;
            opacity: 0;
            pointer-events: none;
        }

        @media (max-width: 560px) {
            .topbar { padding: 0 16px; }
            .card { padding: 24px 18px; }
        }
    </style>
</head>
<body>
    <header class="topbar">
        <a href="{{ $siteUrl }}">
            <img src="{{ asset('images/logo.png') }}" alt="INAmikro" class="brand-logo">
        </a>
        <a href="{{ $siteUrl }}" class="back-link">← Kembali ke situs</a>
    </header>

    <main class="shell">
        <section class="card" aria-labelledby="report-heading">
            <span class="eyebrow">Keamanan Ekosistem INAmikro</span>
            <h1 id="report-heading">Laporkan Situs UMKM</h1>
            <p class="lead">
                Menemukan kejanggalan, indikasi penipuan, atau konten terlarang? Sampaikan laporan Anda agar tim pendamping INAmikro dapat meninjau situs ini secara objektif.
            </p>

            <div class="target-box">
                <small>Situs yang dilaporkan</small>
                <b>{{ $siteName }}</b>
                <span>{{ $siteUrl }}</span>
            </div>

            @if (session('report_submitted'))
                <div class="alert-ok" role="status">
                    <b>Laporan Anda sudah kami terima.</b>
                    <p>Tim admin pendamping INAmikro akan meninjau laporan ini terlebih dahulu sebelum mengambil keputusan atau tindakan lebih lanjut.</p>
                </div>
                <div class="actions">
                    <a href="{{ $siteUrl }}" class="btn-secondary" style="flex:1">Kembali ke {{ $siteName }}</a>
                </div>
            @else
                <form method="POST" action="{{ route('public.site.report.store', ['slug' => $site->slug]) }}" novalidate>
                    @csrf

                    <div class="hp-field" aria-hidden="true">
                        <label for="website">Website</label>
                        <input id="website" name="website" type="text" tabindex="-1" autocomplete="off" value="">
                    </div>

                    <div class="field">
                        <label for="reason_category">Kategori kejanggalan</label>
                        <select
                            id="reason_category"
                            name="reason_category"
                            class="select @error('reason_category') is-invalid @enderror"
                            required
                        >
                            <option value="">— Pilih kategori —</option>
                            @foreach ($categories as $key => $label)
                                <option value="{{ $key }}" @selected(old('reason_category') === $key)>{{ $label }}</option>
                            @endforeach
                        </select>
                        @error('reason_category')
                            <p class="field-error">{{ $message }}</p>
                        @enderror
                    </div>

                    <div class="field">
                        <label for="description">Detail kejanggalan</label>
                        <textarea
                            id="description"
                            name="description"
                            class="textarea @error('description') is-invalid @enderror"
                            placeholder="Jelaskan apa yang janggal pada situs ini (misalnya: berisi tautan mencurigakan, promosi judi online, atau usaha tidak sesuai)..."
                            required
                        >{{ old('description') }}</textarea>
                        <p class="hint">Minimal 10 karakter, maksimal 1000 karakter.</p>
                        @error('description')
                            <p class="field-error">{{ $message }}</p>
                        @enderror
                    </div>

                    <div class="field">
                        <label for="reporter_contact">Kontak pelapor (Opsional)</label>
                        <input
                            id="reporter_contact"
                            name="reporter_contact"
                            type="text"
                            class="input @error('reporter_contact') is-invalid @enderror"
                            value="{{ old('reporter_contact') }}"
                            placeholder="Email atau nomor WhatsApp (jika bersedia dihubungi admin)"
                        >
                        @error('reporter_contact')
                            <p class="field-error">{{ $message }}</p>
                        @enderror
                    </div>

                    <div class="review-note">
                        <span>Laporan tidak langsung menurunkan situs secara otomatis. Admin INAmikro akan meninjau bukti dan isi situs terlebih dahulu agar adil bagi pelapor maupun pelaku UMKM.</span>
                    </div>

                    <div class="actions">
                        <button type="submit" class="btn-primary">Kirim Laporan ke Admin</button>
                        <a href="{{ $siteUrl }}" class="btn-secondary">Batal</a>
                    </div>
                </form>
            @endif
        </section>
    </main>
</body>
</html>
