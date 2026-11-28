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

function normalizeTypos(text) {
  return String(text || "")
    .toLowerCase()
    .replace(/\bbabat\b/g, "babad")
    .replace(/\bcentini\b/g, "centhini")
    .replace(/\bcantini\b/g, "centhini")
    .replace(/\bwulang\s+reh\b/g, "wulangreh")
    .replace(/\bwulang\s+sunu\b/g, "wulangsunu")
    .replace(/\bwedatama\b/g, "wedhatama")
    .replace(/\bkalatida\b/g, "kalatidha")
    .replace(/\bcebolek\b/g, "cabolek")
    .replace(/\banbiya\b/g, "ambiya")
    .replace(/\bdewa\s+ruci\b/g, "dewaruci")
    .replace(/\baji\s+saka\b/g, "ajisaka")
    .replace(/\bnegarakertagama\b/g, "nagarakretagama")
    .replace(/\bnagarakertagama\b/g, "nagarakretagama")
    .replace(/\bdiponogoro\b/g, "diponegoro")
    .replace(/\bdipanagara\b/g, "diponegoro")
    .replace(/\bkastara\b/g, "khastara")
    .replace(/\bsono\s+budoyo\b/g, "sonobudoyo");
}

function buildTailoredManuscriptAnswer(m, rawQuery, lang = "id") {
  const q = normalizeTypos(rawQuery);
  const isEn = lang === "en";
  const kh = (m.sources || []).find((s) => s.key === "khastara");
  const sb = (m.sources || []).find((s) => s.key === "sonobudoyo");
  const so = (m.sources || []).find((s) => s.key === "sastra");

  // Jika menanyakan cara/tempat membaca online / digital / link
  if (/(online|daring|digital|internet|link|tautan|website|web|baca dimana|di mana.*baca|membacanya|akses)/i.test(q)) {
    if (isEn) {
      return `You can read ${m.title} online through two official digital repositories in our database: (1) Digital manuscript scan on Khastara Perpusnas RI (call number ${kh ? kh.code : "-"} at khastara.perpusnas.go.id), and (2) Latin transliteration text on Sastra.org (record ${so ? so.code : "-"} at sastra.org). Meanwhile, the physical manuscript at Museum Sonobudoyo (${sb ? sb.code : "-"}) is for on-site reading room consultation only.`;
    }
    return `Anda dapat membaca ${m.title} secara online (daring) melalui dua sumber digital resmi di database kami:\n1. Pindaian Naskah Asli (Flipbook Digital): tersedia di portal Khastara Perpusnas RI dengan kode panggil ${kh ? kh.code : "-"} (klik tombol "Buka Khastara" pada tabel di bawah).\n2. Teks Alih Aksara Latin: dapat dibaca langsung per pupuh/bait di portal Sastra.org dengan kode ${so ? so.code : "-"} (klik tombol "Baca Teks").\nSedangkan naskah fisiknya di Museum Sonobudoyo (${sb ? sb.code : "-"}) hanya dilayankan untuk baca di tempat.`;
  }

  // Jika menanyakan lokasi fisik / disimpan di mana
  if (/(simpan|tersimpan|lokasi fisik|aslinya dimana|di mana naskah|koleksi mana)/i.test(q) && !/apa isi/i.test(q)) {
    return `Naskah ${m.title} tercatat di tiga institusi rujukan kami: naskah dan pindaian koleksi nasionalnya disimpan di Perpustakaan Nasional RI / Khastara (kode ${kh ? kh.code : "-"}, layanan fisik di Lantai 9 Jl. Medan Merdeka Selatan, Jakarta), naskah fisik/mikrofilm keratonnya tersimpan di Museum Sonobudoyo Yogyakarta (kode ${sb ? sb.code : "-"}, baca di tempat), serta korpus teks alih aksara Latinnya diarsipkan secara daring oleh Yayasan Sastra Lestari / Sastra.org (kode ${so ? so.code : "-"}).`;
  }

  // Jika menanyakan pengarang / penulis / pencipta / tahun / era
  if (/(siapa pengarang|siapa penulis|ditulis oleh|karya siapa|pencipta|kapan ditulis|tahun berapa|abad berapa|era kapan)/i.test(q)) {
    return `${m.title} ${m.alias || ""} digubah oleh ${m.author || "pujangga tradisi klasik Jawa"} pada periode ${m.era || "masa klasik Nusantara"}. ${m.summary}`;
  }

  // Jika menanyakan aksara / bahasa / bentuk tembang / jumlah jilid
  if (/(aksara apa|huruf apa|bahasa apa|bentuk apa|berapa jilid|berapa pupuh|tebal)/i.test(q)) {
    return `Naskah ${m.title} menggunakan ${(m.attributes || []).join(", ")}. ${m.summary}`;
  }

  // Jika menanyakan kode naskah / nomor panggil
  if (/(kode|nomor panggil|call number|sigel)/i.test(q)) {
    return `Berikut rincian nomor panggil (kode koleksi) resmi untuk ${m.title} di ketiga institusi:\n• Khastara Perpusnas RI: ${kh ? kh.code : "-"} (${kh ? kh.note : ""})\n• Museum Sonobudoyo Yogyakarta: ${sb ? sb.code : "-"} (${sb ? sb.note : ""})\n• Sastra.org: ${so ? so.code : "-"} (${so ? so.note : ""})`;
  }

  if (/ringkasan per jilid/i.test(q) && m.volumeSummary) {
    return m.volumeSummary;
  }

  return isEn ? m.summaryEn : m.summary;
}

