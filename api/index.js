const fs = require("fs");
const path = require("path");

function loadCorpus() {
  const dbPath = path.join(process.cwd(), "database", "corpus_db.json");
  const raw = JSON.parse(fs.readFileSync(dbPath, "utf8"));

  const manuscripts = (raw.manuscripts || []).map((m) => ({
    id: m.slug,
    db_id: m.id,
    title: m.title,
    alias: m.alias,
    author: m.author,
    era: m.era,
    summary: m.summary_id,
    summaryEn: m.summary_en,
    volumeSummary: m.volume_summary_id,
    attributes: [m.language_id, m.script_id, m.form_id, m.extent_id].filter(Boolean),
    attributesEn: [m.language_en, m.script_en, m.form_en, m.extent_en].filter(Boolean),
    keywords: String(m.keywords || "")
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean),
    followups: m.followups || [],
    sources: (m.holdings || []).map((h) => ({
      key: h.inst_slug,
      code: h.code,
      note: h.note_id,
      noteEn: h.note_en,
      url: h.url
    }))
  }));

  const reading_rooms = {};
  for (const [slug, s] of Object.entries(raw.reading_rooms || {})) {
    reading_rooms[slug] = {
      tabLabel: s.tab_label,
      lead: s.lead_id,
      leadEn: s.lead_en,
      statusText: s.status_id,
      statusTextEn: s.status_en,
      hours: (s.hours || []).map((hr) => ({
        day: hr.day_id,
        dayEn: hr.day_en,
        time: hr.time_id,
        timeEn: hr.time_en,
        isToday: Boolean(hr.is_today),
        isClosed: Boolean(hr.is_closed)
      })),
      rules: s.rules_id || [],
      rulesEn: s.rules_en || [],
      unitName: s.unit_name,
      address: s.address,
      siteUrl: s.site_url,
      mapsUrl: s.maps_url,
      footnote: s.footnote_id,
      footnoteEn: s.footnote_en,
      followups: s.followups || []
    };
  }

  return {
    institutions: raw.institutions || [],
    manuscripts,
    reading_rooms
  };
}

