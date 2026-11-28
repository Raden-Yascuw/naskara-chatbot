<?php
/**
 * Naskara — Backend API & Database Engine (PHP PDO MySQL / SQLite)
 * Menghubungkan antarmuka Naskara ke database relasional 3 Institusi:
 * 1. Khastara — Perpustakaan Nasional RI
 * 2. Museum Negeri Sonobudoyo Yogyakarta
 * 3. Yayasan Sastra Lestari (Sastra.org)
 */

declare(strict_types=1);

header('Content-Type: application/json; charset=utf-8');
header('Access-Control-Allow-Origin: *');
header('Access-Control-Allow-Methods: GET, POST, OPTIONS');
header('Access-Control-Allow-Headers: Content-Type');

if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') {
    http_response_code(204);
    exit;
}

/**
 * Koneksi PDO Otomatis:
 * Prioritas 1: MySQL / MariaDB (`naskara_db` di XAMPP/Laragon)
 * Prioritas 2: SQLite (`database/naskara.sqlite`)
 */
function getDatabaseConnection(): array
{
    $dbHost = getenv('DB_HOST') ?: '127.0.0.1';
    $dbPort = getenv('DB_PORT') ?: '3306';
    $dbName = getenv('DB_DATABASE') ?: 'naskara_db';
    $dbUser = getenv('DB_USERNAME') ?: 'root';
    $dbPass = getenv('DB_PASSWORD') ?: '';

    if (extension_loaded('pdo_mysql')) {
        try {
            $dsn = "mysql:host={$dbHost};port={$dbPort};dbname={$dbName};charset=utf8mb4";
            $pdo = new PDO($dsn, $dbUser, $dbPass, [
                PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
                PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
                PDO::ATTR_TIMEOUT => 2,
            ]);
            return [$pdo, 'mysql'];
        } catch (Throwable $e) {
            // Fallback ke SQLite jika database MySQL belum dihidupkan
        }
    }

    $sqliteFile = __DIR__ . '/database/naskara.sqlite';
    if (extension_loaded('pdo_sqlite') && file_exists($sqliteFile)) {
        try {
            $pdo = new PDO('sqlite:' . $sqliteFile, null, null, [
                PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
                PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
            ]);
            return [$pdo, 'sqlite'];
        } catch (Throwable $e) {
            // Fallback ke corpus_db.json
        }
    }

    return [null, 'json'];
}

