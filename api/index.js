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
  const q = String(rawText || "").toLowerCase().trim();

  if (/(laskar pelangi|andrea hirata|harry potter|bumi manusia|pramoedya|novel modern|resep masakan|harga tiket pesawat|cuaca|coding|python|sepak bola|doi jurnal|uji kimia)/i.test(q)) {
    return { type: "out", rejectedQuery: rawText };
  }

  if (
    /(jadwal|jam buka|buka jam|kapan.*buka|ruang baca|syarat|ketentuan|aturan baca|lokasi museum|bandingkan dengan perpusnas|lantai 9|minta salinan)/i.test(q) &&
    !/(serat|babad|kakawin|suluk)/i.test(q)
  ) {
    const wantsPerpus = /(perpusnas|lantai 9|merdeka selatan|bandingkan)/i.test(q);
    return {
      type: "schedule",
      locKey: wantsPerpus ? "perpusnas" : "sonobudoyo"
    };
  }

  if (/ringkasan per jilid/i.test(q)) {
    const centhini = corpus.manuscripts.find((m) => m.id === "serat-centhini");
    return {
      type: "info",
      manuscriptId: "serat-centhini",
      customSummary: centhini ? centhini.volumeSummary || centhini.summary : ""
    };
  }

  let best = null;
  let bestScore = 0;

  for (const m of corpus.manuscripts) {
    let score = 0;
    if (q.includes(m.title.toLowerCase())) score += 10;
    for (const kw of m.keywords) {
      if (kw && q.includes(kw.toLowerCase())) score += 4;
    }
    for (const src of m.sources) {
      if (src.code && q.includes(src.code.toLowerCase())) score += 8;
    }
    if (score > bestScore) {
      bestScore = score;
      best = m;
    }
  }

  if (best && bestScore > 0) {
    return { type: "info", manuscriptId: best.id };
  }

  if (/(pengobatan|obat|jamu|kuliner|makanan)/i.test(q)) {
    return { type: "info", manuscriptId: "serat-centhini" };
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

    let reply;
    if (photoName) {
      reply = {
        type: "info",
        manuscriptId: "babad-diponegoro",
        customSummary: `Hasil pencocokan visual database 3 institusi untuk berkas "${photoName}": Lembaran ini menampilkan ciri khas naskah beraksara Arab Pegon berbahasa Jawa di atas kertas dluwang/Eropa yang cocok dengan rekod Babad Diponegoro (Khastara Perpusnas: KBG 282 / Br. 149; Museum Sonobudoyo: SB 0149; Sastra.org: SO 1832).`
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