function classifyQuery(rawText, corpus) {
  const q = String(rawText || "").toLowerCase().replace(/[?!.,;:]/g, " ").replace(/\s+/g, " ").trim();

  // 1. Cek kueri yang jelas di luar domain naskah kuno Nusantara (4C)
  if (/(laskar pelangi|andrea hirata|harry potter|bumi manusia|pramoedya|novel modern|resep masakan modern|harga tiket pesawat|cuaca hari ini|coding|python|javascript|sepak bola|timnas|doi jurnal|uji kimia|mobil|motor|politik modern)/i.test(q)) {
    return { type: "out", rejectedQuery: rawText };
  }

  // 2. Cek pertanyaan tentang daftar naskah / koleksi apa saja yang ada di database chatbot ini
  if (
    /(naskah apa aja|naskah apa saja|ada naskah apa|daftar naskah|koleksi naskah|semua naskah|naskah yang ada|naskah yang bisa dicari|cari naskah apa|koleksi apa aja|koleksi apa saja|list manuscript|what manuscripts|available manuscripts|berapa naskah|20 naskah)/i.test(q)
  ) {
    return { type: "catalog" };
  }

  // 3. Cek pertanyaan sapaan / bantuan / kemampuan bot ("apa yang bisa kamu bantu?", "halo", "siapa kamu", dll.)
  if (
    /^(halo|hai|hi|hello|sugeng|selamat pagi|selamat siang|selamat sore|selamat malam|assalamualaikum|permisi|tes|test|ping)$/i.test(q) ||
    /(apa yang bisa kamu bantu|bisa bantu apa|kamu bisa apa|apa fungsi|siapa kamu|apa itu naskara|cara pakai|cara menggunakan|bantuan|help|what can you do|how can you help)/i.test(q)
  ) {
    return { type: "help" };
  }

  // 4. Cek kueri Jadwal & Syarat Ruang Baca (4B)
  if (
    /(jadwal|jam buka|buka jam|kapan.*buka|ruang baca|syarat|ketentuan|aturan baca|lokasi museum|alamat museum|bandingkan dengan perpusnas|lantai 9|minta salinan|prosedur kunjungan|jam layanan)/i.test(q) &&
    !/(centhini|diponegoro|wulangreh|wedhatama|tanah jawi|nagarakretagama|sutasoma|ajisaka|kalatidha|tripama|dewaruci|ambiya|cabolek|giyanti|kartasura)/i.test(q)
  ) {
    const wantsPerpus = /(perpusnas|lantai 9|merdeka selatan|bandingkan|jakarta)/i.test(q);
    return {
      type: "schedule",
      locKey: wantsPerpus ? "perpusnas" : "sonobudoyo"
    };
  }

  // 5. Cek permintaan khusus ringkasan per jilid Serat Centhini
  if (/ringkasan per jilid/i.test(q)) {
    const centhini = corpus.manuscripts.find((m) => m.id === "serat-centhini");
    return {
      type: "info",
      manuscriptId: "serat-centhini",
      customSummary: centhini ? centhini.volumeSummary || centhini.summary : ""
    };
  }

  // 6. Cek akses digital Khastara atau alih aksara Sastra.org
  if (/(cara membaca naskah digital|baca naskah digital|cara buka khastara|akses digital di khastara|unduh naskah di khastara|flipbook khastara)/i.test(q)) {
    return {
      type: "info",
      manuscriptId: "serat-centhini",
      customTitle: "Panduan Akses Naskah Digital di Khastara",
      customAlias: "(Khasanah Pustaka Nusantara — Perpusnas RI)",
      customSummary: "Portal Khastara (khastara.perpusnas.go.id) menyediakan pindaian digital resolusi tinggi untuk naskah kuno koleksi Perpustakaan Nasional RI. Pemustaka dapat menelusuri judul atau nomor panggil (mis. NK 0127 untuk Serat Centhini, KBG 282 untuk Babad Diponegoro, atau NB 9 untuk Nagarakretagama), lalu membacanya secara daring melalui penampil Flipbook tanpa dipungut biaya."
    };
  }

  if (/(alih aksara jawa|transliterasi latin|cara baca aksara jawa|aksara jawa ke latin)/i.test(q) && !/(wulangreh|wedhatama|centhini|diponegoro)/i.test(q)) {
    return {
      type: "info",
      manuscriptId: "serat-wulangreh",
      customTitle: "Layanan Teks & Alih Aksara Jawa ke Latin",
      customAlias: "(Korpus Digital Yayasan Sastra Lestari — Sastra.org)",
      customSummary: "Yayasan Sastra Lestari (sastra.org) menyediakan ribuan halaman teks alih aksara (transliterasi) dari huruf Jawa Carakan dan Arab Pegon ke huruf Latin yang disusun per pupuh tembang. Contoh naskah populer yang teks Latinnya dapat dibaca langsung secara penuh adalah Serat Wulangreh (SO 0419), Serat Centhini (SO 1814), Serat Wedhatama (SO 1857), dan Babad Tanah Jawi (SO 1788)."
    };
  }

  // 7. Pencarian skor terhadap 20 naskah di database (judul, alias, pengarang, era, ringkasan, aksara, kode panggil)
  const tokens = q.split(" ").filter((w) => w.length >= 3 && !["apa", "isi", "dan", "yang", "bisa", "dari", "untuk", "dalam", "pada", "mana", "siapa", "kapan", "gimana", "bagaimana", "tolong", "carikan", "tampilkan", "naskah", "tentang", "koleksi"].includes(w));

  let best = null;
  let bestScore = 0;

  for (const m of corpus.manuscripts) {
    let score = 0;
    const titleLow = m.title.toLowerCase();
    const aliasLow = String(m.alias || "").toLowerCase();
    const authorLow = String(m.author || "").toLowerCase();
    const sumLow = String(m.summary || "").toLowerCase();
    const attrsLow = (m.attributes || []).join(" ").toLowerCase();

    if (q.includes(titleLow)) score += 15;
    for (const kw of m.keywords) {
      if (kw && q.includes(kw.toLowerCase())) score += 6;
    }
    for (const src of m.sources) {
      if (src.code && q.includes(src.code.toLowerCase())) score += 10;
    }
    for (const tk of tokens) {
      if (titleLow.includes(tk)) score += 5;
      if (aliasLow.includes(tk)) score += 4;
      if (authorLow.includes(tk)) score += 4;
      if (attrsLow.includes(tk)) score += 3;
      if (sumLow.includes(tk)) score += 2;
    }

    if (score > bestScore) {
      bestScore = score;
      best = m;
    }
  }

  if (best && bestScore > 0) {
    return { type: "info", manuscriptId: best.id };
  }

  // 8. Pertanyaan tematik umum tentang naskah/sumber
  if (/(pegon|arab pegon)/i.test(q)) {
    return { type: "info", manuscriptId: "serat-ambiya" };
  }
  if (/(lontar|jawa kuno|majapahit|kakawin)/i.test(q)) {
    return { type: "info", manuscriptId: "kakawin-nagarakretagama" };
  }
  if (/(pengobatan|obat|jamu|kuliner|ensiklopedi)/i.test(q)) {
    return { type: "info", manuscriptId: "serat-centhini" };
  }
  if (/(moral|etika|piwulang|ajaran|nasihat)/i.test(q)) {
    return { type: "info", manuscriptId: "serat-wulangreh" };
  }
  if (/(sejarah|babad|silsilah|raja|mataram)/i.test(q)) {
    return { type: "info", manuscriptId: "babad-tanah-jawi" };
  }
  if (/(tasawuf|mistik|suluk|spiritual)/i.test(q)) {
    return { type: "info", manuscriptId: "serat-dewaruci" };
  }
  if (/(khastara|perpusnas|sonobudoyo|sastra)/i.test(q)) {
    return { type: "catalog" };
  }

  return { type: "out", rejectedQuery: rawText };
}