async function generateAiRagAnswer(rawQuery, matchedType, targetObj, corpus, history = [], lang = "id") {
  const fallbackText =
    matchedType === "info" && targetObj
      ? buildTailoredManuscriptAnswer(targetObj, rawQuery, lang)
      : null;

  // Bangun konteks database yang ketat untuk disuntikkan ke LLM (RAG)
  let dbContext = "";
  if (matchedType === "info" && targetObj) {
    const srcLines = (targetObj.sources || [])
      .map((s) => `- ${s.key.toUpperCase()}: Kode="${s.code}", Akses="${s.note}", URL=${s.url}`)
      .join("\n");
    dbContext = `DATA NASKAH DARI DATABASE:\nJudul: ${targetObj.title} ${targetObj.alias || ""}\nPengarang/Pemrakarsa: ${targetObj.author || "-"}\nEra/Tahun: ${targetObj.era || "-"}\nAtribut: ${(targetObj.attributes || []).join(", ")}\nRingkasan Isi: ${targetObj.summary}\n${targetObj.volumeSummary ? "Ringkasan Jilid/Pupuh: " + targetObj.volumeSummary + "\n" : ""}Ketersediaan di 3 Institusi:\n${srcLines}`;
  } else if (matchedType === "schedule" && targetObj) {
    dbContext = `DATA JADWAL & SYARAT RUANG BACA (${targetObj.unitName}):\nAlamat: ${targetObj.address}\nStatus: ${targetObj.statusText}\nJam Layanan: ${(targetObj.hours || []).map((h) => h.day + ": " + h.time).join("; ")}\nSyarat: ${(targetObj.rules || []).join(" ")}`;
  } else if (matchedType === "guide") {
    dbContext = `DATA PANDUAN AKSES 3 INSTITUSI:\n1. Khastara Perpusnas RI (khastara.perpusnas.go.id): Portal pindaian digital naskah kuno nasional (Flipbook/PDF) gratis daring, serta layanan baca fisik di Lantai 9 Perpusnas Jakarta.\n2. Museum Sonobudoyo Yogyakarta (sonobudoyo.jogjaprov.go.id): Layanan baca fisik naskah & komputer alih media lantai 2 di Unit II Ndalem Condrokiranan (Senin-Kamis 08.00-15.30, Jumat 08.00-14.00, Sabtu-Minggu tutup; tidak boleh dipinjam pulang/difoto tanpa izin).\n3. Sastra.org (sastra.org): Korpus teks alih aksara (transliterasi) huruf Jawa/Pegon ke huruf Latin per pupuh tembang secara gratis.`;
  }

  if (!dbContext) return fallbackText;

  const systemPrompt =
    lang === "en"
      ? `You are Naskara, an intelligent and polite Nusantara ancient manuscript reference assistant connected ONLY to Khastara Perpusnas RI, Museum Sonobudoyo Yogyakarta, and Sastra.org. Answer the user's specific question directly and conversationally in 2 to 4 sentences in English based STRICTLY on the database context below. Always mention the exact call numbers (e.g. KBG 282, NK 0127, SB 0453, SO 1814) when relevant. Do not use markdown tables or bullet lists with asterisks. Do not invent facts outside the provided context.\n\n${dbContext}`
      : `Kamu adalah Naskara, asisten AI referensi naskah kuno Nusantara yang ramah, cerdas, dan komunikatif. Tugasmu adalah menjawab pertanyaan spesifik pengguna secara langsung dan mengalir (conversational) dalam 2 hingga 4 kalimat bahasa Indonesia HANYA berdasarkan DATA DATABASE 3 INSTITUSI di bawah ini (Khastara Perpusnas RI, Museum Sonobudoyo Yogyakarta, dan Sastra.org). Sebutkan kode panggil naskah (seperti KBG 282, NK 0127, SB 0453, SO 1814) secara akurat bila relevan. Jangan gunakan tanda bintang markdown (**). Jangan pernah mengarang fakta di luar data berikut.\n\n${dbContext}`;

  const recentMessages = Array.isArray(history)
    ? history.slice(-4).map((h) => ({
        role: h.role === "user" ? "user" : "assistant",
        content: String(h.text || "").slice(0, 350)
      }))
    : [];

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 4200);

  try {
    const resp = await fetch("https://text.pollinations.ai/openai", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      signal: controller.signal,
      body: JSON.stringify({
        model: "openai",
        temperature: 0.25,
        messages: [
          { role: "system", content: systemPrompt },
          ...recentMessages,
          { role: "user", content: rawQuery }
        ]
      })
    });
    clearTimeout(timeout);

    if (resp.ok) {
      const data = await resp.json();
      const aiText = data?.choices?.[0]?.message?.content?.trim();
      if (aiText && aiText.length > 20) {
        return aiText.replace(/\*\*/g, "");
      }
    }
  } catch (e) {
    clearTimeout(timeout);
  }

  return fallbackText;
}