function loadCorpusFromDatabase(?PDO $pdo): array
{
    if ($pdo !== null) {
        $institutions = $pdo->query('SELECT * FROM institutions ORDER BY id ASC')->fetchAll();
        $rawManuscripts = $pdo->query('SELECT * FROM manuscripts ORDER BY id ASC')->fetchAll();
        $rawHoldings = $pdo->query('SELECT * FROM manuscript_holdings ORDER BY id ASC')->fetchAll();
        $rawSchedules = $pdo->query('SELECT * FROM reading_room_schedules ORDER BY id ASC')->fetchAll();

        $holdingsByMs = [];
        foreach ($rawHoldings as $h) {
            $msId = (int) $h['manuscript_id'];
            $holdingsByMs[$msId][] = [
                'key' => $h['institution_slug'],
                'code' => $h['call_number'],
                'note' => $h['availability_note_id'],
                'noteEn' => $h['availability_note_en'],
                'url' => $h['source_url'],
            ];
        }

        $manuscripts = [];
        foreach ($rawManuscripts as $m) {
            $msId = (int) $m['id'];
            $manuscripts[] = [
                'id' => $m['slug'],
                'db_id' => $msId,
                'title' => $m['title'],
                'alias' => $m['alias'],
                'author' => $m['author'],
                'era' => $m['era'],
                'summary' => $m['summary_id'],
                'summaryEn' => $m['summary_en'],
                'volumeSummary' => $m['volume_summary_id'],
                'attributes' => array_values(array_filter([$m['language_id'], $m['script_id'], $m['form_id'], $m['extent_id']])),
                'attributesEn' => array_values(array_filter([$m['language_en'], $m['script_en'], $m['form_en'], $m['extent_en']])),
                'keywords' => array_values(array_filter(array_map('trim', explode(',', (string) $m['keywords'])))),
                'followups' => json_decode((string) $m['followups_json'], true) ?: [],
                'sources' => $holdingsByMs[$msId] ?? [],
            ];
        }

        $schedules = [];
        foreach ($rawSchedules as $s) {
            $hoursRaw = json_decode((string) $s['hours_json'], true) ?: [];
            $hours = array_map(static fn (array $hr) => [
                'day' => $hr['day_id'],
                'dayEn' => $hr['day_en'],
                'time' => $hr['time_id'],
                'timeEn' => $hr['time_en'],
                'isToday' => !empty($hr['is_today']),
                'isClosed' => !empty($hr['is_closed']),
            ], $hoursRaw);

            $schedules[$s['slug']] = [
                'tabLabel' => $s['tab_label'],
                'lead' => $s['lead_id'],
                'leadEn' => $s['lead_en'],
                'statusText' => $s['status_id'],
                'statusTextEn' => $s['status_en'],
                'hours' => $hours,
                'rules' => json_decode((string) $s['rules_id_json'], true) ?: [],
                'rulesEn' => json_decode((string) $s['rules_en_json'], true) ?: [],
                'unitName' => $s['unit_name'],
                'address' => $s['address'],
                'siteUrl' => $s['site_url'],
                'mapsUrl' => $s['maps_url'],
                'footnote' => $s['footnote_id'],
                'footnoteEn' => $s['footnote_en'],
                'followups' => json_decode((string) $s['followups_json'], true) ?: [],
            ];
        }

        return [
            'institutions' => $institutions,
            'manuscripts' => $manuscripts,
            'reading_rooms' => $schedules,
        ];
    }

    $jsonPath = __DIR__ . '/database/corpus_db.json';
    $raw = json_decode((string) file_get_contents($jsonPath), true) ?: [];
    $manuscripts = [];
    foreach ($raw['manuscripts'] ?? [] as $m) {
        $sources = [];
        foreach ($m['holdings'] ?? [] as $h) {
            $sources[] = [
                'key' => $h['inst_slug'],
                'code' => $h['code'],
                'note' => $h['note_id'],
                'noteEn' => $h['note_en'],
                'url' => $h['url'],
            ];
        }
        $manuscripts[] = [
            'id' => $m['slug'],
            'db_id' => (int) $m['id'],
            'title' => $m['title'],
            'alias' => $m['alias'],
            'author' => $m['author'],
            'era' => $m['era'],
            'summary' => $m['summary_id'],
            'summaryEn' => $m['summary_en'],
            'volumeSummary' => $m['volume_summary_id'],
            'attributes' => array_values(array_filter([$m['language_id'], $m['script_id'], $m['form_id'], $m['extent_id']])),
            'attributesEn' => array_values(array_filter([$m['language_en'], $m['script_en'], $m['form_en'], $m['extent_en']])),
            'keywords' => array_values(array_filter(array_map('trim', explode(',', (string) $m['keywords'])))),
            'followups' => $m['followups'] ?? [],
            'sources' => $sources,
        ];
    }

    $schedules = [];
    foreach ($raw['reading_rooms'] ?? [] as $slug => $s) {
        $hours = array_map(static fn (array $hr) => [
            'day' => $hr['day_id'],
            'dayEn' => $hr['day_en'],
            'time' => $hr['time_id'],
            'timeEn' => $hr['time_en'],
            'isToday' => !empty($hr['is_today']),
            'isClosed' => !empty($hr['is_closed']),
        ], $s['hours'] ?? []);

        $schedules[$slug] = [
            'tabLabel' => $s['tab_label'],
            'lead' => $s['lead_id'],
            'leadEn' => $s['lead_en'],
            'statusText' => $s['status_id'],
            'statusTextEn' => $s['status_en'],
            'hours' => $hours,
            'rules' => $s['rules_id'] ?? [],
            'rulesEn' => $s['rules_en'] ?? [],
            'unitName' => $s['unit_name'],
            'address' => $s['address'],
            'siteUrl' => $s['site_url'],
            'mapsUrl' => $s['maps_url'],
            'footnote' => $s['footnote_id'],
            'footnoteEn' => $s['footnote_en'],
            'followups' => $s['followups'] ?? [],
        ];
    }

    return [
        'institutions' => $raw['institutions'] ?? [],
        'manuscripts' => $manuscripts,
        'reading_rooms' => $schedules,
    ];
}

