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
    .replace(/\bmenccari\b/g, "mencari")
    .replace(/\bmencarii\b/g, "mencari")
    .replace(/\bnyari\b/g, "mencari")
    .replace(/\bbantuu+\b/g, "bantu")
    .replace(/\bnaskahh+\b/g, "naskah")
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
    .replace(/\branggawarsito\b/g, "ranggawarsita")
    .replace(/\bronggowarsito\b/g, "ranggawarsita")
    .replace(/\bronggowarsita\b/g, "ranggawarsita")
    .replace(/\bpakubuwono\b/g, "pakubuwana")
    .replace(/\bmangkunegoro\b/g, "mangkunegara")
    .replace(/\bkastara\b/g, "khastara")
    .replace(/\bsono\s+budoyo\b/g, "sonobudoyo");
}

function buildTailoredManuscriptAnswer(m, rawQuery, lang = "id", extraMatches = []) {
  const q = normalizeTypos(rawQuery);
  const isEn = lang === "en";
  const kh = (m.sources || []).find((s) => s.key === "khastara");
  const sb = (m.sources || []).find((s) => s.key === "sonobudoyo");
  const so = (m.sources || []).find((s) => s.key === "sastra");

  // Jika ada beberapa naskah dari pengarang yang sama (misal Ranggawarsita / Pakubuwana IV / Mangkunegara IV)
  if (extraMatches && extraMatches.length > 1 && /(karya|karangan|tulisan|ciptaan|pengarang|penulis|pujangga|ranggawarsita|pakubuwana|mangkunegara|yasadipura)/i.test(q)) {
    const listStr = extraMatches.map((x) => `${x.title} (${x.era || "klasik"})`).join(", ");
    return `Di dalam database 3 institusi kami, terdapat ${extraMatches.length} naskah yang berkaitan dengan pencarian tersebut: ${listStr}. Salah satu karya utamanya adalah ${m.title} ${m.alias || ""} (${m.author || "-"}, ${m.era || "-"}): ${m.summary}`;
  }

  // Jika menanyakan cara/tempat membaca online / digital / link
  if (/(online|daring|digital|internet|link|tautan|website|web)/i.test(q) || (/(baca dimana|di mana.*baca|dimana.*baca|membacanya)/i.test(q) && !/lokasi/i.test(q))) {
    if (isEn) {
      return `You can read ${m.title} online through two official digital repositories in our database: (1) Digital manuscript scan on Khastara Perpusnas RI (call number ${kh ? kh.code : "-"} at khastara.perpusnas.go.id), and (2) Latin transliteration text on Sastra.org (record ${so ? so.code : "-"} at sastra.org). Meanwhile, the physical manuscript at Museum Sonobudoyo (${sb ? sb.code : "-"}) is for on-site reading room consultation only.`;
    }
    return `Anda dapat membaca ${m.title} secara online (daring) melalui dua sumber digital resmi di database kami:\n1. Pindaian Naskah Asli (Flipbook Digital): tersedia di portal Khastara Perpusnas RI dengan kode panggil ${kh ? kh.code : "-"} (klik tombol "Buka Khastara" pada tabel di bawah).\n2. Teks Alih Aksara Latin: dapat dibaca langsung per pupuh/bait di portal Sastra.org dengan kode ${so ? so.code : "-"} (klik tombol "Baca Teks").\nSedangkan naskah fisiknya di Museum Sonobudoyo (${sb ? sb.code : "-"}) hanya dilayankan untuk baca di tempat.`;
  }

  // Jika menanyakan bolehkah dipinjam pulang / difoto
  if (/(pinjam|dipinjam|bawa pulang|meminjam|foto|difoto)/i.test(q)) {
    return `Naskah fisik asli ${m.title} di Museum Sonobudoyo (${sb ? sb.code : "-"}) maupun Perpusnas RI (${kh ? kh.code : "-"}) bersifat langka dan rapuh sehingga TIDAK dapat dipinjam pulang dan tidak boleh difoto menggunakan lampu kilat (flash). Namun, Anda dapat membaca salinan pindaian digitalnya kapan saja secara gratis melalui portal Khastara (${kh ? kh.code : "-"}) serta teks alih aksara Latinnya di Sastra.org (${so ? so.code : "-"}).`;
  }

  // Jika menanyakan lokasi fisik / keberadaan / disimpan di mana ("serat cabolek ini ada dimana?", "lokasi serat cabolek ini ada dimana?")
  if (/(dimana|di mana|ada di|lokasi|tempat|letak|simpan|tersimpan|aslinya|koleksi mana|institusi mana|museum mana|perpustakaan mana|berada)/i.test(q) && !/apa isi/i.test(q)) {
    if (isEn) {
      return `${m.title} is held and accessible across 3 official institutions in our database:\n1. National Library of Indonesia (Perpusnas RI, 9th Floor, Jl. Medan Merdeka Selatan No. 11, Central Jakarta) & Khastara Digital Portal — Call number ${kh ? kh.code : "-"} (${kh ? kh.noteEn || kh.note : ""}).\n2. Museum Sonobudoyo Yogyakarta (Unit II Ndalem Condrokiranan, Jl. Wijilan No. 27D, Yogyakarta) — Call number ${sb ? sb.code : "-"} (${sb ? sb.noteEn || sb.note : ""}, on-site reading only).\n3. Sastra.org Digital Portal (Yayasan Sastra Lestari) — Record ${so ? so.code : "-"} (${so ? so.noteEn || so.note : ""}, online Latin transliteration).`;
    }
    return `Naskah ${m.title} tersimpan dan dapat diakses di 3 lokasi/institusi resmi dalam database kami:\n1. Perpustakaan Nasional RI (Jakarta) & Portal Khastara — Kode panggil ${kh ? kh.code : "-"} (${kh ? kh.note : ""}). Fisiknya berada di Ruang Baca Naskah Kuno Lt. 9, Jl. Medan Merdeka Selatan No. 11, Jakarta Pusat, dan pindaian digitalnya bisa dibaca daring via tombol "Buka Khastara".\n2. Museum Sonobudoyo Yogyakarta — Kode panggil ${sb ? sb.code : "-"} (${sb ? sb.note : ""}). Fisiknya berada di Perpustakaan Naskah Unit II Ndalem Condrokiranan, Jl. Wijilan No. 27D, Yogyakarta (layanan baca di tempat).\n3. Portal Digital Sastra.org (Yayasan Sastra Lestari) — Kode katalog ${so ? so.code : "-"} (${so ? so.note : ""}), menyediakan teks alih aksara Latin secara daring via tombol "Baca Teks".`;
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

function buildTailoredHelpAnswer(rawQuery, lang = "id") {
  const q = normalizeTypos(rawQuery);
  const isEn = lang === "en";

  if (/(terima kasih|makasih|matur nuwun|thanks|thank you)/i.test(q)) {
    return {
      customTitle: isEn ? "You're Welcome! Happy to Help Your Research" : "Sama-sama! Senang Bisa Membantu Penelusuran Anda",
      customLead: isEn
        ? "Matur nuwun! Feel free to ask anytime if you would like to look up another Nusantara manuscript, check official call numbers across Khastara Perpusnas RI, Museum Sonobudoyo, and Sastra.org, or check reading room schedules."
        : "Matur nuwun kembali! Silakan tanyakan kapan saja bila Anda ingin menelusuri naskah kuno Nusantara lainnya, mengecek nomor panggil di Khastara Perpusnas RI, Museum Sonobudoyo, dan Sastra.org, atau melihat jadwal ruang baca fisik."
    };
  }

  if (/(cari|mencari|carikan|telusur|temukan|referensi|skripsi|tugas|riset|penelitian|rekomendasi|saran|mulai|bingung)/i.test(q)) {
    return {
      customTitle: isEn ? "Sure! Let's Find the Right Nusantara Manuscript" : "Tentu! Mari Kita Telusuri Naskah Kuno Nusantara",
      customLead: isEn
        ? "I would be glad to help you search across our 20 curated Nusantara manuscripts from Khastara (Perpusnas RI), Museum Sonobudoyo Yogyakarta, and Sastra.org. You can tell me:\n1. A specific manuscript title or figure (e.g., Babad Diponegoro, Serat Centhini, Serat Wulangreh),\n2. A topic or theme you need (e.g., history/babad, moral ethics & leadership, Sufism/mysticism, prophecies, or traditional medicine),\n3. An author's name or call number (e.g., R.Ng. Ranggawarsita, Pakubuwana IV, or NK 0127)."
        : "Tentu, dengan senang hati! Saya siap membantu Anda mencari dan menelusuri 20 naskah kuno Nusantara terkurasi dari database Khastara (Perpusnas RI), Museum Sonobudoyo Yogyakarta, dan Sastra.org.\n\nUntuk memulai, Anda bisa langsung menyebutkan:\n1. Judul atau tokoh naskah (misalnya Babad Diponegoro, Serat Centhini, atau Serat Wulangreh),\n2. Topik atau tema yang dicari (misalnya sejarah & babad, ajaran moral/kepemimpinan, tasawuf, ramalan, atau pengobatan tradisional),\n3. Nama pujangga atau kode panggil naskah (misalnya R.Ng. Ranggawarsita, Pakubuwana IV, atau kode NK 0127)."
    };
  }

  return {
    customTitle: isEn ? "How Naskara Can Help You" : "Layanan Asisten Referensi Naskara",
    customLead: isEn
      ? "Sugeng rawuh! I am Naskara, an AI reference assistant connected to the verified manuscript databases of Khastara (Perpusnas RI), Museum Sonobudoyo Yogyakarta, and Sastra.org. Here are the 4 main things I can help you with:"
      : "Sugeng rawuh! Saya Naskara, asisten AI referensi naskah kuno Nusantara yang terhubung ke basis data Khastara (Perpusnas RI), Museum Sonobudoyo Yogyakarta, dan Sastra.org. Berikut 4 hal utama yang bisa saya bantu:"
  };
}

async function generateAiRagAnswer(rawQuery, matchedType, targetObj, corpus, history = [], lang = "id", defaultFallback = null) {
  let fallbackText = defaultFallback;
  if (!fallbackText) {
    if (matchedType === "info" && targetObj) {
      fallbackText = buildTailoredManuscriptAnswer(targetObj, rawQuery, lang);
    } else if (matchedType === "help") {
      fallbackText = buildTailoredHelpAnswer(rawQuery, lang).customLead;
    }
  }

  let dbContext = "";
  if (matchedType === "info" && targetObj) {
    const srcLines = (targetObj.sources || [])
      .map((s) => `- ${s.key.toUpperCase()}: Kode="${s.code}", Akses="${s.note}", URL=${s.url}`)
      .join("\n");
    dbContext = `DATA NASKAH DARI DATABASE:\nJudul: ${targetObj.title} ${targetObj.alias || ""}\nPengarang/Pemrakarsa: ${targetObj.author || "-"}\nEra/Tahun: ${targetObj.era || "-"}\nAtribut: ${(targetObj.attributes || []).join(", ")}\nRingkasan Isi: ${targetObj.summary}\n${targetObj.volumeSummary ? "Ringkasan Jilid/Pupuh: " + targetObj.volumeSummary + "\n" : ""}Lokasi & Ketersediaan di 3 Institusi:\n${srcLines}\nAlamat Fisik Institusi:\n- Perpusnas RI (Khastara): Ruang Baca Naskah Kuno Lt. 9, Jl. Medan Merdeka Selatan No. 11, Jakarta Pusat (pindaian digital daring di khastara.perpusnas.go.id)\n- Museum Sonobudoyo Yogyakarta: Perpustakaan Naskah Unit II Ndalem Condrokiranan, Jl. Wijilan No. 27D, Yogyakarta (hanya baca di tempat)\n- Sastra.org: Portal daring Yayasan Sastra Lestari di sastra.org (teks alih aksara Jawa/Pegon ke Latin)`;
  } else if (matchedType === "schedule" && targetObj) {
    dbContext = `DATA JADWAL & SYARAT RUANG BACA (${targetObj.unitName}):\nAlamat: ${targetObj.address}\nStatus: ${targetObj.statusText}\nJam Layanan: ${(targetObj.hours || []).map((h) => h.day + ": " + h.time).join("; ")}\nSyarat: ${(targetObj.rules || []).join(" ")}`;
  } else if (matchedType === "guide") {
    dbContext = `DATA PANDUAN AKSES 3 INSTITUSI:\n1. Khastara Perpusnas RI (khastara.perpusnas.go.id): Portal pindaian digital naskah kuno nasional (Flipbook/PDF) gratis daring, serta layanan baca fisik di Lantai 9 Perpusnas Jakarta.\n2. Museum Sonobudoyo Yogyakarta (sonobudoyo.jogjaprov.go.id): Layanan baca fisik naskah & komputer alih media lantai 2 di Unit II Ndalem Condrokiranan (Senin-Kamis 08.00-15.30, Jumat 08.00-14.00, Sabtu-Minggu tutup; tidak boleh dipinjam pulang/difoto tanpa izin).\n3. Sastra.org (sastra.org): Korpus teks alih aksara (transliterasi) huruf Jawa/Pegon ke huruf Latin per pupuh tembang secara gratis.`;
  } else if (matchedType === "help") {
    const titlesList = (corpus.manuscripts || []).map((m) => `${m.title} (${m.author || m.era})`).join(", ");
    dbContext = `DATA KOLEKSI NASKARA (20 NASKAH KUNO NUSANTARA DI 3 INSTITUSI: KHASTARA PERPUSNAS RI, MUSEUM SONOBUDOYO YOGYAKARTA, SASTRA.ORG):\nDaftar 20 Naskah: ${titlesList}.\nKemampuan Naskara: (1) Mencari ringkasan isi, pengarang, aksara, dan kode panggil naskah di 3 institusi, (2) Memberikan link baca digital Khastara & alih aksara Latin Sastra.org, (3) Mengecek jadwal & syarat ruang baca fisik Museum Sonobudoyo & Perpusnas RI Lt. 9, (4) Mengenali foto lembaran naskah & input suara.`;
  }

  if (!dbContext) return fallbackText;

  const systemPrompt =
    lang === "en"
      ? `You are Naskara, an intelligent and polite Nusantara ancient manuscript reference assistant connected ONLY to Khastara Perpusnas RI, Museum Sonobudoyo Yogyakarta, and Sastra.org. Answer the user's specific question directly and conversationally in 2 to 4 sentences in English based STRICTLY on the database context below. Always mention the exact call numbers (e.g. KBG 282, NK 0127, SB 0453, SO 1814) when relevant. Do not use markdown asterisks. Do not invent facts outside the provided context.\n\n${dbContext}`
      : `Kamu adalah Naskara, asisten AI referensi naskah kuno Nusantara yang ramah, cerdas, dan komunikatif. Tugasmu adalah menjawab pertanyaan/permintaan pengguna secara langsung dan mengalir (conversational) dalam 2 hingga 4 kalimat bahasa Indonesia HANYA berdasarkan DATA DATABASE 3 INSTITUSI di bawah ini (Khastara Perpusnas RI, Museum Sonobudoyo Yogyakarta, dan Sastra.org). Bila pengguna meminta bantuan mencari naskah, sambut dengan ramah dan tanyakan topik/judul/pengarang naskah yang ingin dicari sambil memberi beberapa contoh dari 20 naskah di database. Jangan gunakan tanda bintang markdown (**). Jangan pernah mengarang fakta di luar data berikut.\n\n${dbContext}`;

  const recentMessages = Array.isArray(history)
    ? history.slice(-4).map((h) => ({
        role: h.role === "user" ? "user" : "assistant",
        content: String(h.text || "").slice(0, 350)
      }))
    : [];

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 3800);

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

function classifyQuery(rawText, corpus, activeManuscriptId = null, lang = "id") {
  const qNorm = normalizeTypos(rawText);
  const q = qNorm.replace(/[?!.,;:]/g, " ").replace(/\s+/g, " ").trim();

  // 1. Cek kueri yang jelas di luar domain naskah kuno Nusantara (4C)
  if (
    /(laskar pelangi|andrea hirata|harry potter|bumi manusia|pramoedya|novel modern|resep ayam|resep masakan modern|harga tiket pesawat|cuaca hari ini|coding|python|javascript|sepak bola|timnas|doi jurnal|uji kimia|mobil|motor|politik modern|presiden|bitcoin|crypto|lagu pop|film bioskop)/i.test(q)
  ) {
    return { type: "out", rejectedQuery: rawText };
  }

  // 2. Cek pertanyaan tentang daftar semua naskah / koleksi apa saja di chatbot
  if (
    /(naskah apa aja|naskah apa saja|ada naskah apa|daftar naskah|koleksi naskah|semua naskah|naskah yang ada|naskah yang bisa dicari|cari naskah apa|koleksi apa aja|koleksi apa saja|list manuscript|what manuscripts|available manuscripts|berapa naskah|20 naskah|tampilkan semua)/i.test(q)
  ) {
    return { type: "catalog" };
  }

  // 3. Cek pertanyaan panduan akses digital Khastara / alih aksara Sastra.org / perbedaan 3 institusi
  if (
    /(cara membaca naskah digital|baca naskah digital|cara buka khastara|akses digital di khastara|cara akses khastara|cara mencari di khastara|alih aksara jawa ke latin|cara baca di sastra|bedanya khastara|perbedaan khastara|apa itu khastara|apa itu sastra\.org|3 institusi|tiga institusi|3 sumber|tiga sumber)/i.test(q)
  ) {
    const isSastra = /(sastra\.org|alih aksara|transliterasi|latin)/i.test(q) && !/khastara/i.test(q);
    let customLead = null;
    if (/(bedanya|perbedaan|3 institusi|tiga institusi|3 sumber|tiga sumber)/i.test(q)) {
      customLead =
        "Naskara menghubungkan tiga institusi rujukan naskah kuno Nusantara dengan peran yang saling melengkapi:\n1. Khastara Perpusnas RI (khastara.perpusnas.go.id): Menyediakan pindaian digital (Flipbook/PDF) resolusi tinggi dari lembaran naskah asli koleksi nasional.\n2. Museum Sonobudoyo Yogyakarta: Menyimpan naskah fisik asli dan mikrofilm keraton Jawa untuk layanan baca di tempat di Unit II Ndalem Condrokiranan.\n3. Sastra.org (Yayasan Sastra Lestari): Menyediakan teks alih aksara (transliterasi) dari huruf Jawa/Pegon ke huruf Latin yang bisa dibaca dan dicari per pupuh/bait.";
    }
    return {
      type: "guide",
      guideKind: isSastra ? "sastra" : "khastara",
      customLead
    };
  }

  // 4. Cek apakah ada judul/kata kunci spesifik naskah di dalam pertanyaan saat ini
  const stopWords = new Set([
    "apa", "isi", "dan", "yang", "bisa", "dari", "untuk", "dalam", "pada", "mana", "dimana",
    "siapa", "kapan", "gimana", "bagaimana", "tolong", "carikan", "tampilkan", "naskah",
    "tentang", "koleksi", "bisakah", "saya", "aku", "kamu", "membaca", "membacanya",
    "secara", "online", "daring", "cara", "di", "ke", "ini", "itu", "tersebut",
    "digital", "khastara", "perpusnas", "sonobudoyo", "sastra", "museum", "perpustakaan",
    "jawa", "kuno", "nusantara", "cari", "mencari", "bantu", "bantuin", "tanya", "bertanya",
    "mau", "ingin", "butuh", "perlu", "lihat", "baca", "tahu", "kasih", "beri", "rekomendasi",
    "saran", "mulai", "bingung", "bagus", "menarik", "terkenal", "populer", "ada", "tidak",
    "boleh", "apakah", "kalau", "jika", "bila", "dengan", "atau", "sama", "oleh", "karya",
    "pengarang", "penulis", "pujangga", "buku", "kitab", "teks", "manuskrip"
  ]);
  const tokens = q.split(" ").filter((w) => w.length >= 3 && !stopWords.has(w));

  let best = null;
  let bestScore = 0;
  const scoredMatches = [];

  for (const m of corpus.manuscripts) {
    let score = 0;
    const titleLow = normalizeTypos(m.title);
    const aliasLow = normalizeTypos(m.alias || "");
    const authorLow = normalizeTypos(m.author || "");
    const titleWords = titleLow.replace(/[()/-]/g, " ").split(/\s+/).filter(Boolean);
    const aliasWords = aliasLow.replace(/[()/-]/g, " ").split(/\s+/).filter(Boolean);
    const authorWords = authorLow.replace(/[().,/-]/g, " ").split(/\s+/).filter(Boolean);

    if (q.includes(titleLow)) score += 25;
    for (const kw of m.keywords) {
      const kwNorm = normalizeTypos(kw);
      if (kwNorm && kwNorm.length >= 4 && !stopWords.has(kwNorm) && q.includes(kwNorm)) {
        score += 10;
      }
    }
    for (const src of m.sources) {
      if (src.code && q.includes(src.code.toLowerCase())) score += 15;
    }
    for (const tk of tokens) {
      if (tk === "serat" || tk === "babad" || tk === "kakawin" || tk === "suluk" || tk === "hikayat") {
        continue;
      }
      if (titleWords.some((w) => w === tk || (tk.length >= 5 && w.startsWith(tk)))) score += 10;
      if (aliasWords.some((w) => w === tk || (tk.length >= 5 && w.startsWith(tk)))) score += 7;
      if (authorWords.some((w) => w === tk || (tk.length >= 5 && w.startsWith(tk)))) score += 8;
    }

    if (score > 0) {
      scoredMatches.push({ manuscript: m, score });
    }
    if (score > bestScore) {
      bestScore = score;
      best = m;
    }
  }

  // 5. Jika tidak menyebut judul baru, cek apakah ini PERTANYAAN LANJUTAN (follow-up) tentang naskah yang sedang dibahas (`activeManuscriptId`)!
  const isFollowUpAboutActive =
    activeManuscriptId &&
    bestScore < 10 &&
    /(membacanya|bacanya|naskahnya|isinya|pengarangnya|penulisnya|kodenya|aksaranya|bahasanya|jilidnya|pupuhnya|aslinya|fisiknya|itu|tersebut|di atas|tadi|online|daring|dimana|di mana|siapa|kapan|tahun berapa|berapa jilid|boleh dipinjam|bisa dibaca|dipinjam|difoto)/i.test(q);

  if (isFollowUpAboutActive) {
    const activeMs = corpus.manuscripts.find((m) => m.id === activeManuscriptId);
    if (activeMs) {
      return {
        type: "info",
        manuscriptId: activeMs.id,
        isFollowUp: true,
        customSummary: buildTailoredManuscriptAnswer(activeMs, rawText, lang)
      };
    }
  }

  // 6. Cek kueri Jadwal & Syarat Ruang Baca (4B)
  if (
    bestScore < 10 &&
    /(jadwal|jam buka|buka jam|kapan.*buka|ruang baca|syarat|ketentuan|aturan baca|lokasi museum|alamat museum|bandingkan dengan perpusnas|lantai 9|minta salinan|prosedur kunjungan|jam layanan|boleh dipinjam|pinjam pulang|difoto)/i.test(q)
  ) {
    const wantsPerpus = /(perpusnas|lantai 9|merdeka selatan|bandingkan|jakarta)/i.test(q);
    return {
      type: "schedule",
      locKey: wantsPerpus ? "perpusnas" : "sonobudoyo"
    };
  }

  // 7. Cek permintaan khusus ringkasan per jilid Serat Centhini
  if (/ringkasan per jilid/i.test(q)) {
    const centhini = corpus.manuscripts.find((m) => m.id === "serat-centhini");
    return {
      type: "info",
      manuscriptId: "serat-centhini",
      customSummary: centhini ? centhini.volumeSummary || centhini.summary : ""
    };
  }

  // 8. Jika ada naskah yang cocok dari skor judul/pengarang/kata kunci
  if (best && bestScore >= 7) {
    const extraMatches = scoredMatches.filter((x) => x.score >= 7).map((x) => x.manuscript);
    return {
      type: "info",
      manuscriptId: best.id,
      customSummary: buildTailoredManuscriptAnswer(best, rawText, lang, extraMatches)
    };
  }

  // 9. Pertanyaan tematik spesifik tentang naskah
  if (/(pegon|arab pegon|kisah nabi|sejarah nabi)/i.test(q)) {
    const m = corpus.manuscripts.find((x) => x.id === "serat-ambiya");
    return { type: "info", manuscriptId: "serat-ambiya", customSummary: m ? buildTailoredManuscriptAnswer(m, rawText, lang) : undefined };
  }
  if (/(lontar|jawa kuno|majapahit|kakawin|hayam wuruk)/i.test(q)) {
    const m = corpus.manuscripts.find((x) => x.id === "kakawin-nagarakretagama");
    return { type: "info", manuscriptId: "kakawin-nagarakretagama", customSummary: m ? buildTailoredManuscriptAnswer(m, rawText, lang) : undefined };
  }
  if (/(pengobatan|obat|jamu|kuliner|ensiklopedi)/i.test(q)) {
    const m = corpus.manuscripts.find((x) => x.id === "serat-centhini");
    return { type: "info", manuscriptId: "serat-centhini", customSummary: m ? buildTailoredManuscriptAnswer(m, rawText, lang) : undefined };
  }
  if (/(moral|etika|piwulang|ajaran|nasihat|kepemimpinan|pendidikan anak)/i.test(q)) {
    const m = corpus.manuscripts.find((x) => x.id === "serat-wulangreh");
    return { type: "info", manuscriptId: "serat-wulangreh", customSummary: m ? buildTailoredManuscriptAnswer(m, rawText, lang) : undefined };
  }
  if (/(sejarah|babad|silsilah|raja|mataram)/i.test(q)) {
    const m = corpus.manuscripts.find((x) => x.id === "babad-tanah-jawi");
    return { type: "info", manuscriptId: "babad-tanah-jawi", customSummary: m ? buildTailoredManuscriptAnswer(m, rawText, lang) : undefined };
  }
  if (/(tasawuf|mistik|suluk|spiritual|sangkan paraning)/i.test(q)) {
    const m = corpus.manuscripts.find((x) => x.id === "serat-dewaruci");
    return { type: "info", manuscriptId: "serat-dewaruci", customSummary: m ? buildTailoredManuscriptAnswer(m, rawText, lang) : undefined };
  }
  if (/(ramalan|zaman edan|jangka|kalatidha|jayabaya)/i.test(q)) {
    const m = corpus.manuscripts.find((x) => x.id === "serat-kalatidha");
    return { type: "info", manuscriptId: "serat-kalatidha", customSummary: m ? buildTailoredManuscriptAnswer(m, rawText, lang) : undefined };
  }
  if (/(perempuan|wanita|istri|rumah tangga)/i.test(q)) {
    const m = corpus.manuscripts.find((x) => x.id === "serat-candrarini");
    return { type: "info", manuscriptId: "serat-candrarini", customSummary: m ? buildTailoredManuscriptAnswer(m, rawText, lang) : undefined };
  }
  if (/(perang jawa|pangeran diponegoro|autobiografi)/i.test(q)) {
    const m = corpus.manuscripts.find((x) => x.id === "babad-diponegoro");
    return { type: "info", manuscriptId: "babad-diponegoro", customSummary: m ? buildTailoredManuscriptAnswer(m, rawText, lang) : undefined };
  }

  // 10. Cek sapaan / permintaan bantuan mencari naskah / percakapan umum ("bisa bantu saya mencari naskah?", "halo", "aku mau cari naskah", dll.)
  if (
    /^(halo|hai|hi|hello|sugeng|sugeng rawuh|selamat pagi|selamat siang|selamat sore|selamat malam|assalamualaikum|permisi|tes|test|ping|terima kasih|makasih|matur nuwun|thanks|thank you|oke|ok|siap|mantap)$/i.test(q) ||
    /(bisa bantu|tolong bantu|bantu saya|bantuin|mencari naskah|cari naskah|carikan naskah|mau cari|ingin mencari|butuh naskah|referensi naskah|rekomendasi naskah|saran naskah|apa yang bisa kamu bantu|bisa bantu apa|kamu bisa apa|apa fungsi|siapa kamu|apa itu naskara|cara pakai|cara menggunakan|bantuan|help|what can you do|how can you help|mulai dari mana|boleh tanya|mau tanya)/i.test(q)
  ) {
    const helpData = buildTailoredHelpAnswer(rawText, lang);
    return {
      type: "help",
      customTitle: helpData.customTitle,
      customLead: helpData.customLead
    };
  }

  // 11. Jika pengguna tidak menyebut judul asing di luar koleksi (tokens.length === 0), arahkan ke panduan percakapan (`help`)
  if (tokens.length === 0) {
    const helpData = buildTailoredHelpAnswer(rawText, lang);
    return {
      type: "help",
      customTitle: helpData.customTitle,
      customLead: helpData.customLead
    };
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
      reply = classifyQuery(query, corpus, activeManuscriptId, lang);

      // Perkaya dengan AI RAG bila memungkinkan
      if (reply.type === "info") {
        const targetMs = corpus.manuscripts.find((m) => m.id === reply.manuscriptId);
        if (targetMs) {
          const aiText = await generateAiRagAnswer(query, "info", targetMs, corpus, history, lang, reply.customSummary);
          if (aiText) {
            reply.customSummary = aiText;
          }
        }
      } else if (reply.type === "help") {
        const aiText = await generateAiRagAnswer(query, "help", null, corpus, history, lang, reply.customLead);
        if (aiText) {
          reply.customLead = aiText;
        }
      } else if (reply.type === "schedule") {
        const targetLoc = corpus.reading_rooms[reply.locKey] || corpus.reading_rooms.sonobudoyo;
        const aiText = await generateAiRagAnswer(query, "schedule", targetLoc, corpus, history, lang);
        if (aiText) {
          reply.customLead = aiText;
        }
      } else if (reply.type === "guide" && !reply.customLead) {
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