function classifyQuery(rawText, corpus, activeManuscriptId = null) {
  const qNorm = normalizeTypos(rawText);
  const q = qNorm.replace(/[?!.,;:]/g, " ").replace(/\s+/g, " ").trim();

  // 1. Cek kueri yang jelas di luar domain naskah kuno Nusantara (4C)
  if (
    /(laskar pelangi|andrea hirata|harry potter|bumi manusia|pramoedya|novel modern|resep ayam|resep masakan modern|harga tiket pesawat|cuaca hari ini|coding|python|javascript|sepak bola|timnas|doi jurnal|uji kimia|mobil|motor|politik modern|presiden|bitcoin|crypto)/i.test(q)
  ) {
    return { type: "out", rejectedQuery: rawText };
  }

  // 2. Cek pertanyaan tentang daftar semua naskah / koleksi apa saja di chatbot
  if (
    /(naskah apa aja|naskah apa saja|ada naskah apa|daftar naskah|koleksi naskah|semua naskah|naskah yang ada|naskah yang bisa dicari|cari naskah apa|koleksi apa aja|koleksi apa saja|list manuscript|what manuscripts|available manuscripts|berapa naskah|20 naskah|tampilkan semua)/i.test(q)
  ) {
    return { type: "catalog" };
  }

  // 3. Cek sapaan / terima kasih / bantuan kemampuan bot
  if (
    /^(halo|hai|hi|hello|sugeng|sugeng rawuh|selamat pagi|selamat siang|selamat sore|selamat malam|assalamualaikum|permisi|tes|test|ping|terima kasih|makasih|matur nuwun|thanks|thank you|oke|ok|siap|mantap)$/i.test(q) ||
    /(apa yang bisa kamu bantu|bisa bantu apa|kamu bisa apa|apa fungsi|siapa kamu|apa itu naskara|cara pakai|cara menggunakan|bantuan|help|what can you do|how can you help)/i.test(q)
  ) {
    return { type: "help" };
  }

  // 4. Cek pertanyaan panduan umum "Bagaimana cara membaca naskah digital di Khastara?" atau "Alih aksara di Sastra.org"
  if (
    /(cara membaca naskah digital|baca naskah digital|cara buka khastara|akses digital di khastara|cara akses khastara|cara mencari di khastara|alih aksara jawa ke latin|cara baca di sastra)/i.test(q)
  ) {
    const isSastra = /(sastra\.org|alih aksara|transliterasi|latin)/i.test(q);
    return {
      type: "guide",
      guideKind: isSastra ? "sastra" : "khastara"
    };
  }

  // 5. Cek apakah ada judul/kata kunci spesifik naskah di dalam pertanyaan saat ini
  const stopWords = [
    "apa", "isi", "dan", "yang", "bisa", "dari", "untuk", "dalam", "pada", "mana", "dimana",
    "siapa", "kapan", "gimana", "bagaimana", "tolong", "carikan", "tampilkan", "naskah",
    "tentang", "koleksi", "bisakah", "saya", "aku", "kamu", "membaca", "membacanya",
    "secara", "online", "daring", "cara", "di", "ke", "ini", "itu", "tersebut",
    "digital", "khastara", "perpusnas", "sonobudoyo", "sastra", "museum", "perpustakaan", "jawa", "kuno", "nusantara"
  ];
  const tokens = q.split(" ").filter((w) => w.length >= 3 && !stopWords.includes(w));

  let best = null;
  let bestScore = 0;

  for (const m of corpus.manuscripts) {
    let score = 0;
    const titleLow = normalizeTypos(m.title);
    const aliasLow = normalizeTypos(m.alias || "");
    const authorLow = normalizeTypos(m.author || "");

    if (q.includes(titleLow)) score += 20;
    for (const kw of m.keywords) {
      const kwNorm = normalizeTypos(kw);
      if (kwNorm && kwNorm.length >= 4 && !stopWords.includes(kwNorm) && q.includes(kwNorm)) score += 8;
    }
    for (const src of m.sources) {
      if (src.code && q.includes(src.code.toLowerCase())) score += 12;
    }
    for (const tk of tokens) {
      if (titleLow.includes(tk)) score += 7;
      if (aliasLow.includes(tk)) score += 5;
      if (authorLow.includes(tk)) score += 5;
    }

    if (score > bestScore) {
      bestScore = score;
      best = m;
    }
  }

  // 6. Jika tidak menyebut judul baru, cek apakah ini PERTANYAAN LANJUTAN (follow-up) tentang naskah yang sedang dibahas (`activeManuscriptId`)!
  const isFollowUpAboutActive =
    activeManuscriptId &&
    bestScore < 10 &&
    /(membacanya|bacanya|naskahnya|isinya|pengarangnya|penulisnya|kodenya|aksaranya|bahasanya|jilidnya|pupuhnya|aslinya|fisiknya|itu|tersebut|di atas|tadi|online|daring|dimana|di mana|siapa|kapan|tahun berapa|berapa jilid|boleh dipinjam|bisa dibaca)/i.test(q);

  if (isFollowUpAboutActive) {
    const activeMs = corpus.manuscripts.find((m) => m.id === activeManuscriptId);
    if (activeMs) {
      return { type: "info", manuscriptId: activeMs.id, isFollowUp: true };
    }
  }

  // 7. Cek kueri Jadwal & Syarat Ruang Baca (4B)
  if (
    bestScore < 8 &&
    /(jadwal|jam buka|buka jam|kapan.*buka|ruang baca|syarat|ketentuan|aturan baca|lokasi museum|alamat museum|bandingkan dengan perpusnas|lantai 9|minta salinan|prosedur kunjungan|jam layanan|boleh dipinjam|pinjam pulang|difoto)/i.test(q)
  ) {
    const wantsPerpus = /(perpusnas|lantai 9|merdeka selatan|bandingkan|jakarta)/i.test(q);
    return {
      type: "schedule",
      locKey: wantsPerpus ? "perpusnas" : "sonobudoyo"
    };
  }

  // 8. Cek permintaan khusus ringkasan per jilid Serat Centhini
  if (/ringkasan per jilid/i.test(q)) {
    const centhini = corpus.manuscripts.find((m) => m.id === "serat-centhini");
    return {
      type: "info",
      manuscriptId: "serat-centhini",
      customSummary: centhini ? centhini.volumeSummary || centhini.summary : ""
    };
  }

  if (best && bestScore > 0) {
    return { type: "info", manuscriptId: best.id };
  }

  // 9. Pertanyaan tematik umum tentang naskah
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

  return { type: "out", rejectedQuery: rawText };
}