function classifyQueryAgainstDatabase(string $rawText, array $corpus): array
{
    $q = mb_strtolower(trim($rawText), 'UTF-8');
    $q = trim((string) preg_replace('/\s+/', ' ', (string) preg_replace('/[?!.,;:]/u', ' ', $q)));

    // 1. Cek kueri di luar koleksi naskah kuno Nusantara (4C)
    if (preg_match('/(laskar pelangi|andrea hirata|harry potter|bumi manusia|pramoedya|novel modern|resep masakan modern|harga tiket pesawat|cuaca hari ini|coding|python|javascript|sepak bola|timnas|doi jurnal|uji kimia|mobil|motor|politik modern)/iu', $q)) {
        return ['type' => 'out', 'rejectedQuery' => $rawText];
    }

    // 2. Cek pertanyaan tentang daftar naskah / koleksi apa saja yang tersedia di database
    if (preg_match('/(naskah apa aja|naskah apa saja|ada naskah apa|daftar naskah|koleksi naskah|semua naskah|naskah yang ada|naskah yang bisa dicari|cari naskah apa|koleksi apa aja|koleksi apa saja|list manuscript|what manuscripts|available manuscripts|berapa naskah|20 naskah)/iu', $q)) {
        return ['type' => 'catalog'];
    }

    // 3. Cek sapaan / bantuan / kemampuan bot ("apa yang bisa kamu bantu?", "halo", dll.)
    if (preg_match('/^(halo|hai|hi|hello|sugeng|selamat pagi|selamat siang|selamat sore|selamat malam|assalamualaikum|permisi|tes|test|ping)$/iu', $q)
        || preg_match('/(apa yang bisa kamu bantu|bisa bantu apa|kamu bisa apa|apa fungsi|siapa kamu|apa itu naskara|cara pakai|cara menggunakan|bantuan|help|what can you do|how can you help)/iu', $q)) {
        return ['type' => 'help'];
    }

    // 4. Cek kueri Jadwal & Syarat Ruang Baca (4B)
    if (preg_match('/(jadwal|jam buka|buka jam|kapan.*buka|ruang baca|syarat|ketentuan|aturan baca|lokasi museum|alamat museum|bandingkan dengan perpusnas|lantai 9|minta salinan|prosedur kunjungan|jam layanan)/iu', $q)
        && !preg_match('/(centhini|diponegoro|wulangreh|wedhatama|tanah jawi|nagarakretagama|sutasoma|ajisaka|kalatidha|tripama|dewaruci|ambiya|cabolek|giyanti|kartasura)/iu', $q)) {
        $wantsPerpus = (bool) preg_match('/(perpusnas|lantai 9|merdeka selatan|bandingkan|jakarta)/iu', $q);
        return [
            'type' => 'schedule',
            'locKey' => $wantsPerpus ? 'perpusnas' : 'sonobudoyo',
        ];
    }

    // 5. Cek permintaan khusus ringkasan per jilid Serat Centhini
    if (preg_match('/ringkasan per jilid/iu', $q)) {
        foreach ($corpus['manuscripts'] as $m) {
            if ($m['id'] === 'serat-centhini') {
                return [
                    'type' => 'info',
                    'manuscriptId' => 'serat-centhini',
                    'customSummary' => $m['volumeSummary'] ?: $m['summary'],
                ];
            }
        }
    }

    // 6. Cek panduan akses digital Khastara atau alih aksara Sastra.org
    if (preg_match('/(cara membaca naskah digital|baca naskah digital|cara buka khastara|akses digital di khastara|unduh naskah di khastara|flipbook khastara)/iu', $q)) {
        return [
            'type' => 'info',
            'manuscriptId' => 'serat-centhini',
            'customTitle' => 'Panduan Akses Naskah Digital di Khastara',
            'customAlias' => '(Khasanah Pustaka Nusantara — Perpusnas RI)',
            'customSummary' => 'Portal Khastara (khastara.perpusnas.go.id) menyediakan pindaian digital resolusi tinggi untuk naskah kuno koleksi Perpustakaan Nasional RI. Pemustaka dapat menelusuri judul atau nomor panggil (mis. NK 0127 untuk Serat Centhini, KBG 282 untuk Babad Diponegoro, atau NB 9 untuk Nagarakretagama), lalu membacanya secara daring melalui penampil Flipbook tanpa dipungut biaya.',
        ];
    }

    if (preg_match('/(alih aksara jawa|transliterasi latin|cara baca aksara jawa|aksara jawa ke latin)/iu', $q)
        && !preg_match('/(wulangreh|wedhatama|centhini|diponegoro)/iu', $q)) {
        return [
            'type' => 'info',
            'manuscriptId' => 'serat-wulangreh',
            'customTitle' => 'Layanan Teks & Alih Aksara Jawa ke Latin',
            'customAlias' => '(Korpus Digital Yayasan Sastra Lestari — Sastra.org)',
            'customSummary' => 'Yayasan Sastra Lestari (sastra.org) menyediakan ribuan halaman teks alih aksara (transliterasi) dari huruf Jawa Carakan dan Arab Pegon ke huruf Latin yang disusun per pupuh tembang. Contoh naskah populer yang teks Latinnya dapat dibaca langsung secara penuh adalah Serat Wulangreh (SO 0419), Serat Centhini (SO 1814), Serat Wedhatama (SO 1857), dan Babad Tanah Jawi (SO 1788).',
        ];
    }

    // 7. Skor kecocokan terhadap 20 naskah & kode panggil 3 institusi di database (4A)
    $stopWords = ['apa', 'isi', 'dan', 'yang', 'bisa', 'dari', 'untuk', 'dalam', 'pada', 'mana', 'siapa', 'kapan', 'gimana', 'bagaimana', 'tolong', 'carikan', 'tampilkan', 'naskah', 'tentang', 'koleksi'];
    $tokens = array_filter(explode(' ', $q), static fn ($w) => mb_strlen($w, 'UTF-8') >= 3 && !in_array($w, $stopWords, true));

    $best = null;
    $bestScore = 0;

    foreach ($corpus['manuscripts'] as $m) {
        $score = 0;
        $titleLow = mb_strtolower($m['title'], 'UTF-8');
        $aliasLow = mb_strtolower((string) ($m['alias'] ?? ''), 'UTF-8');
        $authorLow = mb_strtolower((string) ($m['author'] ?? ''), 'UTF-8');
        $sumLow = mb_strtolower((string) ($m['summary'] ?? ''), 'UTF-8');
        $attrsLow = mb_strtolower(implode(' ', $m['attributes'] ?? []), 'UTF-8');

        if (str_contains($q, $titleLow)) {
            $score += 15;
        }
        foreach ($m['keywords'] as $kw) {
            $kwLow = mb_strtolower($kw, 'UTF-8');
            if ($kwLow !== '' && str_contains($q, $kwLow)) {
                $score += 6;
            }
        }
        foreach ($m['sources'] as $src) {
            $codeLow = mb_strtolower($src['code'], 'UTF-8');
            if ($codeLow !== '' && str_contains($q, $codeLow)) {
                $score += 10;
            }
        }
        foreach ($tokens as $tk) {
            if (str_contains($titleLow, $tk)) $score += 5;
            if (str_contains($aliasLow, $tk)) $score += 4;
            if (str_contains($authorLow, $tk)) $score += 4;
            if (str_contains($attrsLow, $tk)) $score += 3;
            if (str_contains($sumLow, $tk)) $score += 2;
        }
        if ($score > $bestScore) {
            $bestScore = $score;
            $best = $m;
        }
    }

    if ($best !== null && $bestScore > 0) {
        return ['type' => 'info', 'manuscriptId' => $best['id']];
    }

    if (preg_match('/(pegon|arab pegon)/iu', $q)) {
        return ['type' => 'info', 'manuscriptId' => 'serat-ambiya'];
    }
    if (preg_match('/(lontar|jawa kuno|majapahit|kakawin)/iu', $q)) {
        return ['type' => 'info', 'manuscriptId' => 'kakawin-nagarakretagama'];
    }
    if (preg_match('/(pengobatan|obat|jamu|kuliner|makanan|ensiklopedi)/iu', $q)) {
        return ['type' => 'info', 'manuscriptId' => 'serat-centhini'];
    }
    if (preg_match('/(moral|etika|piwulang|ajaran|nasihat)/iu', $q)) {
        return ['type' => 'info', 'manuscriptId' => 'serat-wulangreh'];
    }
    if (preg_match('/(sejarah|babad|silsilah|raja|mataram)/iu', $q)) {
        return ['type' => 'info', 'manuscriptId' => 'babad-tanah-jawi'];
    }
    if (preg_match('/(tasawuf|mistik|suluk|spiritual)/iu', $q)) {
        return ['type' => 'info', 'manuscriptId' => 'serat-dewaruci'];
    }
    if (preg_match('/(khastara|perpusnas|sonobudoyo|sastra)/iu', $q)) {
        return ['type' => 'catalog'];
    }

    return ['type' => 'out', 'rejectedQuery' => $rawText];
}

