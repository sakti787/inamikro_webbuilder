<?php

namespace App\Services;

class ContentModerationService
{
    /**
     * Unambiguous prohibited terms checked with word boundaries after leetspeak normalization.
     *
     * @var array<int, array{pattern: string, label: string}>
     */
    private const array PROHIBITED_PATTERNS = [
        ['pattern' => '/\b(judol|judi\s*online|judi|perjudian|bandar\s*judi)\b/iu', 'label' => 'judi online'],
        ['pattern' => '/\b(slot\s*(gacor|online|88|77|138|303|500|terpercaya|resmi|dana|pulsa|jp|maxwin|pragmatic|pg|hari\s*ini|zeus|olympus|mahjong|hoki|vip|server|depo)|(situs|agen|link|daftar|main|bocoran)\s*slot)\b/iu', 'label' => 'slot online'],
        ['pattern' => '/\b(gacor|maxwin|jp\s*maxwin|scatter\s*hitam|rtp\s*live|rtp\s*slot|pola\s*gacor|depo\s*pulsa|deposit\s*dana|wd\s*kilat)\b/iu', 'label' => 'indikasi judi/slot'],
        ['pattern' => '/\b(togel|toto\s*(macau|hk|sgp|sdy|4d|togel|gelap|online|slot)|pasang\s*angka|keluaran\s*(hk|sgp|sdy)|prediksi\s*(hk|sgp|sdy))\b/iu', 'label' => 'togel'],
        ['pattern' => '/\b(casino|kasino|sbobet|dominoqq|bandarq|baccarat|roulette|mix\s*parlay|parlay|taruhan\s*bola|taruhan\s*online|judi\s*bola)\b/iu', 'label' => 'kasino/taruhan'],
        ['pattern' => '/\b(pragmatic\s*play|pg\s*soft|mahjong\s*ways|gates\s*of\s*olympus|sweet\s*bonanza|spaceman\s*slot|zeus\s*138)\b/iu', 'label' => 'permainan judi'],
        ['pattern' => '/\b(bokep|pornografi|porno|open\s*bo|video\s*call\s*sex)\b/iu', 'label' => 'konten dewasa'],
        ['pattern' => '/\b(pinjol\s*ilegal|joki\s*galbay|dana\s*talangan\s*ilegal|uang\s*palsu|ijazah\s*palsu)\b/iu', 'label' => 'aktivitas ilegal'],
    ];

    /**
     * Compact obfuscation patterns (catches dot/dash/space-separated tricks like "j.u.d.i.o.n.l.i.n.e" or "s.l.o.t.g.a.c.o.r").
     *
     * @var array<int, array{token: string, label: string}>
     */
    private const array COMPACT_OBFUSCATED_TOKENS = [
        ['token' => 'judionline', 'label' => 'judi online'],
        ['token' => 'slotgacor', 'label' => 'slot online'],
        ['token' => 'slotonline', 'label' => 'slot online'],
        ['token' => 'slot88', 'label' => 'slot online'],
        ['token' => 'maxwin', 'label' => 'indikasi judi/slot'],
        ['token' => 'sbobet', 'label' => 'kasino/taruhan'],
        ['token' => 'dominoqq', 'label' => 'kasino/taruhan'],
        ['token' => 'bandarq', 'label' => 'kasino/taruhan'],
        ['token' => 'pragmaticplay', 'label' => 'permainan judi'],
        ['token' => 'gatesofolympus', 'label' => 'permainan judi'],
        ['token' => 'mahjongways', 'label' => 'permainan judi'],
        ['token' => 'totomacau', 'label' => 'togel'],
        ['token' => 'pinjolilegal', 'label' => 'aktivitas ilegal'],
    ];

    /**
     * Inspect site content and optional rendered HTML for prohibited gambling, illegal, or adult material.
     *
     * @param  array<string, mixed>  $content
     * @return array{flagged: bool, matches: array<int, string>, reason: string|null}
     */
    public static function inspect(array $content, ?string $renderedHtml = null): array
    {
        $corpus = self::collectCorpus($content, $renderedHtml);
        if ($corpus === '') {
            return ['flagged' => false, 'matches' => [], 'reason' => null];
        }

        $decoded = self::decodeLeetspeak($corpus);
        $compact = preg_replace('/[^a-z0-9]+/u', '', mb_strtolower($decoded)) ?? '';
        $foundLabels = [];

        foreach (self::PROHIBITED_PATTERNS as $rule) {
            if (preg_match($rule['pattern'], $corpus) === 1 || preg_match($rule['pattern'], $decoded) === 1) {
                $foundLabels[$rule['label']] = true;
            }
        }

        foreach (self::COMPACT_OBFUSCATED_TOKENS as $rule) {
            if (str_contains($compact, $rule['token'])) {
                $foundLabels[$rule['label']] = true;
            }
        }

        if ($foundLabels === []) {
            return ['flagged' => false, 'matches' => [], 'reason' => null];
        }

        $matches = array_keys($foundLabels);
        $labelList = implode(', ', $matches);

        return [
            'flagged' => true,
            'matches' => $matches,
            'reason' => "Konten ditolak karena terdeteksi indikasi materi terlarang ({$labelList}). Situs INAmikro hanya untuk usaha UMKM yang sah.",
        ];
    }

    /**
     * Extract all user-supplied text fields plus visible text from rendered HTML (excluding styles and scripts).
     *
     * @param  array<string, mixed>  $content
     */
    private static function collectCorpus(array $content, ?string $renderedHtml): string
    {
        $parts = [];

        foreach (['nama', 'tagline', 'kategori', 'deskripsi', 'alamat', 'jam', 'wa', 'ig', 'tiktok', 'fb', 'shopee', 'tokopedia'] as $field) {
            if (isset($content[$field]) && is_string($content[$field]) && trim($content[$field]) !== '') {
                $parts[] = $content[$field];
            }
        }

        if (isset($content['produk']) && is_array($content['produk'])) {
            foreach ($content['produk'] as $product) {
                if (! is_array($product)) {
                    continue;
                }
                foreach (['nama', 'harga', 'ket'] as $field) {
                    if (isset($product[$field]) && is_string($product[$field]) && trim($product[$field]) !== '') {
                        $parts[] = $product[$field];
                    }
                }
            }
        }

        if (is_string($renderedHtml) && trim($renderedHtml) !== '') {
            $stripped = preg_replace('/<(script|style)\b[^>]*>[\s\S]*?<\/\1>/i', ' ', $renderedHtml) ?? $renderedHtml;
            $visibleText = trim(html_entity_decode(strip_tags($stripped), ENT_QUOTES | ENT_HTML5, 'UTF-8'));
            if ($visibleText !== '') {
                $parts[] = $visibleText;
            }
        }

        return trim(implode("\n", $parts));
    }

    /**
     * Normalize common leetspeak and punctuation-split evasions before pattern matching.
     */
    private static function decodeLeetspeak(string $text): string
    {
        $lower = mb_strtolower($text);

        // Collapse single-letter obfuscation like "j.u.d.i" or "g-a-c-o-r"
        $collapsedDots = preg_replace('/(?<=\b[\p{L}\p{N}])[\._-]+(?=[\p{L}\p{N}]\b)/u', '', $lower) ?? $lower;

        return strtr($collapsedDots, [
            '0' => 'o',
            '1' => 'i',
            '3' => 'e',
            '4' => 'a',
            '5' => 's',
            '7' => 't',
            '@' => 'a',
            '$' => 's',
        ]);
    }
}