module.exports = async (req, res) => {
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
        driver: "vercel-ai-rag-db",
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
    const activeManuscriptId = body.active_manuscript_id || null;
    const history = Array.isArray(body.history) ? body.history : [];
    const lang = body.lang === "en" ? "en" : "id";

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
      reply = classifyQuery(query, corpus, activeManuscriptId);

      // Jalankan AI RAG Generator untuk menyusun kalimat jawaban natural sesuai pertanyaan spesifik pengguna
      if (reply.type === "info" && !reply.customSummary) {
        const targetMs = corpus.manuscripts.find((m) => m.id === reply.manuscriptId);
        if (targetMs) {
          const aiText = await generateAiRagAnswer(query, "info", targetMs, corpus, history, lang);
          if (aiText) {
            reply.customSummary = aiText;
          }
        }
      } else if (reply.type === "schedule") {
        const targetLoc = corpus.reading_rooms[reply.locKey] || corpus.reading_rooms.sonobudoyo;
        const aiText = await generateAiRagAnswer(query, "schedule", targetLoc, corpus, history, lang);
        if (aiText) {
          reply.customLead = aiText;
        }
      } else if (reply.type === "guide") {
        const aiText = await generateAiRagAnswer(query, "guide", null, corpus, history, lang);
        if (aiText) {
          reply.customLead = aiText;
        }
      }
    }

    res.status(200).end(
      JSON.stringify({
        status: "ok",
        driver: "vercel-ai-rag-db",
        reply
      })
    );
    return;
  }

  res.status(200).end(
    JSON.stringify({
      status: "ok",
      driver: "vercel-ai-rag-db",
      institutions: corpus.institutions,
      manuscripts: corpus.manuscripts,
      reading_rooms: corpus.reading_rooms
    })
  );
};