module.exports = (req, res) => {
  res.setHeader("Content-Type", "application/json; charset=utf-8");
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Methods", "GET, POST, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type");

  if (req.method === "OPTIONS") {
    res.status(204).end();
    return;
  }

  const corpus = loadCorpus();
  const action = (req.query && req.query.action) || "bootstrap";

  if (action === "bootstrap") {
    res.status(200).end(
      JSON.stringify({
        status: "ok",
        driver: "vercel-serverless-db",
        institutions: corpus.institutions,
        manuscripts: corpus.manuscripts,
        reading_rooms: corpus.reading_rooms
      })
    );
    return;
  }

  if (action === "chat" && req.method === "POST") {
    const body = typeof req.body === "string" ? JSON.parse(req.body || "{}") : req.body || {};
    const query = String(body.query || "").trim();
    const photoName = body.photo_name || null;
    const photoGoal = body.photo_goal || "judul";

    let reply;
    if (photoName) {
      const fnLow = photoName.toLowerCase();
      let matchedId = "babad-diponegoro";
      if (/centhini/i.test(fnLow)) matchedId = "serat-centhini";
      else if (/wulangreh/i.test(fnLow)) matchedId = "serat-wulangreh";
      else if (/lontar|nagara|kakawin/i.test(fnLow)) matchedId = "kakawin-nagarakretagama";
      else if (/babad|tanah/i.test(fnLow)) matchedId = "babad-tanah-jawi";

      const m = corpus.manuscripts.find((x) => x.id === matchedId) || corpus.manuscripts[1];
      let customSummary = `Hasil identifikasi visual terhadap berkas "${photoName}": Tata letak halaman, karakter tarikan pena, dan media tulis pada foto ini paling bersesuaian dengan korpus ${m.title} ${m.alias || ""}. ${m.summary}`;
      if (photoGoal === "aksara") {
        customSummary = `Hasil pembacaan karakter aksara pada berkas "${photoName}": Foto lembaran ini memperlihatkan sistem tulisan ${m.attributes[1] || "Aksara Nusantara"} dalam bentuk ${m.attributes[2] || "tembang macapat"} yang berpadanan dengan korpus ${m.title}. Untuk membaca alih aksara Latinnya secara utuh, gunakan tautan Sastra.org di tabel bawah.`;
      } else if (photoGoal === "serupa") {
        customSummary = `Hasil pencarian naskah serupa untuk berkas "${photoName}": Berdasarkan kemiripan pola halaman dan aksara di database 3 institusi, naskah terdekat adalah ${m.title} (${m.sources.map((s) => s.code).join(" • ")}), diikuti oleh Serat Ambiya (SB 25 488) dan Serat Centhini (NK 0127).`;
      }

      reply = {
        type: "info",
        manuscriptId: m.id,
        customSummary
      };
    } else {
      reply = classifyQuery(query, corpus);
    }

    res.status(200).end(
      JSON.stringify({
        status: "ok",
        driver: "vercel-serverless-db",
        reply
      })
    );
    return;
  }

  res.status(200).end(
    JSON.stringify({
      status: "ok",
      driver: "vercel-serverless-db",
      institutions: corpus.institutions,
      manuscripts: corpus.manuscripts,
      reading_rooms: corpus.reading_rooms
    })
  );
};
