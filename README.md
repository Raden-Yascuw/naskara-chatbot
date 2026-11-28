# Naskara — Asisten Referensi Naskah Nusantara

Asisten referensi satu pintu untuk menelusuri **20 naskah kuno Nusantara** dari **3 institusi terverifikasi**:
1. **Khastara — Perpustakaan Nasional RI** (`khastara.perpusnas.go.id`)
2. **Museum Negeri Sonobudoyo Yogyakarta** (`sonobudoyo.jogjaprov.go.id`)
3. **Yayasan Sastra Lestari — Sastra.org** (`sastra.org`)

## Struktur Proyek & Database

- `index.html` / `index.php` — Antarmuka Web Interaktif Naskara (Desain 01–05: Halaman Utama, Sidebar 280px/72px, Balasan Bot 4A/4B/4C, dan Pop-up 5A/5B/5C).
- `database/naskara_db.sql` — Dump database MySQL/MariaDB siap impor ke phpMyAdmin (`institutions`, `manuscripts`, `manuscript_holdings`, `reading_room_schedules`, `chat_sessions`, `chat_messages`).
- `database/naskara.sqlite` — Database SQLite lokal siap pakai tanpa konfigurasi.
- `database/corpus_db.json` — Mirror database JSON untuk Vercel Serverless API.
- `api.php` — Backend API PHP PDO (MySQL & SQLite) untuk XAMPP/Laragon/PHP lokal.
- `api/index.js` & `vercel.json` — Backend Serverless Function untuk deployment online di Vercel.