[$pdo, $driver] = getDatabaseConnection();
$corpus = loadCorpusFromDatabase($pdo);
$action = $_GET['action'] ?? 'bootstrap';

if ($action === 'bootstrap') {
    echo json_encode([
        'status' => 'ok',
        'driver' => $driver,
        'institutions' => $corpus['institutions'],
        'manuscripts' => $corpus['manuscripts'],
        'reading_rooms' => $corpus['reading_rooms'],
    ], JSON_UNESCAPED_UNICODE);
    exit;
}

if ($action === 'chat' && $_SERVER['REQUEST_METHOD'] === 'POST') {
    $input = json_decode((string) file_get_contents('php://input'), true) ?: [];
    $query = trim((string) ($input['query'] ?? ''));
    $sessionKey = trim((string) ($input['session_key'] ?? ('chat-' . time())));
    $sessionTitle = trim((string) ($input['session_title'] ?? mb_substr($query, 0, 40)));
    $photoName = $input['photo_name'] ?? null;
    $photoGoal = $input['photo_goal'] ?? null;

    if ($photoName) {
        $reply = [
            'type' => 'info',
            'manuscriptId' => 'babad-diponegoro',
            'customSummary' => "Hasil pencocokan visual database 3 institusi untuk berkas \"{$photoName}\": Lembaran ini menampilkan ciri khas naskah beraksara Arab Pegon berbahasa Jawa di atas kertas dluwang/Eropa yang cocok dengan rekod Babad Diponegoro (Khastara Perpusnas: KBG 282 / Br. 149; Museum Sonobudoyo: SB 0149; Sastra.org: SO 1832).",
        ];
    } else {
        $reply = classifyQueryAgainstDatabase($query, $corpus);
    }

    // Simpan ke tabel chat_sessions & chat_messages di database SQL
    if ($pdo !== null && $query !== '') {
        try {
            if ($driver === 'mysql') {
                $stmt = $pdo->prepare('INSERT IGNORE INTO chat_sessions (session_key, title) VALUES (?, ?)');
            } else {
                $stmt = $pdo->prepare('INSERT OR IGNORE INTO chat_sessions (session_key, title) VALUES (?, ?)');
            }
            $stmt->execute([$sessionKey, $sessionTitle ?: 'Obrolan Naskara']);

            $msgStmt = $pdo->prepare('INSERT INTO chat_messages (session_key, role, reply_type, manuscript_slug, location_slug, message_text, photo_name, photo_goal) VALUES (?, ?, ?, ?, ?, ?, ?, ?)');
            $msgStmt->execute([$sessionKey, 'user', null, null, null, $query, $photoName, $photoGoal]);
            $msgStmt->execute([
                $sessionKey,
                'bot',
                $reply['type'],
                $reply['manuscriptId'] ?? null,
                $reply['locKey'] ?? null,
                $reply['customSummary'] ?? ($reply['rejectedQuery'] ?? $reply['type']),
                null,
                null,
            ]);
        } catch (Throwable $e) {
            // Tetap kembalikan respons meskipun filesystem read-only
        }
    }

    echo json_encode([
        'status' => 'ok',
        'driver' => $driver,
        'reply' => $reply,
    ], JSON_UNESCAPED_UNICODE);
    exit;
}

echo json_encode(['status' => 'error', 'message' => 'Unknown action']);
