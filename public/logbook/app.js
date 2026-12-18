"use strict";

/* ═══════════════════════════════════════════════════════════
   دفتر الحمام — نظام تسلسلي للأنساب واليوميات
   كل البيانات محلية على الجهاز (localStorage) — بدون إنترنت.
   ═══════════════════════════════════════════════════════════ */

/* ───────────────────────── أدوات ───────────────────────── */

const $ = (sel, root = document) => root.querySelector(sel);
const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));

const esc = (v) =>
  String(v ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

const uid = (prefix = "x") =>
  prefix + Date.now().toString(36).slice(-4) + Math.random().toString(36).slice(2, 7);

const NOW = () => new Date().toISOString();

const toISO = (d) => new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
const todayISO = () => toISO(new Date());
const parseISO = (s) => new Date(String(s).slice(0, 10) + "T00:00:00");
const addDays = (iso, n) => {
  const d = parseISO(iso);
  d.setDate(d.getDate() + n);
  return toISO(d);
};
const diffDays = (a, b) => Math.round((parseISO(b) - parseISO(a)) / 86400000);

const MONTHS = ["يناير", "فبراير", "مارس", "أبريل", "مايو", "يونيو", "يوليو", "أغسطس", "سبتمبر", "أكتوبر", "نوفمبر", "ديسمبر"];
const DAYS = ["الأحد", "الاثنين", "الثلاثاء", "الأربعاء", "الخميس", "الجمعة", "السبت"];

const fmtDate = (iso) => {
  if (!iso) return "—";
  const d = parseISO(iso);
  if (isNaN(d.getTime())) return "—";
  return `${d.getDate()} ${MONTHS[d.getMonth()]} ${d.getFullYear()}`;
};

const fmtDay = (iso) => {
  if (!iso) return "";
  const d = parseISO(iso);
  if (isNaN(d.getTime())) return "";
  return `${DAYS[d.getDay()]} ${d.getDate()} ${MONTHS[d.getMonth()]} ${d.getFullYear()}`;
};

const fmtShort = (iso) => {
  if (!iso) return "—";
  const d = parseISO(iso);
  if (isNaN(d.getTime())) return "—";
  return `${d.getDate()} ${MONTHS[d.getMonth()]}`;
};

const ageText = (iso) => {
  if (!iso) return "—";
  const days = diffDays(iso, todayISO());
  if (isNaN(days)) return "—";
  if (days < 0) return "لسه ما فقسش";
  if (days === 0) return "فقس النهاردة";
  if (days < 60) return `${days} يوم`;
  const months = Math.floor(days / 30.44);
  if (months < 24) return `${months} شهر`;
  const y = Math.floor(months / 12);
  const m = months % 12;
  return m ? `${y} سنة و${m} شهر` : `${y} سنة`;
};

const norm = (s) =>
  String(s ?? "")
    .toLowerCase()
    .replace(/[\u064B-\u065F\u0670\u0640]/g, "")
    .replace(/[أإآٱ]/g, "ا")
    .replace(/ى/g, "ي")
    .replace(/ة/g, "ه")
    .trim();

const numOf = (code) => {
  const m = String(code || "").match(/(\d+)\s*$/);
  return m ? Number(m[1]) : null;
};

const byCode = (a, b) => {
  const na = numOf(a.code);
  const nb = numOf(b.code);
  if (na != null && nb != null && na !== nb) return na - nb;
  return String(a.code || "").localeCompare(String(b.code || ""), "ar");
};

const download = (name, content, type = "text/csv;charset=utf-8") => {
  // على تطبيق الأندرويد بنحفظ الملف مباشرة في التنزيلات
  if (window.AndroidSaver && typeof window.AndroidSaver.save === "function") {
    try {
      window.AndroidSaver.save(name, String(content));
      return;
    } catch (err) {
      /* نكمل بالطريقة العادية */
    }
  }
  const blob = new Blob([content], { type });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2500);
};

/* ───────────────────────── ضغط gzip (مدمج في المتصفح) ───────────────────────── */

const canCompress = () => typeof CompressionStream === "function" && typeof DecompressionStream === "function";

async function gzipBytes(bytes) {
  if (!canCompress()) return null;
  try {
    const stream = new Blob([bytes]).stream().pipeThrough(new CompressionStream("gzip"));
    return new Uint8Array(await new Response(stream).arrayBuffer());
  } catch (err) {
    return null;
  }
}

async function gunzipBytes(bytes) {
  if (!canCompress()) return null;
  try {
    const stream = new Blob([bytes]).stream().pipeThrough(new DecompressionStream("gzip"));
    return new Uint8Array(await new Response(stream).arrayBuffer());
  } catch (err) {
    return null;
  }
}

const isGzip = (bytes) => bytes && bytes.length > 2 && bytes[0] === 0x1f && bytes[1] === 0x8b;

const toCSV = (rows) =>
  "\uFEFF" +
  rows
    .map((r) =>
      r
        .map((cell) => {
          const s = String(cell ?? "");
          return /[",\n\r;]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
        })
        .join(",")
    )
    .join("\r\n");

/* ───────────────────────── أيقونات ───────────────────────── */

const ICONS = {
  x: '<path d="M18 6L6 18M6 6l12 12"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  search: '<circle cx="11" cy="11" r="7"/><path d="M20 20l-3.5-3.5"/>',
  edit: '<path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 013 3L7 19l-4 1 1-4z"/>',
  trash: '<path d="M3 6h18"/><path d="M8 6V4h8v2"/><path d="M19 6l-1 14H6L5 6"/>',
  note: '<path d="M4 5a2 2 0 012-2h9l5 5v11a2 2 0 01-2 2H6a2 2 0 01-2-2z"/><path d="M14 3v6h6"/><path d="M8 13h8M8 17h5"/>',
  tree: '<circle cx="6" cy="5" r="2.2"/><circle cx="18" cy="12" r="2.2"/><circle cx="6" cy="19" r="2.2"/><path d="M8.2 5H13a3 3 0 013 3v1.8"/><path d="M8.2 19H13a3 3 0 003-3v-1.8"/>',
  print: '<path d="M6 9V3h12v6"/><path d="M6 18H4a2 2 0 01-2-2v-5a2 2 0 012-2h16a2 2 0 012 2v5a2 2 0 01-2 2h-2"/><rect x="6" y="14" width="12" height="8" rx="1"/>',
  download: '<path d="M12 3v12"/><path d="M7 10l5 5 5-5"/><path d="M5 21h14"/>',
  upload: '<path d="M12 21V9"/><path d="M7 14l5-5 5 5"/><path d="M5 3h14"/>',
  moon: '<path d="M20 14.5A8.5 8.5 0 019.5 4a7 7 0 1010.5 10.5z"/>',
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>',
  bird: '<path d="M16 7h.01"/><path d="M4 20c0-5 4-9 9-9h2l3-4 1 5v3l-4 3H4z"/><path d="M16 13v3"/>',
  egg: '<path d="M12 3c3.8 3.6 6 7 6 10a6 6 0 01-12 0c0-3 2.2-6.4 6-10z"/>',
  heart: '<path d="M20.8 5.6a5.5 5.5 0 00-7.8 0L12 6.6l-1-1a5.5 5.5 0 00-7.8 7.8l8.8 8.8 8.8-8.8a5.5 5.5 0 000-7.8z"/>',
  alert: '<path d="M10.3 3.9L1.8 18a2 2 0 001.7 3h17a2 2 0 001.7-3L13.7 3.9a2 2 0 00-3.4 0z"/><path d="M12 9v4M12 17h.01"/>',
  filter: '<path d="M3 5h18l-7 8v6l-4 2v-8z"/>',
  chart: '<path d="M3 21h18"/><rect x="5" y="11" width="3" height="7" rx="1"/><rect x="10.5" y="6" width="3" height="12" rx="1"/><rect x="16" y="14" width="3" height="4" rx="1"/>',
  ring: '<circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="3"/>',
  lock: '<rect x="4" y="10" width="16" height="10" rx="2"/><path d="M8 10V7a4 4 0 018 0v3"/>',
  people: '<circle cx="9" cy="8" r="3"/><path d="M2.5 20a6.5 6.5 0 0113 0"/><path d="M16 5.2a3 3 0 010 5.6"/><path d="M18 14.5a6.5 6.5 0 013.5 5.5"/>',
  announce: '<path d="M3 10v4a2 2 0 002 2h2l5 4V4L7 8H5a2 2 0 00-2 2z"/><path d="M16 9a4.5 4.5 0 010 6"/><path d="M19 6a8.5 8.5 0 010 12"/>',
  qr: '<rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><path d="M14 14h3v3h-3zM20 14h1M14 20h1M18 18h3v3h-3z"/>',
  image: '<rect x="3" y="4" width="18" height="16" rx="2"/><circle cx="9" cy="10" r="2"/><path d="M21 16l-5-5-8 8"/>',
  layout: '<rect x="3" y="3" width="18" height="18" rx="2"/><path d="M3 9h18M9 21V9"/>',
  quarantine: '<rect x="3" y="3" width="18" height="18" rx="3"/><path d="M8 8l8 8M16 8l-8 8"/>',
};

const icon = (name, cls = "") =>
  `<svg class="${cls}" viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONS[name] || ""}</svg>`;

/* ───────────────────────── ثوابت ───────────────────────── */

const SEX = { male: "ذكر", female: "أنثى", unknown: "غير محدد" };
const STATUS = { alive: "موجود", sold: "مباع", gift: "هدية", dead: "نافق", lost: "مفقود" };

const ACQUIRED = { "": "غير محدد", bred: "من التربية", bought: "مشتري", gift: "هدية", other: "أخرى" };

const GENERATIONS = {
  "": "غير محدد",
  "1": "الجيل الأول",
  "2": "الجيل التاني",
  "3": "الجيل التالت",
  "4": "الجيل الرابع أو أكتر",
};

const HEALTH_STATUS = { active: "بيتعالج", improving: "بيتحسن", worse: "بيسوء", recovered: "شفي" };

const STRAIN_SUGGESTIONS = [
  "زاجل",
  "كنج",
  "شامي",
  "بلدي",
  "غزار",
  "بلق",
  "كوشوك",
  "بهلوان",
  "مراسلة",
  "زينة",
  "هومر",
  "ريسر",
  "بومبون",
  "مودينا",
  "فانتيل",
  "كارير",
  "فرنساوي",
  "سرقسطة",
  "نفخاوي",
  "هزاز",
  "طاؤوس",
];

/* ═══════════ قوالب السلالات المصرية الشائعة ═══════════ */
const EGYPTIAN_STRAINS = [
  { name: "غزار مصري (صافي)", cat: "غزار", colors: ["أبيض", "أحمر", "أصفر", "أكول"], desc: "عظم قصير، عين واسعة، جفن رقيق" },
  { name: "أبلق (أخضر / سكروته / قشر بندق)", cat: "غزار", colors: ["أخضر", "أحمر", "أصفر", "بني"], desc: "لونين متداخلين مع ديل وريش جناح مميز" },
  { name: "قطقاطي", cat: "غزار", colors: ["أزرق مقرقف", "فضي"], desc: "رأس فاتح وجسم مقرقف (جريزل) وعظم قصير" },
  { name: "كركندي", cat: "غزار", colors: ["أحمر", "أصفر", "أسود"], desc: "جسم رشيق ووقفة مرفوعة وعين بيضاء" },
  { name: "مراسلة مصري", cat: "مراسلة", colors: ["أزرق بار", "مخطط", "أبيض", "أسود"], desc: "عضم قوي، جفن بارز، قوة تحمل في النش" },
  { name: "شامي (كشكي / حلبي / شقلباظ)", cat: "شامي", colors: ["أحمر", "أصفر", "أسود", "مقرقف"], desc: "تاج على الرأس أو سروال في الرجلين" },
  { name: "زاجل سباقات", cat: "زاجل", colors: ["أزرق أشرطة", "مخطط", "أحمر", "مقرقف"], desc: "سرعة عالية وقدرة على الرجوع من مسافات بعيدة" },
  { name: "بلدي مصري (تحضين)", cat: "بلدي", colors: ["أبيض", "أزرق", "مخطط", "أشقر"], desc: "ممتاز في تحضين البيض وزق الزغاليل" },
];

// إضافة الأسماء تلقائيًا لقائمة الاقتراحات في الدفتر
STRAIN_SUGGESTIONS.unshift(
  ...EGYPTIAN_STRAINS.map((s) => s.name).filter((name) => !STRAIN_SUGGESTIONS.includes(name))
);

// السلالات المتاحة في النماذج = القايمة الأساسية + السلالات المخصصة اللي اتستردت
const allStrainSuggestions = () => [...new Set([...STRAIN_SUGGESTIONS, ...(DB.customStrains || [])])];

const VACCINE_SUGGESTIONS = ["نيوكاسل", "جدري الحمام", "كوليرا", "باراميكسو", "التهاب القصبات", "سالمونيلا", "كلوستريديا"];

const LOG_TYPES = {
  note: { label: "ملاحظة", tone: "slate" },
  pair: { label: "تزاوج", tone: "rose" },
  egg: { label: "تبييض", tone: "amber" },
  hatch: { label: "فقس", tone: "green" },
  feed: { label: "تغذية", tone: "amber" },
  med: { label: "دواء / تحصين", tone: "blue" },
  weight: { label: "وزن", tone: "blue" },
  buy: { label: "شراء", tone: "green" },
  sale: { label: "بيع", tone: "amber" },
  death: { label: "وفاة", tone: "red" },
  history: { label: "تاريخ", tone: "slate" },
};

const EGG_STATUS = { waiting: "منتظر", hatched: "فقس", failed: "تالف" };

const QUICK_TAGS = [
  { type: "note", title: "طيران وتدريب النش (فترة أولى)" },
  { type: "note", title: "طيران وتدريب النش (فترة تانية)" },
  { type: "med", title: "جرعة فيتامينات وأملاح معدنية" },
  { type: "med", title: "تحصين دوري (نيوكاسل / باراميكسو)" },
  { type: "feed", title: "تغيير الكلفة / خلطة تربية" },
  { type: "note", title: "تطهير وتنظيف العيون والمساقي" },
];

function applyQuickTag(idx) {
  const tag = QUICK_TAGS[idx];
  const form = $("#quickLogForm");
  if (!tag || !form) return;
  const typeSel = form.querySelector('[name="type"]');
  const titleInput = form.querySelector('[name="title"]');
  if (typeSel) typeSel.value = tag.type;
  if (titleInput) {
    titleInput.value = tag.title;
    titleInput.focus();
  }
}

const FLIGHT_PARTS = { morning: "الصبح", evening: "آخر النهار" };

const STORAGE_KEY = "pigeon-logbook.v1";
const THEME_KEY = "pigeon-theme";
const VIEW_KEY = "pigeon-view";
const BANNER_KEY = "pigeon-banner-off";
const BACKUP_KEY = "pigeon-last-backup";
const LICENSE_KEY = "pigeon-license.v1";
const NOTICE_KEY = "pigeon-notice.v1";
const NOTICE_SEEN_KEY = "pigeon-notice-seen.v1";
const REQUESTS_KEY = "pigeon-code-requests.v1";
const LAST_REQUEST_KEY = "pigeon-last-request.v1";
const NET_KEY = "pigeon-internet-on";
const PASSKEY_KEY = "pigeon-passkey.v1";

const APP_VERSION = "1.0.0";

// وضع مفتوح: بيشتغل في نسخة الأندرويد بس (بدون قفل)، مش في نسخة الويندوز
const FORCED_UNLOCK = typeof window !== "undefined" && !!window.HAMAM_UNLOCKED;

/* ───────────────────────── التخزين ───────────────────────── */

function blankDB() {
  return {
    version: 1,
    settings: { farm: "مزرعة الحمام", owner: "", phone: "", prefix: "P", pad: 3, incubate: 18, wean: 28, mature: 180, updateUrl: "", fontSize: "normal" },
    pigeons: [],
    pairs: [],
    logs: [],
    flights: [],
    farm: { stock: [], tasks: [], seeded: false },
    finance: { tx: [], customers: [] },
    incubator: { capacity: 40, eggs: [] },
    challenges: [],
    breeders: [],
    clubs: [],
    races: [],
    medals: [],
    customStrains: [],
    labRecipes: [],
    labForecasts: [],
  };
}

function normalizeDB(raw) {
  const base = blankDB();
  const db = Object.assign(base, raw && typeof raw === "object" ? raw : {});
  db.settings = Object.assign(base.settings, (raw && raw.settings) || {});
  db.pigeons = Array.isArray(raw && raw.pigeons) ? raw.pigeons : [];
  db.pairs = Array.isArray(raw && raw.pairs) ? raw.pairs : [];
  db.logs = Array.isArray(raw && raw.logs) ? raw.logs : [];
  db.flights = Array.isArray(raw && raw.flights) ? raw.flights : [];
  db.farm = Object.assign({ stock: [], tasks: [], seeded: false }, (raw && raw.farm) || {});
  db.farm.stock = Array.isArray(db.farm.stock) ? db.farm.stock : [];
  db.farm.tasks = Array.isArray(db.farm.tasks) ? db.farm.tasks : [];
  db.finance = Object.assign({ tx: [], customers: [] }, (raw && raw.finance) || {});
  db.finance.tx = Array.isArray(db.finance.tx) ? db.finance.tx : [];
  db.finance.customers = Array.isArray(db.finance.customers) ? db.finance.customers : [];
  db.incubator = Object.assign({ capacity: 40, eggs: [] }, (raw && raw.incubator) || {});
  db.incubator.eggs = Array.isArray(db.incubator.eggs) ? db.incubator.eggs : [];
  db.challenges = Array.isArray(raw && raw.challenges) ? raw.challenges : [];
  db.breeders = Array.isArray(raw && raw.breeders) ? raw.breeders : [];
  db.medals = Array.isArray(raw && raw.medals) ? raw.medals : [];
  db.customStrains = Array.isArray(raw && raw.customStrains) ? raw.customStrains : [];
  db.labRecipes = Array.isArray(raw && raw.labRecipes) ? raw.labRecipes : [];
  db.labForecasts = Array.isArray(raw && raw.labForecasts) ? raw.labForecasts : [];
  db.clubs = Array.isArray(raw && raw.clubs) ? raw.clubs : [];
  db.races = Array.isArray(raw && raw.races) ? raw.races : [];
  db.races.forEach((race) => {
    if (!Array.isArray(race.entries)) race.entries = [];
    if (!race.status) race.status = "open";
  });
  if (!db.farm.seeded && !db.farm.tasks.length) {
    db.farm.seeded = true;
    db.farm.tasks = [
      { id: "t-default-1", title: "تبديل مية السقاية", every: 1, lastDone: "" },
      { id: "t-default-2", title: "تنظيف الأرضية والعشوش", every: 7, lastDone: "" },
      { id: "t-default-3", title: "تحصين نيوكاسل", every: 90, lastDone: "" },
      { id: "t-default-4", title: "علاج الديدان", every: 120, lastDone: "" },
    ];
  }
  db.pairs.forEach((p) => {
    if (!Array.isArray(p.eggs)) p.eggs = [];
    if (!p.status) p.status = "active";
  });
  db.pigeons.forEach((p) => {
    if (!p.status) p.status = "alive";
    if (!p.sex) p.sex = "unknown";
    if (!Array.isArray(p.weights)) p.weights = [];
    if (!Array.isArray(p.illnesses)) p.illnesses = [];
    if (!Array.isArray(p.vaccines)) p.vaccines = [];
    if (!Array.isArray(p.album)) p.album = [];
    if (!Array.isArray(p.titles)) p.titles = [];
    if (p.acquired == null) p.acquired = p.fatherId || p.motherId ? "bred" : "";
    if (p.generation == null) p.generation = "";
  });
  return db;
}

function loadDB() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return normalizeDB(blankDB());
    return normalizeDB(JSON.parse(raw));
  } catch (err) {
    console.warn("تعذر تحميل البيانات:", err);
    return normalizeDB(blankDB());
  }
}

let DB = blankDB();

function saveDB() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(DB));
    maybeSyncPush();
    if (window.__HamamBridge) window.__HamamBridge.notifyChange();
    return true;
  } catch (err) {
    console.error(err);
    toast("مساحة التخزين اتملّت — امسح بعض الصور أو صدّر نسخة احتياطية.", "err");
    return false;
  }
}

/* ───────── مزامنة بين الأجهزة على نفس الشبكة ───────── */

const SYNC_KEY = "pigeon-sync";
const SYNC_AT_KEY = "pigeon-sync-at";
let syncTimer = null;
let syncApplying = false;
let syncPushTimer = null;

function syncEnabled() {
  try {
    return localStorage.getItem(SYNC_KEY) === "1";
  } catch (err) {
    return false;
  }
}

function syncStamp() {
  try {
    return Number(localStorage.getItem(SYNC_AT_KEY) || 0);
  } catch (err) {
    return 0;
  }
}

function syncStatusText() {
  if (!syncEnabled()) return "المزامنة متوقفة.";
  const at = syncStamp();
  return at
    ? "آخر مزامنة: " + new Date(at).toLocaleTimeString("ar-EG", { hour: "2-digit", minute: "2-digit" })
    : "لسه ما اتعملتش مزامنة.";
}

async function syncGet() {
  const res = await fetch("api/sync", { cache: "no-store" });
  if (!res.ok) throw new Error("HTTP " + res.status);
  return res.json();
}

async function syncPush() {
  const at = Date.now();
  const res = await fetch("api/sync", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ at, db: DB }),
  });
  if (!res.ok) throw new Error("HTTP " + res.status);
  try {
    localStorage.setItem(SYNC_AT_KEY, String(at));
  } catch (err) {
    /* ignore */
  }
}

function maybeSyncPush() {
  if (!syncEnabled() || syncApplying) return;
  clearTimeout(syncPushTimer);
  syncPushTimer = setTimeout(() => {
    syncPush().catch(() => {});
  }, 800);
}

async function syncPull(force = false) {
  const data = await syncGet();
  if (!data || !data.db || !Array.isArray(data.db.pigeons)) return false;
  if (!force && Number(data.at) <= syncStamp()) return false;
  try {
    localStorage.setItem("pigeon-sync-backup", JSON.stringify(DB));
  } catch (err) {
    /* ignore */
  }
  syncApplying = true;
  DB = normalizeDB(data.db);
  state.pedigreeId = DB.pigeons.length
    ? pigeonById(state.pedigreeId)
      ? state.pedigreeId
      : DB.pigeons[0].id
    : null;
  saveDB();
  try {
    localStorage.setItem(SYNC_AT_KEY, String(data.at || Date.now()));
  } catch (err) {
    /* ignore */
  }
  syncApplying = false;
  render();
  return true;
}

function syncStart() {
  if (syncTimer) return;
  syncTimer = setInterval(async () => {
    if (!syncEnabled()) return;
    if (!$("#modal").hidden) return;
    const tag = document.activeElement && document.activeElement.tagName;
    if (["INPUT", "TEXTAREA", "SELECT"].includes(tag)) return;
    try {
      await syncPull(false);
    } catch (err) {
      /* السيرفر مش متاح */
    }
  }, 6000);
}

function syncStop() {
  clearInterval(syncTimer);
  syncTimer = null;
}

function startSyncIfEnabled() {
  if (!syncEnabled()) return;
  syncStart();
  syncPull(false).catch(() => {});
}

/* ───────────────────────── الترخيص ───────────────────────── */

let LICENSE = null;

function loadLicense() {
  try {
    const raw = localStorage.getItem(LICENSE_KEY);
    if (!raw) return null;
    const data = JSON.parse(raw);
    if (!data || !data.code) return null;
    const res = window.PigeonLicense ? window.PigeonLicense.verify(data.code) : { ok: false };
    if (!res.ok) return null;
    return {
      code: res.code,
      serial: res.serial,
      activatedAt: data.activatedAt || "",
    };
  } catch (err) {
    return null;
  }
}

function maskedLicense() {
  return LICENSE && window.PigeonLicense ? window.PigeonLicense.mask(LICENSE.code) : "—";
}

function setLicense(raw) {
  const res = window.PigeonLicense
    ? window.PigeonLicense.verify(raw)
    : { ok: false, reason: "ملف الترخيص (license.js) مش محمّل — راجع ملفات البرنامج." };
  if (!res.ok) return res;
  LICENSE = { code: res.code, serial: res.serial, activatedAt: NOW() };
  try {
    localStorage.setItem(LICENSE_KEY, JSON.stringify(LICENSE));
  } catch (err) {
    /* ignore */
  }
  markRequestDone(res.code);
  return { ok: true, serial: res.serial };
}

/* ───────────────────────── الفتح السريع (بصمة / Windows Hello) ───────────────────────── */

const passkeySupported = () => !!(window.PublicKeyCredential && navigator.credentials && window.isSecureContext);

async function platformAuthAvailable() {
  try {
    return !!(
      window.PublicKeyCredential &&
      PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable &&
      (await PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable())
    );
  } catch (err) {
    return false;
  }
}

function loadPasskey() {
  try {
    const d = JSON.parse(localStorage.getItem(PASSKEY_KEY) || "null");
    return d && d.id ? d : null;
  } catch (err) {
    return null;
  }
}

function savePasskey(d) {
  try {
    if (d) localStorage.setItem(PASSKEY_KEY, JSON.stringify(d));
    else localStorage.removeItem(PASSKEY_KEY);
  } catch (err) {
    /* ignore */
  }
}

async function registerPasskey() {
  if (!passkeySupported()) return toast("الفتح السريع مش متاح هنا — افتح البرنامج من localhost أو 127.0.0.1.", "err");
  if (!(await platformAuthAvailable())) return toast("مفيش بصمة أو Windows Hello متاح على الجهاز ده.", "err");
  try {
    const cred = await navigator.credentials.create({
      publicKey: {
        challenge: crypto.getRandomValues(new Uint8Array(32)),
        rp: { id: location.hostname, name: "دفتر الحمام" },
        user: {
          id: crypto.getRandomValues(new Uint8Array(16)),
          name: DB.settings.owner || "صاحب الدفتر",
          displayName: DB.settings.owner || "صاحب الدفتر",
        },
        pubKeyCredParams: [
          { type: "public-key", alg: -7 },
          { type: "public-key", alg: -257 },
        ],
        authenticatorSelection: { authenticatorAttachment: "platform", userVerification: "required", residentKey: "preferred" },
        timeout: 60000,
        attestation: "none",
      },
    });
    if (!cred) return;
    savePasskey({ id: b64url(new Uint8Array(cred.rawId)), rpId: location.hostname, at: NOW() });
    render();
    toast("اتفعّل الفتح السريع بالبصمة / Windows Hello.");
  } catch (err) {
    console.error(err);
    toast(err && err.name === "NotAllowedError" ? "اتلغى الطلب أو الإذن اتقفل." : "مش قادر أفعّل الفتح السريع هنا.", "err");
  }
}

async function unlockWithPasskey() {
  const pk = loadPasskey();
  if (!pk) return;
  if (!LICENSE) {
    showLock("مفيش رقم ترخيص على الجهاز — استخدم الرقم التسلسلي.");
    return;
  }
  try {
    const assertion = await navigator.credentials.get({
      publicKey: {
        challenge: crypto.getRandomValues(new Uint8Array(32)),
        rpId: pk.rpId,
        allowCredentials: [{ type: "public-key", id: fromB64url(pk.id) }],
        userVerification: "required",
        timeout: 60000,
      },
    });
    if (!assertion) return;
    hideLock();
    render();
    checkFileBanner();
    setTimeout(maybeShowNotice, 400);
    toast("اتفتح الدفتر بالبصمة.");
  } catch (err) {
    console.error(err);
    toast(err && err.name === "NotAllowedError" ? "اتلغى التحقق أو فشل." : "مش قادر أفتح بالبصمة هنا — استخدم الرقم التسلسلي.", "err");
  }
}

/* ───────────────────────── إعلان الإدارة ───────────────────────── */

const NOTICE_KINDS = {
  info: { label: "إعلان", icon: "note" },
  important: { label: "إعلان مهم", icon: "announce" },
  warning: { label: "تنبيه", icon: "alert" },
};

function normalizeNotice(raw) {
  if (!raw || typeof raw !== "object") return null;
  const text = String(raw.text || "").trim().slice(0, 2000);
  if (!text) return null;
  const title = String(raw.title || "").trim().slice(0, 80);
  const kind = NOTICE_KINDS[raw.kind] ? raw.kind : "info";
  const at = /^\d{4}-\d{2}-\d{2}/.test(String(raw.at || "")) ? String(raw.at) : NOW();
  const base = title + "|" + text + "|" + at;
  let h = 0;
  for (let i = 0; i < base.length; i++) h = (Math.imul(h, 31) + base.charCodeAt(i)) | 0;
  const id = String(raw.id || "").trim().slice(0, 40) || "n" + (h >>> 0).toString(36);
  return { id, title, text, kind, at, active: raw.active !== false };
}

function loadNotice() {
  try {
    const raw = localStorage.getItem(NOTICE_KEY);
    if (!raw) return null;
    const n = normalizeNotice(JSON.parse(raw));
    return n && n.active ? n : null;
  } catch (err) {
    return null;
  }
}

function noticeSeenId() {
  try {
    return localStorage.getItem(NOTICE_SEEN_KEY) || "";
  } catch (err) {
    return "";
  }
}

function markNoticeSeen(n) {
  try {
    localStorage.setItem(NOTICE_SEEN_KEY, n.id);
  } catch (err) {
    /* ignore */
  }
}

function openNoticeModal(n, force = false) {
  if (!n) return;
  const kind = NOTICE_KINDS[n.kind] || NOTICE_KINDS.info;
  openModal(
    `<div class="modal-head">
      <div class="notice-head">
        <span class="notice-mark ${esc(n.kind)}">${icon(kind.icon)}</span>
        <div>
          <h3>${esc(n.title || kind.label)}</h3>
          <p class="sub">إعلان من إدارة البرنامج${n.at ? " · " + fmtDate(String(n.at).slice(0, 10)) : ""}</p>
        </div>
      </div>
      <button type="button" class="icon-btn" id="noticeClose">${icon("x")}</button>
    </div>
    <div class="modal-body">
      <div class="notice-text">${esc(n.text).replace(/\n/g, "<br>")}</div>
    </div>
    <div class="modal-foot">
      <span class="muted small-text">${force ? "تقدر ترجعله من تبويب «البيانات» في أي وقت" : "بيظهر مرة واحدة لكل إعلان جديد"}</span>
      <button type="button" class="btn primary" id="noticeOk">تمام، فهمت</button>
    </div>`
  );
  const done = () => {
    markNoticeSeen(n);
    closeModal();
  };
  const ok = document.getElementById("noticeOk");
  if (ok) ok.addEventListener("click", done);
  const x = document.getElementById("noticeClose");
  if (x) x.addEventListener("click", done);
}

function maybeShowNotice() {
  const n = loadNotice();
  if (!n || noticeSeenId() === n.id) return;
  openNoticeModal(n);
}

function importNoticeFile(file) {
  const reader = new FileReader();
  reader.onload = () => {
    let n;
    try {
      n = normalizeNotice(JSON.parse(String(reader.result || "{}")));
    } catch (err) {
      n = null;
    }
    if (!n) return toast("الملف ده مش إعلان صالح.", "err");
    try {
      localStorage.setItem(NOTICE_KEY, JSON.stringify(n));
    } catch (err) {
      return toast("تعذر الحفظ.", "err");
    }
    render();
    openNoticeModal(n, true);
  };
  reader.readAsText(file);
}

/* ───────────────────────── طلبات الأكواد ───────────────────────── */

function loadRequests() {
  try {
    const list = JSON.parse(localStorage.getItem(REQUESTS_KEY) || "[]");
    return Array.isArray(list) ? list.filter((r) => r && r.id) : [];
  } catch (err) {
    return [];
  }
}

function saveRequests(list) {
  try {
    localStorage.setItem(REQUESTS_KEY, JSON.stringify(list));
    return true;
  } catch (err) {
    toast("تعذر حفظ الطلب.", "err");
    return false;
  }
}

function encodeRequestCode(req) {
  const mini = { v: 1, id: req.id, n: req.name, p: req.phone, f: req.farm, m: req.note, t: req.at };
  const bytes = new TextEncoder().encode(JSON.stringify(mini));
  let bin = "";
  bytes.forEach((b) => (bin += String.fromCharCode(b)));
  return "REQ1-" + btoa(bin).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function decodeRequestCode(raw) {
  const s = String(raw || "").trim().replace(/\s+/g, "");
  if (!/^REQ1-[A-Za-z0-9_-]+$/.test(s)) return null;
  try {
    const b64 = s.slice(5).replace(/-/g, "+").replace(/_/g, "/");
    const bin = atob(b64 + "=".repeat((4 - (b64.length % 4)) % 4));
    const bytes = Uint8Array.from(bin, (c) => c.charCodeAt(0));
    const mini = JSON.parse(new TextDecoder().decode(bytes));
    if (!mini || mini.v !== 1 || !mini.id) return null;
    return {
      id: String(mini.id),
      name: String(mini.n || "").slice(0, 40),
      phone: String(mini.p || "").slice(0, 25),
      farm: String(mini.f || "").slice(0, 40),
      note: String(mini.m || "").slice(0, 200),
      at: /^\d{4}-\d{2}-\d{2}/.test(String(mini.t || "")) ? String(mini.t) : NOW(),
      status: "new",
      code: "",
    };
  } catch (err) {
    return null;
  }
}

function lastRequestId() {
  try {
    const data = JSON.parse(localStorage.getItem(LAST_REQUEST_KEY) || "null");
    return data && data.id ? String(data.id) : "";
  } catch (err) {
    return "";
  }
}

function rememberRequest(req) {
  try {
    localStorage.setItem(LAST_REQUEST_KEY, JSON.stringify({ id: req.id, at: req.at }));
  } catch (err) {
    /* ignore */
  }
}

function myRequest() {
  const id = lastRequestId();
  if (!id) return null;
  return loadRequests().find((r) => r.id === id) || null;
}

function markRequestDone(code) {
  if (!code) return;
  const list = loadRequests();
  let changed = false;
  list.forEach((r) => {
    if (r.code === code && r.status !== "done") {
      r.status = "done";
      r.doneAt = NOW();
      changed = true;
    }
  });
  if (changed) saveRequests(list);
}

function syncRequestLink() {
  const btn = $("#lockRequestBtn");
  if (!btn) return;
  const req = myRequest();
  const ready = req && req.code && req.status !== "new";
  btn.textContent = ready ? "الكود بتاعك وصل! اضغط هنا" : req ? "طلبك الأخير: بانتظار الكود" : "مش عندك كود؟ اطلب كود من المالك";
}

function reqStateKey(req) {
  return req ? (req.code ? "ready:" + req.code + ":" + req.status : "waiting") : "none";
}

function renderRequestOut(req) {
  const out = $("#lockRequestOut");
  if (!out) return;
  if (!req) {
    out.hidden = true;
    out.innerHTML = "";
    out.dataset.state = "";
    return;
  }
  out.hidden = false;
  out.dataset.state = reqStateKey(req);
  const code = encodeRequestCode(req);
  const ready = req.code && req.status !== "new";
  out.innerHTML = `
    <div class="req-status ${ready ? "ready" : ""}">
      <strong>${ready ? "الكود بتاعك جاهز ✓" : "الطلب اتسجل"}</strong>
      <span class="muted small-text">${esc(req.name || "")} · ${esc(req.id)}</span>
    </div>
    ${
      ready
        ? `<code class="kg-code req-code-text" dir="ltr">${esc(req.code)}</code>
           <div class="row">
             <button type="button" class="btn small" id="reqUseCode">استخدم الكود</button>
             <button type="button" class="btn small ghost" id="reqCopyCode">نسخ</button>
           </div>`
        : `<label class="field">
             <span class="field-label">كود الطلب — ابعته للمالك (واتساب، رسالة، فلاشة…)</span>
             <code class="kg-code req-code-text" dir="ltr">${esc(code)}</code>
           </label>
           <div class="row">
             <button type="button" class="btn small" id="reqCopy">نسخ كود الطلب</button>
           </div>
           <p class="help">المالك هيولّد الكود من الطلب ده. لو انت والمالك على نفس الجهاز، الكود هيظهر هنا لوحده.</p>`
    }`;

  const copyBtn = $("#reqCopy");
  if (copyBtn)
    copyBtn.addEventListener("click", () => chatCopy(code, "كود الطلب"));
  const copyCode = $("#reqCopyCode");
  if (copyCode)
    copyCode.addEventListener("click", () => chatCopy(req.code, "الكود"));
  const useBtn = $("#reqUseCode");
  if (useBtn)
    useBtn.addEventListener("click", () => {
      const input = $("#lockCode");
      if (input) {
        input.value = req.code;
        input.focus();
      }
    });
}

function sendCodeRequest() {
  const name = String($("#reqName").value || "").trim();
  if (!name) return toast("اكتب اسمك الأول.", "err");
  const req = {
    id: "r" + Date.now().toString(36) + Math.random().toString(36).slice(2, 6),
    name,
    phone: String($("#reqPhone").value || "").trim(),
    farm: String($("#reqFarm").value || "").trim(),
    note: String($("#reqNote").value || "").trim(),
    at: NOW(),
    status: "new",
    code: "",
    codeAt: "",
    sentAt: "",
    doneAt: "",
  };
  const list = loadRequests();
  list.unshift(req);
  if (!saveRequests(list)) return;
  rememberRequest(req);
  renderRequestOut(req);
  syncRequestLink();
  toast("اتسجل الطلب — ابعت كود الطلب للمالك.");
}

let reqPollTimer = null;

function refreshMyRequest() {
  syncRequestLink();
  const out = $("#lockRequestOut");
  if (!out || out.hidden) return;
  const req = myRequest();
  if (!req) return;
  if (out.dataset.state !== reqStateKey(req)) renderRequestOut(req);
}

function startRequestPoll() {
  stopRequestPoll();
  refreshMyRequest();
  reqPollTimer = setInterval(refreshMyRequest, 2500);
}

function stopRequestPoll() {
  if (reqPollTimer) clearInterval(reqPollTimer);
  reqPollTimer = null;
}

function showLock(message) {
  const lock = $("#lockScreen");
  if (!lock) return;
  if (!$("#modal").hidden) closeModal();
  lock.hidden = false;
  document.body.classList.add("is-locked");
  if (window.__HamamBridge) window.__HamamBridge.notifyLock();
  const input = $("#lockCode");
  if (input) input.value = "";
  const msg = $("#lockMsg");
  if (msg) msg.textContent = message || "";
  const hint = $("#lockHint");
  if (hint) hint.hidden = true;
  const hintBtn = $("#lockHintBtn");
  if (hintBtn) hintBtn.textContent = "الرقم المحفوظ على الجهاز؟";
  setTimeout(() => {
    if (input) input.focus();
  }, 80);
  startRequestPoll();

  const pkBox = $("#lockPasskey");
  if (pkBox) {
    const pk = loadPasskey();
    pkBox.hidden = !pk;
    pkBox.innerHTML = pk
      ? `<button type="button" class="btn lock-passkey-btn" id="lockPasskeyBtn">${icon("lock")} افتح بالبصمة / Windows Hello</button>`
      : "";
    const pkBtn = $("#lockPasskeyBtn");
    if (pkBtn) pkBtn.addEventListener("click", unlockWithPasskey);
  }
}

function hideLock() {
  const lock = $("#lockScreen");
  if (lock) lock.hidden = true;
  document.body.classList.remove("is-locked");
  stopRequestPoll();
  if (window.__HamamBridge) window.__HamamBridge.notifyChange();
}

function unlockFromForm(form) {
  const hadLicense = !!LICENSE;
  const fd = new FormData(form);
  const code = String(fd.get("code") || "").trim();
  const msg = $("#lockMsg");
  if (!code) {
    if (msg) msg.textContent = "اكتب الرقم التسلسلي الأول.";
    return;
  }
  const res = setLicense(code);
  if (!res.ok) {
    if (msg) msg.textContent = res.reason || "الرقم مش صحيح.";
    const input = $("#lockCode");
    if (input) {
      input.focus();
      input.select();
    }
    return;
  }
  if (msg) msg.textContent = "";
  hideLock();
  render();
  checkFileBanner();
  setTimeout(maybeShowNotice, 400);
  toast(hadLicense ? "اتفتح الدفتر." : `اتفعلت النسخة — المسلسل #${res.serial}.`);
}

/* ───────────────────────── حالة الواجهة ───────────────────────── */

const state = {
  view: "dash",
  pigeonQuery: "",
  pigeonSex: "",
  pigeonStatus: "",
  pigeonStrain: "",
  pigeonQuick: "",
  pedigreeId: null,
  pedigreeDepth: 4,
  pairFilter: "active",
  logType: "",
  logPigeon: "",
  logQuery: "",
  logDate: "",
  previewUrl: "",
  imageList: null,
  challengeId: null,
  challengeFilter: "all",
  hofRange: "all",
  raceId: null,
  pedigreeZoom: 1,
  lockMode: (() => {
    try {
      return localStorage.getItem("pigeon-lock") === "1";
    } catch (err) {
      return false;
    }
  })(),
  pedigreeMode: "table",
  calendarMonth: "",
  calendarDate: "",
  calendarMode: "month",
  calendarFilters: { log: true, egg: true, vaccine: true, task: true, flight: true, race: true, challenge: true },
};

const VIEW_PARENT = {
  pedigree: "pigeons",
  pairs: "pigeons",
  flight: "logs",
  calendar: "logs",
  races: "logs",
  challenges: "chat",
  webtools: "chat",
  game: "chat",
  finance: "farm",
};

function subTabs(items, current) {
  return `<div class="sub-tabs">${items
    .map(
      (it) =>
        `<button type="button" class="sub-tab ${it.view === current ? "active" : ""}" data-act="tab" data-view="${it.view}">${it.label}</button>`
    )
    .join("")}</div>`;
}

const pigeonSubTabs = (current) =>
  subTabs(
    [
      { view: "pigeons", label: "سجل الحمام" },
      { view: "pedigree", label: "الأنساب" },
      { view: "pairs", label: "الأزواج" },
    ],
    current
  );

const farmSubTabs = (current) =>
  subTabs(
    [
      { view: "farm", label: "المزرعة" },
      { view: "finance", label: "الحسابات" },
    ],
    current
  );

const communitySubTabs = (current) =>
  subTabs(
    [
      { view: "chat", label: "المحادثة" },
      { view: "challenges", label: "التحديات" },
      { view: "game", label: "الألعاب" },
      { view: "webtools", label: "الإنترنت" },
    ],
    current
  );

const logSubTabs = (current) =>
  subTabs(
    [
      { view: "logs", label: "اليوميات" },
      { view: "flight", label: "الطيران" },
      { view: "races", label: "السباقات" },
      { view: "calendar", label: "التقويم" },
    ],
    current
  );

/* ───────────────────────── استعلامات ───────────────────────── */

const pigeonById = (id) => DB.pigeons.find((p) => p.id === id) || null;

const parentIdsOf = (id) => {
  const p = pigeonById(id);
  return p ? [p.fatherId, p.motherId].filter(Boolean) : [];
};
const pairById = (id) => DB.pairs.find((p) => p.id === id) || null;
const isActive = (p) => !["sold", "dead", "lost"].includes(p.status || "alive");

const latestWeight = (p) => {
  const list = (p && p.weights) || [];
  return (
    list.slice().sort((a, b) => String(b.date || "").localeCompare(String(a.date || "")))[0] || null
  );
};

const activeIllness = (p) =>
  ((p && p.illnesses) || [])
    .filter((x) => x.status !== "recovered")
    .sort((a, b) => String(b.date || "").localeCompare(String(a.date || "")))[0] || null;

const nextVaccine = (p) =>
  ((p && p.vaccines) || [])
    .filter((x) => x.nextDue)
    .sort((a, b) => String(a.nextDue).localeCompare(String(b.nextDue)))[0] || null;

/* ───────── متابعة الزغاليل: السن، مرحلة الريش، والتغذية ───────── */

const FEED_GUIDE = [
  ["٠–٣ أيام", "لبن الحمام من الأهالي بس — مفيش أكل خارجي."],
  ["٤–٧ أيام", "الأهالي بيضيفوا حبوب صغيرة تدريجيًا على لبن الحمام."],
  ["٨–٢٠ يوم", "حبوب صغيرة: قمح، عدس، فول صغير + مية نضيفة دايمًا."],
  ["٢١–٢٨ يوم", "حبوب أكبر + راقب الريش — قبل ما تفطم لازم الريش يكتمل."],
  ["بعد ٢٨ يوم", "ممكن الفطام لو الريش كامل، وإلا يفضل تحت أهله."],
];

// إرشاد الزق اليدوي والتدفئة حسب العمر (تقديري)
const FEEDING_STAGES = [
  { max: 3, temp: "٣٦–٣٧°م", food: "لبن/سائل (بديل لبن الحمام)", meals: "٦–٨ وجبات" },
  { max: 7, temp: "٣٤–٣٥°م", food: "شبه سائل", meals: "٥–٦ وجبات" },
  { max: 14, temp: "٣١–٣٣°م", food: "عصيدة", meals: "٤–٥ وجبات" },
  { max: 21, temp: "٢٨–٣٠°م", food: "طري", meals: "٣–٤ وجبات" },
  { max: 28, temp: "٢٥–٢٧°م", food: "حبوب منقوعة", meals: "٣ وجبات" },
  { max: 999, temp: "٢٢–٢٥°م أو بدون تدفئة", food: "حبوب", meals: "٢ وجبات" },
];

function vitWaterText() {
  let until = null;
  try {
    until = localStorage.getItem("pigeon-vit-water");
  } catch (err) {
    /* ignore */
  }
  if (!until) return "مفيش مؤقت شغال.";
  const left = Math.round((new Date(until).getTime() - Date.now()) / 60000);
  if (isNaN(left)) return "";
  if (left <= 0) return "فات ١٢ ساعة — غيّر مية المساقي دلوقتي.";
  const h = Math.floor(left / 60);
  const m = left % 60;
  return `باقي ${h ? h + " ساعة و" : ""}${m} دقيقة لتغيير المية.`;
}

function chickAgeDays(p) {
  if (!p || !p.hatchDate) return null;
  const d = diffDays(p.hatchDate, todayISO());
  return isNaN(d) ? null : d;
}

function chickStage(days) {
  if (days == null) return null;
  if (days < 0) return { label: "لسه في البيضة", note: "لسه ما فقسش." };
  if (days <= 3) return { label: "لبن حمام", note: "اعتماد كامل على الأهالي." };
  if (days <= 7) return { label: "لبن + بداية حبوب", note: "الأهالي بيبدأوا حبوب تدريجيًا." };
  if (days <= 20) return { label: "حبوب صغيرة", note: "محتاج الأهالي أو تغذية يدوية بحذر." };
  if (days <= 27) return { label: "حبوب أكبر", note: "راجع الريش قبل أي فطام." };
  if (days <= 40) return { label: "سن الفطام", note: "لو الريش كامل ممكن يفطم." };
  return { label: "بعد الفطام", note: "" };
}

// متوسط أوزان أفراخك التانيين في نفس أسبوع العمر (من بياناتك انت).
function weightPeerStats(p) {  const days = chickAgeDays(p);
  if (days == null || days < 0 || days > 60) return null;
  const bracket = Math.floor(days / 7);
  const all = [];
  DB.pigeons.forEach((x) => {
    if (!x.hatchDate || !Array.isArray(x.weights)) return;
    x.weights.forEach((w) => {
      const age = diffDays(x.hatchDate, w.date);
      if (isNaN(age) || age < 0) return;
      if (Math.floor(age / 7) !== bracket) return;
      if (x.id === p.id) return;
      const g = Number(w.grams);
      if (g > 0) all.push(g);
    });
  });
  if (!all.length) return null;
  return { avg: Math.round(all.reduce((a, b) => a + b, 0) / all.length), count: all.length };
}

// مواعيد البيضة: كشاف · فقس · تحجيل · فطام
function eggSchedule(egg) {
  const lay = egg.date;
  const expectedHatch = addDays(lay, Number(DB.settings.incubate) || 18);
  const hatch = egg.hatchDate || expectedHatch;
  return {
    layDate: lay,
    candlingDate: addDays(lay, 6),
    hatchDate: hatch,
    ringingDate: addDays(hatch, 7),
    weaningDate: addDays(hatch, Number(DB.settings.wean) || 28),
  };
}

// أزواج ممكن تحضن البيضة دي (باضت في نفس التوقيت بفارق يومين بحد أقصى)
function fosterPairsForEgg(egg, excludePairId) {
  if (!egg || !egg.date) return [];
  const target = parseISO(egg.date).getTime();
  const out = [];
  DB.pairs.forEach((pr) => {
    if (pr.id === excludePairId || pr.status === "ended") return;
    (pr.eggs || []).forEach((e) => {
      if (e.status !== "waiting" || !e.date) return;
      const diff = Math.round(Math.abs(target - parseISO(e.date).getTime()) / 86400000);
      if (diff <= 2) out.push({ pr, egg: e, diff });
    });
  });
  return out.sort((a, b) => a.diff - b.diff);
}

// فحص سلامة بيانات النسب والأكواد
function hasAncestorCycle(id, path = new Set()) {
  if (path.has(id)) return true;
  path.add(id);
  const p = pigeonById(id);
  if (!p) return false;
  for (const pid of [p.fatherId, p.motherId]) {
    if (!pid) continue;
    if (hasAncestorCycle(pid, new Set(path))) return true;
  }
  return false;
}

function dataIssues() {
  const out = [];
  const ids = new Set(DB.pigeons.map((p) => p.id));
  const seen = new Map();
  DB.pigeons.forEach((p) => {
    if (p.fatherId && !ids.has(p.fatherId)) out.push(`${p.code}: الأب مش موجود في السجل`);
    if (p.motherId && !ids.has(p.motherId)) out.push(`${p.code}: الأم مش موجودة في السجل`);
    if (p.fatherId && p.fatherId === p.motherId) out.push(`${p.code}: نفس الأب والأم`);
    if (p.fatherId === p.id || p.motherId === p.id) out.push(`${p.code}: مسجل كأب/أم لنفسه`);
    const k = norm(p.code);
    if (seen.has(k)) out.push(`كود مكرر: ${p.code}`);
    seen.set(k, 1);
    if (hasAncestorCycle(p.id)) out.push(`${p.code}: فيه دائرة في النسب`);
  });
  return out;
}

// أكثر الأجداد تكرارًا في كل الأنساب
function topAncestors(limit = 6) {
  const count = new Map();
  DB.pigeons.forEach((p) => {
    const seen = new Set();
    let frontier = [p.id];
    for (let depth = 0; depth < 4; depth++) {
      const next = [];
      for (const id of frontier) {
        parentIdsOf(id).forEach((pid) => {
          if (!pid || seen.has(pid)) return;
          seen.add(pid);
          count.set(pid, (count.get(pid) || 0) + 1);
          next.push(pid);
        });
      }
      frontier = next;
      if (!frontier.length) break;
    }
  });
  return [...count.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, limit)
    .map(([id, n]) => ({ p: pigeonById(id), n }))
    .filter((x) => x.p);
}

// علاقة مباشرة بين فردين (تحذير قبل التزاوج)
function pairRelation(aId, bId) {  const a = pigeonById(aId);
  const b = pigeonById(bId);
  if (!a || !b || aId === bId) return "";
  const aFromB = (a.fatherId && a.fatherId === bId) || (a.motherId && a.motherId === bId);
  const bFromA = (b.fatherId && b.fatherId === aId) || (b.motherId && b.motherId === aId);
  if (aFromB || bFromA) return "أب/ابن مباشر";
  if ((a.fatherId && a.fatherId === b.fatherId) || (a.motherId && a.motherId === b.motherId)) return "إخوات";
  return "";
}

function maturityBadge(p) {
  if (!p.hatchDate) return "";
  const days = diffDays(p.hatchDate, todayISO());
  if (isNaN(days) || days < 0) return "";
  const wean = Number(DB.settings.wean) || 28;
  const mature = Number(DB.settings.mature) || 180;
  if (days < wean) return `<span class="badge st-wait">زغلول</span>`;
  if (days < mature) return `<span class="badge st-active">باقي ${mature - days} يوم للنضج</span>`;
  return `<span class="badge st-alive">ناضجة</span>`;
}

function healthBadges(p) {
  const out = [];
  const w = latestWeight(p);
  if (w) out.push(`<span class="badge">${icon("chart")} ${w.grams} جم</span>`);
  const ill = activeIllness(p);
  if (ill) out.push(`<span class="badge st-dead">${icon("heart")} ${esc(ill.illness)}</span>`);
  const v = nextVaccine(p);
  if (v) {
    const left = diffDays(todayISO(), v.nextDue);
    if (left <= 14) out.push(`<span class="badge ${left < 0 ? "st-dead" : "st-wait"}">تحصين ${esc(v.name)}</span>`);
  }
  return out.join(" ");
}

const pigeonLabel = (p) => (p ? `${p.code || ""}${p.name ? " — " + p.name : ""}` : "—");

// النادي من بادئة رقم الحلقة (زي EG أو HU)
function clubOfRing(ring) {
  const m = String(ring || "").toUpperCase().match(/[A-Z]{2,6}/);
  if (!m) return null;
  return (DB.clubs || []).find((c) => String(c.prefix || "").toUpperCase() === m[0]) || null;
}

const pigeonLink = (p, act = "pigeon-pedigree") =>
  p
    ? `<button type="button" class="link" data-act="${act}" data-id="${p.id}">${esc(p.code || p.name || "؟")}${
        p.name ? " · " + esc(p.name) : ""
      }</button>`
    : '<span class="muted">—</span>';

const pairLabel = (pr) => {
  if (!pr) return "—";
  const m = pigeonById(pr.maleId);
  const f = pigeonById(pr.femaleId);
  return `${m ? m.code : "؟"} × ${f ? f.code : "؟"}`;
};

const pairLink = (pr) =>
  pr
    ? `<button type="button" class="link" data-act="pair-open" data-id="${pr.id}">${esc(pairLabel(pr))}</button>`
    : '<span class="muted">—</span>';

const sexBadge = (s) => `<span class="badge sex-${s || "unknown"}">${SEX[s] || SEX.unknown}</span>`;
const statusBadge = (s) => `<span class="badge st-${s || "alive"}">${STATUS[s] || STATUS.alive}</span>`;

const titlesBadges = (p, max = 2) => {
  const titles = (p && p.titles) || [];
  if (!titles.length) return "";
  const shown = titles.slice(0, max);
  return `<span class="title-badges" title="${esc(titles.join(" · "))}">${shown
    .map((t) => `<span class="title-badge">🏆 ${esc(t)}</span>`)
    .join("")}${titles.length > max ? `<span class="title-badge">+${titles.length - max}</span>` : ""}</span>`;
};

const eggDue = (eg) => addDays(eg.date, Number(DB.settings.incubate) || 18);

// كل المسارات من فرد لأي جد (كل مسار لوحده، مش أقصر مسافة بس)
function ancestorPaths(startId, maxDepth = 6) {
  const out = [];
  const walk = (id, trail) => {
    if (!id || trail.length > maxDepth + 1) return;
    if (trail.includes(id)) return; // حماية من أي دائرة بيانات
    const p = pigeonById(id);
    if (!p) return;
    const next = [...trail, id];
    out.push({ id, trail: next });
    walk(p.fatherId, next);
    walk(p.motherId, next);
  };
  walk(startId, []);
  return out;
}

// مساهمة كل سلف مشترك (Wright's path method) مع استبعاد المسارات المتداخلة
function pairPathScores(pathsA, pathsB, inbreedingFn) {
  const grouped = new Map();
  const add = (x, side) => {
    const g = grouped.get(x.id) || { a: [], b: [] };
    g[side].push(x.trail);
    grouped.set(x.id, g);
  };
  pathsA.forEach((x) => add(x, "a"));
  pathsB.forEach((x) => add(x, "b"));

  const out = [];
  for (const [ancId, g] of grouped) {
    if (!g.a.length || !g.b.length) continue;
    const F = inbreedingFn(ancId);
    let sum = 0;
    for (const ta of g.a) {
      for (const tb of g.b) {
        // لو فيه سلف وسيط مشترك بين المسارين، المسار ده مش مستقل
        const inter = new Set(ta.slice(0, -1));
        if (tb.slice(0, -1).some((id) => inter.has(id))) continue;
        sum += Math.pow(0.5, ta.length + tb.length - 1) * (1 + F);
      }
    }
    if (sum > 0) out.push({ id: ancId, value: sum });
  }
  return out;
}

function pairPaths(pathsA, pathsB, inbreedingFn) {
  return pairPathScores(pathsA, pathsB, inbreedingFn).reduce((s, x) => s + x.value, 0);
}

/* ───────── معامل القرابة بطريقة القرابة التراكمية (kinship/coancestry) ─────────
   نفس نتيجة طريقة المسارات بتاعة Wright من غير تعداد مسارات:
     F(x)    = f(الأب, الأم)
     f(a,a)  = (1 + F(a)) / 2
     f(a,b)  = (f(أب a, b) + f(أم a, b)) / 2
   كل زوج بيتحسب مرة واحدة، فالشغل بيكبر بعدد الأقارب مش بعدد المسارات. */

function newKinshipContext() {
  return { order: new Map(), counter: 0, memo: new Map([[null, 0]]) };
}

function kinshipPair(aId, bId, ctx) {
  if (!aId || !bId) return 0;
  const order = ctx.order;

  const visit = (id) => {
    if (!id || order.has(id)) return;
    const p = pigeonById(id);
    if (!p) return;
    order.set(id, -1); // حماية من أي دائرة بيانات
    visit(p.fatherId);
    visit(p.motherId);
    order.set(id, ctx.counter++);
  };
  visit(aId);
  visit(bId);
  if (!order.has(aId) || !order.has(bId)) return 0;

  const key = (x, y) => {
    if (!x || !y) return null;
    return order.get(x) >= order.get(y) ? x + "|" + y : y + "|" + x;
  };
  const parentsOf = (id) => {
    const p = pigeonById(id);
    return [p && p.fatherId ? p.fatherId : null, p && p.motherId ? p.motherId : null];
  };

  const memo = ctx.memo;
  const stack = [key(aId, bId)];
  let guard = 0;
  while (stack.length && guard++ < 500000) {
    const pair = stack[stack.length - 1];
    if (memo.has(pair)) {
      stack.pop();
      continue;
    }
    const sep = pair.indexOf("|");
    const x = pair.slice(0, sep);
    const y = pair.slice(sep + 1);
    const [sire, dam] = parentsOf(x);
    const deps = x === y ? [key(sire, dam)] : [key(sire, y), key(dam, y)];
    const missing = deps.filter((d) => !memo.has(d));
    if (missing.length) {
      stack.push(...missing);
      continue;
    }
    stack.pop();
    memo.set(pair, x === y ? (1 + memo.get(deps[0])) / 2 : (memo.get(deps[0]) + memo.get(deps[1])) / 2);
  }
  return memo.get(key(aId, bId)) || 0;
}

// قرابة فردين (kinship) — بتساوي معامل القرابة المتوقع لزغلول ناتج منهم.
function kinshipOf(aId, bId, ctx) {
  if (!aId || !bId || aId === bId) return 0;
  if (!pigeonById(aId) || !pigeonById(bId)) return 0;
  return kinshipPair(aId, bId, ctx || newKinshipContext());
}

function inbreedingIn(id, ctx) {
  const p = pigeonById(id);
  if (!p || !p.fatherId || !p.motherId) return 0;
  return kinshipPair(p.fatherId, p.motherId, ctx);
}

// معامل القرابة الفردي (Wright's coefficient) بطريقة القرابة التراكمية
function inbreedingOf(id) {
  return inbreedingIn(id, newKinshipContext());
}

function bestPairs(limit = 3) {
  const list = DB.pigeons.filter(isActive);
  const males = list.filter((p) => p.sex === "male");
  const females = list.filter((p) => p.sex === "female");
  const ctx = newKinshipContext();
  const out = [];
  males.forEach((m) =>
    females.forEach((f) => {
      if (m.id === f.id) return;
      out.push({ male: m, female: f, kin: kinshipPair(m.id, f.id, ctx) });
    })
  );
  return out.sort((x, y) => x.kin - y.kin).slice(0, limit);
}

// تفصيل معامل القرابة: أكبر الأسلاف المشتركين مساهمة (بطريقة المسارات، للعرض)
function inbreedingBreakdown(id, maxDepth = 8) {
  const p = pigeonById(id);
  if (!p) return [];
  const f = pigeonById(p.fatherId);
  const m = pigeonById(p.motherId);
  if (!f || !m) return [];
  const ctx = newKinshipContext();
  const scores = pairPathScores(ancestorPaths(f.id, maxDepth), ancestorPaths(m.id, maxDepth), (aid) => inbreedingIn(aid, ctx));
  return scores
    .map((x) => ({ pigeon: pigeonById(x.id), value: x.value }))
    .filter((x) => x.pigeon)
    .sort((a, b) => b.value - a.value);
}

function descendantsOf(id) {
  const out = new Set();
  const stack = [id];
  while (stack.length) {
    const cur = stack.pop();
    for (const p of DB.pigeons) {
      if ((p.fatherId === cur || p.motherId === cur) && !out.has(p.id)) {
        out.add(p.id);
        stack.push(p.id);
      }
    }
  }
  return [...out];
}

function codeFor(n) {
  const s = DB.settings;
  return `${s.prefix || "P"}-${String(n).padStart(Math.min(6, Math.max(1, Number(s.pad) || 3)), "0")}`;
}

function proposeCode() {
  const used = DB.pigeons.map((p) => numOf(p.code)).filter((n) => Number.isFinite(n));
  return codeFor(Math.max(0, ...used) + 1);
}

function proposePairCode() {
  const used = DB.pairs.map((p) => numOf(p.code)).filter((n) => Number.isFinite(n));
  return codeFor(Math.max(0, ...used) + 1).replace(/^[^-]*-/, "B-");
}

function pigeonOptions(selected, excluded = [], blank = "— بدون —") {
  const list = DB.pigeons
    .filter((p) => !excluded.includes(p.id))
    .slice()
    .sort(byCode);
  return (
    `<option value="">${esc(blank)}</option>` +
    list
      .map(
        (p) =>
          `<option value="${p.id}" ${p.id === selected ? "selected" : ""}>${esc(p.code || "")}${
            p.name ? " — " + esc(p.name) : ""
          } (${SEX[p.sex] || "غير محدد"})</option>`
      )
      .join("")
  );
}

function pairOptions(selected, blank = "— بدون —") {
  const list = DB.pairs.slice().sort((a, b) => String(a.code || "").localeCompare(String(b.code || "")));
  return (
    `<option value="">${esc(blank)}</option>` +
    list.map((pr) => `<option value="${pr.id}" ${pr.id === selected ? "selected" : ""}>${esc(pr.code || "")} · ${esc(pairLabel(pr))}</option>`).join("")
  );
}

const opt = (map, selected) =>
  Object.entries(map)
    .map(([k, v]) => `<option value="${k}" ${k === selected ? "selected" : ""}>${esc(v)}</option>`)
    .join("");

/* ───────────────────────── نوافذ وتنبيهات ───────────────────────── */

let toastTimer = null;
function toast(msg, kind = "ok") {
  const t = $("#toast");
  t.textContent = msg;
  t.className = "toast show" + (kind === "err" ? " err" : "");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    t.className = "toast";
  }, 3400);
}

function openModal(html, wide = false) {
  const wrap = $("#modal");
  wrap.__prevFocus = document.activeElement;
  wrap.innerHTML = `<div class="modal-card${wide ? " wide" : ""}" role="dialog" aria-modal="true">${html}</div>`;
  wrap.hidden = false;
  document.body.classList.add("modal-open");
  makeModalCard(wrap.querySelector(".modal-card"));
  $$("[data-close]", wrap).forEach((b) => {
    b.addEventListener("click", closeModal);
  });
  // حبس التركيز جوه النافذة (إتاحة)
  if (wrap.__trap) wrap.removeEventListener("keydown", wrap.__trap);
  wrap.__trap = (e) => trapFocus(wrap, e);
  wrap.addEventListener("keydown", wrap.__trap);
  setTimeout(() => {
    const first = wrap.querySelector("input:not([type=hidden]), select, textarea, #confirmOk");
    if (first) first.focus();
  }, 40);
}

function trapFocus(wrap, e) {
  if (e.key !== "Tab") return;
  const nodes = [...wrap.querySelectorAll('button, [href], input:not([type=hidden]), select, textarea, [tabindex]:not([tabindex="-1"])')].filter(
    (el) => !el.disabled && el.offsetParent !== null
  );
  if (!nodes.length) return;
  const first = nodes[0];
  const last = nodes[nodes.length - 1];
  if (e.shiftKey && document.activeElement === first) {
    e.preventDefault();
    last.focus();
  } else if (!e.shiftKey && document.activeElement === last) {
    e.preventDefault();
    first.focus();
  }
}

// تحريك وتكبير/تصغير نوافذ الدفتر
function makeModalCard(card) {
  if (!card) return;

  try {
    const saved = JSON.parse(localStorage.getItem("pigeon-modal-size") || "null");
    if (saved && saved.w) {
      card.style.width = saved.w + "px";
      card.style.maxWidth = "none";
    }
    if (saved && saved.h) card.style.height = saved.h + "px";
  } catch (err) {
    /* ignore */
  }

  const head = card.querySelector(".modal-head");
  if (head) {
    head.addEventListener("pointerdown", (e) => {
      if (e.target.closest("button, input, select, textarea, a, label")) return;
      const startX = e.clientX;
      const startY = e.clientY;
      const baseX = Number(card.dataset.dx) || 0;
      const baseY = Number(card.dataset.dy) || 0;
      const move = (ev) => {
        card.dataset.dx = baseX + (ev.clientX - startX);
        card.dataset.dy = baseY + (ev.clientY - startY);
        card.style.transform = `translate(${card.dataset.dx}px, ${card.dataset.dy}px)`;
      };
      const up = () => {
        document.removeEventListener("pointermove", move);
        document.removeEventListener("pointerup", up);
      };
      document.addEventListener("pointermove", move);
      document.addEventListener("pointerup", up);
      e.preventDefault();
    });
  }

  const grip = document.createElement("div");
  grip.className = "modal-resize";
  grip.title = "كبّر / صغّر";
  card.appendChild(grip);
  grip.addEventListener("pointerdown", (e) => {
    e.preventDefault();
    e.stopPropagation();
    const rect = card.getBoundingClientRect();
    const startX = e.clientX;
    const startY = e.clientY;
    const startW = rect.width;
    const startH = rect.height;
    const move = (ev) => {
      const w = Math.max(320, startW + (startX - ev.clientX));
      const h = Math.max(240, startH + (ev.clientY - startY));
      card.style.maxHeight = "none";
      card.style.width = w + "px";
      card.style.maxWidth = "none";
      card.style.height = h + "px";
    };
    const up = () => {
      document.removeEventListener("pointermove", move);
      document.removeEventListener("pointerup", up);
      try {
        localStorage.setItem(
          "pigeon-modal-size",
          JSON.stringify({ w: Math.round(card.getBoundingClientRect().width), h: Math.round(card.getBoundingClientRect().height) })
        );
      } catch (err) {
        /* ignore */
      }
    };
    document.addEventListener("pointermove", move);
    document.addEventListener("pointerup", up);
  });
}

function closeModal() {
  const wrap = $("#modal");
  const prev = wrap.__prevFocus;
  wrap.hidden = true;
  wrap.innerHTML = "";
  document.body.classList.remove("modal-open");
  if (prev && document.contains(prev) && prev.focus) {
    try {
      prev.focus();
    } catch (err) {
      /* ignore */
    }
  }
}

function showLightbox(src, caption) {
  let box = document.getElementById("lightbox");
  if (!box) {
    box = document.createElement("div");
    box.id = "lightbox";
    box.className = "lightbox";
    box.addEventListener("click", () => {
      box.hidden = true;
      box.innerHTML = "";
    });
    document.body.appendChild(box);
  }
  box.innerHTML = `<figure>
    <img src="${esc(src)}" alt="${esc(caption || "")}">
    <figcaption>${esc(caption || "")} <span class="muted">— اضغط في أي مكان للإغلاق</span></figcaption>
  </figure>`;
  box.hidden = false;
}

/* ───────────────────────── QR: كروت وماسح ───────────────────────── */

let zxingPromise = null;

function ensureZXing() {
  if (window.ZXing) return Promise.resolve(true);
  if (zxingPromise) return zxingPromise;
  zxingPromise = new Promise((resolve) => {
    const s = document.createElement("script");
    s.src = "zxing.min.js";
    s.onload = () => resolve(!!window.ZXing);
    s.onerror = () => {
      zxingPromise = null;
      resolve(false);
    };
    document.head.appendChild(s);
  });
  return zxingPromise;
}

function qrSVG(text, size = 220) {
  if (!window.ZXing) return "";
  try {
    const writer = new ZXing.BrowserQRCodeSvgWriter();
    const svg = writer.write(String(text), size, size);
    if (!svg) return "";
    if (!svg.getAttribute("xmlns")) svg.setAttribute("xmlns", "http://www.w3.org/2000/svg");
    if (svg.parentNode) svg.parentNode.removeChild(svg);
    return svg.outerHTML || new XMLSerializer().serializeToString(svg);
  } catch (err) {
    console.error(err);
    return "";
  }
}

async function openPigeonQR(id) {
  const p = pigeonById(id);
  if (!p) return;
  if (!(await ensureZXing())) return toast("مكتبة الـ QR مش موجودة.", "err");
  const payload = "PGN:" + p.code;
  const svg = qrSVG(payload, 240);
  openModal(
    `<div class="modal-head">
      <div><h3>كارت QR</h3><p class="sub">${esc(pigeonLabel(p))}</p></div>
      <button type="button" class="icon-btn" data-close>${icon("x")}</button>
    </div>
    <div class="modal-body qr-card">
      <div class="qr-box">${svg || '<span class="muted">تعذر توليد الكود</span>'}</div>
      <div class="qr-card-side">
        <div class="qr-payload" dir="ltr">${esc(payload)}</div>
        <p class="help">اطبع الكارت وعلقه على العش أو القفص. لما تمسحه بالكاميرا من الدفتر، الحمامة بتفتح على طول.</p>
        <div class="row"><button type="button" class="btn small primary" id="qrPrint">${icon("print")} طباعة الكارت</button></div>
      </div>
    </div>
    <div class="modal-foot"><span class="muted">بياناتك محفوظة محليًا</span><button type="button" class="btn" data-close>تمام</button></div>`
  );
  const printBtn = $("#qrPrint");
  if (printBtn) printBtn.addEventListener("click", () => printQRCard(p));
}

function printQRCard(p) {
  const payload = "PGN:" + p.code;
  $("#printSheet").innerHTML = `<div class="print-page qr-print">
    <div class="qr-print-head"><strong>${esc(DB.settings.farm || "دفتر الحمام")}</strong><span>كارت تعريف حمامة</span></div>
    <div class="qr-print-body">
      <div class="qr-print-code">${qrSVG(payload, 260)}</div>
      <div class="qr-print-info">
        <div class="qr-print-name">${esc(p.name || "بدون اسم")}</div>
        <div class="qr-print-num">${esc(p.code)}</div>
        <div>${esc(
          [p.strain, p.color, p.ring ? "حلقة " + p.ring : "", p.sex === "male" ? "ذكر" : p.sex === "female" ? "أنثى" : ""]
            .filter(Boolean)
            .join(" · ")
        )}</div>
        <p>امسح الكود بالكاميرا من برنامج دفتر الحمام عشان تفتح سجل الحمامة.</p>
      </div>
    </div>
    <div class="qr-print-foot">${esc(DB.settings.owner || "")}</div>
  </div>`;
  window.print();
}

async function openScanner(onResult) {
  if (!(await ensureZXing())) return toast("مكتبة الماسح مش موجودة.", "err");
  openModal(
    `<div class="modal-head">
      <div><h3>امسح كود</h3><p class="sub">QR أو باركود — بالكاميرا أو من صورة</p></div>
      <button type="button" class="icon-btn" data-close>${icon("x")}</button>
    </div>
    <div class="modal-body scan-body">
      <div class="scan-video-wrap"><video id="scanVideo" muted playsinline></video></div>
      <p class="help" id="scanMsg">بجهّز الكاميرا…</p>
      <div class="row">
        <button type="button" class="btn small" id="scanFileBtn">${icon("upload")} امسح من صورة</button>
        <input type="file" id="scanFile" accept="image/*" hidden>
      </div>
    </div>`
  );

  const msg = $("#scanMsg");
  const reader = ZXing.BrowserMultiFormatReader ? new ZXing.BrowserMultiFormatReader() : new ZXing.BrowserQRCodeReader();
  let controls = null;
  let done = false;

  const stop = () => {
    try {
      if (controls) controls.stop();
    } catch (err) {
      /* ignore */
    }
    controls = null;
  };
  const finish = (text) => {
    if (done) return;
    done = true;
    stop();
    closeModal();
    onResult(String(text || "").trim());
  };

  const wrap = $("#modal");
  const obs = new MutationObserver(() => {
    if (wrap.hidden) {
      stop();
      obs.disconnect();
    }
  });
  obs.observe(wrap, { attributes: true, attributeFilter: ["hidden"] });

  const video = document.getElementById("scanVideo");
  reader
    .decodeFromConstraints({ video: { facingMode: { ideal: "environment" } } }, video, (result) => {
      if (result) finish(result.getText());
    })
    .then((c) => {
      controls = c;
      if (msg) msg.textContent = "وجّه الكاميرا ناحية الكود…";
    })
    .catch(() => {
      if (msg) msg.textContent = "مش قادر أفتح الكاميرا هنا (مفيش كاميرا أو الإذن مقفول). تقدر تختار صورة الكود من الزرار تحت.";
    });

  const fileBtn = $("#scanFileBtn");
  const fileInput = $("#scanFile");
  if (fileBtn && fileInput) fileBtn.addEventListener("click", () => fileInput.click());
  if (fileInput)
    fileInput.addEventListener("change", async () => {
      const file = fileInput.files && fileInput.files[0];
      fileInput.value = "";
      if (!file) return;
      const url = URL.createObjectURL(file);
      try {
        const img = new Image();
        img.src = url;
        await img.decode();
        const canvas = document.createElement("canvas");
        canvas.width = img.naturalWidth || 300;
        canvas.height = img.naturalHeight || 300;
        canvas.getContext("2d").drawImage(img, 0, 0);
        const bmp = new ZXing.BinaryBitmap(
          new ZXing.HybridBinarizer(new ZXing.HTMLCanvasElementLuminanceSource(canvas))
        );
        let result;
        try {
          result = new ZXing.MultiFormatReader().decode(bmp, new Map());
        } catch (err) {
          result = new ZXing.QRCodeReader().decode(bmp, new Map());
        }
        finish(result.getText());
      } catch (err) {
        if (msg) msg.textContent = "مفيش كود واضح في الصورة — جرّب صورة أوضح.";
      } finally {
        URL.revokeObjectURL(url);
      }
    });
}

function scanPigeonQR() {
  openScanner((text) => {
    const m = String(text).match(/^PGN[:\/ ]*(.+)$/i);
    const code = (m ? m[1] : text).trim();
    const p = DB.pigeons.find((x) => norm(x.code) === norm(code));
    if (!p) return toast("مفيش حمامة بالكود ده: " + code, "err");
    state.pedigreeId = p.id;
    setView("pedigree");
    toast("اتفتحت " + pigeonLabel(p));
  });
}

function askConfirm({ title, message, ok = "تأكيد", danger = true }) {
  return new Promise((resolve) => {
    const wrap = $("#modal");
    openModal(
      `<div class="modal-head"><div><h3>${esc(title)}</h3></div><button type="button" class="icon-btn" data-close>${icon(
        "x"
      )}</button></div>
       <div class="modal-body"><div class="confirm-text">${message}</div></div>
       <div class="modal-foot"><div class="row"><button type="button" class="btn" data-close>إلغاء</button><button type="button" class="btn ${
         danger ? "danger" : "primary"
       }" id="confirmOk">${esc(ok)}</button></div></div>`
    );
    let done = false;
    const finish = (v) => {
      if (done) return;
      done = true;
      obs.disconnect();
      resolve(v);
    };
    const obs = new MutationObserver(() => {
      if (wrap.hidden) finish(false);
    });
    obs.observe(wrap, { attributes: true, attributeFilter: ["hidden"] });
    const okBtn = wrap.querySelector("#confirmOk");
    if (okBtn)
      okBtn.addEventListener("click", () => {
        finish(true);
        closeModal();
      });
  });
}

const VIEW_LABELS = {
  dash: "الرئيسية",
  pigeons: "الحمام",
  pedigree: "الأنساب",
  pairs: "الأزواج",
  farm: "المزرعة",
  finance: "الحسابات",
  logs: "اليوميات",
  flight: "الطيران",
  races: "السباقات",
  calendar: "التقويم",
  chat: "المحادثة",
  challenges: "التحديات",
  game: "اللعبة",
  webtools: "الإنترنت",
  data: "البيانات",
};

function paletteCommands() {
  const cmds = Object.keys(VIEW_LABELS).map((v) => ({ label: "اذهب: " + VIEW_LABELS[v], act: "tab", view: v }));
  cmds.push(
    { label: "حمامة جديدة", act: "pigeon-new" },
    { label: "يومية جديدة", act: "log-new" },
    { label: "زوج جديد", act: "pair-new" },
    { label: "مختبر التزاوج", act: "breeding-lab" },
    { label: "نسخة احتياطية (تصدير)", act: "export-backup" },
    { label: "دليل سريع", act: "guide" }
  );
  DB.pigeons
    .slice()
    .sort(byCode)
    .forEach((p) => cmds.push({ label: "حمامة: " + p.code + (p.name ? " · " + p.name : ""), act: "pigeon-pedigree", id: p.id }));
  return cmds;
}

/* ───────── مساعد الدفتر العائم ───────── */

function assistPush(who, text) {
  const log = $("#assistLog");
  if (!log) return;
  const div = document.createElement("div");
  div.className = "assist-msg " + who;
  div.textContent = text;
  log.appendChild(div);
  log.scrollTop = log.scrollHeight;
}

function assistReply(text) {
  const t = norm(text);
  const openView = Object.entries(VIEW_LABELS).find(([, label]) => t.includes(norm(label)));
  if ((t.includes("افتح") || t.includes("روح") || t.includes("خدني")) && openView) {
    setView(openView[0]);
    return "فتحت " + openView[1] + ".";
  }
  if (t.includes("حمام") && (t.includes("جديد") || t.includes("ضيف") || t.includes("سجل"))) {
    openPigeonForm();
    return "فتحت نموذج حمامة جديدة.";
  }
  if (t.includes("يومي")) {
    openLogForm();
    return "فتحت يومية جديدة.";
  }
  if (t.includes("زوج") && t.includes("جديد")) {
    openPairForm();
    return "فتحت زوج جديد.";
  }
  if (t.includes("معمل") || t.includes("تزاوج")) {
    openBreedingLab();
    return "فتحت مختبر التزاوج.";
  }
  if (t.includes("نسخ") || t.includes("احتياط")) {
    exportBackup();
    return "نزّلت نسخة احتياطية.";
  }
  if (/ابحث|دور|فين/.test(t)) {
    const q = t
      .replace(/.*(ابحث|دور|فين)/, "")
      .replace(/عن|على|لي/g, "")
      .trim();
    const p = q && DB.pigeons.find((x) => norm(x.code + " " + x.name + " " + x.ring).includes(q));
    if (p) {
      state.pedigreeId = p.id;
      setView("pedigree");
      return "فتحت " + pigeonLabel(p) + ".";
    }
    return "مش لاقي حمامة بالاسم ده.";
  }
  return "أقدر: افتح [قسم] · حمامة جديدة · يومية · زوج جديد · معمل التزاوج · ابحث [كود] · نسخة احتياطية.";
}

function openPalette() {  openModal(
    `<div class="modal-head">
      <div><h3>أوامر سريعة</h3><p class="sub">Ctrl + K في أي وقت</p></div>
      <button type="button" class="icon-btn" data-close>${icon("x")}</button>
    </div>
    <div class="modal-body">
      <input id="paletteInput" class="palette-input" placeholder="اكتب اسم قسم أو حمامة…" autocomplete="off">
      <ul id="paletteList" class="palette-list"></ul>
    </div>`
  );
  const input = $("#paletteInput");
  const list = $("#paletteList");
  let current = [];

  const draw = () => {
    const q = norm(input.value);
    current = paletteCommands()
      .filter((c) => !q || norm(c.label).includes(q))
      .slice(0, 14);
    list.innerHTML = current.length
      ? current
          .map(
            (c, i) =>
              `<li><button type="button" class="palette-item ${i === 0 ? "first" : ""}" data-idx="${i}">${esc(c.label)}</button></li>`
          )
          .join("")
      : '<li class="muted" style="padding:10px">مفيش نتائج</li>';
  };

  const run = (c) => {
    if (!c) return;
    closeModal();
    if (c.act === "tab") setView(c.view);
    else handleAct({ dataset: c.id ? { act: c.act, id: c.id } : { act: c.act } });
  };

  input.addEventListener("input", draw);
  input.addEventListener("keydown", (e) => {
    if (e.key === "Enter") {
      e.preventDefault();
      const first = list.querySelector(".palette-item.first");
      run(current[first ? Number(first.dataset.idx) : 0]);
    } else if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault();
      const items = [...list.querySelectorAll(".palette-item")];
      if (!items.length) return;
      const cur = items.findIndex((x) => x.classList.contains("first"));
      items.forEach((x) => x.classList.remove("first"));
      const next = e.key === "ArrowDown" ? Math.min(items.length - 1, cur + 1) : Math.max(0, cur - 1);
      items[next].classList.add("first");
      items[next].scrollIntoView({ block: "nearest" });
    }
  });
  list.addEventListener("click", (e) => {
    const b = e.target.closest && e.target.closest(".palette-item");
    if (!b) return;
    run(current[Number(b.dataset.idx)]);
  });
  draw();
  setTimeout(() => input.focus(), 30);
}

function openGuide() {  openModal(
    `<div class="modal-head">
      <div><h3>دليل سريع</h3><p class="sub">أهم ٦ خطوات في دفتر الحمام</p></div>
      <button type="button" class="icon-btn" data-close>${icon("x")}</button>
    </div>
    <div class="modal-body">
      <div class="guide-grid">
        ${[
          ["١", "سجّل حمامك", "من «الحمام» → «حمامة جديدة»: الكود بيتولد تلقائي، اكتب الاسم والسلالة والجنس، وحدد الأب والأم لو معروفين."],
          ["٢", "تابع النسب", "من نفس القسم «الأنساب»: اختار الحمامة وشوف شجرة ٣–٥ أجيال، وتقدر تضيف الأب/الأم من الخانات الفاضية."],
          ["٣", "الأزواج والبيض", "«الأزواج» → زوج جديد، وبعدها سجّل التبييض. لما يحين الفقس اضغط «فقس» وهيتسجل الفرخ تلقائي."],
          ["٤", "الصحة والوزن", "من جدول الحمام اضغط ❤️: وزن، مرض وعلاج، تحصينات، وألبوم صور النمو."],
          ["٥", "الطيران واليوميات", "«اليوميات» → الطيران: سجّل جلسات الصبح وآخر النهار بالعداد."],
          ["٦", "احفظ بياناتك", "«البيانات» → تنزيل نسخة JSON بانتظام، وخليها بره الجهاز. الاستيراد بيرجّع كل حاجة."],
        ]
          .map(
            ([n, t, d]) =>
              `<div class="guide-item"><span class="guide-num">${n}</span><div><strong>${t}</strong><p>${d}</p></div></div>`
          )
          .join("")}
      </div>
      <div class="guide-note">
        التفعيل: البرنامج بيفتح بكود من برنامج المالك (كلمة سر لوحة المالك الافتراضية <code>hm-owner-2026</code>).
        وكل حاجة بتشتغل أوفلاين على جهازك.
      </div>
    </div>
    <div class="modal-foot"><span class="muted">أوفلاين بالكامل</span><div class="row"><button type="button" class="btn" data-close>تمام</button></div></div>`
  );
}

/* ───────────────────────── صور ───────────────────────── */
function compressImage(file, max = 360) {
  return new Promise((resolve) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      try {
        const scale = Math.min(1, max / Math.max(img.width, img.height));
        const canvas = document.createElement("canvas");
        canvas.width = Math.max(1, Math.round(img.width * scale));
        canvas.height = Math.max(1, Math.round(img.height * scale));
        canvas.getContext("2d").drawImage(img, 0, 0, canvas.width, canvas.height);
        resolve(canvas.toDataURL("image/jpeg", 0.72));
      } catch (err) {
        console.error(err);
        resolve("");
      } finally {
        URL.revokeObjectURL(url);
      }
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      resolve("");
    };
    img.src = url;
  });
}

/* ───────────────────────── نماذج ───────────────────────── */

function field(label, inner, wide = false, hint = "") {
  return `<label class="field${wide ? " wide" : ""}"><span class="field-label">${label}${
    hint ? ` <em>${hint}</em>` : ""
  }</span>${inner}</label>`;
}

function fieldError(input, msg) {
  if (!input) return;
  input.classList.add("invalid");
  let hint = input.parentElement && input.parentElement.querySelector(".field-error");
  if (!hint) {
    hint = document.createElement("div");
    hint.className = "field-error";
    if (input.parentElement) input.parentElement.appendChild(hint);
  }
  hint.textContent = msg;
  try {
    input.focus();
  } catch (err) {
    /* ignore */
  }
}

function clearFieldErrors(root) {
  if (!root) return;
  $$(".invalid", root).forEach((x) => x.classList.remove("invalid"));
  $$(".field-error", root).forEach((x) => x.remove());
}

function bindFieldErrorClear(form) {
  if (!form) return;
  form.addEventListener("input", (e) => {
    const t = e.target;
    if (!t.classList || !t.classList.contains("invalid")) return;
    t.classList.remove("invalid");
    const hint = t.parentElement && t.parentElement.querySelector(".field-error");
    if (hint) hint.remove();
  });
}

function numpadHTML(targetId) {
  const keys = ["1", "2", "3", "4", "5", "6", "7", "8", "9", "clear", "0", "back"];
  return `<div class="numpad" data-num-target="${targetId}">
    ${keys
      .map(
        (k) =>
          `<button type="button" class="num-btn ${k === "clear" || k === "back" ? "num-fn" : ""}" data-num="${k}">${
            k === "back" ? "⌫" : k === "clear" ? "C" : k
          }</button>`
      )
      .join("")}
  </div>`;
}

function openPigeonForm(id = null, preset = null) {
  const p = id ? pigeonById(id) : null;
  const child = preset && preset.childId ? pigeonById(preset.childId) : null;
  const excluded = p ? [p.id, ...descendantsOf(p.id)] : [];
  const sex = p ? p.sex : preset && preset.role === "father" ? "male" : preset && preset.role === "mother" ? "female" : "unknown";
  const photo = p && p.photo ? p.photo : "";
  const strains = [...new Set([...allStrainSuggestions(), ...DB.pigeons.map((x) => x.strain).filter(Boolean)])].sort((a, b) =>
    a.localeCompare(b, "ar")
  );

  const html = `
    <form id="pigeonForm" autofocus>
      <div class="modal-head">
        <div>
          <h3>${p ? "تعديل بيانات الحمامة" : "تسجيل حمامة جديدة"}</h3>
          <p class="sub">${
            child
              ? `هتتسجل كـ${preset.role === "father" ? "أب" : "أم"} لـ ${esc(pigeonLabel(child))}`
              : "الرقم التسلسلي بيتولد تلقائيًا ويمكن تعديله"
          }</p>
        </div>
        <button type="button" class="icon-btn" data-close>${icon("x")}</button>
      </div>
      <div class="modal-body">
        <div class="form-grid">
          ${field("الكود التسلسلي", `<input name="code" value="${esc(p ? p.code : proposeCode())}" required>`)}
          ${field("الاسم / اللقب", `<input name="name" value="${esc(p ? p.name : "")}" placeholder="مثال: الشاهين">`)}
          ${field(
            "السلالة / النوع",
            `<input name="strain" list="strainList" value="${esc(p ? p.strain : "")}" placeholder="زاجل، كنج، بلدي…">
             <div class="help" id="strainHint"></div>`
          )}
          ${field("الجنس", `<select name="sex">${opt(SEX, sex)}</select>`)}
          ${field("تاريخ الفقس", `<input type="date" name="hatchDate" value="${esc(p ? p.hatchDate : "")}">`)}
          ${field(
            "رقم الحلقة",
            `<input name="ring" id="ringInput" inputmode="numeric" value="${esc(p ? p.ring : "")}" placeholder="رقم حلقة الجناح">
             <span class="ring-club" id="ringClub" hidden></span>
             ${numpadHTML("ringInput")}
             <button type="button" class="btn small" style="margin-top:8px" data-act="ring-suggest">اقترح الرقم التالي</button>`
          )}
          ${field("اللون", `<input name="color" value="${esc(p ? p.color : "")}" placeholder="أزرق، أحمر، أبيض…">`)}
          ${field(
            "الألقاب والكؤوس",
            `<input name="titles" value="${esc(p && p.titles ? p.titles.join("، ") : "")}" placeholder="بطل 2025، أحسن زغلول — افصل بفاصلة">`,
            true
          )}
          ${field("الحالة", `<select name="status">${opt(STATUS, p ? p.status : "alive")}</select>`)}
          ${field("طريقة الحصول", `<select name="acquired">${opt(ACQUIRED, p ? p.acquired || "" : "")}</select>`)}
          ${field("الجيل", `<select name="generation">${opt(GENERATIONS, p ? p.generation || "" : "")}</select>`)}
          ${field("الأب", `<select name="fatherId">${pigeonOptions(p ? p.fatherId : "", excluded)}</select>`)}
          ${field("الأم", `<select name="motherId">${pigeonOptions(p ? p.motherId : "", excluded)}</select>`)}
          ${field("المصدر / المالك", `<input name="source" value="${esc(p ? p.source : "")}" placeholder="منين جبتها">`)}
          ${field(
            "سعر الشراء (جنيه)",
            `<input type="number" name="price" min="0" step="0.5" value="${p && p.price ? esc(p.price) : ""}" placeholder="اختياري — بيعتبر أصل">`
          )}
          ${field(
            "الصورة",
            `<div class="photo-field">
               <input type="hidden" name="photo" value="${esc(photo)}">
               <input type="file" accept="image/*" id="photoInput">
               <div class="photo-preview" id="photoPreview" title="اضغط على الصورة لمسحها">${
                 photo ? `<img src="${esc(photo)}" alt="">` : "صورة"
               }</div>
             </div>`
          )}
          ${field("ملاحظات", `<textarea name="notes" rows="3" placeholder="أي تفاصيل تانية…">${esc(p ? p.notes : "")}</textarea>`, true)}
        </div>
        <datalist id="strainList">${strains.map((s) => `<option value="${esc(s)}"></option>`).join("")}</datalist>
      </div>
      <div class="modal-foot">
        <span class="muted">${p && p.createdAt ? `مسجلة: ${fmtDate(p.createdAt.slice(0, 10))}` : ""}</span>
        <div class="row">
          <button type="button" class="btn" data-close>إلغاء</button>
          <button type="submit" class="btn primary">${p ? "حفظ التعديلات" : "تسجيل الحمامة"}</button>
        </div>
      </div>
    </form>`;

  openModal(html, true);
  const form = $("#pigeonForm");
  const photoHidden = form.querySelector('[name="photo"]');
  const preview = $("#photoPreview");
  const fileInput = $("#photoInput");

  const strainInput = form.querySelector('[name="strain"]');
  const strainHint = $("#strainHint");
  if (strainInput && strainHint) {
    const updateStrainHint = () => {
      const s = EGYPTIAN_STRAINS.find((x) => x.name === strainInput.value.trim());
      strainHint.textContent = s ? `${s.cat} · ألوان: ${s.colors.join("، ")} · ${s.desc}` : "";
    };
    strainInput.addEventListener("input", updateStrainHint);
    strainInput.addEventListener("change", updateStrainHint);
    updateStrainHint();
  }

  form.addEventListener("input", (e) => {
    const t = e.target;
    if (!t.classList || !t.classList.contains("invalid")) return;
    t.classList.remove("invalid");
    const hint = t.parentElement && t.parentElement.querySelector(".field-error");
    if (hint) hint.remove();
  });

  const ringInput = $("#ringInput");
  const ringClub = $("#ringClub");
  if (ringInput && ringClub) {
    const updateClub = () => {
      const club = clubOfRing(ringInput.value);
      ringClub.hidden = !club;
      ringClub.textContent = club ? "النادي: " + club.name : "";
    };
    ringInput.addEventListener("input", updateClub);
    updateClub();
  }

  preview.addEventListener("click", () => {
    if (!photoHidden.value) return;
    photoHidden.value = "";
    preview.innerHTML = "صورة";
    fileInput.value = "";
  });

  fileInput.addEventListener("change", async () => {
    const file = fileInput.files && fileInput.files[0];
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      toast("اختار ملف صورة صحيح.", "err");
      return;
    }
    preview.textContent = "…";
    const data = await compressImage(file);
    if (!data) {
      preview.innerHTML = "صورة";
      toast("مش قادر أقرا الصورة دي.", "err");
      return;
    }
    photoHidden.value = data;
    preview.innerHTML = `<img src="${data}" alt="">`;
  });

  form.addEventListener("submit", (e) => {
    e.preventDefault();
    clearFieldErrors(form);
    const fd = new FormData(form);
    const code = String(fd.get("code") || "").trim();
    const name = String(fd.get("name") || "").trim();
    const fatherId = String(fd.get("fatherId") || "");
    const motherId = String(fd.get("motherId") || "");

    if (!code) return fieldError(form.querySelector('[name="code"]'), "اكتب الكود التسلسلي.");
    if (DB.pigeons.some((x) => x.id !== (p ? p.id : "") && norm(x.code) === norm(code)))
      return fieldError(form.querySelector('[name="code"]'), "الكود ده مستخدم بالفعل — اختار رقم تاني.");
    if (fatherId && motherId && fatherId === motherId)
      return fieldError(form.querySelector('[name="motherId"]'), "الأب والأم مينفعش يكونوا نفس الحمامة.");

    const now = NOW();
    const rec = {
      id: p ? p.id : uid("p"),
      code,
      name,
      strain: String(fd.get("strain") || "").trim(),
      sex: String(fd.get("sex") || "unknown"),
      hatchDate: String(fd.get("hatchDate") || ""),
      ring: String(fd.get("ring") || "").trim(),
      color: String(fd.get("color") || "").trim(),
      fatherId,
      motherId,
      status: String(fd.get("status") || "alive"),
      acquired: String(fd.get("acquired") || ""),
      generation: String(fd.get("generation") || ""),
      source: String(fd.get("source") || "").trim(),
      price: Math.max(0, Number(fd.get("price")) || 0),
      notes: String(fd.get("notes") || "").trim(),
      titles: String(fd.get("titles") || "")
        .split(/[،,\n]/)
        .map((t) => t.trim())
        .filter(Boolean)
        .slice(0, 30),
      photo: String(fd.get("photo") || ""),
      weights: p ? p.weights || [] : [],
      illnesses: p ? p.illnesses || [] : [],
      vaccines: p ? p.vaccines || [] : [],
      album: p ? p.album || [] : [],
      quarantine: p ? !!p.quarantine : false,
      createdAt: p ? p.createdAt || now : now,
      updatedAt: now,
    };

    if (p) {
      Object.assign(p, rec);
    } else {
      DB.pigeons.push(rec);
    }

    if (child && preset && preset.role) {
      child[preset.role === "father" ? "fatherId" : "motherId"] = rec.id;
      child.updatedAt = now;
    }

    if (!saveDB()) return;
    closeModal();
    if (!state.pedigreeId) state.pedigreeId = rec.id;
    render();
    toast(p ? "اتحفظت التعديلات." : `اتسجلت ${rec.code} في الدفتر.`);
  });
}

function chickPanelHTML(p) {
  const days = chickAgeDays(p);
  if (days == null || days > 60) return "";
  const stage = chickStage(days);
  const w = latestWeight(p);
  const peers = weightPeerStats(p);
  return `<div class="chick-panel">
    <div class="chick-line">
      <b>العمر: ${days < 0 ? "لسه ما فقسش" : days + " يوم"}</b>
      ${stage ? `<span class="badge st-wait">${esc(stage.label)}</span>` : ""}
    </div>
    ${stage && stage.note ? `<p class="help">${esc(stage.note)}</p>` : ""}
    ${
      w
        ? peers
          ? `<p class="help">وزنها ${w.grams} جم — متوسط أفراخك في نفس السن: <b>${peers.avg} جم</b> (${peers.count} وزن) ${
              w.grams >= peers.avg ? "· أعلى من المتوسط" : "· أقل من المتوسط"
            }</p>`
          : '<p class="help">مفيش أوزان تانية للمقارنة لسه.</p>'
        : ""
    }
    <p class="help">الوزن المثالي بيعتمد على النوع والعمر والطول وتغذية الأهالي — مش رقم ثابت.</p>
    ${
      days < 28
        ? `<p class="help warn">لو طلعت الزغلول من تحت الأهالي قبل ٢٨ يوم: لازم <b>حضانة (علبة دافية)</b> و<b>تغذية يدوية</b> بحذر، والأفضل استشارة مربي خبير.</p>`
        : ""
    }
    <details class="chick-feed">
      <summary>إرشاد التغذية بالعمر</summary>
      ${FEED_GUIDE.map(([age, food]) => `<div><span>${esc(age)}</span><p>${esc(food)}</p></div>`).join("")}
    </details>
  </div>`;
}

function weightChartHTML(p) {  const list = (p.weights || [])
    .filter((w) => Number(w.grams) > 0)
    .slice()
    .sort((a, b) => String(a.date || "").localeCompare(String(b.date || "")));
  if (list.length < 2) return "";
  const W = 460;
  const H = 110;
  const pad = 22;
  const vals = list.map((w) => Number(w.grams));
  const min = Math.min(...vals);
  const max = Math.max(...vals);
  const span = Math.max(1, max - min);
  const x = (i) => pad + (i * (W - pad * 2)) / (list.length - 1);
  const y = (v) => H - pad - ((v - min) / span) * (H - pad * 2);
  const pts = list.map((w, i) => `${x(i).toFixed(1)},${y(Number(w.grams)).toFixed(1)}`).join(" ");
  const dots = list
    .map(
      (w, i) =>
        `<circle cx="${x(i).toFixed(1)}" cy="${y(Number(w.grams)).toFixed(1)}" r="2.8"><title>${esc(
          w.date
        )}: ${w.grams} جم</title></circle>`
    )
    .join("");
  return `<div class="zoom-wrap" id="weightZoom">
    <svg class="weight-chart" viewBox="0 0 ${W} ${H}" role="img" aria-label="مخطط الوزن">
      <polyline points="${pts}" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/>
      ${dots}
      <text x="${pad}" y="12" font-size="10" fill="currentColor" opacity=".6">${max} جم</text>
      <text x="${pad}" y="${H - 4}" font-size="10" fill="currentColor" opacity=".6">${min} جم</text>
    </svg>
    <div class="zoom-ctl">
      <button type="button" class="icon-btn sm" data-zoom-act="out" title="تصغير">−</button>
      <button type="button" class="icon-btn sm" data-zoom-act="reset" title="إعادة العرض">↺</button>
      <button type="button" class="icon-btn sm" data-zoom-act="in" title="تكبير">+</button>
      <span class="zoom-hint">عجلة الماوس للتكبير · اسحب للتحريك · دبل كليك للإعادة</span>
    </div>
  </div>`;
}

// تكبير وتحريك مخطط الوزن (زي فكرة chartjs-plugin-zoom) بدون أي مكتبة
function bindWeightZoom() {
  const wrap = $("#weightZoom");
  if (!wrap) return;
  const svg = wrap.querySelector("svg.weight-chart");
  if (!svg) return;
  const baseW = svg.viewBox.baseVal.width;
  const baseH = svg.viewBox.baseVal.height;
  let scale = 1;
  let pan = 0;

  const apply = () => {
    const w = baseW / scale;
    pan = Math.max(0, Math.min(baseW - w, pan));
    svg.setAttribute("viewBox", `${pan.toFixed(2)} 0 ${w.toFixed(2)} ${baseH}`);
  };

  const zoomAt = (factor, clientX) => {
    const rect = svg.getBoundingClientRect();
    const fx = rect.width ? Math.max(0, Math.min(1, (clientX - rect.left) / rect.width)) : 0.5;
    const w0 = baseW / scale;
    const anchor = pan + fx * w0;
    scale = Math.max(1, Math.min(10, scale * factor));
    pan = anchor - fx * (baseW / scale);
    apply();
  };

  wrap.querySelectorAll("[data-zoom-act]").forEach((btn) =>
    btn.addEventListener("click", () => {
      const rect = svg.getBoundingClientRect();
      const mid = rect.left + rect.width / 2;
      const act = btn.dataset.zoomAct;
      if (act === "in") zoomAt(1.6, mid);
      else if (act === "out") zoomAt(1 / 1.6, mid);
      else {
        scale = 1;
        pan = 0;
        apply();
      }
    })
  );

  svg.addEventListener(
    "wheel",
    (e) => {
      e.preventDefault();
      zoomAt(e.deltaY < 0 ? 1.25 : 1 / 1.25, e.clientX);
    },
    { passive: false }
  );

  svg.addEventListener("dblclick", () => {
    scale = 1;
    pan = 0;
    apply();
  });

  let drag = null;
  svg.addEventListener("pointerdown", (e) => {
    drag = { x: e.clientX, pan };
    try {
      svg.setPointerCapture(e.pointerId);
    } catch (err) {
      /* ignore */
    }
    svg.classList.add("dragging");
  });
  svg.addEventListener("pointermove", (e) => {
    if (!drag) return;
    const rect = svg.getBoundingClientRect();
    const unitsPerPx = baseW / scale / (rect.width || 1);
    pan = drag.pan - (e.clientX - drag.x) * unitsPerPx;
    apply();
  });
  const endDrag = () => {
    drag = null;
    svg.classList.remove("dragging");
  };
  svg.addEventListener("pointerup", endDrag);
  svg.addEventListener("pointercancel", endDrag);
}

function pigeonTimeline(p) {
  const out = [];
  const add = (date, label, sub, tone) => {
    const d = String(date || "").slice(0, 10);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(d)) return;
    out.push({ date: d, label, sub: sub || "", tone: tone || "slate" });
  };
  (p.weights || []).forEach((x) => add(x.date, `وزن ${x.grams} جم`, "", "blue"));
  (p.illnesses || []).forEach((x) => add(x.date, `مرض: ${x.illness}`, x.treatment || HEALTH_STATUS[x.status] || "", "red"));
  (p.vaccines || []).forEach((x) => add(x.date, `تحصين: ${x.name}`, x.nextDue ? "الجاي " + fmtShort(x.nextDue) : "", "green"));
  (p.album || []).forEach((x) => add(x.date, "صورة في الألبوم", x.caption || "", "slate"));
  DB.logs
    .filter((l) => l.pigeonId === p.id)
    .forEach((l) => add(l.date, l.title, (LOG_TYPES[l.type] || LOG_TYPES.note).label, "amber"));
  DB.races.forEach((race) =>
    (race.entries || [])
      .filter((en) => en.pigeonId === p.id)
      .forEach((en) => add(race.date, `سباق: ${race.name}`, `${fmtRaceTime(en.minutes)} · ${Math.round(raceSpeed(race, en))} م/د`, "warn"))
  );
  DB.challenges.forEach((c) =>
    (c.entries || [])
      .filter((en) => p.code && en.pigeonCode === p.code)
      .forEach((en) => add(c.date, `تحدي: ${c.title}`, `درجة ${en.score}`, "rose"))
  );
  DB.pairs
    .filter((pr) => pr.maleId === p.id || pr.femaleId === p.id)
    .forEach((pr) => {
      add(pr.startDate, "بداية زوج", pairLabel(pr), "rose");
      if (pr.endDate) add(pr.endDate, "نهاية زوج", pairLabel(pr), "slate");
    });
  if (p.createdAt) add(p.createdAt, "اتسجلت في الدفتر", p.code, "slate");
  return out.sort((a, b) => b.date.localeCompare(a.date));
}

function openHealthForm(id) {
  const p = pigeonById(id);
  if (!p) return;
  const weights = (p.weights || []).slice().sort((a, b) => String(b.date || "").localeCompare(String(a.date || "")));
  const illnesses = (p.illnesses || []).slice().sort((a, b) => String(b.date || "").localeCompare(String(a.date || "")));
  const vaccines = (p.vaccines || []).slice().sort((a, b) => String(b.date || "").localeCompare(String(a.date || "")));
  const album = (p.album || []).slice().sort((a, b) => String(b.date || "").localeCompare(String(a.date || "")));
  const w = latestWeight(p);

  const wAsc = weights.slice().reverse();
  const growthDays = wAsc.length >= 2 ? diffDays(wAsc[0].date, wAsc[wAsc.length - 1].date) : 0;
  const adg =
    growthDays > 0 ? (Number(wAsc[wAsc.length - 1].grams) - Number(wAsc[0].grams)) / growthDays : null;

  const timeline = pigeonTimeline(p);
  const timelineHTML = `<section class="health-box timeline-box">
    <h4>${icon("note")} الخط الزمني الكامل <span class="badge">${timeline.length} حدث</span></h4>
    ${
      timeline.length
        ? `<ul class="timeline">${timeline
            .slice(0, 80)
            .map(
              (it) => `<li class="tl-${it.tone}">
                <span class="tl-dot"></span>
                <div class="tl-main"><strong>${esc(it.label)}</strong>${it.sub ? `<span>${esc(it.sub)}</span>` : ""}</div>
                <span class="tl-date">${fmtShort(it.date)}</span>
              </li>`
            )
            .join("")}</ul>`
        : '<p class="help">مفيش أحداث مسجلة للحمامة دي لسه.</p>'
    }
  </section>`;

  openModal(
    `
    <div class="modal-head">
      <div><h3>الصحة والوزن</h3><p class="sub">${esc(pigeonLabel(p))} · ${sexBadge(p.sex)} ${maturityBadge(p)}</p></div>
      <button type="button" class="icon-btn" data-close>${icon("x")}</button>
    </div>
    <div class="modal-body">
      <div class="health-grid">
        <section class="health-box">
          <h4>${icon("chart")} الوزن ${w ? `<span class="badge">آخر وزن ${w.grams} جم · ${fmtShort(w.date)}</span>` : ""}</h4>
          ${weightChartHTML(p)}
          ${
            adg != null
              ? `<div class="small-text muted">متوسط النمو: <b>${adg >= 0 ? "+" : ""}${adg.toFixed(1)} جم/يوم</b> على مدى ${growthDays} يوم</div>`
              : ""
          }
          ${chickPanelHTML(p)}
          <form id="weightForm" class="inline-form">
            <input type="date" name="date" value="${todayISO()}" required>
            <input type="number" name="grams" min="1" max="2000" placeholder="الوزن بالجرام" required>
            <button class="btn small primary" type="submit">+ سجّل</button>
          </form>
          ${
            weights.length
              ? `<ul class="health-list">${weights
                  .map(
                    (x) =>
                      `<li><div class="hl-main"><b>${x.grams} جم</b><span>${fmtDate(x.date)}</span></div><button type="button" class="icon-btn sm danger" data-hw-del="${x.id}" title="حذف">${icon(
                        "trash"
                      )}</button></li>`
                  )
                  .join("")}</ul>`
              : '<p class="help">مفيش أوزان مسجلة — أول ما تسجل وزنين هيتفرسم مخطط للنمو.</p>'
          }
        </section>

        <section class="health-box">
          <h4>${icon("heart")} الأمراض والعلاج</h4>
          <form id="illnessForm" class="form-grid compact">
            ${field("التاريخ", `<input type="date" name="date" value="${todayISO()}" required>`)}
            ${field("المرض", `<input name="illness" placeholder="مثال: التهاب زور، جرب" required>`)}
            ${field("العلاج", `<input name="treatment" placeholder="الدوا أو الجرعة">`)}
            ${field("الحالة", `<select name="status">${opt(HEALTH_STATUS, "active")}</select>`)}
            <div class="wide"><button class="btn small primary" type="submit">+ سجّل المرض</button></div>
          </form>
          ${
            illnesses.length
              ? `<ul class="health-list">${illnesses
                  .map(
                    (x) => `<li>
                      <div class="hl-main"><b>${esc(x.illness)}</b><span>${fmtDate(x.date)}${
                        x.treatment ? " · " + esc(x.treatment) : ""
                      }</span></div>
                      <select class="illness-status" data-ill="${x.id}" aria-label="حالة المرض">${opt(HEALTH_STATUS, x.status || "active")}</select>
                      <button type="button" class="icon-btn sm danger" data-hi-del="${x.id}" title="حذف">${icon("trash")}</button>
                    </li>`
                  )
                  .join("")}</ul>`
              : '<p class="help">مفيش أمراض مسجلة.</p>'
          }
        </section>

        <section class="health-box">
          <h4>${icon("ring")} التحصينات</h4>
          <form id="vaccineForm" class="form-grid compact">
            ${field("التحصين", `<input name="name" list="vaccineList" placeholder="نيوكاسل…" required>`)}
            ${field("التاريخ", `<input type="date" name="date" value="${todayISO()}" required>`)}
            ${field("الجرعة الجاية", `<input type="date" name="nextDue">`)}
            <div class="wide"><button class="btn small primary" type="submit">+ سجّل التحصين</button></div>
          </form>
          <datalist id="vaccineList">${VACCINE_SUGGESTIONS.map((v) => `<option value="${esc(v)}"></option>`).join("")}</datalist>
          ${
            vaccines.length
              ? `<ul class="health-list">${vaccines
                  .map((x) => {
                    const left = x.nextDue ? diffDays(todayISO(), x.nextDue) : null;
                    return `<li>
                      <div class="hl-main"><b>${esc(x.name)}</b><span>${fmtDate(x.date)}${
                        x.nextDue ? ` · الجاي ${fmtDate(x.nextDue)}` : ""
                      }</span></div>
                      ${
                        left != null
                          ? `<span class="badge ${left < 0 ? "st-dead" : left <= 14 ? "st-wait" : "st-alive"}">${
                              left < 0 ? `متأخر ${-left} يوم` : `باقي ${left} يوم`
                            }</span>`
                          : ""
                      }
                      <button type="button" class="icon-btn sm danger" data-hv-del="${x.id}" title="حذف">${icon("trash")}</button>
                    </li>`;
                  })
                  .join("")}</ul>`
              : '<p class="help">مفيش تحصينات مسجلة.</p>'
          }
        </section>

        <section class="health-box">
          <h4>${icon("chart")} ألبوم النمو <span class="badge">${album.length} صورة</span></h4>
          <form id="albumForm" class="form-grid compact">
            ${field("التاريخ", `<input type="date" name="date" value="${todayISO()}">`)}
            ${field("ملاحظة", `<input name="caption" placeholder="مثال: أول ريش">`)}
            ${field("الصورة", `<input type="file" accept="image/*" id="albumFile">`, true)}
            <div class="wide"><button class="btn small primary" type="submit">+ أضف صورة للألبوم</button></div>
          </form>
          ${
            album.length
              ? `<div class="album-grid">${album
                  .map((x) => {
                    const age = p.hatchDate && x.date ? diffDays(p.hatchDate, x.date) : null;
                    return `<figure class="album-item">
                      <button type="button" class="album-thumb" data-act="album-view" data-pigeon="${p.id}" data-id="${x.id}" title="تكبير الصورة">
                        <img src="${esc(x.photo)}" alt="${esc(x.caption || "")}" loading="lazy">
                      </button>
                      <figcaption>${fmtShort(x.date)}${age != null && age >= 0 ? " · عمر " + age + " يوم" : ""}${
                        x.caption ? " · " + esc(x.caption) : ""
                      }</figcaption>
                      <button type="button" class="icon-btn sm danger" data-ha-del="${x.id}" title="حذف">${icon("trash")}</button>
                    </figure>`;
                  })
                  .join("")}</div>`
              : '<p class="help">مفيش صور لسه — أول صورة هتخليك تتابع نمو الزغلول خطوة بخطوة.</p>'
          }
        </section>
      </div>
      ${timelineHTML}
    </div>
    <div class="modal-foot"><span class="muted">كل حاجة بتتحفظ تلقائيًا في الدفتر</span>
      <div class="row"><button type="button" class="btn" data-close>تمام</button></div>
    </div>`,
    true
  );

  const wrap = $("#modal");
  const refresh = () => openHealthForm(p.id);

  bindWeightZoom();

  $$("[data-hw-del]", wrap).forEach((b) =>
    b.addEventListener("click", () => {
      p.weights = (p.weights || []).filter((x) => x.id !== b.dataset.hwDel);
      saveDB();
      refresh();
    })
  );
  $$("[data-hi-del]", wrap).forEach((b) =>
    b.addEventListener("click", () => {
      p.illnesses = (p.illnesses || []).filter((x) => x.id !== b.dataset.hiDel);
      saveDB();
      refresh();
    })
  );
  $$("[data-hv-del]", wrap).forEach((b) =>
    b.addEventListener("click", () => {
      p.vaccines = (p.vaccines || []).filter((x) => x.id !== b.dataset.hvDel);
      saveDB();
      refresh();
    })
  );
  $$(".illness-status", wrap).forEach((sel) =>
    sel.addEventListener("change", () => {
      const it = (p.illnesses || []).find((x) => x.id === sel.dataset.ill);
      if (!it) return;
      it.status = sel.value;
      if (sel.value === "recovered") it.endDate = todayISO();
      else it.endDate = "";
      saveDB();
      toast("اتحدثت حالة المرض.");
    })
  );

  $("#weightForm").addEventListener("submit", (e) => {
    e.preventDefault();
    const fd = new FormData(e.target);
    const grams = Number(fd.get("grams"));
    if (!grams || grams <= 0) return toast("اكتب وزن صحيح بالجرام.", "err");
    p.weights = p.weights || [];
    p.weights.push({ id: uid("w"), date: String(fd.get("date") || todayISO()), grams });
    p.updatedAt = NOW();
    saveDB();
    refresh();
    toast("اتسجل الوزن.");
  });

  $("#illnessForm").addEventListener("submit", (e) => {
    e.preventDefault();
    const fd = new FormData(e.target);
    const illness = String(fd.get("illness") || "").trim();
    if (!illness) return toast("اكتب اسم المرض.", "err");
    p.illnesses = p.illnesses || [];
    p.illnesses.push({
      id: uid("i"),
      date: String(fd.get("date") || todayISO()),
      illness,
      treatment: String(fd.get("treatment") || "").trim(),
      status: String(fd.get("status") || "active"),
      endDate: "",
    });
    p.updatedAt = NOW();
    saveDB();
    refresh();
    toast("اتسجل المرض والعلاج.");
  });

  $("#vaccineForm").addEventListener("submit", (e) => {
    e.preventDefault();
    const fd = new FormData(e.target);
    const name = String(fd.get("name") || "").trim();
    if (!name) return toast("اكتب اسم التحصين.", "err");
    p.vaccines = p.vaccines || [];
    p.vaccines.push({
      id: uid("v"),
      name,
      date: String(fd.get("date") || todayISO()),
      nextDue: String(fd.get("nextDue") || ""),
    });
    p.updatedAt = NOW();
    saveDB();
    refresh();
    toast("اتسجل التحصين.");
  });

  $$("[data-ha-del]", wrap).forEach((b) =>
    b.addEventListener("click", () => {
      p.album = (p.album || []).filter((x) => x.id !== b.dataset.haDel);
      saveDB();
      refresh();
    })
  );

  $("#albumForm").addEventListener("submit", async (e) => {
    e.preventDefault();
    const fd = new FormData(e.target);
    const fileInput = $("#albumFile");
    const file = fileInput && fileInput.files && fileInput.files[0];
    if (!file) return toast("اختار صورة الأول.", "err");
    if (!file.type.startsWith("image/")) return toast("الملف ده مش صورة.", "err");
    const photo = await compressImage(file, 320);
    if (!photo) return toast("مش قادر أقرا الصورة دي.", "err");
    p.album = p.album || [];
    p.album.push({
      id: uid("a"),
      date: String(fd.get("date") || todayISO()),
      caption: String(fd.get("caption") || "").trim(),
      photo,
    });
    p.updatedAt = NOW();
    if (!saveDB()) return;
    refresh();
    toast("اتضافت الصورة للألبوم 📸");
  });
}

// اقتراح رقم الدبلة التالي بناءً على أعلى رقم مسجل
function proposeRing() {
  const parsed = DB.pigeons
    .map((p) => String(p.ring || "").trim())
    .filter(Boolean)
    .map((r) => {
      const m = r.match(/^(.*?)(\d+)$/);
      return m ? { prefix: m[1], n: Number(m[2]), len: m[2].length } : null;
    })
    .filter(Boolean);
  if (!parsed.length) return "";
  const maxN = Math.max(...parsed.map((x) => x.n));
  const best = parsed.find((x) => x.n === maxN);
  return best.prefix + String(maxN + 1).padStart(best.len, "0");
}

function openPairForm(id = null) {
  const pr = id ? pairById(id) : null;
  const html = `
    <form id="pairForm">
      <div class="modal-head">
        <div><h3>${pr ? "تعديل الزوج" : "زوج / تزاوج جديد"}</h3><p class="sub">اختار الذكر والأنثى</p></div>
        <button type="button" class="icon-btn" data-close>${icon("x")}</button>
      </div>
      <div class="modal-body">
        <div class="form-grid">
          ${field("الكود", `<input name="code" value="${esc(pr ? pr.code : proposePairCode())}" required>`)}
          ${field("تاريخ البداية", `<input type="date" name="startDate" value="${esc(pr ? pr.startDate : todayISO())}">`)}
          ${field("الذكر", `<select name="maleId" required>${pigeonOptions(pr ? pr.maleId : "")}</select>`)}
          ${field("الأنثى", `<select name="femaleId" required>${pigeonOptions(pr ? pr.femaleId : "")}</select>`)}
          ${field(
            "الحالة",
            `<select name="status"><option value="active" ${
              !pr || pr.status !== "ended" ? "selected" : ""
            }>نشط</option><option value="ended" ${pr && pr.status === "ended" ? "selected" : ""}>منتهي</option></select>`
          )}
          ${field("ملاحظات", `<input name="notes" value="${esc(pr ? pr.notes : "")}" placeholder="أي تفاصيل">`, true)}
        </div>
      </div>
      <div class="modal-foot">
        <span class="muted"></span>
        <div class="row">
          <button type="button" class="btn" data-close>إلغاء</button>
          <button type="submit" class="btn primary">حفظ</button>
        </div>
      </div>
    </form>`;
  openModal(html);
  const form = $("#pairForm");
  bindFieldErrorClear(form);
  form.addEventListener("submit", (e) => {
    e.preventDefault();
    clearFieldErrors(form);
    const fd = new FormData(form);
    const code = String(fd.get("code") || "").trim();
    const maleId = String(fd.get("maleId") || "");
    const femaleId = String(fd.get("femaleId") || "");
    const status = String(fd.get("status") || "active");

    if (!code) return fieldError(form.querySelector('[name="code"]'), "اكتب كود الزوج.");
    if (!maleId || !femaleId) {
      fieldError(form.querySelector(maleId ? '[name="femaleId"]' : '[name="maleId"]'), "اختار الذكر والأنثى.");
      return;
    }
    if (maleId === femaleId) return fieldError(form.querySelector('[name="femaleId"]'), "لازم ذكر وأنثى مختلفين.");
    if (DB.pairs.some((x) => x.id !== (pr ? pr.id : "") && norm(x.code) === norm(code)))
      return fieldError(form.querySelector('[name="code"]'), "كود الزوج مستخدم بالفعل.");

    const now = NOW();
    if (pr) {
      Object.assign(pr, {
        code,
        maleId,
        femaleId,
        startDate: String(fd.get("startDate") || ""),
        status,
        endDate: status === "ended" ? pr.endDate || todayISO() : "",
        notes: String(fd.get("notes") || "").trim(),
      });
    } else {
      DB.pairs.push({
        id: uid("b"),
        code,
        maleId,
        femaleId,
        startDate: String(fd.get("startDate") || todayISO()),
        endDate: "",
        status,
        notes: String(fd.get("notes") || "").trim(),
        eggs: [],
        createdAt: now,
      });
      const m = pigeonById(maleId);
      const f = pigeonById(femaleId);
      DB.logs.push({
        id: uid("l"),
        date: todayISO(),
        type: "pair",
        pigeonId: "",
        pairId: DB.pairs[DB.pairs.length - 1].id,
        title: `بدء تزاوج ${code}`,
        details: `الذكر ${pigeonLabel(m)} × الأنثى ${pigeonLabel(f)}`,
        createdAt: now,
      });
    }
    saveDB();
    closeModal();
    state.view = "pairs";
    render();
    toast(pr ? "اتحفظ الزوج." : "اتسجل الزوج الجديد.");
  });
}

function openEggForm(pairId) {
  const pr = pairById(pairId);
  if (!pr) return;
  openModal(`
    <form id="eggForm">
      <div class="modal-head"><div><h3>تبييض جديد</h3><p class="sub">${esc(pr.code || "")} · ${esc(pairLabel(pr))}</p></div>
      <button type="button" class="icon-btn" data-close>${icon("x")}</button></div>
      <div class="modal-body">
        <div class="form-grid">
          ${field("تاريخ التبييض", `<input type="date" name="date" value="${todayISO()}" required>`)}
          ${field("ملاحظة", `<input name="note" placeholder="اختياري">`)}
        </div>
        <p class="help" style="margin-top:10px">الفقس المتوقع بعد ${Number(DB.settings.incubate) || 18} يوم من تاريخ التبييض.</p>
      </div>
      <div class="modal-foot"><span></span><div class="row"><button type="button" class="btn" data-close>إلغاء</button><button class="btn primary">تسجيل البيضة</button></div></div>
    </form>`);
  const form = $("#eggForm");
  form.addEventListener("submit", (e) => {
    e.preventDefault();
    const fd = new FormData(form);
    const date = String(fd.get("date") || todayISO());
    pr.eggs.push({ id: uid("e"), date, status: "waiting", hatchDate: "", chickId: "", note: String(fd.get("note") || "").trim() });
    DB.logs.push({
      id: uid("l"),
      date,
      type: "egg",
      pigeonId: "",
      pairId: pr.id,
      title: `تبييض — ${pr.code || ""}`,
      details: `الفقس المتوقع ${fmtDate(addDays(date, Number(DB.settings.incubate) || 18))}`,
      createdAt: NOW(),
    });
    saveDB();
    closeModal();
    render();
    toast("اتسجلت البيضة.");
  });
}

function openLogForm(id = null, preset = null) {
  const l = id ? DB.logs.find((x) => x.id === id) : null;
  const data = l || {
    date: todayISO(),
    type: "note",
    pigeonId: (preset && preset.pigeonId) || "",
    pairId: (preset && preset.pairId) || "",
    title: "",
    details: "",
    nextDue: "",
  };
  openModal(`
    <form id="logForm">
      <div class="modal-head"><div><h3>${l ? "تعديل اليومية" : "إضافة يومية"}</h3></div>
      <button type="button" class="icon-btn" data-close>${icon("x")}</button></div>
      <div class="modal-body">
        <div class="form-grid">
          ${field("التاريخ", `<input type="date" name="date" value="${esc(data.date)}" required>`)}
          ${field("النوع", `<select name="type">${opt(
            Object.fromEntries(Object.entries(LOG_TYPES).map(([k, v]) => [k, v.label])),
            data.type
          )}</select>`)}
          ${field("الحمامة", `<select name="pigeonId">${pigeonOptions(data.pigeonId)}</select>`)}
          ${field("الزوج", `<select name="pairId">${pairOptions(data.pairId)}</select>`)}
          ${field("العنوان", `<input name="title" value="${esc(data.title)}" placeholder="مثال: تحصين شامل" required>`, true)}
          ${field("التفاصيل", `<textarea name="details" rows="3" placeholder="تفاصيل إضافية…">${esc(data.details)}</textarea>`, true)}
          ${field(
            "الميعاد الجاي (اختياري)",
            `<input type="date" name="nextDue" value="${esc(data.nextDue || "")}">`,
            true,
            "للتحصين أو الدواء اللي ليه جرعة تانية"
          )}
        </div>
      </div>
      <div class="modal-foot"><span class="muted"></span><div class="row">
        <button type="button" class="btn" data-close>إلغاء</button>
        <button type="submit" class="btn primary">حفظ</button>
      </div></div>
    </form>`);
  const form = $("#logForm");
  form.addEventListener("submit", (e) => {
    e.preventDefault();
    const fd = new FormData(form);
    const title = String(fd.get("title") || "").trim();
    if (!title) return toast("اكتب عنوان اليومية.", "err");
    const payload = {
      date: String(fd.get("date") || todayISO()),
      type: String(fd.get("type") || "note"),
      pigeonId: String(fd.get("pigeonId") || ""),
      pairId: String(fd.get("pairId") || ""),
      title,
      details: String(fd.get("details") || "").trim(),
      nextDue: String(fd.get("nextDue") || ""),
    };
    if (l) {
      Object.assign(l, payload);
    } else {
      DB.logs.push(Object.assign({ id: uid("l"), createdAt: NOW() }, payload));
    }
    saveDB();
    closeModal();
    render();
    toast(l ? "اتعدلت اليومية." : "اتضافت لليوميات.");
  });
}

/* ───────────────────────── عمليات ───────────────────────── */

async function deletePigeon(p) {
  const kids = DB.pigeons.filter((x) => x.fatherId === p.id || x.motherId === p.id);
  const pairs = DB.pairs.filter((x) => x.maleId === p.id || x.femaleId === p.id);
  const msg = `هتحذف <strong>${esc(pigeonLabel(p))}</strong> نهائيًا.
    ${kids.length ? `<br>فيه ${kids.length} حمامة مربوطة بيها كأب/أم — هيتشال الربط بس.` : ""}
    ${pairs.length ? `<br>وفيه ${pairs.length} زوج هيتمسح.` : ""}
    <br>ملاحظات اليوميات هتفضل موجودة.`;
  const ok = await askConfirm({ title: "حذف حمامة", message: msg, ok: "احذف", danger: true });
  if (!ok) return;

  DB.pigeons = DB.pigeons.filter((x) => x.id !== p.id);
  DB.pigeons.forEach((x) => {
    if (x.fatherId === p.id) x.fatherId = "";
    if (x.motherId === p.id) x.motherId = "";
  });
  DB.pairs = DB.pairs.filter((x) => x.maleId !== p.id && x.femaleId !== p.id);
  DB.logs.forEach((x) => {
    if (x.pigeonId === p.id) x.pigeonId = "";
  });
  if (state.pedigreeId === p.id) state.pedigreeId = DB.pigeons[0] ? DB.pigeons[0].id : null;
  saveDB();
  render();
  toast("اتحذفت الحمامة.");
}

async function deletePair(pr) {
  const ok = await askConfirm({
    title: "حذف زوج",
    message: `هتحذف الزوج <strong>${esc(pr.code || "")} · ${esc(pairLabel(pr))}</strong> وسجل البيض بتاعه. الأفراخ نفسها هتفضل مسجلة.`,
    ok: "احذف",
    danger: true,
  });
  if (!ok) return;
  DB.pairs = DB.pairs.filter((x) => x.id !== pr.id);
  DB.logs.forEach((x) => {
    if (x.pairId === pr.id) x.pairId = "";
  });
  saveDB();
  render();
  toast("اتحذف الزوج.");
}

async function deleteLog(l) {
  const ok = await askConfirm({
    title: "حذف يومية",
    message: `هتحذف: <strong>${esc(l.title || "بدون عنوان")}</strong>؟`,
    ok: "احذف",
    danger: true,
  });
  if (!ok) return;
  DB.logs = DB.logs.filter((x) => x.id !== l.id);
  saveDB();
  render();
  toast("اتحذفت اليومية.");
}

function createChick(pr, egg) {
  const male = pigeonById(pr.maleId);
  const female = pigeonById(pr.femaleId);
  const code = proposeCode();
  const now = NOW();
  const chick = {
    id: uid("p"),
    code,
    name: "",
    strain: (male && male.strain) || (female && female.strain) || "",
    sex: "unknown",
    hatchDate: todayISO(),
    ring: "",
    color: "",
    fatherId: pr.maleId,
    motherId: pr.femaleId,
    status: "alive",
    source: "",
    notes: "",
    photo: "",
    createdAt: now,
    updatedAt: now,
  };
  DB.pigeons.push(chick);
  if (egg) {
    egg.status = "hatched";
    egg.hatchDate = todayISO();
    egg.chickId = chick.id;
  }
  DB.logs.push({
    id: uid("l"),
    date: todayISO(),
    type: "hatch",
    pigeonId: chick.id,
    pairId: pr.id,
    title: `فقس فرخ جديد (${code})`,
    details: `من ${pigeonLabel(male)} × ${pigeonLabel(female)}`,
    createdAt: now,
  });
  saveDB();
  if (window.confetti) confetti({ particleCount: 90, spread: 75, origin: { y: 0.65 } });
  return chick;
}

async function hatchEgg(pairId, eggId) {
  const pr = pairById(pairId);
  if (!pr) return;
  const egg = (pr.eggs || []).find((x) => x.id === eggId);
  if (!egg) return;
  const ok = await askConfirm({
    title: "تسجيل فقس",
    message: `هيتسجل فرخ جديد بتاريخ النهاردة، ويتفتح فورًا عشان تكمّل بياناته.`,
    ok: "سجّل الفقس",
    danger: false,
  });
  if (!ok) return;
  const chick = createChick(pr, egg);
  render();
  openPigeonForm(chick.id);
}

async function addChickManually(pairId) {
  const pr = pairById(pairId);
  if (!pr) return;
  const ok = await askConfirm({
    title: "تسجيل فرخ",
    message: "هيتضاف فرخ جديد للزوج بتاريخ النهاردة. مناسب لو الفقس حصل بره الدفتر.",
    ok: "أضف الفرخ",
    danger: false,
  });
  if (!ok) return;
  const chick = createChick(pr, null);
  render();
  openPigeonForm(chick.id);
}

function endPair(pr, ended) {
  pr.status = ended ? "ended" : "active";
  pr.endDate = ended ? todayISO() : "";
  saveDB();
  render();
  toast(ended ? "اتقفل الزوج." : "اتفتح الزوج تاني.");
}

function handleQuickLog(form) {
  const fd = new FormData(form);
  const title = String(fd.get("title") || "").trim();
  if (!title) return toast("اكتب اللي حصل النهاردة الأول.", "err");
  const log = {
    id: uid("l"),
    date: String(fd.get("date") || todayISO()),
    type: String(fd.get("type") || "note"),
    pigeonId: String(fd.get("pigeonId") || ""),
    pairId: "",
    title,
    details: "",
    createdAt: NOW(),
  };
  DB.logs.push(log);
  if (!saveDB()) return;
  state.logDate = "";
  render();
  toast("اتضافت لليوميات.");
}

function applyFontSize() {
  document.documentElement.dataset.font = DB.settings.fontSize === "large" ? "large" : "";
}

// تخصيص الواجهة من لوحة المالك (الاسم، الألوان، التابات المخفية)
function applyUIControls() {
  const ui = (DB.settings && DB.settings.ui) || {};
  if (ui.title) {
    document.title = ui.title;
    const b = document.querySelector(".brand-text strong");
    if (b) b.textContent = ui.title;
  }
  if (ui.brand) document.documentElement.style.setProperty("--brand", ui.brand);
  if (ui.accent) document.documentElement.style.setProperty("--accent", ui.accent);
  document.documentElement.dataset.palette = (DB.settings && DB.settings.palette) || "";
  const hidden = Array.isArray(ui.hiddenTabs) ? ui.hiddenTabs : [];
  $$(".tab").forEach((b) => {
    b.hidden = hidden.includes(b.dataset.view);
  });
}

function handleSettings(form) {
  const fd = new FormData(form);
  const pad = Number(fd.get("pad")) || 3;
  const incubate = Number(fd.get("incubate")) || 18;
  const wean = Number(fd.get("wean")) || 28;
  const mature = Number(fd.get("mature")) || 180;
  if (pad < 1 || pad > 6) return toast("عدد خانات الترقيم من 1 لـ 6.", "err");
  if (incubate < 1 || incubate > 40) return toast("مدة الحضانة غير منطقية.", "err");
  if (wean < 1 || wean > 120) return toast("مدة الفطام غير منطقية.", "err");
  if (mature < 60 || mature > 730) return toast("سن النضج لازم بين 60 و 730 يوم.", "err");
  DB.settings = {
    farm: String(fd.get("farm") || "").trim() || "مزرعة الحمام",
    owner: String(fd.get("owner") || "").trim(),
    phone: String(fd.get("phone") || "").trim(),
    prefix: String(fd.get("prefix") || "P").trim() || "P",
    pad,
    incubate,
    wean,
    mature,
    updateUrl: String(fd.get("updateUrl") || "").trim(),
    fontSize: String(fd.get("fontSize") || "normal"),
    palette: String(fd.get("palette") || ""),
  };
  applyFontSize();
  saveDB();
  render();
  toast("اتحفظت الإعدادات.");
}

async function renumberPigeons() {
  const ok = await askConfirm({
    title: "إعادة ترقيم تسلسلي",
    message: "هيتم ترقيم كل الحمام من جديد حسب تاريخ التسجيل (P-001، P-002…) بنفس البادئة الحالية. الكود القديم هيتغير.",
    ok: "أعد الترقيم",
    danger: false,
  });
  if (!ok) return;
  const list = DB.pigeons.slice().sort((a, b) => String(a.createdAt || "").localeCompare(String(b.createdAt || "")));
  list.forEach((p, i) => {
    p.code = codeFor(i + 1);
  });
  saveDB();
  render();
  toast("اتعمل الترقيم التسلسلي من جديد.");
}

async function wipeAll() {
  const ok = await askConfirm({
    title: "مسح كل البيانات",
    message:
      "هيتم مسح <strong>كل</strong> الحمام والأزواج واليوميات من المتصفح نهائيًا. الخطوة دي مالهاش رجوع — نزّل نسخة احتياطية الأول لو مش متأكد.",
    ok: "امسح كل حاجة",
    danger: true,
  });
  if (!ok) return;
  localStorage.removeItem(STORAGE_KEY);
  DB = blankDB();
  state.pedigreeId = null;
  state.view = "dash";
  try {
    localStorage.setItem(VIEW_KEY, "dash");
  } catch (err) {
    /* ignore */
  }
  saveDB();
  render();
  toast("اتمسحت كل البيانات.");
}

/* ───────────────────────── التصدير ───────────────────────── */

function exportPigeonsCSV() {
  const rows = [
    [
      "الكود",
      "الاسم",
      "السلالة",
      "الجنس",
      "تاريخ الفقس",
      "العمر",
      "الحلقة",
      "اللون",
      "الأب",
      "الأم",
      "الحالة",
      "طريقة الحصول",
      "الجيل",
      "آخر وزن (جم)",
      "الحالة الصحية",
      "التحصين الجاي",
      "المصدر",
      "ملاحظات",
    ],
  ];
  DB.pigeons.slice().sort(byCode).forEach((p) => {
    const f = pigeonById(p.fatherId);
    const m = pigeonById(p.motherId);
    const w = latestWeight(p);
    const ill = activeIllness(p);
    const vac = nextVaccine(p);
    rows.push([
      p.code,
      p.name,
      p.strain,
      SEX[p.sex] || "",
      p.hatchDate,
      ageText(p.hatchDate),
      p.ring,
      p.color,
      f ? f.code : "",
      m ? m.code : "",
      STATUS[p.status] || "",
      ACQUIRED[p.acquired] || "",
      GENERATIONS[p.generation] || "",
      w ? w.grams : "",
      ill ? `${ill.illness} (${HEALTH_STATUS[ill.status] || ""})` : "",
      vac && vac.nextDue ? `${vac.name} ${vac.nextDue}` : "",
      p.source,
      p.notes,
    ]);
  });
  download(`hamam-pigeons-${todayISO()}.csv`, toCSV(rows));
  toast("اتنزلت قائمة الحمام CSV.");
}

function exportLogsCSV() {
  const rows = [["التاريخ", "النوع", "العنوان", "التفاصيل", "الكود", "الاسم", "الزوج"]];
  DB.logs
    .slice()
    .sort((a, b) => String(b.date || "").localeCompare(String(a.date || "")))
    .forEach((l) => {
      const p = pigeonById(l.pigeonId);
      const pr = pairById(l.pairId);
      rows.push([
        l.date,
        (LOG_TYPES[l.type] || LOG_TYPES.note).label,
        l.title,
        l.details,
        p ? p.code : "",
        p ? p.name : "",
        pr ? pr.code : "",
      ]);
    });
  download(`hamam-log-${todayISO()}.csv`, toCSV(rows));
  toast("اتنزل دفتر اليوميات CSV.");
}

function exportPairsCSV() {
  const rows = [["الكود", "الذكر", "الأنثى", "البداية", "النهاية", "الحالة", "عدد البيض", "باض فقس", "عدد الأفراخ"]];
  DB.pairs.forEach((pr) => {
    const m = pigeonById(pr.maleId);
    const f = pigeonById(pr.femaleId);
    const eggs = pr.eggs || [];
    const chicks = DB.pigeons.filter((x) => x.fatherId === pr.maleId && x.motherId === pr.femaleId);
    rows.push([
      pr.code,
      m ? m.code : "",
      f ? f.code : "",
      pr.startDate,
      pr.endDate,
      pr.status === "ended" ? "منتهي" : "نشط",
      eggs.length,
      eggs.filter((e) => e.status === "hatched").length,
      chicks.length,
    ]);
  });
  download(`hamam-pairs-${todayISO()}.csv`, toCSV(rows));
  toast("اتنزلت الأزواج CSV.");
}

async function exportBackup() {
  const json = JSON.stringify(DB, null, 2);
  const gz = await gzipBytes(new TextEncoder().encode(json));
  if (gz) download(`hamam-backup-${todayISO()}.json.gz`, gz, "application/gzip");
  else download(`hamam-backup-${todayISO()}.json`, json, "application/json");
  try {
    localStorage.setItem(BACKUP_KEY, NOW());
  } catch (err) {
    /* ignore */
  }
  render();
  toast("اتنزلت النسخة الاحتياطية — احتفظ بيها على فلاشة أو سحابة.");
}

function importBackupFile(file) {
  const reader = new FileReader();
  reader.onload = async () => {
    const bytes = new Uint8Array(reader.result || new ArrayBuffer(0));
    let text;
    if (isGzip(bytes)) {
      const un = await gunzipBytes(bytes);
      if (!un) return toast("الملف مضغوط ومش قادر أفك ضغطه.", "err");
      text = new TextDecoder().decode(un);
    } else {
      text = new TextDecoder().decode(bytes);
    }
    let data;
    try {
      data = JSON.parse(text || "{}");
    } catch (err) {
      return toast("الملف مش JSON صحيح.", "err");
    }
    if (!data || !Array.isArray(data.pigeons) || !Array.isArray(data.pairs) || !Array.isArray(data.logs))
      return toast("الملف ده مش نسخة احتياطية من الدفتر.", "err");

    const mode = await askImportMode(data);
    if (!mode) return;
    try {
      localStorage.setItem("pigeon-pre-import", JSON.stringify(DB));
    } catch (err) {
      /* ignore */
    }

    if (mode === "replace") {
      DB = normalizeDB(data);
      state.pedigreeId = DB.pigeons.length ? DB.pigeons[0].id : null;
      saveDB();
      render();
      toast("اتستوردت النسخة الاحتياطية (استبدال).");
      return;
    }

    const merged = mergeDB(DB, data);
    DB = merged.db;
    saveDB();
    render();
    const labels = {
      pigeons: "حمامة",
      pairs: "زوج",
      logs: "يومية",
      flights: "طيران",
      challenges: "تحدي",
      breeders: "مربي",
      stock: "صنف مخزن",
      tasks: "مهمة",
      finance: "عملية",
      customers: "زبون",
      eggs: "بيضة",
    };
    const summary = Object.entries(merged.stats)
      .filter(([, n]) => n)
      .map(([k, n]) => `${n} ${labels[k] || k}`)
      .join(" · ");
    toast(summary ? `اتدمج: ${summary}` : "مفيش حاجة جديدة للدمج.");
  };
  reader.readAsArrayBuffer(file);
}

function askImportMode(data) {
  return new Promise((resolve) => {
    const wrap = $("#modal");
    openModal(
      `<div class="modal-head">
        <div>
          <h3>استيراد نسخة احتياطية</h3>
          <p class="sub">الملف فيه ${data.pigeons.length} حمامة · ${data.pairs.length} زوج · ${data.logs.length} يومية</p>
        </div>
        <button type="button" class="icon-btn" data-close>${icon("x")}</button>
      </div>
      <div class="modal-body stack">
        <p><strong>الدمج</strong> هيضيف الجديد بس من غير ما يمسح أي حاجة عندك (ومفيش تكرار).</p>
        <p><strong>الاستبدال</strong> هيمسح بياناتك الحالية كلها ويحط بيانات الملف بدلها.</p>
      </div>
      <div class="modal-foot">
        <div class="row">
          <button type="button" class="btn" data-close>إلغاء</button>
          <button type="button" class="btn primary" data-mode="merge">${icon("plus")} دمج مع الحالي</button>
          <button type="button" class="btn danger" data-mode="replace">استبدال</button>
        </div>
      </div>`
    );
    let done = false;
    const finish = (v) => {
      if (done) return;
      done = true;
      obs.disconnect();
      resolve(v);
    };
    const obs = new MutationObserver(() => {
      if (wrap.hidden) finish(null);
    });
    obs.observe(wrap, { attributes: true, attributeFilter: ["hidden"] });
    wrap.querySelectorAll("[data-mode]").forEach((b) =>
      b.addEventListener("click", () => {
        finish(b.dataset.mode);
        closeModal();
      })
    );
  });
}

function mergeDB(base, incoming) {
  const out = normalizeDB(JSON.parse(JSON.stringify(base)));
  const inc = normalizeDB(JSON.parse(JSON.stringify(incoming)));
  const stats = {
    pigeons: 0,
    pairs: 0,
    logs: 0,
    flights: 0,
    challenges: 0,
    breeders: 0,
    stock: 0,
    tasks: 0,
    finance: 0,
    customers: 0,
    eggs: 0,
  };

  // الحمام: مطابقة بالكود الأول (وبعدين المعرف) + إعادة ربط الأب والأم
  const pKey = (p) => (p.code ? "c:" + norm(p.code) : "i:" + p.id);
  const known = new Map(out.pigeons.map((p) => [pKey(p), p.id]));
  const remap = new Map();
  inc.pigeons.forEach((p) => remap.set(p.id, known.get(pKey(p)) || p.id));
  inc.pigeons.forEach((p) => {
    const k = pKey(p);
    if (known.has(k)) return;
    const copy = JSON.parse(JSON.stringify(p));
    copy.fatherId = remap.get(copy.fatherId) || copy.fatherId;
    copy.motherId = remap.get(copy.motherId) || copy.motherId;
    out.pigeons.push(copy);
    known.set(k, copy.id);
    stats.pigeons++;
  });

  const addUnique = (target, source, keyFn, transform) => {
    const seen = new Set(target.map(keyFn));
    let n = 0;
    source.forEach((item) => {
      const k = keyFn(item);
      if (seen.has(k)) return;
      const copy = JSON.parse(JSON.stringify(item));
      if (transform) transform(copy);
      target.push(copy);
      seen.add(k);
      n++;
    });
    return n;
  };

  stats.pairs = addUnique(
    out.pairs,
    inc.pairs,
    (p) => (p.code ? "c:" + norm(p.code) : "i:" + p.id),
    (p) => {
      p.maleId = remap.get(p.maleId) || p.maleId;
      p.femaleId = remap.get(p.femaleId) || p.femaleId;
      (p.eggs || []).forEach((eg) => {
        if (eg.chickId) eg.chickId = remap.get(eg.chickId) || eg.chickId;
      });
    }
  );
  stats.logs = addUnique(
    out.logs,
    inc.logs,
    (l) => l.id || norm([l.date, l.title, l.details].join("|")),
    (l) => {
      l.pigeonId = remap.get(l.pigeonId) || l.pigeonId;
    }
  );
  stats.flights = addUnique(out.flights, inc.flights, (f) => f.id || norm([f.date, f.start, f.part].join("|")));
  stats.challenges = addUnique(out.challenges, inc.challenges, (c) => c.id || norm([c.title, c.date].join("|")));
  stats.breeders = addUnique(out.breeders, inc.breeders, (b) => norm([b.name, b.code].join("|")));
  stats.stock = addUnique(out.farm.stock, inc.farm.stock, (s) => norm(s.name || s.title || s.id));
  stats.tasks = addUnique(out.farm.tasks, inc.farm.tasks, (t) => norm(t.title || t.id));
  stats.finance = addUnique(out.finance.tx, inc.finance.tx, (t) => t.id || norm([t.date, t.kind, t.amount, t.note].join("|")));
  stats.customers = addUnique(out.finance.customers, inc.finance.customers, (c) => norm(c.name || c.id));
  stats.eggs = addUnique(out.incubator.eggs, inc.incubator.eggs, (eg) => eg.id || norm([eg.date, eg.pairId].join("|")));

  return { db: out, stats };
}

/* ───────────────────────── الطباعة ───────────────────────── */

function pedigreeLevels(rootId, depth) {
  const levels = [[pigeonById(rootId)]];
  for (let L = 1; L < depth; L++) {
    const prev = levels[L - 1];
    const row = [];
    for (const node of prev) {
      row.push(node && node.fatherId ? pigeonById(node.fatherId) : null);
      row.push(node && node.motherId ? pigeonById(node.motherId) : null);
    }
    levels.push(row);
  }
  return levels;
}

function pedigreeCellHTML(p, level, span, child, role, interactive) {
  const cls = `pg lvl${level} ${p ? p.sex || "unknown" : "empty"}`;
  if (!p) {
    const inner =
      interactive && child
        ? `<button type="button" class="pg-add" data-act="ped-add" data-child="${child.id}" data-role="${role}" title="أضف ${
            role === "father" ? "الأب" : "الأم"
          }">+</button><span class="pg-meta">غير مسجل</span>`
        : `<span class="pg-meta">—</span>`;
    return `<td rowspan="${span}" class="${cls}">${inner}</td>`;
  }
  const meta = [p.strain, p.color, p.hatchDate ? p.hatchDate.slice(0, 4) : ""].filter(Boolean).join(" · ");
  const cups =
    p.titles && p.titles.length
      ? `<span class="pg-titles" title="${esc(p.titles.join(" · "))}">🏆 ${esc(p.titles.join(" · "))}</span>`
      : "";
  const inner = interactive
    ? `<button type="button" class="pg-card" data-act="pigeon-edit" data-id="${p.id}" title="تعديل ${esc(pigeonLabel(p))}">
         <span class="pg-code">${esc(p.code || "")}</span>
         <span class="pg-name">${esc(p.name || "بدون اسم")}</span>
         <span class="pg-meta">${esc(meta || "—")}</span>
         ${cups}
       </button>`
    : `<div class="pg-card">
         <span class="pg-code">${esc(p.code || "")}</span>
         <span class="pg-name">${esc(p.name || "بدون اسم")}</span>
         <span class="pg-meta">${esc(meta || "—")}</span>
         ${cups}
       </div>`;
  return `<td rowspan="${span}" class="${cls}">${inner}</td>`;
}

function pedigreeTableHTML(levels, rows, interactive) {
  const depth = levels.length;
  let body = "";
  for (let r = 0; r < rows; r++) {
    body += "<tr>";
    for (let L = 0; L < depth; L++) {
      const span = rows / Math.pow(2, L);
      if (r % span === 0) {
        const idx = r / span;
        const node = levels[L][idx] || null;
        const parentNode = L > 0 ? levels[L - 1][Math.floor(idx / 2)] || null : null;
        const role = idx % 2 === 0 ? "father" : "mother";
        body += pedigreeCellHTML(node, L, span, parentNode, role, interactive);
      }
    }
    body += "</tr>";
  }
  return `<table class="pg-table"><tbody>${body}</tbody></table>`;
}

/* خريطة النسب الذهنية — شجرة قابلة للف والتكبير */

function mmNode(p, depth, maxDepth) {
  if (!p) {
    if (depth > maxDepth) return "";
    return `<li class="mm-li"><span class="mm-node empty lvl${Math.min(depth, 5)}">غير مسجل</span></li>`;
  }
  const father = pigeonById(p.fatherId);
  const mother = pigeonById(p.motherId);
  const showParents = depth < maxDepth && (father || mother);
  const meta = [SEX[p.sex], p.color, p.hatchDate ? p.hatchDate.slice(0, 4) : ""].filter(Boolean).join(" · ");
  return `<li class="mm-li">
    <details ${depth < 2 ? "open" : ""}>
      <summary class="mm-node lvl${Math.min(depth, 5)} ${p.sex || "unknown"}">
        <button type="button" class="code-chip" data-act="pigeon-pedigree" data-id="${p.id}">${esc(p.code)}</button>
        <span class="mm-name">${esc(p.name || "بدون اسم")}</span>
        ${meta ? `<span class="mm-meta">${esc(meta)}</span>` : ""}
        ${p.titles && p.titles.length ? `<span class="mm-cup" title="${esc(p.titles.join(" · "))}">🏆</span>` : ""}
      </summary>
      ${showParents ? `<ul class="mm-children">${mmNode(father, depth + 1, maxDepth)}${mmNode(mother, depth + 1, maxDepth)}</ul>` : ""}
    </details>
  </li>`;
}

function pedigreeMindmapHTML(root, maxDepth) {
  return `<div class="mm-tools">
      <button type="button" class="btn small ghost" data-act="mm-expand" data-open="1">افتح الكل</button>
      <button type="button" class="btn small ghost" data-act="mm-expand" data-open="0">اقفل الكل</button>
      <span class="muted small-text">اضغط على أي بطاقة عشان تفتح/تقفل فرعها · الكود بيفتح الحمامة في الشجرة</span>
    </div>
    <div class="mm-tree"><ul class="mm-children root">${mmNode(root, 0, maxDepth)}</ul></div>`;
}

function printPedigree() {
  const root = pigeonById(state.pedigreeId);
  if (!root) return;
  const levels = pedigreeLevels(root.id, state.pedigreeDepth);
  const rows = Math.pow(2, state.pedigreeDepth - 1);
  const meta = [
    SEX[root.sex],
    root.strain,
    root.color,
    root.ring ? "حلقة " + root.ring : "",
    root.hatchDate ? "فقس " + fmtDate(root.hatchDate) : "",
    root.acquired ? ACQUIRED[root.acquired] : "",
    root.generation ? GENERATIONS[root.generation] : "",
    root.source || "",
    "معامل القرابة " + Math.round(inbreedingOf(root.id) * 1000) / 10 + "%",
  ]
    .filter(Boolean)
    .join(" · ");

  $("#printSheet").innerHTML = `
    <div class="print-page royal">
      <div class="royal-frame">
        <header class="royal-head">
          <div class="royal-side">${esc(DB.settings.farm || "دفتر الحمام")}</div>
          <div class="royal-center">
            <span class="royal-kicker">دفتر الحمام</span>
            <h1 class="royal-title">شهادة نسب</h1>
            <span class="royal-sub">Pigeon Pedigree Certificate</span>
          </div>
          <div class="royal-side royal-date">${fmtDate(todayISO())}</div>
        </header>
        <div class="royal-name">${esc(pigeonLabel(root))}</div>
        ${
          root.titles && root.titles.length
            ? `<div class="royal-titles">${root.titles.map((t) => `🏆 ${esc(t)}`).join(" · ")}</div>`
            : ""
        }
        <div class="royal-meta">${esc(meta || "—")}</div>
        ${pedigreeTableHTML(levels, rows, false)}
        <footer class="royal-foot">
          <span>${esc(DB.settings.owner ? "المالك: " + DB.settings.owner : "")}</span>
          <div class="royal-seal">دفتر<br>الحمام</div>
          <div class="royal-id">${makePigeonMatrixSVG(root)}<span>${esc(root.code || "")}</span></div>
          <span>${esc(DB.settings.farm || "")}</span>
        </footer>
        <div class="print-gen">الأجيال: ${["الأول", "الثاني", "الثالث", "الرابع", "الخامس"]
          .slice(0, state.pedigreeDepth)
          .join(" ← ")} (من اليمين لليسار)</div>
      </div>
    </div>`;
  const sizeStyle = document.createElement("style");
  sizeStyle.textContent = "@page { size: A4 portrait; margin: 10mm; }";
  document.head.appendChild(sizeStyle);
  window.print();
  setTimeout(() => sizeStyle.remove(), 1500);
}

function printPigeonList() {
  const rows = DB.pigeons
    .slice()
    .sort(byCode)
    .map(
      (p) =>
        `<tr><td>${esc(p.code)}</td><td>${esc(p.name)}</td><td>${esc(p.strain)}</td><td>${SEX[p.sex] || ""}</td><td>${
          p.hatchDate || ""
        }</td><td>${esc(p.ring)}</td><td>${esc(p.color)}</td><td>${STATUS[p.status] || ""}</td></tr>`
    )
    .join("");
  $("#printSheet").innerHTML = `
    <div class="print-page">
      <header class="print-head">
        <div><strong>${esc(DB.settings.farm || "دفتر الحمام")}</strong><span>قائمة الحمام</span></div>
        <div class="print-date">${fmtDate(todayISO())} · ${DB.pigeons.length} حمامة</div>
      </header>
      <table class="print-table">
        <thead><tr><th>الكود</th><th>الاسم</th><th>السلالة</th><th>الجنس</th><th>الفقس</th><th>الحلقة</th><th>اللون</th><th>الحالة</th></tr></thead>
        <tbody>${rows || '<tr><td colspan="8">لا يوجد بيانات</td></tr>'}</tbody>
      </table>
    </div>`;
  window.print();
}

function printVaccineYear() {
  const rows = [];
  DB.pigeons.forEach((p) => (p.vaccines || []).forEach((v) => rows.push({ p, v })));
  rows.sort((a, b) => String(a.v.nextDue || a.v.date || "").localeCompare(String(b.v.nextDue || b.v.date || "")));
  $("#printSheet").innerHTML = `<div class="print-page">
    <header class="print-head">
      <div><strong>${esc(DB.settings.farm || "دفتر الحمام")}</strong><span>جدول التحصينات السنوي</span></div>
      <div class="print-date">${fmtDate(todayISO())}</div>
    </header>
    <table class="print-table">
      <thead><tr><th>الحمامة</th><th>التحصين</th><th>التاريخ</th><th>الجرعة الجاية</th><th>الحالة</th></tr></thead>
      <tbody>${
        rows
          .map(({ p, v }) => {
            const left = v.nextDue ? diffDays(todayISO(), v.nextDue) : null;
            const status =
              left == null ? "—" : left < 0 ? `متأخر ${-left} يوم` : left === 0 ? "النهاردة" : `باقي ${left} يوم`;
            return `<tr><td>${esc(p.code)} ${esc(p.name || "")}</td><td>${esc(v.name)}</td><td>${
              v.date ? fmtDate(v.date) : "—"
            }</td><td>${v.nextDue ? fmtDate(v.nextDue) : "—"}</td><td>${status}</td></tr>`;
          })
          .join("") || '<tr><td colspan="5">مفيش تحصينات مسجلة</td></tr>'
      }</tbody>
    </table>
  </div>`;
  window.print();
}

function printNestCards() {
  const pairs = DB.pairs.filter((pr) => pr.status !== "ended");
  const cards = pairs
    .map((pr, i) => {
      const male = pigeonById(pr.maleId);
      const female = pigeonById(pr.femaleId);
      const eggs = (pr.eggs || []).slice().sort((a, b) => String(a.date).localeCompare(String(b.date)));
      const chicks = DB.pigeons.filter((p) => p.fatherId === pr.maleId && p.motherId === pr.femaleId);
      return `<div class="nest-card">
        <div class="nest-head"><strong>عين ${i + 1}</strong><span>${esc(pr.code || "")}</span></div>
        <div class="nest-pair">${male ? esc(male.code) : "؟"} × ${female ? esc(female.code) : "؟"}</div>
        <div class="nest-eggs">${
          eggs.length
            ? eggs
                .map(
                  (e) =>
                    `${fmtShort(e.date)} ← ${fmtShort(eggDue(e))} ${e.status === "hatched" ? "✓" : e.status === "failed" ? "✕" : "…"}`
                )
                .join("<br>")
            : "مفيش بيض"
        }</div>
        <div class="nest-foot">أفراخ: ${chicks.length}${pr.notes ? " · " + esc(pr.notes) : ""}</div>
      </div>`;
    })
    .join("");

  $("#printSheet").innerHTML = `<div class="print-page">
    <header class="print-head">
      <div><strong>${esc(DB.settings.farm || "دفتر الحمام")}</strong><span>كروت العيون</span></div>
      <div class="print-date">${fmtDate(todayISO())} · ${pairs.length} عين</div>
    </header>
    <div class="nest-grid">${cards || "<p>مفيش أزواج نشطة</p>"}</div>
  </div>`;
  window.print();
}

function exportPigeonsExcel() {
  const rows = [["الكود", "الاسم", "السلالة", "الجنس", "الفقس", "الحلقة", "اللون", "الأب", "الأم", "الحالة", "المصدر"]];
  DB.pigeons
    .slice()
    .sort(byCode)
    .forEach((p) => {
      const f = pigeonById(p.fatherId);
      const m = pigeonById(p.motherId);
      rows.push([
        p.code,
        p.name,
        p.strain,
        SEX[p.sex] || "",
        p.hatchDate,
        p.ring,
        p.color,
        f ? f.code : "",
        m ? m.code : "",
        STATUS[p.status] || "",
        p.source,
      ]);
    });
  const cell = (v) => `<Cell><Data ss:Type="String">${esc(String(v ?? ""))}</Data></Cell>`;
  const xml = `<?xml version="1.0"?>
<?mso-application progid="Excel.Sheet"?>
<Workbook xmlns="urn:schemas-microsoft-com:office:spreadsheet" xmlns:ss="urn:schemas-microsoft-com:office:spreadsheet">
 <Worksheet ss:Name="Pigeons"><Table>${rows.map((r) => `<Row>${r.map(cell).join("")}</Row>`).join("")}</Table></Worksheet>
</Workbook>`;
  download(`hamam-pigeons-${todayISO()}.xml`, xml, "application/vnd.ms-excel");
  toast("اتنزل ملف Excel XML.");
}

function printLostPoster(p) {  const s = DB.settings;
  const father = pigeonById(p.fatherId);
  const mother = pigeonById(p.motherId);
  $("#printSheet").innerHTML = `
    <div class="print-page lost-poster">
      <div class="lost-head">
        <strong>${esc(s.farm || "دفتر الحمام")}</strong>
        <span>${fmtDate(todayISO())}</span>
      </div>
      <h1 class="lost-title">🕊️ حمامة تايهة</h1>
      <p class="lost-sub">لو شفتها أو لقيتها، من فضلك كلّمنا فورًا 🙏</p>
      ${
        p.photo
          ? `<img class="lost-photo" src="${esc(p.photo)}" alt="${esc(p.name || p.code)}">`
          : '<div class="lost-photo empty">🕊️</div>'
      }
      <div class="lost-facts">
        <div><span>الكود</span><b>${esc(p.code)}</b></div>
        <div><span>الاسم</span><b>${esc(p.name || "—")}</b></div>
        <div><span>السلالة</span><b>${esc(p.strain || "—")}</b></div>
        <div><span>اللون</span><b>${esc(p.color || "—")}</b></div>
        <div><span>رقم الحلقة</span><b>${esc(p.ring || "—")}</b></div>
        <div><span>تاريخ الفقس</span><b>${esc(p.hatchDate ? fmtDate(p.hatchDate) : "—")}</b></div>
        ${
          father || mother
            ? `<div><span>الأب / الأم</span><b>${esc((father && father.code) || "—")} / ${esc((mother && mother.code) || "—")}</b></div>`
            : ""
        }
      </div>
      <div class="lost-contact">
        <strong>للتواصل</strong>
        <span>${esc(s.owner || "")}</span>
        ${s.phone ? `<span class="lost-phone" dir="ltr">${esc(s.phone)}</span>` : ""}
      </div>
      <div class="lost-foot">شكرًا لمساعدتك في رجوعها لبيتها 🕊️</div>
    </div>`;
  const sizeStyle = document.createElement("style");
  sizeStyle.textContent = "@page { size: A4 portrait; margin: 12mm; }";
  document.head.appendChild(sizeStyle);
  window.print();
  setTimeout(() => sizeStyle.remove(), 1500);
}

/* ───────────────────────── العرض: الرئيسية ───────────────────────── */

function heroPigeonSVG() {
  return `<svg viewBox="0 0 220 170" role="img" aria-label="حمامة">
    <defs>
      <linearGradient id="hp-body" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0" stop-color="#7fb4a6"/><stop offset=".6" stop-color="#3d8d76"/><stop offset="1" stop-color="#1d5c4b"/>
      </linearGradient>
      <linearGradient id="hp-wing" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stop-color="#d7ece3"/><stop offset="1" stop-color="#5aa38c"/>
      </linearGradient>
      <linearGradient id="hp-gold" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0" stop-color="#f6dfa8"/><stop offset="1" stop-color="#c08a2e"/>
      </linearGradient>
      <radialGradient id="hp-halo" cx="50%" cy="50%" r="50%">
        <stop offset="0" stop-color="#4fb39a" stop-opacity=".22"/><stop offset="1" stop-color="#4fb39a" stop-opacity="0"/>
      </radialGradient>
    </defs>
    <circle cx="110" cy="85" r="80" fill="url(#hp-halo)"/>
    <circle cx="110" cy="85" r="70" fill="none" stroke="#1f6f5c" stroke-opacity=".18" stroke-dasharray="2 6"/>
    <path d="M78 104 L38 120 L48 100 Z" fill="#1d5c4b"/>
    <path d="M78 108 L34 130 L46 106 Z" fill="#2f7d67"/>
    <path d="M72 98 C 62 74, 82 52, 108 50 C 134 48, 152 64, 150 84 C 148 104, 126 116, 102 114 C 86 113, 76 110, 72 98 Z" fill="url(#hp-body)"/>
    <path d="M132 62 C 132 48, 142 40, 154 40 C 166 40, 174 48, 172 58 C 170 68, 160 74, 150 74 C 140 74, 132 71, 132 62 Z" fill="url(#hp-body)"/>
    <circle cx="158" cy="52" r="4.2" fill="#16211d"/><circle cx="159.3" cy="50.6" r="1.4" fill="#fff"/>
    <path d="M172 52 l10 3.4 -10 3.4 z" fill="url(#hp-gold)"/>
    <path d="M182 55 q14 -10 26 -4" fill="none" stroke="#3f9660" stroke-width="2.4" stroke-linecap="round"/>
    <ellipse cx="200" cy="49" rx="5" ry="3.2" fill="#3f9660" transform="rotate(-18 200 49)"/>
    <ellipse cx="208" cy="51" rx="4.4" ry="2.8" fill="#4fae72" transform="rotate(12 208 51)"/>
    <path d="M92 66 C 112 58, 136 64, 142 78 C 134 92, 112 100, 96 92 C 84 86, 84 72, 92 66 Z" fill="url(#hp-wing)"/>
    <path d="M98 74 q12 2 20 10 M96 82 q12 2 18 8" stroke="#1d5c4b" stroke-width="1.4" fill="none" opacity=".45"/>
    <path d="M80 88 C 82 70, 94 58, 108 56 C 96 64, 88 76, 86 94 C 84 100, 80 96, 80 88 Z" fill="#fff" opacity=".22"/>
    <path d="M106 114 v12 M120 114 v12" stroke="#c08a2e" stroke-width="2.6" stroke-linecap="round"/>
    <path d="M100 126 h12 M114 126 h12" stroke="#c08a2e" stroke-width="2.2" stroke-linecap="round"/>
    <g fill="#c08a2e" opacity=".55">
      <path d="M40 48 l3 7 7 3 -7 3 -3 7 -3 -7 -7 -3 7 -3 z"/>
      <path d="M180 110 l2.4 5.6 5.6 2.4 -5.6 2.4 -2.4 5.6 -2.4 -5.6 -5.6 -2.4 5.6 -2.4 z" opacity=".7"/>
    </g>
  </svg>`;
}

function makePigeonMatrixSVG(p) {
  const seedStr = `${p.code || ""}|${p.ring || ""}|${p.hatchDate || ""}`;
  let h = 2166136261;
  for (let i = 0; i < seedStr.length; i++) {
    h ^= seedStr.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  const size = 9;
  let cells = "";
  for (let r = 0; r < size; r++) {
    for (let c = 0; c < size; c++) {
      const isCorner = (r < 3 && c < 3) || (r < 3 && c > size - 4) || (r > size - 4 && c < 3);
      h = (Math.imul(h ^ (r * 31 + c), 1664525) + 1013904223) >>> 0;
      if (isCorner || (h & 1) === 1) {
        cells += `<rect x="${c * 6}" y="${r * 6}" width="5" height="5" rx="1" fill="currentColor"/>`;
      }
    }
  }
  return `<svg viewBox="0 0 ${size * 6} ${size * 6}" width="46" height="46" aria-label="بصمة تعريف ${esc(p.code || "")}">${cells}</svg>`;
}

function heroBanner() {  return `<section class="hero-card">
    <div class="hero-text">
      <span class="hero-kicker">${icon("bird")} دفتر الحمام</span>
      <h2>أهلاً${DB.settings.owner ? "، " + esc(DB.settings.owner) : ""} 👋</h2>
      <p class="hero-sub">${esc(DB.settings.farm || "")} · ${fmtDay(todayISO())}</p>
      <div class="hero-chips">
        <button type="button" class="hero-chip" data-act="tab" data-view="pigeons">${DB.pigeons.length} حمامة</button>
        <button type="button" class="hero-chip" data-act="tab" data-view="pairs">${DB.pairs.length} زوج</button>
        <button type="button" class="hero-chip" data-act="tab" data-view="logs">${DB.logs.length} يومية</button>
      </div>
    </div>
    <div class="hero-art">${heroPigeonSVG()}</div>
  </section>`;
}

/* ───────── جملة افتتاحية وخريطة أقسام (فكرة من Andra Markets) ───────── */

function statementHTML() {
  const words = ["كل", "حاجة", "في", "الغية،", "على", "السجل."];
  return `<div class="statement-band"><p class="statement-line">${words
    .map((w, i) => `<span class="w" style="animation-delay:${(i * 0.08).toFixed(2)}s">${w}</span>`)
    .join(" ")}</p></div>`;
}

function tickerHTML() {
  const k = loftKPIs();
  const waitEggs =
    waitingEggs().length + (((DB.incubator && DB.incubator.eggs) || []).filter((e) => e.status === "waiting").length);
  const feedKg = ((DB.farm && DB.farm.stock) || [])
    .filter((s) => s.kind === "feed")
    .reduce((sum, s) => sum + (Number(s.qty) || 0), 0);
  const items = [
    `${DB.pigeons.length} حمامة`,
    `${DB.pairs.filter((p) => p.status !== "ended").length} زوج نشط`,
    `${waitEggs} بيضة في الحضانة`,
    `${k.chicks30} فرخ الشهر`,
    `${k.hatchRate == null ? "—" : k.hatchRate + "%"} نسبة الفقس`,
    `${dueReminders().length} مستحق النهاردة`,
    `${feedKg.toFixed(1)} كجم كلفة`,
  ];
  const line = items.map((t) => `<span class="tick">${esc(t)}</span><span class="tick-dot">•</span>`).join("");
  return `<div class="ticker" aria-hidden="true"><div class="ticker-track">${line}${line}</div></div>`;
}

function loftMapOverviewHTML() {  const nodes = [
    { view: "pigeons", label: "الحمام", x: 118, y: 62, r: 28 },
    { view: "pairs", label: "الأزواج", x: 468, y: 58, r: 26 },
    { view: "farm", label: "المزرعة", x: 522, y: 168, r: 28 },
    { view: "logs", label: "اليوميات", x: 402, y: 232, r: 26 },
    { view: "chat", label: "المجتمع", x: 176, y: 228, r: 26 },
    { view: "data", label: "البيانات", x: 72, y: 168, r: 26 },
  ];
  const cx = 300;
  const cy = 142;
  return `<section class="card" style="margin-bottom:16px">
    <div class="card-head"><h3>🗺️ خريطة الدفتر</h3><span class="muted small-text">كل حاجة على خريطة واحدة</span></div>
    <div class="card-body">
      <svg class="loft-overview" viewBox="0 0 600 290" role="img" aria-label="خريطة أقسام الدفتر">
        <defs>
          <radialGradient id="mapGlow" cx="50%" cy="50%" r="50%">
            <stop offset="0" stop-color="#22d3a6" stop-opacity=".35" />
            <stop offset="1" stop-color="#22d3a6" stop-opacity="0" />
          </radialGradient>
        </defs>
        <circle cx="${cx}" cy="${cy}" r="128" fill="url(#mapGlow)" />
        ${nodes
          .map(
            (n) =>
              `<line x1="${cx}" y1="${cy}" x2="${n.x}" y2="${n.y}" stroke="currentColor" stroke-opacity=".18" stroke-dasharray="3 5" />`
          )
          .join("")}
        <g class="map-node center" data-act="tab" data-view="dash">
          <circle cx="${cx}" cy="${cy}" r="44" />
          <text x="${cx}" y="${cy + 5}" text-anchor="middle">الغية</text>
        </g>
        ${nodes
          .map(
            (n) => `<g class="map-node" data-act="tab" data-view="${n.view}">
              <circle cx="${n.x}" cy="${n.y}" r="${n.r}" />
              <text x="${n.x}" y="${n.y + 4}" text-anchor="middle">${n.label}</text>
            </g>`
          )
          .join("")}
      </svg>
    </div>
  </section>`;
}

/* ───────── بطاقة عرض قابلة للمشاركة ───────── */

function openShareCard(id) {
  const p = pigeonById(id);
  if (!p) return;
  const father = pigeonById(p.fatherId);
  const mother = pigeonById(p.motherId);
  const qr = qrSVG("PGN:" + (p.code || ""), 120);
  const qrImg = qr
    ? `<img class="sc-qr" src="data:image/svg+xml;charset=utf-8,${encodeURIComponent(qr)}" alt="QR">`
    : "";
  const photo = p.photo
    ? `<img class="sc-photo" src="${esc(p.photo)}" alt="">`
    : `<div class="sc-photo empty"><img class="sc-pigeon" src="data:image/svg+xml;charset=utf-8,${encodeURIComponent(
        heroPigeonSVG()
      )}" alt=""></div>`;
  const facts = [
    ["السلالة", p.strain || "—"],
    ["الجنس", SEX[p.sex] || "—"],
    ["العمر", ageText(p.hatchDate)],
    ["الحلقة", p.ring || "—"],
    ["اللون", p.color || "—"],
    ["الفقس", p.hatchDate ? fmtDate(p.hatchDate) : "—"],
  ];

  openModal(
    `<div class="modal-head">
      <div><h3>بطاقة عرض</h3><p class="sub">جاهزة للإرسال على واتساب أو فيسبوك</p></div>
      <button type="button" class="icon-btn" data-close>${icon("x")}</button>
    </div>
    <div class="modal-body">
      <div class="share-card-wrap">
        <div class="share-card" id="shareCardEl">
          <div class="sc-head"><strong>${esc(DB.settings.farm || "دفتر الحمام")}</strong><span>بطاقة حمامة</span></div>
          <div class="sc-top">
            ${photo}
            <div class="sc-id">
              <div class="sc-code">${esc(p.code || "")}</div>
              <div class="sc-name">${esc(p.name || "بدون اسم")}</div>
              <div class="sc-badges">${sexBadge(p.sex)}${statusBadge(p.status)}</div>
            </div>
          </div>
          <div class="sc-facts">${facts.map(([k, v]) => `<div><span>${k}</span><b>${esc(v)}</b></div>`).join("")}</div>
          <div class="sc-parents">
            <div><span>الأب</span><b>${father ? esc(pigeonLabel(father)) : "—"}</b></div>
            <div><span>الأم</span><b>${mother ? esc(pigeonLabel(mother)) : "—"}</b></div>
          </div>
          <div class="sc-foot">
            <div><strong>${esc(DB.settings.farm || "")}</strong><span>${esc(DB.settings.owner || "")}${
              DB.settings.phone ? " · " + esc(DB.settings.phone) : ""
            }</span></div>
            ${qrImg}
          </div>
        </div>
      </div>
    </div>
    <div class="modal-foot"><span class="muted">الصورة بتطلع بدقة عالية</span>
      <div class="row">
        <button type="button" class="btn" data-act="card-save">${icon("download")} حفظ صورة</button>
        <button type="button" class="btn primary" data-act="card-share">${icon("upload")} مشاركة</button>
      </div>
    </div>`,
    true
  );
}

async function captureCard() {
  const el = document.getElementById("shareCardEl");
  if (!el) return null;
  if (!window.html2canvas) {
    toast("مكتبة تحويل البطاقة مش محمّلة.", "err");
    return null;
  }
  try {
    return await html2canvas(el, { scale: 2, backgroundColor: "#f4f2ec", useCORS: true, logging: false });
  } catch (err) {
    console.error(err);
    toast("تعذر تحويل البطاقة لصورة.", "err");
    return null;
  }
}

async function saveCardImage() {
  const canvas = await captureCard();
  if (!canvas) return;
  const dataUrl = canvas.toDataURL("image/png");
  if (window.AndroidSaver && window.AndroidSaver.saveBase64) {
    window.AndroidSaver.saveBase64(`hamam-card-${todayISO()}.png`, dataUrl.split(",")[1]);
    return;
  }
  const a = document.createElement("a");
  a.href = dataUrl;
  a.download = `hamam-card-${todayISO()}.png`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  toast("اتنزلت صورة البطاقة.");
}

async function shareCardImage() {
  const canvas = await captureCard();
  if (!canvas) return;
  const blob = await new Promise((res) => canvas.toBlob(res, "image/png"));
  if (!blob) return;
  const file = new File([blob], `hamam-card-${todayISO()}.png`, { type: "image/png" });
  if (navigator.canShare && navigator.canShare({ files: [file] })) {
    try {
      await navigator.share({ files: [file], title: "بطاقة حمامة" });
    } catch (err) {
      /* اتلغت */
    }
    return;
  }
  if (window.AndroidSaver && window.AndroidSaver.saveBase64) {
    const reader = new FileReader();
    reader.onload = () => window.AndroidSaver.saveBase64(file.name, String(reader.result).split(",")[1]);
    reader.readAsDataURL(blob);
    return;
  }
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = file.name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 3000);
  toast("المشاركة مش متاحة هنا — نزّل الصورة وابعتها.");
}

const statCard = (label, value, ico, view, tone = "") =>
  `<button type="button" class="stat" data-act="tab" data-view="${view}">
     <span class="stat-ico ${tone}">${icon(ico)}</span>
     <span class="stat-num" ${typeof value === "number" ? `data-value="${value}"` : ""}>${value}</span>
     <span class="stat-label">${label}</span>
   </button>`;

function waitingEggs() {
  const out = [];
  DB.pairs
    .filter((pr) => pr.status !== "ended")
    .forEach((pr) => {
      (pr.eggs || []).forEach((eg) => {
        if (eg.status === "waiting") {
          const due = eggDue(eg);
          out.push({ pr, eg, due, left: diffDays(todayISO(), due) });
        }
      });
    });
  return out.sort((a, b) => a.due.localeCompare(b.due));
}

const monthName = (month) => `${MONTHS[Math.max(0, Math.min(11, Number(month.slice(5, 7)) - 1))]} ${month.slice(0, 4)}`;

function monthStats(month = todayISO().slice(0, 7)) {
  const inMonth = (iso) => String(iso || "").slice(0, 7) === month;
  let eggs = 0;
  let hatched = 0;
  let failed = 0;
  let waiting = 0;
  const perPair = [];
  DB.pairs.forEach((pr) => {
    const list = (pr.eggs || []).filter((e) => inMonth(e.date));
    if (!list.length) return;
    const h = list.filter((e) => e.status === "hatched").length;
    const fa = list.filter((e) => e.status === "failed").length;
    const w = list.filter((e) => e.status === "waiting").length;
    eggs += list.length;
    hatched += h;
    failed += fa;
    waiting += w;
    perPair.push({ pr, eggs: list.length, hatched: h, failed: fa, waiting: w });
  });
  const chicks = DB.pigeons.filter((p) => inMonth(p.hatchDate));
  const logCounts = {};
  DB.logs.filter((l) => inMonth(l.date)).forEach((l) => {
    logCounts[l.type] = (logCounts[l.type] || 0) + 1;
  });
  return { month, eggs, hatched, failed, waiting, perPair, chicks, logCounts };
}

function dueReminders() {
  const out = [];
  DB.logs.forEach((l) => {
    if (!l.nextDue) return;
    const left = diffDays(todayISO(), l.nextDue);
    if (left <= 30) out.push({ kind: "med", l, left, date: l.nextDue });
  });
  const weanDays = Number(DB.settings.wean) || 28;
  DB.pigeons.forEach((p) => {
    if (!p.hatchDate || !isActive(p)) return;
    const age = diffDays(p.hatchDate, todayISO());
    if (age >= 7 && age <= 9) out.push({ kind: "band", p, left: 9 - age, date: addDays(p.hatchDate, 7) });
    const weanDate = addDays(p.hatchDate, weanDays);
    const left = diffDays(todayISO(), weanDate);
    if (left >= 0 && left <= 14) out.push({ kind: "wean", p, left, date: weanDate });
  });
  DB.pigeons.forEach((p) => {
    (p.vaccines || []).forEach((v) => {
      if (!v.nextDue) return;
      const left = diffDays(todayISO(), v.nextDue);
      if (left <= 30) out.push({ kind: "vaccine", p, v, left, date: v.nextDue });
    });
  });
  (DB.farm && DB.farm.tasks ? DB.farm.tasks : []).forEach((t) => {
    const due = taskDue(t);
    if (due.left <= 0) out.push({ kind: "task", t, left: due.left, date: due.next });
  });
  ((DB.incubator && DB.incubator.eggs) || []).forEach((eg) => {
    if (eg.status !== "waiting") return;
    const due = incEggDue(eg);
    const left = diffDays(todayISO(), due);
    if (left <= 3) out.push({ kind: "inc", eg, left, date: due });
  });
  DB.pairs.forEach((pr) => {
    if (pr.status === "ended") return;
    const last = (pr.eggs || [])
      .map((e) => e.date)
      .filter(Boolean)
      .sort()
      .pop();
    if (!last) return;
    const days = diffDays(last, todayISO());
    if (days >= 60) out.push({ kind: "stalePair", pr, left: 60 - days, date: last, days });
    if ((pr.eggs || []).some((e) => e.status === "waiting")) return;
    const nextLay = addDays(last, 45);
    const left = diffDays(todayISO(), nextLay);
    if (left >= 0 && left <= 7) out.push({ kind: "nextLay", pr, left, date: nextLay });
  });
  stockAlerts().forEach((x) => {
    const left = x.expired ? -1 : x.it.expiry ? diffDays(todayISO(), x.it.expiry) : 0;
    out.push({ kind: "stock", it: x.it, left, date: x.it.expiry || todayISO(), low: x.low, expired: x.expired, soon: x.soon });
  });
  return out.sort((a, b) => a.date.localeCompare(b.date));
}

function printMonthlyReport(month = todayISO().slice(0, 7)) {
  const s = monthStats(month);
  const rate = s.hatched + s.failed ? Math.round((s.hatched / (s.hatched + s.failed)) * 100) : null;
  const pairRows = s.perPair.length
    ? s.perPair
        .map(
          (x) => `<tr>
            <td>${esc(x.pr.code || "")}</td>
            <td>${esc(pairLabel(x.pr))}</td>
            <td>${x.eggs}</td>
            <td>${x.hatched}</td>
            <td>${x.failed}</td>
            <td>${x.waiting}</td>
            <td>${x.hatched + x.failed ? Math.round((x.hatched / (x.hatched + x.failed)) * 100) + "%" : "—"}</td>
          </tr>`
        )
        .join("")
    : '<tr><td colspan="7">مفيش بيض مسجل في الشهر ده.</td></tr>';
  const logRows = Object.entries(s.logCounts).length
    ? Object.entries(s.logCounts)
        .sort((a, b) => b[1] - a[1])
        .map(([type, n]) => `<span class="print-chip">${esc((LOG_TYPES[type] || LOG_TYPES.note).label)}: ${n}</span>`)
        .join(" ")
    : "—";

  $("#printSheet").innerHTML = `
    <div class="print-page">
      <header class="print-head">
        <div><strong>${esc(DB.settings.farm || "دفتر الحمام")}</strong><span>تقرير الإنتاجية الشهري</span></div>
        <div class="print-date">${monthName(month)} · طُبع ${fmtDate(todayISO())}</div>
      </header>
      <div class="print-title">تقرير ${monthName(month)}</div>
      <div class="print-sub">إجمالي ${DB.pigeons.length} حمامة · ${DB.pairs.length} زوج مسجل</div>

      <table class="print-table" style="margin-bottom:12px">
        <thead><tr><th>بيض الشهر</th><th>فقس</th><th>تالف</th><th>منتظر</th><th>نسبة الفقس</th><th>أفراخ جديدة</th></tr></thead>
        <tbody><tr>
          <td>${s.eggs}</td><td>${s.hatched}</td><td>${s.failed}</td><td>${s.waiting}</td>
          <td>${rate != null ? rate + "%" : "—"}</td><td>${s.chicks.length}</td>
        </tr></tbody>
      </table>

      <table class="print-table" style="margin-bottom:12px">
        <thead><tr><th>الزوج</th><th>الذكر × الأنثى</th><th>بيض</th><th>فقس</th><th>تالف</th><th>منتظر</th><th>نسبة الفقس</th></tr></thead>
        <tbody>${pairRows}</tbody>
      </table>

      <div class="print-sub" style="margin-bottom:8px">
        <strong>الأفراخ الجديدة:</strong>
        ${s.chicks.length ? s.chicks.map((c) => `${esc(c.code)} (${esc(c.name || "بدون اسم")})`).join(" · ") : "—"}
      </div>
      <div class="print-sub"><strong>حركة اليوميات:</strong> ${logRows}</div>
      <footer class="print-foot"><span>${esc(DB.settings.owner ? "المالك: " + DB.settings.owner : "")}</span><span>${esc(DB.settings.farm || "")}</span></footer>
    </div>`;
  window.print();
}

function viewDash() {
  const P = DB.pigeons;
  const active = P.filter(isActive);
  const males = active.filter((p) => p.sex === "male").length;
  const females = active.filter((p) => p.sex === "female").length;
  const activePairs = DB.pairs.filter((pr) => pr.status !== "ended");
  const chicks = active.filter((p) => {
    if (!p.hatchDate) return false;
    const d = diffDays(p.hatchDate, todayISO());
    return d >= 0 && d <= 60;
  }).length;
  const waits = waitingEggs();
  const rems = dueReminders();
  const ms = monthStats();
  const kpis = loftKPIs();

  // جدول التفقيس الأسبوعي: تجميع كل البيض المنتظر حسب أسبوع الفقس
  const eggWeeks = (() => {
    const dues = waits.map((w) => w.due);
    ((DB.incubator && DB.incubator.eggs) || []).forEach((eg) => {
      if (eg.status === "waiting") dues.push(incEggDue(eg));
    });
    const groups = new Map();
    dues.forEach((due) => {
      const d = parseISO(due);
      const start = addDays(due, -((d.getDay() + 1) % 7));
      const g = groups.get(start) || { start, count: 0, min: due, max: due };
      g.count++;
      if (due < g.min) g.min = due;
      if (due > g.max) g.max = due;
      groups.set(start, g);
    });
    return [...groups.values()].sort((a, b) => a.start.localeCompare(b.start));
  })();
  const recentLogs = DB.logs
    .slice()
    .sort((a, b) => String(b.date || "").localeCompare(String(a.date || "")) || String(b.createdAt || "").localeCompare(String(a.createdAt || "")))
    .slice(0, 7);
  const recentPigeons = P.slice()
    .sort((a, b) => String(b.createdAt || "").localeCompare(String(a.createdAt || "")))
    .slice(0, 6);

  const hatchRows = waits.length
    ? waits
        .slice(0, 8)
        .map(({ pr, eg, due, left }) => {
          const tone = left < 0 ? "tone-red" : left <= 2 ? "tone-amber" : "tone-green";
          const txt = left < 0 ? `متأخر ${-left} يوم` : left === 0 ? "النهاردة" : `باقي ${left} يوم`;
          return `<li>
            <span class="egg-ico ${tone}">${icon("egg")}</span>
            <div class="mini-main">
              <strong>${esc(pr.code || "")} · ${esc(pairLabel(pr))}</strong>
              <span>تبييض ${fmtDate(eg.date)} · فقس متوقع ${fmtDate(due)}</span>
            </div>
            <span class="badge ${left < 0 ? "st-dead" : left <= 2 ? "st-wait" : "st-alive"}">${txt}</span>
          </li>`;
        })
        .join("")
    : '<li class="muted" style="padding:16px 18px">مفيش بيض في الحضانة حاليًا.</li>';

  const logRows = recentLogs.length
    ? recentLogs
        .map((l) => {
          const t = LOG_TYPES[l.type] || LOG_TYPES.note;
          const p = pigeonById(l.pigeonId);
          return `<li>
            <span class="type-chip type-${l.type}">${esc(t.label)}</span>
            <div class="mini-main">
              <strong>${esc(l.title)}</strong>
              <span>${p ? esc(p.code) + " · " : ""}${fmtDate(l.date)}</span>
            </div>
          </li>`;
        })
        .join("")
    : '<li class="muted" style="padding:16px 18px">لسه مفيش يوميات.</li>';

  const reminderRows = rems.length
    ? rems
        .slice(0, 8)
        .map((r) => {
          const txt = r.left < 0 ? `متأخر ${-r.left} يوم` : r.left === 0 ? "النهاردة" : `باقي ${r.left} يوم`;
          const badge = `<span class="badge ${r.left < 0 ? "st-dead" : r.left <= 3 ? "st-wait" : "st-alive"}">${txt}</span>`;
          if (r.kind === "band") {
            return `<li>
              <span class="egg-ico tone-green">${icon("ring")}</span>
              <div class="mini-main">
                <strong>التحجيل الذهبي: ${esc(r.p.code)}</strong>
                <span>السن المثالي ٧–٩ أيام · باقي ${r.left} يوم</span>
              </div>
              ${badge}
            </li>`;
          }
          if (r.kind === "wean") {
            return `<li>
              <span class="egg-ico tone-green">${icon("bird")}</span>
              <div class="mini-main">
                <strong>فطام الفرخ ${esc(r.p.code)}</strong>
                <span>الفطام المتوقع ${fmtDate(r.date)} · قبل كده يفضل تحت أهله أو في حضانة</span>
              </div>
              ${badge}
            </li>`;
          }
          if (r.kind === "vaccine") {
            return `<li>
              <span class="egg-ico ${r.left < 0 ? "tone-red" : "tone-amber"}">${icon("ring")}</span>
              <div class="mini-main">
                <strong>تحصين ${esc(r.v.name)}</strong>
                <span>${esc(r.p.code)} · الميعاد ${fmtDate(r.date)}</span>
              </div>
              ${badge}
            </li>`;
          }
          if (r.kind === "task") {
            return `<li>
              <span class="egg-ico ${r.left < 0 ? "tone-red" : "tone-amber"}">${icon("alert")}</span>
              <div class="mini-main">
                <strong>${esc(r.t.title)}</strong>
                <span>مهمة كل ${taskDue(r.t).every} يوم · ${r.left < 0 ? "متأخرة " + -r.left + " يوم" : "مستحقة النهاردة"}</span>
              </div>
              <button type="button" class="btn small" data-act="task-done" data-id="${r.t.id}">تم</button>
              ${badge}
            </li>`;
          }
          if (r.kind === "stock") {
            const tag = r.expired ? "منتهي الصلاحية" : r.low ? "قرب يخلص" : "قرب ينتهي";
            return `<li>
              <span class="egg-ico ${r.expired ? "tone-red" : "tone-amber"}">${icon("alert")}</span>
              <div class="mini-main">
                <strong>${esc(r.it.name)}</strong>
                <span>المخزن · ${tag}${r.it.qty != null ? " · الكمية " + esc(r.it.qty) + " " + esc(r.it.unit || "") : ""}${
                  r.it.expiry ? " · صلاحية " + fmtShort(r.it.expiry) : ""
                }</span>
              </div>
            </li>`;
          }
          if (r.kind === "inc") {
            const pr = r.eg.pairId ? pairById(r.eg.pairId) : null;
            return `<li>
              <span class="egg-ico ${r.left < 0 ? "tone-red" : "tone-amber"}">🥚</span>
              <div class="mini-main">
                <strong>بيضة في الحضانة${pr ? " · " + esc(pairLabel(pr)) : ""}</strong>
                <span>وضعت ${fmtDate(r.eg.date)} · فقس متوقع ${fmtDate(r.date)}</span>
              </div>
              ${badge}
            </li>`;
          }
          if (r.kind === "nextLay") {
            return `<li>
              <span class="egg-ico tone-green">${icon("heart")}</span>
              <div class="mini-main">
                <strong>تبييض متوقع: ${esc(r.pr.code || "")}</strong>
                <span>الدورة الجاية حوالي ${fmtDate(r.date)}</span>
              </div>
              ${badge}
            </li>`;
          }
          if (r.kind === "stalePair") {
            return `<li>
              <span class="egg-ico tone-amber">${icon("heart")}</span>
              <div class="mini-main">
                <strong>${esc(r.pr.code || "")} من غير بيض</strong>
                <span>آخر بيضة ${fmtDate(r.date)} · بقالها ${r.days} يوم</span>
              </div>
              <span class="badge st-wait">راجع الزوج</span>
            </li>`;
          }
          const p = pigeonById(r.l.pigeonId);
          return `<li>
            <span class="egg-ico ${r.left < 0 ? "tone-red" : "tone-amber"}">${icon("alert")}</span>
            <div class="mini-main">
              <strong>${esc(r.l.title)}</strong>
              <span>${p ? esc(p.code) + " · " : ""}الميعاد ${fmtDate(r.date)}</span>
            </div>
            ${badge}
          </li>`;
        })
        .join("")
    : '<li class="muted" style="padding:16px 18px">كل حاجة مظبوطة النهاردة ✓</li>';

  const pigeonRows = recentPigeons.length
    ? recentPigeons
        .map(
          (p) => `<li>
            <button type="button" class="code-chip" data-act="pigeon-pedigree" data-id="${p.id}">${esc(p.code)}</button>
            <div class="mini-main">
              <strong>${esc(p.name || "بدون اسم")}</strong>
              <span>${esc(p.strain || "بدون سلالة")} · ${ageText(p.hatchDate)}</span>
            </div>
            ${sexBadge(p.sex)}
          </li>`
        )
        .join("")
    : "";

  const emptyHero = !P.length
    ? `<div class="empty" style="margin-bottom:18px">
         <div class="empty-ico">${icon("bird")}</div>
         <h3>ابدأ دفتر الحمام</h3>
         <p>سجّل أول حمامة، واربط الأب والأم، والنظام هيرسم النسب لأربع أجيال تلقائيًا.</p>
         <div class="row" style="justify-content:center">
           <button type="button" class="btn primary" data-act="pigeon-new">+ سجّل أول حمامة</button>
           <button type="button" class="btn" data-act="import-db">استورد نسخة احتياطية</button>
         </div>
       </div>`
    : "";

  return `
    ${P.length ? heroBanner() : emptyHero}
    <div class="section-head">
      <div>
        <h2>لوحة المزرعة</h2>
        <p class="sub">نظرة سريعة على الحمام والأزواج وأقرب فقسات</p>
      </div>
      <div class="row">
        <button type="button" class="btn small" data-act="tab" data-view="logs">${icon("note")} اليوميات</button>
        <button type="button" class="btn small" data-act="tab" data-view="pairs">${icon("heart")} الأزواج</button>
      </div>
    </div>

    ${statementHTML()}
    ${tickerHTML()}

    <div class="stat-grid">
      ${statCard("إجمالي الحمام", P.length, "bird", "pigeons")}
      ${statCard("الموجود حاليًا", active.length, "chart", "pigeons", "tone-green")}
      ${statCard("ذكور", males, "bird", "pigeons", "tone-blue")}
      ${statCard("إناث", females, "bird", "pigeons", "tone-rose")}
      ${statCard("أزواج نشطة", activePairs.length, "heart", "pairs", "tone-rose")}
      ${statCard("أفراخ (٦٠ يوم)", chicks, "egg", "pigeons", "tone-amber")}
    </div>

    <section class="card" style="margin-bottom:16px">
      <div class="card-head"><h3>📈 مؤشرات الأداء</h3><span class="muted small-text">الغية كلها · آخر ٦ شهور</span></div>
      <div class="card-body">
        <div class="kpi-grid">
          ${kpiTile("نسبة الفقس من المخصّب", kpis.fertility, "%", "tone-green")}
          ${kpiTile("معدل الفقس الناجح", kpis.hatchRate, "%", "tone-blue")}
          ${kpiTile("أفراخ الشهر", kpis.chicks30, "", "tone-amber", kpis.chickChange)}
          ${kpiTile("متوسط إنتاج الزوج/شهر", kpis.perPairMonth, "", "tone-rose")}
          ${kpiTile("تكلفة الفرخ", kpis.costPerChick, " ج", "tone-blue")}
          ${kpiTile("توقع أفراخ الشهر الجاي", kpis.forecast, "", "tone-green")}
        </div>
        <div class="kpi-charts">
          <div class="kpi-spark"><canvas id="kpiChart"></canvas></div>
          <div class="kpi-donut"><canvas id="strainChart"></canvas></div>
        </div>
      </div>
    </section>

    ${loftMapOverviewHTML()}

    <div class="dash-grid">
      <div class="stack">
        <section class="card">
          <div class="card-head"><h3>النهاردة</h3><span class="muted small-text">${fmtDay(todayISO())}</span></div>
          <ul class="mini-list">${reminderRows}</ul>
        </section>

        <section class="card">
          <div class="card-head"><h3>فقس متوقع</h3><span class="muted small-text">${waits.length} بيضة منتظرة</span></div>
          ${
            eggWeeks.length
              ? `<div class="week-strip">${eggWeeks
                  .map(
                    (g) =>
                      `<span class="week-chip">أسبوع ${fmtShort(g.start)} · ${g.count} بيضة${
                        g.min === g.max ? ` (${fmtShort(g.min)})` : ` (${fmtShort(g.min)}–${fmtShort(g.max)})`
                      }</span>`
                  )
                  .join("")}</div>`
              : ""
          }
          <ul class="mini-list">${hatchRows}</ul>
        </section>

        <section class="card">
          <div class="card-head"><h3>أحدث الحمام المسجل</h3><button type="button" class="btn small ghost" data-act="tab" data-view="pigeons">الكل ←</button></div>
          ${pigeonRows ? `<ul class="mini-list">${pigeonRows}</ul>` : '<div class="muted" style="padding:16px 18px">لسه مفيش حمام مسجل.</div>'}
        </section>
      </div>

      <div class="stack">
        <section class="card">
          <div class="card-head">
            <h3>إنتاجية ${monthName(ms.month)}</h3>
            <button type="button" class="btn small ghost" data-act="print-report">${icon("print")} طباعة</button>
          </div>
          <div class="card-body">
            <div class="report-mini">
              <div><b>${ms.eggs}</b><span>بيضة</span></div>
              <div><b>${ms.hatched}</b><span>فقس</span></div>
              <div><b>${ms.failed}</b><span>تالف</span></div>
              <div><b>${ms.chicks.length}</b><span>فرخ جديد</span></div>
            </div>
            <p class="help" style="margin:10px 0 0">الشهر الحالي — التقرير الكامل بيتطبع بمعدلات كل زوج.</p>
          </div>
        </section>

        <section class="card">
          <div class="card-head"><h3>آخر اليوميات</h3><button type="button" class="btn small ghost" data-act="tab" data-view="logs">الكل ←</button></div>
          <ul class="mini-list">${logRows}</ul>
        </section>
      </div>
    </div>`;
}

/* ───────────────────────── العرض: الحمام ───────────────────────── */

function filteredPigeons() {
  const q = norm(state.pigeonQuery);
  const wean = Number(DB.settings.wean) || 28;
  return DB.pigeons
    .filter((p) => {
      if (state.pigeonSex && (p.sex || "unknown") !== state.pigeonSex) return false;
      if (state.pigeonStatus && (p.status || "alive") !== state.pigeonStatus) return false;
      if (state.pigeonStrain && p.strain !== state.pigeonStrain) return false;
      if (state.pigeonQuick === "male" && p.sex !== "male") return false;
      if (state.pigeonQuick === "female" && p.sex !== "female") return false;
      if (state.pigeonQuick === "chick") {
        const d = chickAgeDays(p);
        if (d == null || d < 0 || d > wean) return false;
      }
      if (state.pigeonQuick === "sick" && !activeIllness(p)) return false;
      if (state.pigeonQuick === "quarantine" && !p.quarantine) return false;
      if (!q) return true;
      return norm([p.code, p.name, p.strain, p.color, p.ring, p.notes, p.source].join(" ")).includes(q);
    })
    .sort(byCode);
}

function pigeonListHTML() {
  const list = filteredPigeons();
  if (!list.length) {
    return `<div class="empty">
      <div class="empty-ico">${icon("bird")}</div>
      <h3>${DB.pigeons.length ? "مفيش نتائج للفلتر ده" : "لسه مفيش حمام مسجل"}</h3>
      <p>${DB.pigeons.length ? "جرّب تغير البحث أو الفلاتر." : "ابدأ بتسجيل أول حمامة، والكود التسلسلي هيتولد لوحده."}</p>
      <button type="button" class="btn primary" data-act="pigeon-new">+ سجّل حمامة</button>
    </div>`;
  }

  const rowList = list
    .map((p) => {
      const father = pigeonById(p.fatherId);
      const mother = pigeonById(p.motherId);
      const kids = DB.pigeons.filter((x) => x.fatherId === p.id || x.motherId === p.id).length;
      const health = healthBadges(p);
      const origin = [ACQUIRED[p.acquired] || "", p.generation ? GENERATIONS[p.generation] : ""].filter(Boolean).join(" · ");
      return `<tr>
        <td><button type="button" class="code-chip" data-act="pigeon-pedigree" data-id="${p.id}" title="افتح النسب">${esc(
        p.code
      )}</button></td>
        <td>
          <div class="cell-main">${esc(p.name || "بدون اسم")}</div>
          ${p.quarantine ? '<span class="badge st-dead">معزول</span>' : ""}
          ${titlesBadges(p)}
          <div class="cell-sub">${esc(p.strain || "بدون سلالة")}${
            p.ring ? " · حلقة " + esc(p.ring) + (clubOfRing(p.ring) ? " (" + esc(clubOfRing(p.ring).name) + ")" : "") : ""
          }</div>
          ${origin ? `<div class="cell-sub">${esc(origin)}</div>` : ""}
          ${health ? `<div class="cell-sub health-badges">${health}</div>` : ""}
        </td>
        <td>${sexBadge(p.sex)}</td>
        <td>
          <div>${ageText(p.hatchDate)}</div>
          <div class="cell-sub">${p.hatchDate ? fmtDate(p.hatchDate) : "—"}</div>
          ${maturityBadge(p) ? `<div class="cell-sub">${maturityBadge(p)}</div>` : ""}
        </td>
        <td>${statusBadge(p.status)}</td>
        <td>
          <div class="cell-sub" style="margin:0">أب: ${father ? esc(father.code) : "—"}</div>
          <div class="cell-sub" style="margin:0">أم: ${mother ? esc(mother.code) : "—"}</div>
        </td>
        <td class="cell-sub">${kids ? kids + " فرخ" : "—"}</td>
        <td>
          <div class="actions">
            <button type="button" class="icon-btn" data-act="health-open" data-id="${p.id}" title="الصحة والوزن" aria-label="الصحة والوزن">${icon(
        "heart"
      )}</button>
            <button type="button" class="icon-btn" data-act="pigeon-pedigree" data-id="${p.id}" title="شجرة النسب" aria-label="شجرة النسب">${icon(
        "tree"
      )}</button>
            <button type="button" class="icon-btn" data-act="pigeon-log" data-id="${p.id}" title="أضف يومية" aria-label="أضف يومية">${icon(
        "note"
      )}</button>
            <button type="button" class="icon-btn" data-act="pigeon-card" data-id="${p.id}" title="بطاقة عرض" aria-label="بطاقة عرض">${icon(
        "image"
      )}</button>
            <button type="button" class="icon-btn" data-act="pigeon-edit" data-id="${p.id}" title="تعديل" aria-label="تعديل">${icon(
        "edit"
      )}</button>
            <button type="button" class="icon-btn" data-act="pigeon-quarantine" data-id="${p.id}" title="${
              p.quarantine ? "إخراج من العزل" : "عزل صحي"
            }" aria-label="عزل صحي">${icon("quarantine")}</button>
            <button type="button" class="icon-btn" data-act="pigeon-lost" data-id="${p.id}" title="بلاغ حمامة تايهة" aria-label="بلاغ حمامة تايهة">${icon(
        "alert"
      )}</button>
            <button type="button" class="icon-btn danger" data-act="pigeon-del" data-id="${p.id}" title="حذف" aria-label="حذف">${icon(
        "trash"
      )}</button>
          </div>
        </td>
      </tr>`;
    });

  window.__pigeonRows = rowList;
  const rows = rowList.join("");

  return `<div class="table-wrap" id="pigeonScroll"><table class="data">
    <thead><tr><th>الكود</th><th>الاسم / السلالة</th><th>الجنس</th><th>العمر</th><th>الحالة</th><th>الأب والأم</th><th>أفراخ</th><th></th></tr></thead>
    <tbody id="pigeonContent">${rows}</tbody>
  </table></div>`;
}

// حركة أرقام الإحصائيات عند فتح الرئيسية
function animateStats() {
  if (!window.gsap) return;
  $$(".stat-num[data-value]").forEach((el) => {
    const target = Number(el.dataset.value);
    if (!Number.isFinite(target)) return;
    const obj = { v: 0 };
    gsap.to(obj, {
      v: target,
      duration: 0.9,
      ease: "power2.out",
      onUpdate: () => {
        el.textContent = Math.round(obj.v).toLocaleString("ar-EG");
      },
    });
  });
  gsap.from(".mini-list li", { opacity: 0, y: 8, stagger: 0.03, duration: 0.35, ease: "power2.out" });
}

// رسم الإيراد والمصروف آخر ٦ شهور
function initFinanceChart() {  if (!window.Chart) return;
  const canvas = document.getElementById("finChart");
  if (!canvas) return;
  if (window.__finChart) {
    try {
      window.__finChart.destroy();
    } catch (err) {
      /* ignore */
    }
  }
  const months = [];
  const now = new Date();
  for (let i = 5; i >= 0; i--) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
    months.push(d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0"));
  }
  const tx = (DB.finance && DB.finance.tx) || [];
  const sum = (m, kind) =>
    tx
      .filter((x) => x.kind === kind && String(x.date || "").slice(0, 7) === m)
      .reduce((s, x) => s + (Number(x.amount) || 0), 0);

  window.__finChart = new Chart(canvas, {
    type: "bar",
    data: {
      labels: months.map((m) => MONTHS[Number(m.slice(5, 7)) - 1]),
      datasets: [
        { label: "إيراد", data: months.map((m) => sum(m, "income")), backgroundColor: "#2f7d4f", borderRadius: 6 },
        { label: "مصروف", data: months.map((m) => sum(m, "expense")), backgroundColor: "#b23b3b", borderRadius: 6 },
      ],
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        legend: { rtl: true, labels: { boxWidth: 12 } },
        tooltip: { rtl: true },
      },
      scales: {
        x: { grid: { display: false } },
        y: { beginAtZero: true, grid: { color: "rgba(0,0,0,.06)" } },
      },
    },
  });
}

/* ───────── مؤشرات الأداء والتحليل ───────── */

function lastMonths(n) {
  const out = [];
  const now = new Date();
  for (let i = n - 1; i >= 0; i--) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
    out.push(d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0"));
  }
  return out;
}

function loftKPIs() {
  let laid = 0;
  let hatched = 0;
  let failed = 0;
  DB.pairs.forEach((pr) =>
    (pr.eggs || []).forEach((e) => {
      laid++;
      if (e.status === "hatched") hatched++;
      else if (e.status === "failed") failed++;
    })
  );
  const fertile = hatched + failed;
  const activePairs = DB.pairs.filter((pr) => pr.status !== "ended").length;
  const chicks30 = DB.pigeons.filter((p) => {
    if (!p.hatchDate) return false;
    const d = diffDays(p.hatchDate, todayISO());
    return d >= 0 && d <= 30;
  }).length;
  const expenses = ((DB.finance && DB.finance.tx) || [])
    .filter((x) => x.kind === "expense")
    .reduce((s, x) => s + (Number(x.amount) || 0), 0);
  const born = DB.pigeons.filter((p) => p.hatchDate).length;
  const last3 = lastMonths(3);
  const forecast = last3.length
    ? Math.round(
        last3.reduce((s, m) => s + DB.pigeons.filter((p) => String(p.hatchDate || "").slice(0, 7) === m).length, 0) /
          last3.length
      )
    : 0;
  const thisM = todayISO().slice(0, 7);
  const prevM = lastMonths(2)[0];
  const countIn = (m) => DB.pigeons.filter((p) => String(p.hatchDate || "").slice(0, 7) === m).length;
  const cNow = countIn(thisM);
  const cPrev = countIn(prevM);
  const chickChange = cPrev ? Math.round(((cNow - cPrev) / cPrev) * 100) : cNow ? 100 : 0;
  return {
    laid,
    hatched,
    failed,
    fertility: fertile ? Math.round((hatched / fertile) * 100) : null,
    hatchRate: laid ? Math.round((hatched / laid) * 100) : null,
    activePairs,
    chicks30,
    costPerChick: born ? Math.round(expenses / born) : null,
    forecast,
    chickChange,
    perPairMonth: activePairs ? Math.round((chicks30 / activePairs) * 10) / 10 : 0,
  };
}

const kpiTile = (label, value, suffix = "", tone = "", delta = null) =>
  `<div class="kpi ${tone}"><b>${value == null ? "—" : value}${value == null ? "" : suffix}</b>${
    delta == null
      ? ""
      : `<em class="kpi-delta ${delta > 0 ? "up" : delta < 0 ? "down" : "flat"}">${delta > 0 ? "▲" : delta < 0 ? "▼" : "•"} ${Math.abs(
          delta
        )}%</em>`
  }<span>${label}</span></div>`;

function initKpiChart() {
  if (!window.Chart) return;
  const canvas = document.getElementById("kpiChart");
  if (!canvas) return;
  if (window.__kpiChart) {
    try {
      window.__kpiChart.destroy();
    } catch (err) {
      /* ignore */
    }
  }
  const months = lastMonths(6);
  const chicks = months.map((m) => DB.pigeons.filter((p) => String(p.hatchDate || "").slice(0, 7) === m).length);
  const eggs = months.map((m) =>
    DB.pairs.reduce((s, pr) => s + (pr.eggs || []).filter((e) => String(e.date || "").slice(0, 7) === m).length, 0)
  );
  window.__kpiChart = new Chart(canvas, {
    type: "line",
    data: {
      labels: months.map((m) => MONTHS[Number(m.slice(5, 7)) - 1]),
      datasets: [
        { label: "أفراخ", data: chicks, borderColor: "#2f7d4f", backgroundColor: "rgba(47,125,79,.15)", fill: true, tension: 0.35, pointRadius: 2 },
        { label: "بيض", data: eggs, borderColor: "#d9a558", backgroundColor: "rgba(217,165,88,.12)", fill: true, tension: 0.35, pointRadius: 2 },
      ],
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: { legend: { rtl: true, labels: { boxWidth: 10 } } },
      scales: {
        x: { grid: { display: false } },
        y: { beginAtZero: true, grid: { color: "rgba(0,0,0,.06)" }, ticks: { precision: 0 } },
      },
    },
  });

  // توزيع السلالات
  const donut = document.getElementById("strainChart");
  if (!donut) return;
  if (window.__strainChart) {
    try {
      window.__strainChart.destroy();
    } catch (err) {
      /* ignore */
    }
  }
  const counts = {};
  DB.pigeons.forEach((p) => {
    const key = p.strain || "بدون سلالة";
    counts[key] = (counts[key] || 0) + 1;
  });
  const labels = Object.keys(counts).sort((a, b) => counts[b] - counts[a]).slice(0, 6);
  const palette = ["#22d3a6", "#f59e0b", "#38bdf8", "#f472b6", "#34d399", "#94a3b8"];
  window.__strainChart = new Chart(donut, {
    type: "doughnut",
    data: {
      labels,
      datasets: [{ data: labels.map((l) => counts[l]), backgroundColor: palette, borderWidth: 0 }],
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      cutout: "62%",
      plugins: {
        legend: { position: "bottom", rtl: true, labels: { boxWidth: 9, font: { size: 10 } } },
        tooltip: { rtl: true },
      },
    },
  });
}

function sparkline(values, color = "#1f6f5c") {
  const w = 120;
  const h = 28;
  const max = Math.max(1, ...values);
  const step = values.length > 1 ? w / (values.length - 1) : w;
  const pts = values
    .map((v, i) => `${(i * step).toFixed(1)},${(h - 3 - (v / max) * (h - 6)).toFixed(1)}`)
    .join(" ");
  return `<svg class="spark" viewBox="0 0 ${w} ${h}" aria-hidden="true"><polyline points="${pts}" fill="none" stroke="${color}" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/></svg>`;
}

const fmtEGP = (n) => (Number(n) || 0).toLocaleString("ar-EG") + " ج";

function portfolioHTML() {
  const tx = (DB.finance && DB.finance.tx) || [];
  const rows = DB.pigeons
    .map((p) => {
      const spent = Number(p.price) || 0;
      const earned = tx.filter((x) => x.pigeonId === p.id && x.kind === "income").reduce((s, x) => s + (Number(x.amount) || 0), 0);
      const costs = tx.filter((x) => x.pigeonId === p.id && x.kind === "expense").reduce((s, x) => s + (Number(x.amount) || 0), 0);
      return { p, spent, earned, costs, net: earned - spent - costs };
    })
    .filter((x) => x.spent > 0 || x.earned > 0 || x.costs > 0)
    .sort((a, b) => b.net - a.net);
  if (!rows.length) return "";
  const total = rows.reduce(
    (acc, x) => ({ spent: acc.spent + x.spent, earned: acc.earned + x.earned, costs: acc.costs + x.costs, net: acc.net + x.net }),
    { spent: 0, earned: 0, costs: 0, net: 0 }
  );
  return `<section class="card" style="margin-bottom:16px">
    <div class="card-head"><h3>💼 محفظة الأصول</h3><span class="muted small-text">${rows.length} أصل</span></div>
    <div class="card-body stack">
      <div class="report-mini">
        <div><b>${fmtEGP(total.spent)}</b><span>قيمة الشراء</span></div>
        <div><b>${fmtEGP(total.earned)}</b><span>إيراد مرتبط</span></div>
        <div><b>${fmtEGP(total.costs)}</b><span>مصاريف مرتبطة</span></div>
        <div><b style="color:${total.net >= 0 ? "var(--ok)" : "var(--danger)"}">${fmtEGP(total.net)}</b><span>صافي الربح</span></div>
      </div>
      <div class="table-wrap"><table class="data">
        <thead><tr><th>الحمامة</th><th>شراء</th><th>إيراد</th><th>مصاريف</th><th>الصافي</th></tr></thead>
        <tbody>${rows
          .map(
            (x) => `<tr>
              <td><button type="button" class="code-chip" data-act="pigeon-pedigree" data-id="${x.p.id}">${esc(x.p.code)}</button></td>
              <td>${fmtEGP(x.spent)}</td>
              <td>${fmtEGP(x.earned)}</td>
              <td>${fmtEGP(x.costs)}</td>
              <td><b style="color:${x.net >= 0 ? "var(--ok)" : "var(--danger)"}">${fmtEGP(x.net)}</b></td>
            </tr>`
          )
          .join("")}</tbody>
      </table></div>
    </div>
  </section>`;
}

function initPigeonCluster() {
  const scroll = document.getElementById("pigeonScroll");
  const content = document.getElementById("pigeonContent");
  const rows = window.__pigeonRows || [];
  if (!scroll || !content || !window.Clusterize) return;

  if (window.__pigeonCluster) {
    try {
      window.__pigeonCluster.destroy();
    } catch (err) {
      /* ignore */
    }
    window.__pigeonCluster = null;
  }
  if (rows.length < 80) return;

  scroll.style.maxHeight = "72vh";
  scroll.style.overflowY = "auto";
  window.__pigeonCluster = new Clusterize({
    rows,
    scrollId: "pigeonScroll",
    contentId: "pigeonContent",
    rows_in_block: 30,
  });
}

function viewPigeons() {
  const strains = [...new Set(DB.pigeons.map((p) => p.strain).filter(Boolean))].sort((a, b) => a.localeCompare(b, "ar"));
  const count = filteredPigeons().length;
  return `
    ${pigeonSubTabs("pigeons")}
    <div class="section-head">
      <div><h2>سجل الحمام</h2><p class="sub">ترقيم تسلسلي لكل حمامة — اضغط على الكود تشوف النسب</p></div>
      <div class="row">
        <button type="button" class="btn small" data-act="print-pigeons">${icon("print")} طباعة القائمة</button>
        <button type="button" class="btn primary" data-act="pigeon-new">${icon("plus")} حمامة جديدة</button>
      </div>
    </div>

    <div class="quick-pills">
      ${[
        ["", "الكل"],
        ["male", "ذكور"],
        ["female", "إناث"],
        ["chick", "زغاليل"],
        ["sick", "تحت العلاج"],
        ["quarantine", "معزول"],
      ]
        .map(
          ([q, label]) =>
            `<button type="button" class="quick-pill ${state.pigeonQuick === q ? "active" : ""}" data-act="pigeon-quick" data-q="${q}">${label}</button>`
        )
        .join("")}
    </div>

    <div class="toolbar">
      <div class="search">${icon("search")}<input type="search" id="pigeonSearch" placeholder="ابحث بالكود، الاسم، الحلقة، اللون…" value="${esc(
        state.pigeonQuery
      )}"></div>
      <select id="pigeonSex" style="width:130px">
        <option value="">كل الأجناس</option>
        ${opt(SEX, state.pigeonSex)}
      </select>
      <select id="pigeonStatus" style="width:135px">
        <option value="">كل الحالات</option>
        ${opt(STATUS, state.pigeonStatus)}
      </select>
      <select id="pigeonStrain" style="width:150px">
        <option value="">كل السلالات</option>
        ${strains.map((s) => `<option value="${esc(s)}" ${s === state.pigeonStrain ? "selected" : ""}>${esc(s)}</option>`).join("")}
      </select>
      <button type="button" class="btn small" data-act="scan-qr">${icon("qr")} امسح QR</button>
      <span class="muted small-text" id="pigeonCount">${count} من ${DB.pigeons.length}</span>
    </div>

    <div id="pigeonListWrap">${pigeonListHTML()}</div>`;
}

function refreshPigeonList() {
  const wrap = $("#pigeonListWrap");
  if (!wrap) return;
  wrap.innerHTML = pigeonListHTML();
  initPigeonCluster();
  const c = $("#pigeonCount");
  if (c) c.textContent = `${filteredPigeons().length} من ${DB.pigeons.length}`;
}

/* ───────────────────────── العرض: النسب ───────────────────────── */

function viewPedigree() {
  const sorted = DB.pigeons.slice().sort(byCode);
  if (!sorted.length) {
    return `${pigeonSubTabs("pedigree")}<div class="empty">
      <div class="empty-ico">${icon("tree")}</div>
      <h3>مفيش حمام تسجّل نسبه لسه</h3>
      <p>سجّل الحمامة الأول، وبعدها اربط الأب والأم — الشجرة هتتبني لوحدها لغاية ٥ أجيال.</p>
      <button type="button" class="btn primary" data-act="pigeon-new">+ سجّل حمامة</button>
    </div>`;
  }

  if (!pigeonById(state.pedigreeId)) state.pedigreeId = sorted[0].id;
  const root = pigeonById(state.pedigreeId);
  const depth = Math.min(5, Math.max(3, Number(state.pedigreeDepth) || 4));
  const zoom = Math.round(Math.min(1.6, Math.max(0.5, Number(state.pedigreeZoom) || 1)) * 10) / 10;
  const levels = pedigreeLevels(root.id, depth);
  const rows = Math.pow(2, depth - 1);

  const counts = new Map();
  levels.slice(1).forEach((lvl) => lvl.forEach((x) => x && counts.set(x.id, (counts.get(x.id) || 0) + 1)));
  const dupes = [...counts.entries()]
    .filter(([, c]) => c > 1)
    .map(([id]) => pigeonById(id))
    .filter(Boolean);

  const children = DB.pigeons.filter((p) => p.fatherId === root.id || p.motherId === root.id).sort(byCode);
  const rootPairs = DB.pairs.filter((pr) => pr.maleId === root.id || pr.femaleId === root.id);
  const rootLogs = DB.logs
    .filter((l) => l.pigeonId === root.id)
    .sort((a, b) => String(b.date || "").localeCompare(String(a.date || "")))
    .slice(0, 4);

  const dupNote = dupes.length
    ? `<div class="warn-note">${icon("alert")}<div><strong>تنبيه خط دم مشترك:</strong> ${dupes
        .map((d) => `${esc(pigeonLabel(d))} (${counts.get(d.id)} مرات)`)
        .join(" · ")} — ده معناه تزاوج أقارب في النسب.</div></div>`
    : "";

  const inb = inbreedingOf(root.id);
  const inbPct = Math.round(inb * 1000) / 10;
  const inbTone = inb >= 0.125 ? "high" : inb >= 0.0625 ? "mid" : "low";
  const inbLabel = inbTone === "high" ? "مرتفع" : inbTone === "mid" ? "متوسط" : "منخفض";
  const inbHint =
    inbTone === "high"
      ? "القرابة قوية في النسب المسجل — خد بالك في اختيار الأزواج."
      : inbTone === "mid"
        ? "فيه قرابة مشتركة بين الأب والأم."
        : "مفيش قرابة واضحة في الأجيال المسجلة.";
  const inbTop = inbreedingBreakdown(root.id)
    .slice(0, 3)
    .filter((x) => x.value > 0);
  const inbNote = `<div class="ib-line ${inbTone}">${icon("alert")}<div><b>معامل القرابة: ${inbPct}%</b> (${inbLabel}) — ${inbHint}${
    inbTop.length
      ? `<div class="cell-sub">أكبر المساهمين: ${inbTop
          .map((x) => `${esc(pigeonLabel(x.pigeon))} ${(x.value * 100).toFixed(1)}%`)
          .join(" · ")}</div>`
      : ""
  }</div></div>`;

  const rootW = latestWeight(root);
  const rootIll = activeIllness(root);
  const rootVac = nextVaccine(root);
  const rootFlights = (DB.flights || []).filter((f) => (f.pigeonIds || []).includes(root.id));
  const rootFlightMin = rootFlights.reduce((s, f) => s + (Number(f.minutes) || 0), 0);
  const firstEgg = DB.pairs
    .filter((pr) => pr.femaleId === root.id || pr.maleId === root.id)
    .flatMap((pr) => (pr.eggs || []).map((e) => e.date))
    .filter(Boolean)
    .sort()[0];
  const ancestorsTop = topAncestors(6);
  const rootRaceEntries = DB.races.flatMap((race) => (race.entries || []).filter((e) => e.pigeonId === root.id).map((e) => ({ race, e })));
  const rootRaceBest = rootRaceEntries.reduce((m, x) => Math.max(m, raceSpeed(x.race, x.e)), 0);
  const details = [
    ["السلالة", root.strain || "—"],
    ["اللون", root.color || "—"],
    ["رقم الحلقة", root.ring || "—"],
    ["تاريخ الفقس", root.hatchDate ? fmtDate(root.hatchDate) : "—"],
    ["العمر", ageText(root.hatchDate)],
    ["الحالة", STATUS[root.status] || STATUS.alive],
    ["طريقة الحصول", root.acquired ? ACQUIRED[root.acquired] : "—"],
    ["الجيل", root.generation ? GENERATIONS[root.generation] : "—"],
    ["آخر وزن", rootW ? `${rootW.grams} جم (${fmtShort(rootW.date)})` : "—"],
    ["الحالة الصحية", rootIll ? `${rootIll.illness} — ${HEALTH_STATUS[rootIll.status] || ""}` : "سليم"],
    ["التحصين الجاي", rootVac && rootVac.nextDue ? `${rootVac.name} — ${fmtDate(rootVac.nextDue)}` : "—"],
    ["دقايق الطيران", rootFlightMin ? `${rootFlightMin} دقيقة (${rootFlights.length} جلسة)` : "—"],
    [
      "أول تبييض",
      firstEgg
        ? `${fmtShort(firstEgg)}${
            root.hatchDate && diffDays(root.hatchDate, firstEgg) > 0
              ? " (عمر " + Math.round(diffDays(root.hatchDate, firstEgg) / 30.44) + " شهر)"
              : ""
          }`
        : "—",
    ],
    ["السباقات", rootRaceEntries.length ? `${rootRaceEntries.length} سباق · أفضل سرعة ${Math.round(rootRaceBest)} م/د` : "—"],
    ["المصدر", root.source || "—"],
    ["عدد الأفراخ", String(children.length)],
    ["عدد الأزواج", String(rootPairs.length)],
  ];

  return `
    ${pigeonSubTabs("pedigree")}
    <div class="section-head">
      <div><h2>شجرة الأنساب</h2><p class="sub">الجيل الأول على اليمين، والأجيال الأقدم بتتفرّع لليسار — تُبنى تلقائيًا من روابط الأب والأم</p></div>
      <div class="row">
        <button type="button" class="btn small" data-act="print-pedigree">${icon("print")} طباعة شهادة النسب</button>
        <button type="button" class="btn small" data-act="pigeon-qr" data-id="${root.id}">${icon("qr")} كارت QR</button>
      </div>
    </div>

    <div class="ped-toolbar">
      <select id="pedSelect" class="ped-select" aria-label="اختيار الحمامة">
        ${sorted
          .map((p) => `<option value="${p.id}" ${p.id === root.id ? "selected" : ""}>${esc(p.code)} — ${esc(p.name || "بدون اسم")}</option>`)
          .join("")}
      </select>
      <select id="pedDepth" class="depth-select" aria-label="عدد الأجيال">
        <option value="3" ${depth === 3 ? "selected" : ""}>٣ أجيال</option>
        <option value="4" ${depth === 4 ? "selected" : ""}>٤ أجيال</option>
        <option value="5" ${depth === 5 ? "selected" : ""}>٥ أجيال</option>
      </select>
      <div class="cal-modes">
        <button type="button" class="cal-mode ${state.pedigreeMode !== "map" ? "active" : ""}" data-act="ped-mode" data-mode="table">جدول</button>
        <button type="button" class="cal-mode ${state.pedigreeMode === "map" ? "active" : ""}" data-act="ped-mode" data-mode="map">خريطة</button>
      </div>
      <div class="ped-zoom">
        <button type="button" class="icon-btn sm" data-act="ped-zoom" data-zoom="out" title="تصغير">−</button>
        <span class="small-text muted">${Math.round(zoom * 100)}%</span>
        <button type="button" class="icon-btn sm" data-act="ped-zoom" data-zoom="in" title="تكبير">+</button>
        <button type="button" class="btn small ghost" data-act="ped-zoom" data-zoom="reset" ${zoom === 1 ? "disabled" : ""}>100%</button>
      </div>
      <button type="button" class="btn small" data-act="health-open" data-id="${root.id}">${icon("heart")} الصحة والوزن</button>
      <button type="button" class="btn small" data-act="pigeon-edit" data-id="${root.id}">${icon("edit")} تعديل البيانات</button>
    </div>

    ${dupNote}
    ${inbNote}

    <div class="card summary royal-summary">
      ${root.photo ? `<img class="summary-photo" src="${esc(root.photo)}" alt="${esc(root.name || root.code)}">` : ""}
      <div style="flex:1;min-width:0">
        <div class="summary-head">
          <h3>${esc(root.name || "بدون اسم")}</h3>
          <span class="code-chip">${esc(root.code)}</span>
          ${sexBadge(root.sex)}
          ${statusBadge(root.status)}
        </div>
        <div class="detail-grid">
          ${details
            .map(
              ([k, v]) =>
                `<div><div class="detail-label">${k}</div><div class="detail-value">${esc(v)}</div></div>`
            )
            .join("")}
        </div>
      </div>
    </div>

    <div class="card card-pad">
      ${
        state.pedigreeMode === "map"
          ? pedigreeMindmapHTML(root, depth)
          : `<div class="ped-scroll" style="--ped-zoom:${zoom}">${pedigreeTableHTML(levels, rows, true)}</div>
             <p class="ped-note">اضغط على أي بطاقة لتعديل بياناتها. الخانات الفاضية فيها «+» عشان تضيف الأب/الأم وتتوسع الشجرة.</p>`
      }
    </div>

    ${
      ancestorsTop.length
        ? `<section class="card" style="margin-top:16px">
            <div class="card-head"><h3>👑 أكثر الأجداد تأثيرًا</h3><span class="muted small-text">في كل الأنساب</span></div>
            <div class="card-body"><ul class="mini-list">${ancestorsTop
              .map(
                (x) => `<li>
                  <button type="button" class="code-chip" data-act="pigeon-pedigree" data-id="${x.p.id}">${esc(x.p.code)}</button>
                  <div class="mini-main"><strong>${esc(x.p.name || "بدون اسم")}</strong><span>${esc(x.p.strain || "")}</span></div>
                  <span class="badge st-active">${x.n} نسل</span>
                </li>`
              )
              .join("")}</ul></div>
          </section>`
        : ""
    }

    ${
      children.length || rootLogs.length
        ? `<div class="dash-grid" style="margin-top:16px">
            <section class="card">
              <div class="card-head"><h3>أفراخ ${esc(root.code)}</h3><span class="muted small-text">${children.length}</span></div>
              ${
                children.length
                  ? `<ul class="mini-list">${children
                      .slice(0, 8)
                      .map(
                        (c) => `<li>
                          <button type="button" class="code-chip" data-act="pigeon-pedigree" data-id="${c.id}">${esc(c.code)}</button>
                          <div class="mini-main"><strong>${esc(c.name || "بدون اسم")}</strong><span>${esc(
                          c.strain || ""
                        )} · ${ageText(c.hatchDate)}</span></div>
                          ${sexBadge(c.sex)}
                        </li>`
                      )
                      .join("")}</ul>`
                  : '<div class="muted" style="padding:16px 18px">مفيش أفراخ مسجلة.</div>'
              }
            </section>
            <section class="card">
              <div class="card-head"><h3>آخر يوميات ${esc(root.code)}</h3><span class="muted small-text">${rootLogs.length}</span></div>
              ${
                rootLogs.length
                  ? `<ul class="mini-list">${rootLogs
                      .map(
                        (l) => `<li>
                          <span class="type-chip type-${l.type}">${esc((LOG_TYPES[l.type] || LOG_TYPES.note).label)}</span>
                          <div class="mini-main"><strong>${esc(l.title)}</strong><span>${fmtDate(l.date)}</span></div>
                        </li>`
                      )
                      .join("")}</ul>`
                  : '<div class="muted" style="padding:16px 18px">مفيش يوميات ليها.</div>'
              }
            </section>
          </div>`
        : ""
    }`;
}

/* ───────────────────────── العرض: الأزواج ───────────────────────── */

function pairCardHTML(pr) {
  const male = pigeonById(pr.maleId);
  const female = pigeonById(pr.femaleId);
  const eggs = (pr.eggs || []).slice().sort((a, b) => String(b.date || "").localeCompare(String(a.date || "")));
  const chicks = DB.pigeons.filter((p) => p.fatherId === pr.maleId && p.motherId === pr.femaleId).sort(byCode);
  const ended = pr.status === "ended";

  const laid = eggs.length;
  const hatched = eggs.filter((e) => e.status === "hatched").length;
  const failed = eggs.filter((e) => e.status === "failed").length;
  const done = hatched + failed;
  const rate = done ? Math.round((hatched / done) * 100) : null;
  const incubations = eggs
    .filter((e) => e.status === "hatched" && e.date && e.hatchDate)
    .map((e) => diffDays(e.date, e.hatchDate))
    .filter((n) => n >= 0 && n <= 60);
  const avgInc = incubations.length
    ? Math.round(incubations.reduce((a, b) => a + b, 0) / incubations.length)
    : null;
  const born = chicks.length;
  const lastEgg = eggs[0];
  const nextLay = lastEgg && lastEgg.date ? addDays(lastEgg.date, 45) : "";
  const prod = laid ? Math.round((born / laid) * 100) : null;
  const prodTone = prod == null ? "" : prod >= 50 ? "st-alive" : prod >= 25 ? "st-wait" : "st-dead";
  const prodLabel = prod == null ? "" : prod >= 50 ? "منتج ممتاز" : prod >= 25 ? "متوسط" : "محتاج راحة / فيتامينات";

  const months6 = lastMonths(6);
  const eggMonthly = months6.map((m) => eggs.filter((e) => String(e.date || "").slice(0, 7) === m).length);
  const last3 = eggMonthly.slice(3).reduce((a, b) => a + b, 0);
  const prev3 = eggMonthly.slice(0, 3).reduce((a, b) => a + b, 0);
  const trendLabel = !last3 ? "محتاج راحة / فيتامينات" : last3 > prev3 ? "في صعود" : last3 < prev3 ? "في هبوط" : "مستقر";
  const trendTone = !last3 ? "st-dead" : last3 > prev3 ? "st-alive" : last3 < prev3 ? "st-wait" : "";

  const eggRows = eggs.length
    ? eggs
        .map((eg) => {
          const sch = eggSchedule(eg);
          const foster = eg.status === "waiting" ? fosterPairsForEgg(eg, pr.id) : [];
          const laidAgo = Math.max(0, diffDays(eg.date, todayISO()));
          const pct =
            eg.status === "hatched" ? 100 : Math.min(100, Math.round((laidAgo / (Number(DB.settings.incubate) || 18)) * 100));
          let right = "";
          if (eg.status === "waiting") {
            const due = eggDue(eg);
            const left = diffDays(todayISO(), due);
            const txt = left < 0 ? `متأخر ${-left} يوم` : left === 0 ? "فقس النهاردة" : `باقي ${left} يوم`;
            right = `<span class="badge ${left < 0 ? "st-dead" : left <= 2 ? "st-wait" : "st-alive"}">${txt}</span>`;
          } else if (eg.status === "hatched") {
            const chick = pigeonById(eg.chickId);
            right = `<span class="badge st-alive">فقس ${fmtShort(eg.hatchDate)}</span>${
              chick ? ` <button type="button" class="link small-text" data-act="pigeon-pedigree" data-id="${chick.id}">${esc(chick.code)}</button>` : ""
            }`;
          } else {
            right = '<span class="badge st-dead">تالف</span>';
          }

          const actions =
            eg.status === "waiting"
              ? `<button type="button" class="btn" data-act="egg-hatch" data-pair="${pr.id}" data-egg="${eg.id}">فقس</button>
                 <button type="button" class="btn" data-act="egg-fail" data-pair="${pr.id}" data-egg="${eg.id}">تالف</button>`
              : "";

          return `<div class="egg-row">
            <span class="egg-ico">${icon("egg")}</span>
            <div class="egg-main">
              <div>${fmtShort(eg.date)}${eg.note ? " · " + esc(eg.note) : ""}</div>
              <div class="egg-date">فقس متوقع ${fmtShort(sch.hatchDate)} · كشاف ${fmtShort(sch.candlingDate)}</div>
              <div class="egg-date">تحجيل ${fmtShort(sch.ringingDate)} · فطام ${fmtShort(sch.weaningDate)}</div>
              ${
                eg.status === "waiting"
                  ? `<div class="egg-date">حضّان مقترح: ${
                      foster.length
                        ? foster
                            .slice(0, 2)
                            .map((x) => esc(x.pr.code || "") + (x.diff ? ` (فارق ${x.diff} يوم)` : ""))
                            .join(" · ")
                        : "مفيش زوج حضّان قريب"
                    }</div>`
                  : ""
              }
              <div class="egg-bar" title="${pct}% من مدة الحضين"><i style="width:${pct}%"></i></div>
            </div>
            ${right}
            <div class="egg-actions">${actions}<button type="button" class="icon-btn sm" data-act="egg-del" data-pair="${pr.id}" data-egg="${eg.id}" title="حذف البيضة">${icon(
            "trash"
          )}</button></div>
          </div>`;
        })
        .join("")
    : '<div class="muted small-text" style="margin-bottom:12px">مفيش بيض مسجل.</div>';

  return `<article class="card pair-card" id="pair-${pr.id}">
    <div class="pair-eff" title="نسبة الفقس ${rate == null ? "—" : rate + "%"}"><i style="width:${rate || 0}%"></i></div>
    <div class="pair-head">
      <div class="pair-title">
        ${pigeonLink(male)}
        <span class="x">×</span>
        ${pigeonLink(female)}
        <span class="badge ${ended ? "st-ended" : "st-active"}" style="margin-inline-start:auto">${ended ? "منتهي" : "نشط"}</span>
      </div>
      <div class="pair-meta">
        <span>${esc(pr.code || "")}</span>
        <span>بدأ ${pr.startDate ? fmtDate(pr.startDate) : "—"}</span>
        ${pr.endDate ? `<span>انتهى ${fmtDate(pr.endDate)}</span>` : ""}
        ${pr.notes ? `<span>${esc(pr.notes)}</span>` : ""}
      </div>
      ${
        laid
          ? `<div class="pair-stats">
              <span>${icon("egg")} بيض <b>${laid}</b></span>
              <span>فقس <b>${hatched}</b></span>
              ${failed ? `<span>تالف <b>${failed}</b></span>` : ""}
              ${rate != null ? `<span class="badge ${rate >= 70 ? "st-alive" : rate >= 40 ? "st-wait" : "st-dead"}">نسبة الفقس ${rate}%</span>` : ""}
              ${avgInc != null ? `<span>متوسط الحضانة <b>${avgInc}</b> يوم</span>` : ""}
              <span>أفراخ <b>${born}</b></span>
              ${nextLay ? `<span title="دورة التبييض ~٤٥ يوم">تبييض متوقع <b>${fmtShort(nextLay)}</b></span>` : ""}
              <span title="عدد البيض في الموسم الحالي">عشوش الموسم <b>${eggs.filter((e) => String(e.date || "").startsWith(todayISO().slice(0, 4))).length}</b></span>
              ${
                prod != null
                  ? `<span class="badge ${prodTone}" title="عدد الأفراخ ÷ عدد البيض">مؤشر الإنتاج ${prod}% · ${prodLabel}</span>`
                  : ""
              }
              <span class="pair-spark" title="عدد البيض في آخر ٦ شهور">${sparkline(eggMonthly)}
                <span class="badge ${trendTone}">${trendLabel}</span>
              </span>
            </div>`
          : ""
      }
    </div>
    <div class="pair-body">
      <div class="pair-section-label">البيض (${eggs.length})</div>
      <div class="egg-list">${eggRows}</div>
      <div class="pair-section-label">الأفراخ (${chicks.length})</div>
      <div class="offspring">
        ${
          chicks.length
            ? chicks
                .map(
                  (c) =>
                    `<button type="button" class="chip" data-act="pigeon-pedigree" data-id="${c.id}">${esc(c.code)}${
                      c.name ? " · " + esc(c.name) : ""
                    }</button>`
                )
                .join("")
            : '<span class="muted small-text">لسه مفيش أفراخ مسجلة للزوج ده.</span>'
        }
      </div>
    </div>
    <div class="pair-foot">
      <div class="row">
        <button type="button" class="btn small" data-act="egg-add" data-pair="${pr.id}">${icon("egg")} تبييض</button>
        <button type="button" class="btn small" data-act="chick-add" data-pair="${pr.id}">${icon("bird")} فرخ</button>
        <button type="button" class="btn small ghost" data-act="breeding-lab" data-pair="${pr.id}">${icon("chart")} توقع الألوان</button>
      </div>
      <div class="row">
        <button type="button" class="btn small ghost" data-act="pair-end" data-pair="${pr.id}">${ended ? "إرجاع كنشط" : "إنهاء"}</button>
        <button type="button" class="icon-btn sm" data-act="pair-edit" data-pair="${pr.id}" title="تعديل">${icon("edit")}</button>
        <button type="button" class="icon-btn sm danger" data-act="pair-del" data-pair="${pr.id}" title="حذف">${icon("trash")}</button>
      </div>
    </div>
  </article>`;
}

/* ───────────────────────── مختبر التزاوج ───────────────────────── */

/* ───────────────────────── صور الحمام المحلية ───────────────────────── */

async function loadImageList() {
  try {
    const res = await fetch("images/", { cache: "no-store" });
    if (!res.ok) throw new Error("HTTP " + res.status);
    const list = await res.json();
    state.imageList = Array.isArray(list) ? list.filter((x) => typeof x === "string") : [];
  } catch (err) {
    state.imageList = [];
  }
}

function findPigeonImage(tokens) {
  const list = state.imageList || [];
  const wanted = tokens.map(norm).filter(Boolean);
  if (!list.length || !wanted.length) return "";
  const color = wanted[0];
  let best = "";
  let bestScore = 0;
  list.forEach((file) => {
    const base = norm(
      String(file)
        .replace(/\.[a-z0-9]+$/i, "")
        .replace(/[-_]+/g, " ")
    );
    if (!base.includes(color)) return;
    const score = wanted.reduce((s, t) => s + (base.includes(t) ? 1 : 0), 0);
    if (score > bestScore || (score === bestScore && best && file.length < best.length)) {
      best = file;
      bestScore = score;
    }
  });
  return best;
}

function labImageHTML(label, type) {
  const tokens = String(label).split(/\s+/).filter(Boolean);
  if (type) tokens.push(type);
  const file = findPigeonImage(tokens);
  if (!file) return '<span class="lab-thumb empty">مفيش صورة</span>';
  return `<span class="lab-thumb"><img src="${encodeURI("images/" + file)}" alt="${esc(label)}" loading="lazy" title="${esc(file)}"></span>`;
}

function geneOptionsHTML(locus, current, sex) {
  const G = window.PigeonGenetics;
  const cur = (current || []).join("/");
  return G.genotypeOptions(locus.key, sex)
    .map((g) => {
      const val = g.join("/");
      const label = g.map((a) => locus.alleles[a].name).join(" + ");
      return `<option value="${val}" ${val === cur ? "selected" : ""}>${esc(label)}</option>`;
    })
    .join("");
}

/* ───────── أدوات معمل التزاوج ───────── */

const LAB_LOCUS_COLORS = { B: "#5b7a94", C: "#c9a26b", S: "#48505a", E: "#b5533c", D: "#9fb0c0", G: "#8a5a8b" };

const LAB_MUTATIONS = [
  ["تاج", "ريش مرفوع على الرأس", "ظاهرة"],
  ["لؤلؤة الجناح", "نقط لامعة على الجناح", "ظاهرة"],
  ["لمعة ذهبية", "لمعة ذهبية في الريش", "مخفية"],
  ["فضي", "لون فضي باهت", "مخفية"],
  ["ليلي", "تغميق ليلي للجسم", "مخفية"],
  ["لهب", "لمسة برتقالية حمرا", "مخفية"],
];

function savePng(dataUrl, name) {
  if (window.AndroidSaver && window.AndroidSaver.saveBase64) {
    window.AndroidSaver.saveBase64(name, String(dataUrl).split(",")[1]);
    return;
  }
  const a = document.createElement("a");
  a.href = dataUrl;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  toast("اتنزلت الصورة.");
}

function labSimulate(out, n = 1000) {
  const counts = new Map();
  for (let i = 0; i < n; i++) {
    let r = Math.random();
    for (const o of out) {
      r -= o.p;
      if (r <= 0) {
        counts.set(o.label, (counts.get(o.label) || 0) + 1);
        break;
      }
    }
  }
  return [...counts.entries()].sort((a, b) => b[1] - a[1]);
}

function labCompareHTML(male, female) {
  if (!male || !female) return "";
  const G = window.PigeonGenetics;
  const gm = G.inferGenotype(male);
  const gf = G.inferGenotype(female);
  const phM = G.phenotype(gm);
  const phF = G.phenotype(gf);
  const kin = kinshipOf(male.id, female.id);
  const rows = [
    ["الكود", male.code, female.code],
    ["الجنس", SEX[male.sex] || "—", SEX[female.sex] || "—"],
    ["السلالة", male.strain || "—", female.strain || "—"],
    ["اللون المتوقع", phM.label, phF.label],
    ...G.LOCI.map((l) => [
      l.label,
      gm[l.key].map((a) => l.alleles[a].name).join(" + "),
      gf[l.key].map((a) => l.alleles[a].name).join(" + "),
    ]),
    ["القرابة", (Math.round(kin * 1000) / 10).toLocaleString("ar-EG") + "%", ""],
  ];
  return `<div class="lab-compare">
    <div class="lab-legend" style="margin:0 0 6px">${G.LOCI.map(
      (l) => `<span><i style="background:${LAB_LOCUS_COLORS[l.key] || "#999"}"></i>${esc(l.label)}</span>`
    ).join("")}</div>
    <div class="lc-row lc-head"><span></span><b>الأب</b><b>الأم</b></div>
    ${rows.map(([k, a, b]) => `<div class="lc-row"><span>${esc(k)}</span><b>${esc(a)}</b><b>${esc(b)}</b></div>`).join("")}
  </div>`;
}

function labExportHTML(out) {
  return `<div style="width:680px;padding:20px;background:#fffdf8;color:#22262b;font-family:Segoe UI,Tahoma,Arial,sans-serif" dir="rtl">
    <div style="font-size:18px;font-weight:800;color:#1f6f5c;border-bottom:2px solid #d9a558;padding-bottom:8px;margin-bottom:12px">مختبر التزاوج — نتيجة التوقع</div>
    ${out
      .map(
        (o) => `<div style="display:flex;align-items:center;gap:10px;margin:6px 0;font-size:13px">
      <span style="width:150px">${esc(o.label)}</span>
      <span style="flex:1;height:10px;background:#eee7d8;border-radius:99px;overflow:hidden"><i style="display:block;height:100%;width:${(
        o.p * 100
      ).toFixed(1)}%;background:${o.color}"></i></span>
      <b style="width:56px;text-align:left">${(o.p * 100).toFixed(1)}%</b>
    </div>`
      )
      .join("")}
    <div style="margin-top:12px;font-size:10.5px;color:#777">${esc(DB.settings.farm || "")} · ${fmtDate(todayISO())}</div>
  </div>`;
}

function labStackHTML(out) {  return `<div class="lab-stack" title="توزيع الاحتمالات">${out
    .map(
      (o) =>
        `<i style="width:${(o.p * 100).toFixed(2)}%;background:${o.color}" title="${esc(o.label)} ${(o.p * 100).toFixed(1)}%"></i>`
    )
    .join("")}</div>
  <div class="lab-legend">${out
    .slice(0, 6)
    .map((o) => `<span><i style="background:${o.color}"></i>${esc(o.label)} ${(o.p * 100).toFixed(0)}%</span>`)
    .join("")}</div>`;
}

function openBreedingLab(pairId = null, explicitMale = null, explicitFemale = null) {
  const G = window.PigeonGenetics;
  if (!G) return toast("ملف الحسابات الوراثية مش محمّل.", "err");
  if (!DB.pigeons.length) return toast("سجّل حمام الأول.", "err");

  const pair = pairId ? pairById(pairId) : null;
  const males = DB.pigeons.filter((p) => p.sex !== "female").sort(byCode);
  const females = DB.pigeons.filter((p) => p.sex !== "male").sort(byCode);
  let maleId =
    explicitMale && pigeonById(explicitMale)
      ? explicitMale
      : pair && pigeonById(pair.maleId)
        ? pair.maleId
        : males[0] && males[0].id;
  let femaleId =
    explicitFemale && pigeonById(explicitFemale)
      ? explicitFemale
      : pair && pigeonById(pair.femaleId)
        ? pair.femaleId
        : females[0] && females[0].id;
  if (!maleId) maleId = DB.pigeons[0].id;
  if (!femaleId) femaleId = DB.pigeons[0].id;

  const options = (list, selected) =>
    list
      .map(
        (p) =>
          `<option value="${p.id}" ${p.id === selected ? "selected" : ""}>${esc(p.code)}${
            p.name ? " — " + esc(p.name) : ""
          }${p.color ? " (" + esc(p.color) + ")" : ""}</option>`
      )
      .join("");

  openModal(
    `
    <div class="modal-head">
      <div><h3>مختبر التزاوج</h3><p class="sub">اختار الأب والأم وشوف الألوان المحتملة للزغاليل</p></div>
      <button type="button" class="icon-btn" data-close>${icon("x")}</button>
    </div>
    <div class="modal-body">
      <div class="lab-parents">
        <div class="lab-parent">
          ${field("الأب", `<select id="labMale">${options(males, maleId)}</select>`)}
          <div class="lab-attrs">
            <label class="lab-mini">النوع <input id="labMaleType" list="labTypeList" value="${esc(
              (pigeonById(maleId) || {}).strain || ""
            )}" placeholder="زاجل…"></label>
            <label class="lab-mini is-off" title="وراثة التاج معقدة ومش موثقة في المرجع"><input type="checkbox" disabled> التاج (مش بيتحسب)</label>
          </div>
        </div>
        <div class="lab-parent">
          ${field("الأم", `<select id="labFemale">${options(females, femaleId)}</select>`)}
          <div class="lab-attrs">
            <label class="lab-mini">النوع <input id="labFemaleType" list="labTypeList" value="${esc(
              (pigeonById(femaleId) || {}).strain || ""
            )}" placeholder="كنج…"></label>
            <label class="lab-mini is-off" title="وراثة التاج معقدة ومش موثقة في المرجع"><input type="checkbox" disabled> التاج (مش بيتحسب)</label>
          </div>
        </div>
      </div>
      <div id="labRelation" class="warn-note" hidden></div>
      <div id="labCompare" class="lab-compare-wrap"></div>
      <datalist id="labTypeList">${[...new Set([...allStrainSuggestions(), ...DB.pigeons.map((p) => p.strain).filter(Boolean)])]
        .sort((a, b) => a.localeCompare(b, "ar"))
        .map((s) => `<option value="${esc(s)}"></option>`)
        .join("")}</datalist>
      <div id="labGeno"></div>
      <div class="lab-results-head">
        <h4>الاحتمالات المتوقعة للزغاليل</h4>
        <span class="muted small-text" id="labNote"></span>
      </div>
      <div id="labResults" class="lab-results"></div>
      <div id="labStack" class="lab-stack-wrap"></div>
      <p class="help lab-help">
        القواعد المستخدمة: اللون الأساسي (مرتبط بالجنس — النتاية بتاخد اللون من أبوها)، الأحمر المتنحي، الانتشار،
        التخفيف، ونقش الجناح (مدقدق سائد على شريطين). <b>التاج والنوع مش بيتحسبوا وراثيًا</b>:
        النوع بيظهر في الصورة بس لو الأب والأم من نفس النوع، والتاج وراثته معقدة ومش موثقة في المرجع.
        النتيجة تقريبية حسب الجينات اللي فوق — والصور بتتجاب من فولدر <code>images</code> بالكلمات اللي في اسم الملف.
      </p>

      <div class="lab-tools">
        <div class="lab-tool">
          <h4>🎲 محاكاة ١٠٠٠ فرخ</h4>
          <div id="labSim" class="lab-sim"></div>
        </div>
        <div class="lab-tool">
          <h4>🧬 الجيل التاني</h4>
          <div class="form-grid compact">
            ${field("اختر ناتج ١", `<select id="labGenA"></select>`)}
            ${field("اختر ناتج ٢", `<select id="labGenB"></select>`)}
          </div>
          <div id="labGen2" class="lab-gen2"></div>
        </div>
        <div class="lab-tool">
          <h4>⚖️ احتمالات الجنس</h4>
          <div class="lab-sex"><span class="badge sex-male">ذكر ٥٠٪</span><span class="badge sex-female">أنثى ٥٠٪</span></div>
          <p class="help">في الألوان المرتبطة بالجنس (اللون الأساسي) النتاية بتاخد اللون من أبوها.</p>
        </div>
        <div class="lab-tool">
          <h4>🧪 مكتبة الطفرات</h4>
          <ul class="lab-mutations"></ul>
        </div>
      </div>

      <div class="row" style="margin-top:10px">
        <button type="button" class="btn small" id="labSaveRecipe">💾 احفظ وصفة التزاوج</button>
        <button type="button" class="btn small" id="labSaveForecast">🔮 احفظ التوقع</button>
        <button type="button" class="btn small" id="labExport">🖼️ تصدير النتيجة صورة</button>
      </div>
      <div id="labRecipes" class="lab-list"></div>
      <div id="labForecasts" class="lab-list"></div>
    </div>
    <div class="modal-foot">
      <span class="muted">أوفلاين بالكامل</span>
      <div class="row">
        <button type="button" class="btn small" id="labRefreshImages">تحديث الصور</button>
        <button type="button" class="btn" data-close>تمام</button>
      </div>
    </div>`,
    true
  );

  const wrap = $("#modal");

  const refreshGeno = () => {
    const male = pigeonById($("#labMale").value);
    const female = pigeonById($("#labFemale").value);
    if (!male || !female) {
      $("#labGeno").innerHTML = "";
      return;
    }
    const gm = G.inferGenotype(male);
    const gf = G.inferGenotype(female);
    $("#labGeno").innerHTML = `<details class="lab-advanced">
      <summary>ضبط الجينات يدويًا (اختياري)</summary>
      <div class="lab-gene-grid">
        ${G.LOCI.map(
          (l) => `<div class="lab-locus">
            <div class="lab-locus-title">${esc(l.label)}${l.sexLinked ? " · مرتبط بالجنس" : ""}</div>
            <label class="lab-mini">الأب <select class="lab-gene" data-locus="${l.key}" data-side="f">${geneOptionsHTML(
              l,
              gm[l.key],
              male.sex
            )}</select></label>
            <label class="lab-mini">الأم <select class="lab-gene" data-locus="${l.key}" data-side="m">${geneOptionsHTML(
              l,
              gf[l.key],
              female.sex
            )}</select></label>
          </div>`
        ).join("")}
      </div>
      <p class="help">الجينات الافتراضية مستنتجة من اللون والاسم المسجلين — عدّلها لو انت عارف أصول الحمامة أكتر.</p>
    </details>`;
  };

  const refreshResults = () => {
    const male = pigeonById($("#labMale").value);
    const female = pigeonById($("#labFemale").value);
    if (!male || !female) return;

    const relBox = $("#labRelation");
    if (relBox) {
      const rel = pairRelation(male.id, female.id);
      relBox.hidden = !rel;
      relBox.innerHTML = rel
        ? `${icon("alert")}<div><strong>تحذير قرابة مباشرة:</strong> ${esc(rel)} — الأفضل تختار فرد تاني.</div>`
        : "";
    }
    const gm = {};
    const gf = {};
    G.LOCI.forEach((l) => {
      const sf = document.querySelector(`.lab-gene[data-locus="${l.key}"][data-side="f"]`);
      const sm = document.querySelector(`.lab-gene[data-locus="${l.key}"][data-side="m"]`);
      gm[l.key] = sf ? sf.value.split("/") : G.inferGenotype(male)[l.key];
      gf[l.key] = sm ? sm.value.split("/") : G.inferGenotype(female)[l.key];
    });
    const out = G.compute(gm, gf);
    const box = $("#labResults");
    if (!box) return;
    const maleType = String(($("#labMaleType") || {}).value || "").trim();
    const femaleType = String(($("#labFemaleType") || {}).value || "").trim();
    const sharedType = maleType && norm(maleType) === norm(femaleType) ? maleType : "";
    box.innerHTML =
      out
        .map(
          (o, i) => `<div class="lab-out ${i === 0 ? "top" : ""}">
            ${labImageHTML(o.label, sharedType)}
            <div class="lab-out-main">
              <span class="lab-name">${esc(o.label)}</span>
              <span class="lab-attrs-line">${sharedType ? "النوع: " + esc(sharedType) : "النوع: خلطة"} · التاج: غير محسوب</span>
            </div>
            <span class="lab-bar"><i style="width:${(o.p * 100).toFixed(1)}%;background:${o.color}"></i></span>
            <b>${(o.p * 100).toFixed(1).replace(/\.0$/, "")}%</b>
          </div>`
        )
        .join("") || '<p class="help">مفيش نتائج.</p>';
    const top = out[0];
    const note = $("#labNote");
    if (note) note.textContent = top ? `الأغلب: ${top.label} (${Math.round(top.p * 100)}%)` : "";

    window.__labOut = out;

    const cmp = $("#labCompare");
    if (cmp) cmp.innerHTML = labCompareHTML(male, female);

    const stack = $("#labStack");
    if (stack) stack.innerHTML = labStackHTML(out);

    const sim = $("#labSim");
    if (sim)
      sim.innerHTML = labSimulate(out, 1000)
        .slice(0, 6)
        .map(
          ([label, n]) =>
            `<div class="sim-row"><span>${esc(label)}</span><i><b style="width:${n / 10}%"></b></i><em>${n}</em></div>`
        )
        .join("");

    const A = $("#labGenA");
    const B = $("#labGenB");
    if (A && B) {
      const opts = out.map((o, i) => `<option value="${i}">${esc(o.label)}</option>`).join("");
      const keepA = A.value;
      const keepB = B.value;
      A.innerHTML = opts;
      B.innerHTML = opts;
      if (keepA) A.value = keepA;
      if (keepB) B.value = keepB;
      else if (out.length > 1) B.value = "1";
      refreshGen2();
    }
  };

  const refreshGen2 = () => {
    const G2 = window.PigeonGenetics;
    const out = window.__labOut || [];
    const a = out[Number(($("#labGenA") || {}).value)];
    const b = out[Number(($("#labGenB") || {}).value)];
    const box = $("#labGen2");
    if (!box) return;
    if (!a || !b || !a.geno || !b.geno) {
      box.innerHTML = "";
      return;
    }
    const res = G2.compute(a.geno, b.geno);
    box.innerHTML =
      `<div class="kg-muted" style="margin:4px 0 6px">${esc(a.label)} × ${esc(b.label)}</div>` +
      res
        .slice(0, 5)
        .map(
          (o) =>
            `<div class="sim-row"><span>${esc(o.label)}</span><i><b style="width:${(o.p * 100).toFixed(1)}%;background:${o.color}"></b></i><em>${(o.p * 100).toFixed(0)}%</em></div>`
        )
        .join("");
  };

  wrap.addEventListener("change", (e) => {
    if (e.target.id === "labMale" || e.target.id === "labFemale") {
      const side = e.target.id === "labMale" ? "#labMaleType" : "#labFemaleType";
      const t = $(side);
      const p = pigeonById(e.target.value);
      if (t && p) t.value = p.strain || "";
      refreshGeno();
      refreshResults();
    } else if (e.target.classList.contains("lab-gene")) {
      refreshResults();
    } else if (e.target.id === "labMaleType" || e.target.id === "labFemaleType") {
      refreshResults();
    }
  });

  const refreshImages = $("#labRefreshImages");
  if (refreshImages)
    refreshImages.addEventListener("click", async () => {
      await loadImageList();
      refreshResults();
      toast("اتحدثت قايمة الصور.");
    });

  const mutList = $(".lab-mutations");
  if (mutList)
    mutList.innerHTML = LAB_MUTATIONS.map(
      ([n, d, k]) => `<li><b>${esc(n)}</b><span>${esc(d)}</span><em class="badge ${k === "ظاهرة" ? "st-alive" : "st-ended"}">${esc(k)}</em></li>`
    ).join("");

  ["labGenA", "labGenB"].forEach((gid) => {
    const el = $(gid);
    if (el) el.addEventListener("change", () => refreshGen2());
  });

  function refreshLabLists() {
    const rec = $("#labRecipes");
    if (rec)
      rec.innerHTML = (DB.labRecipes || []).length
        ? `<h5>وصفات محفوظة</h5>` +
          DB.labRecipes
            .map(
              (r) => `<div class="lab-list-item"><span>${esc(r.label)}</span>
                <button type="button" class="btn small" data-lab-recipe="${r.id}">فتح</button>
                <button type="button" class="icon-btn sm danger" data-lab-recipe-del="${r.id}">✕</button></div>`
            )
            .join("")
        : "";
    const fc = $("#labForecasts");
    if (fc)
      fc.innerHTML = (DB.labForecasts || []).length
        ? `<h5>توقعات محفوظة</h5>` +
          DB.labForecasts
            .map((x) => {
              const since = DB.pigeons.filter(
                (p) =>
                  (p.fatherId === x.maleId || p.motherId === x.femaleId) &&
                  String(p.hatchDate || "") >= String(x.at).slice(0, 10)
              ).length;
              return `<div class="lab-list-item"><span>${esc(x.top)} · ${fmtShort(String(x.at).slice(0, 10))}</span>
                <em class="badge">${since} فرخ</em>
                <button type="button" class="icon-btn sm danger" data-lab-forecast-del="${x.id}">✕</button></div>`;
            })
            .join("")
        : "";

    $$("[data-lab-recipe]").forEach((b) =>
      b.addEventListener("click", () => {
        const r = (DB.labRecipes || []).find((x) => x.id === b.dataset.labRecipe);
        if (!r) return;
        const m = $("#labMale");
        const f = $("#labFemale");
        if (m) m.value = r.maleId;
        if (f) f.value = r.femaleId;
        refreshGeno();
        refreshResults();
      })
    );
    $$("[data-lab-recipe-del]").forEach((b) =>
      b.addEventListener("click", () => {
        DB.labRecipes = (DB.labRecipes || []).filter((x) => x.id !== b.dataset.labRecipeDel);
        saveDB();
        refreshLabLists();
      })
    );
    $$("[data-lab-forecast-del]").forEach((b) =>
      b.addEventListener("click", () => {
        DB.labForecasts = (DB.labForecasts || []).filter((x) => x.id !== b.dataset.labForecastDel);
        saveDB();
        refreshLabLists();
      })
    );
  }

  const saveRecipe = $("#labSaveRecipe");
  if (saveRecipe)
    saveRecipe.addEventListener("click", () => {
      const male = pigeonById($("#labMale").value);
      const female = pigeonById($("#labFemale").value);
      if (!male || !female) return;
      DB.labRecipes = [
        ...(DB.labRecipes || []),
        { id: uid("lr"), label: male.code + " × " + female.code, maleId: male.id, femaleId: female.id, at: NOW() },
      ];
      saveDB();
      refreshLabLists();
      toast("اتحفظت وصفة التزاوج.");
    });

  const saveForecast = $("#labSaveForecast");
  if (saveForecast)
    saveForecast.addEventListener("click", () => {
      const male = pigeonById($("#labMale").value);
      const female = pigeonById($("#labFemale").value);
      const top = (window.__labOut || [])[0];
      if (!male || !female || !top) return;
      DB.labForecasts = [
        ...(DB.labForecasts || []),
        { id: uid("lf"), maleId: male.id, femaleId: female.id, top: top.label, at: NOW() },
      ];
      saveDB();
      refreshLabLists();
      toast("اتحفظ التوقع.");
    });

  const exportBtn = $("#labExport");
  if (exportBtn)
    exportBtn.addEventListener("click", async () => {
      if (!window.html2canvas) return toast("مكتبة الصور مش محمّلة.", "err");
      const out = window.__labOut || [];
      if (!out.length) return;
      const holder = document.createElement("div");
      holder.style.position = "fixed";
      holder.style.left = "-9999px";
      holder.style.top = "0";
      holder.innerHTML = labExportHTML(out);
      document.body.appendChild(holder);
      try {
        const canvas = await html2canvas(holder.firstElementChild, { scale: 2, backgroundColor: "#fffdf8", logging: false });
        savePng(canvas.toDataURL("image/png"), `hamam-lab-${todayISO()}.png`);
      } finally {
        holder.remove();
      }
    });

  refreshLabLists();

  refreshGeno();
  refreshResults();
}

function loftMapHTML() {
  const pairs = DB.pairs.filter((pr) => pr.status !== "ended");
  if (!pairs.length) return "";
  const wean = Number(DB.settings.wean) || 28;
  const cells = pairs
    .map((pr, i) => {
      const male = pigeonById(pr.maleId);
      const female = pigeonById(pr.femaleId);
      const nearest = (pr.eggs || [])
        .filter((e) => e.status === "waiting")
        .map((e) => diffDays(todayISO(), eggDue(e)))
        .sort((a, b) => a - b)[0];
      const chicks = DB.pigeons.filter((p) => p.fatherId === pr.maleId && p.motherId === pr.femaleId);
      const baby = chicks.find((ch) => {
        const d = chickAgeDays(ch);
        return d != null && d >= 0 && d <= wean;
      });

      let cls = "grey";
      let text = "بدون إنتاج حالي";
      if (nearest != null) {
        if (nearest < 0) {
          cls = "red";
          text = `بيض متأخر ${-nearest} يوم`;
        } else if (nearest <= 3) {
          cls = "amber";
          text = `فقس قريب (${nearest} يوم)`;
        } else {
          cls = "blue";
          text = `تحت الحضين (باقي ${nearest} يوم)`;
        }
      }
      if (baby) {
        cls = "green";
        text = `فيه زغلول (${chickAgeDays(baby)} يوم)`;
      }

      return `<article class="cage-card">
        <div class="cage-head"><span class="cage-num">عين ${i + 1}</span><span class="status-dot st-${cls}" title="${esc(text)}"></span></div>
        <button type="button" class="link cage-code" data-act="pair-open" data-pair="${pr.id}">${esc(pr.code || "")}</button>
        <div class="cage-sub">${male ? esc(male.code) : "؟"} × ${female ? esc(female.code) : "؟"}</div>
        <div class="cage-status">${esc(text)}</div>
        <div class="cage-sub">${chicks.length} فرخ</div>
      </article>`;
    })
    .join("");

  return `<section class="card" style="margin-bottom:16px">
    <div class="card-head"><h3>🏠 خريطة العيون</h3><span class="muted small-text">${pairs.length} عين</span></div>
    <div class="card-body">
      <div class="loft-legend">
        <span><i class="status-dot st-green"></i> زغلول</span>
        <span><i class="status-dot st-blue"></i> حضين</span>
        <span><i class="status-dot st-amber"></i> فقس قريب</span>
        <span><i class="status-dot st-red"></i> متأخر</span>
        <span><i class="status-dot st-grey"></i> رايح</span>
      </div>
      <div class="loft-grid">${cells}</div>
    </div>
  </section>`;
}

function bestPairsCardHTML() {  const list = bestPairs(3);
  if (!list.length) return "";
  return `<section class="card" style="margin-bottom:16px">
    <div class="card-head"><h3>💡 أنسب جوز حسب النسب</h3><span class="muted small-text">أقل قرابة أولًا</span></div>
    <div class="card-body">
      <ul class="best-pair-list">
        ${list
          .map((x) => {
            const pct = Math.round(x.kin * 1000) / 10;
            const tone = x.kin >= 0.125 ? "st-dead" : x.kin >= 0.0625 ? "st-wait" : "st-alive";
            const label = x.kin >= 0.125 ? "مرتفع" : x.kin >= 0.0625 ? "متوسط" : "منخفض";
            return `<li class="best-pair">
              <div class="bp-main">
                <strong>${esc(x.male.code)} × ${esc(x.female.code)}</strong>
                <span>${esc(x.male.name || "بدون اسم")} × ${esc(x.female.name || "بدون اسم")}</span>
              </div>
              <span class="badge ${tone}">قرابة ${pct}% · ${label}</span>
              <button type="button" class="btn small" data-act="best-pair-lab" data-male="${x.male.id}" data-female="${x.female.id}">جرّب في المعمل</button>
            </li>`;
          })
          .join("")}
      </ul>
      <p class="help">الترتيب حسب معامل القرابة بين الأب والأم (كل ما قل كل ما كان أفضل). الحساب من بيانات النسب المسجلة.</p>
    </div>
  </section>`;
}

function viewPairs() {
  const all = DB.pairs.slice().sort((a, b) => String(b.startDate || "").localeCompare(String(a.startDate || "")));
  const list = all.filter((pr) => (state.pairFilter === "active" ? pr.status !== "ended" : state.pairFilter === "ended" ? pr.status === "ended" : true));
  return `
    ${pigeonSubTabs("pairs")}
    <div class="section-head">
      <div><h2>الأزواج والتزاوجات</h2><p class="sub">كل زوج ببيضه وأفراخه ومتابعة الفقس المتوقع (${Number(DB.settings.incubate) || 18} يوم)</p></div>
      <div class="row">
        <button type="button" class="btn" data-act="breeding-lab">${icon("chart")} مختبر التزاوج</button>
        <button type="button" class="btn" data-act="print-nests">${icon("print")} كروت العيون</button>
        <button type="button" class="btn primary" data-act="pair-new">${icon("plus")} زوج جديد</button>
      </div>
    </div>

    <div class="toolbar">
      <button type="button" class="btn small ${state.pairFilter === "active" ? "primary" : ""}" data-act="pair-filter" data-filter="active">النشطة</button>
      <button type="button" class="btn small ${state.pairFilter === "ended" ? "primary" : ""}" data-act="pair-filter" data-filter="ended">المنتهية</button>
      <button type="button" class="btn small ${state.pairFilter === "all" ? "primary" : ""}" data-act="pair-filter" data-filter="all">الكل</button>
      <span class="muted small-text" style="margin-inline-start:auto">${list.length} زوج</span>
    </div>

    ${loftMapHTML()}
    ${bestPairsCardHTML()}

    ${
      list.length
        ? `<div class="pair-grid">${list.map(pairCardHTML).join("")}</div>`
        : `<div class="empty">
             <div class="empty-ico">${icon("heart")}</div>
             <h3>مفيش أزواج في القسم ده</h3>
             <p>ابدأ زوج جديد، وسجّل التبييض والفقس خطوة بخطوة.</p>
             <button type="button" class="btn primary" data-act="pair-new">+ زوج جديد</button>
           </div>`
    }`;
}

/* ───────────────────────── العرض: اليوميات ───────────────────────── */

function filteredLogs() {
  const q = norm(state.logQuery);
  return DB.logs
    .filter((l) => {
      if (state.logType && l.type !== state.logType) return false;
      if (state.logPigeon && l.pigeonId !== state.logPigeon) return false;
      if (state.logDate && l.date !== state.logDate) return false;
      if (q && !norm([l.title, l.details].join(" ")).includes(q)) return false;
      return true;
    })
    .sort(
      (a, b) =>
        String(b.date || "").localeCompare(String(a.date || "")) ||
        String(b.createdAt || "").localeCompare(String(a.createdAt || ""))
    );
}

function logItemHTML(l) {
  const t = LOG_TYPES[l.type] || LOG_TYPES.note;
  const p = pigeonById(l.pigeonId);
  const pr = pairById(l.pairId);
  const due = l.nextDue ? diffDays(todayISO(), l.nextDue) : null;
  const dueBadge = l.nextDue
    ? `<span class="badge ${due < 0 ? "st-dead" : due <= 7 ? "st-wait" : "st-alive"}" title="الميعاد الجاي">${icon(
        "alert"
      )} ${due < 0 ? "متأخر" : "الجاي"} ${fmtShort(l.nextDue)}</span>`
    : "";
  return `<li class="log-item">
    <span class="log-ico type-${l.type}">${icon(l.type === "egg" || l.type === "hatch" ? "egg" : l.type === "pair" ? "heart" : "note")}</span>
    <div class="log-body">
      <div class="log-top"><strong>${esc(l.title)}</strong><span class="type-chip type-${l.type}">${esc(t.label)}</span>${dueBadge}</div>
      <div class="log-meta">
        ${p ? pigeonLink(p) : ""}
        ${pr ? `<span>زوج ${pairLink(pr)}</span>` : ""}
        <span>${fmtDate(l.date)}</span>
      </div>
      ${l.details ? `<div class="log-details">${esc(l.details)}</div>` : ""}
    </div>
    <div class="log-actions">
      <button type="button" class="icon-btn sm" data-act="log-edit" data-id="${l.id}" title="تعديل">${icon("edit")}</button>
      <button type="button" class="icon-btn sm danger" data-act="log-del" data-id="${l.id}" title="حذف">${icon("trash")}</button>
    </div>
  </li>`;
}

function logListHTML() {
  const list = filteredLogs();
  if (!list.length) {
    return `<div class="empty">
      <div class="empty-ico">${icon("note")}</div>
      <h3>مفيش يوميات مطابقة</h3>
      <p>سجّل أي حاجة بتحصل: تبييض، فقس، تحصين، وزن، بيع…</p>
      <button type="button" class="btn primary" data-act="log-new">+ أضف يومية</button>
    </div>`;
  }
  const groups = new Map();
  list.forEach((l) => {
    if (!groups.has(l.date)) groups.set(l.date, []);
    groups.get(l.date).push(l);
  });
  return [...groups.keys()]
    .sort((a, b) => String(b).localeCompare(String(a)))
    .map((date) => {
      const items = groups.get(date);
      return `<section class="log-day">
        <div class="log-day-head"><h4>${fmtDay(date)}</h4><span class="line"></span><span class="count">${items.length}</span></div>
        <ul class="log-list">${items.map(logItemHTML).join("")}</ul>
      </section>`;
    })
    .join("");
}

function viewLogs() {
  return `
    ${logSubTabs("logs")}
    <div class="section-head">
      <div><h2>دفتر اليوميات</h2><p class="sub">كل اللي بيحصل في المزرعة يوم بيوم</p></div>
      <button type="button" class="btn primary" data-act="log-new">${icon("plus")} يومية كاملة</button>
    </div>

    <div class="tag-bar">
      ${QUICK_TAGS.map((t, i) => `<button type="button" class="tag-pill" data-act="quick-tag" data-tag="${i}">${esc(t.title)}</button>`).join("")}
    </div>

    <form class="card quick-log" id="quickLogForm">
      <input type="date" name="date" value="${todayISO()}" aria-label="التاريخ">
      <select name="type" aria-label="النوع">
        ${opt(Object.fromEntries(Object.entries(LOG_TYPES).map(([k, v]) => [k, v.label])), "note")}
      </select>
      <select name="pigeonId" aria-label="الحمامة">${pigeonOptions("", [], "— حمامة (اختياري) —")}</select>
      <input class="ql-title" name="title" placeholder="اكتب اللي حصل النهاردة… (مثال: تحصين كل الأفراخ)" aria-label="اليومية" required>
      <button type="submit" class="btn primary">${icon("plus")} إضافة</button>
    </form>

    <div class="log-filters">
      <div class="search" style="position:relative">${icon("search")}<input type="search" id="logSearch" placeholder="ابحث في اليوميات…" value="${esc(
        state.logQuery
      )}" style="padding-inline-start:36px"></div>
      <select id="logTypeFilter" aria-label="فلتر النوع">
        <option value="">كل الأنواع</option>
        ${Object.entries(LOG_TYPES)
          .map(([k, v]) => `<option value="${k}" ${k === state.logType ? "selected" : ""}>${esc(v.label)}</option>`)
          .join("")}
      </select>
      <select id="logPigeonFilter" aria-label="فلتر الحمامة">
        <option value="">كل الحمام</option>
        ${DB.pigeons
          .slice()
          .sort(byCode)
          .map((p) => `<option value="${p.id}" ${p.id === state.logPigeon ? "selected" : ""}>${esc(p.code)}${p.name ? " — " + esc(p.name) : ""}</option>`)
          .join("")}
      </select>
      <span class="muted small-text" id="logCount">${filteredLogs().length} يومية</span>
    </div>

    <div id="logListWrap">${logListHTML()}</div>`;
}

function refreshLogList() {
  const wrap = $("#logListWrap");
  if (!wrap) return;
  wrap.innerHTML = logListHTML();
  const c = $("#logCount");
  if (c) c.textContent = `${filteredLogs().length} يومية`;
}

/* ───────────────────────── العرض: الطيران (النش) ───────────────────────── */

const flightTimer = { startAt: 0, elapsed: 0, running: false };
let timerInterval = null;

const timerSeconds = () =>
  Math.floor((flightTimer.running ? Date.now() - flightTimer.startAt : flightTimer.elapsed) / 1000);

const fmtDuration = (sec) => `${String(Math.floor(sec / 60)).padStart(2, "0")}:${String(sec % 60).padStart(2, "0")}`;

function updateTimerUI() {
  const el = $("#timerDisplay");
  if (el) el.textContent = fmtDuration(timerSeconds());
  const start = $("#timerStart");
  if (start) start.disabled = flightTimer.running;
  const stop = $("#timerStop");
  if (stop) stop.disabled = !flightTimer.running;
}

function startTimer() {
  if (flightTimer.running) return;
  flightTimer.running = true;
  flightTimer.startAt = Date.now() - flightTimer.elapsed;
  if (!timerInterval) timerInterval = setInterval(updateTimerUI, 250);
  updateTimerUI();
}

function stopTimer() {
  if (!flightTimer.running) return;
  flightTimer.elapsed = Date.now() - flightTimer.startAt;
  flightTimer.running = false;
  updateTimerUI();
}

function resetTimer() {
  flightTimer.running = false;
  flightTimer.elapsed = 0;
  updateTimerUI();
}

function flightStats() {
  const list = DB.flights || [];
  const weekAgo = addDays(todayISO(), -7);
  const week = list.filter((f) => String(f.date || "") >= weekAgo);
  const totalMin = list.reduce((s, f) => s + (Number(f.minutes) || 0), 0);
  const weekMin = week.reduce((s, f) => s + (Number(f.minutes) || 0), 0);
  const morning = list.filter((f) => f.part === "morning").length;
  const evening = list.filter((f) => f.part === "evening").length;
  return {
    list,
    week,
    totalMin,
    weekMin,
    morning,
    evening,
    avg: list.length ? Math.round(totalMin / list.length) : 0,
  };
}

function viewFlight() {
  const s = flightStats();
  const birds = DB.pigeons.slice().sort(byCode);
  const list = s.list
    .slice()
    .sort(
      (a, b) =>
        String(b.date || "").localeCompare(String(a.date || "")) ||
        String(b.createdAt || "").localeCompare(String(a.createdAt || ""))
    );

  const rows = list.length
    ? list
        .map((f) => {
          const codes = (f.pigeonIds || [])
            .map((id) => pigeonById(id))
            .filter(Boolean)
            .map((p) => `<button type="button" class="link" data-act="pigeon-pedigree" data-id="${p.id}">${esc(p.code)}</button>`)
            .join(" · ");
          return `<li class="log-item">
            <span class="log-ico type-feed">${icon("bird")}</span>
            <div class="log-body">
              <div class="log-top">
                <strong>${esc(FLIGHT_PARTS[f.part] || "")} · ${Number(f.minutes) || 0} دقيقة</strong>
                <span class="type-chip type-feed">طيران</span>
              </div>
              <div class="log-meta">
                <span>${fmtDate(f.date)}</span>
                ${codes ? `<span>${codes}</span>` : ""}
              </div>
              ${f.notes ? `<div class="log-details">${esc(f.notes)}</div>` : ""}
            </div>
            <div class="log-actions">
              <button type="button" class="icon-btn sm danger" data-act="flight-del" data-id="${f.id}" title="حذف">${icon("trash")}</button>
            </div>
          </li>`;
        })
        .join("")
    : `<div class="empty">
         <div class="empty-ico">${icon("bird")}</div>
         <h3>لسه مفيش جلسات طيران</h3>
         <p>سجّل النش الصبح وآخر النهار، والساعة فوق بتحسبلك المدة لوحدها.</p>
       </div>`;

  return `
    ${logSubTabs("flight")}
    <div class="section-head">
      <div><h2>الطيران (النش)</h2><p class="sub">متابعة طيران الحمام الصبح وآخر النهار بالمدة وعدد الجلسات</p></div>
    </div>

    <div class="report-mini" style="margin-bottom:16px">
      <div><b>${s.week.length}</b><span>جلسة آخر أسبوع</span></div>
      <div><b>${s.weekMin}</b><span>دقيقة آخر أسبوع</span></div>
      <div><b>${s.avg}</b><span>متوسط الجلسة</span></div>
      <div><b>${s.morning} / ${s.evening}</b><span>صبح / آخر النهار</span></div>
    </div>

    <div class="dash-grid">
      <div class="stack">
        <section class="card">
          <div class="card-head"><h3>ساعة النش</h3><span class="muted small-text">اضغط بدء لما الحمام يطلع</span></div>
          <div class="card-body timer-box">
            <div class="timer-display" id="timerDisplay">00:00</div>
            <div class="row">
              <button type="button" class="btn primary" id="timerStart" data-act="timer-start">بدء</button>
              <button type="button" class="btn" id="timerStop" data-act="timer-stop">وقف</button>
              <button type="button" class="btn ghost" data-act="timer-reset">تصفير</button>
              <button type="button" class="btn" data-act="timer-use">حطها في النموذج</button>
            </div>
          </div>
        </section>

        <section class="card">
          <div class="card-head"><h3>تسجيل جلسة</h3></div>
          <div class="card-body">
            <form id="flightForm">
              <div class="form-grid">
                ${field("التاريخ", `<input type="date" name="date" value="${todayISO()}" required>`)}
                ${field("الفترة", `<select name="part">${opt(FLIGHT_PARTS, "morning")}</select>`)}
                ${field("المدة (دقايق)", `<input type="number" name="minutes" id="flightMinutes" min="1" max="600" placeholder="45" required>`)}
              </div>
              <div class="check-wrap">
                <div class="field-label">الحمام اللي طار <em>(اختياري)</em></div>
                <div class="check-grid">
                  ${
                    birds.length
                      ? birds
                          .map(
                            (p) =>
                              `<label class="check-chip"><input type="checkbox" name="pigeonIds" value="${p.id}"><span>${esc(
                                p.code
                              )}${p.name ? " · " + esc(p.name) : ""}</span></label>`
                          )
                          .join("")
                      : '<span class="muted small-text">سجّل حمام الأول عشان تقدر تحدد مين طار.</span>'
                  }
                </div>
              </div>
              <div style="margin-top:10px">
                ${field("ملاحظات", `<input name="notes" placeholder="الجو، الاتجاه، أي ملاحظة">`, true)}
              </div>
              <div class="row" style="margin-top:10px">
                <button class="btn primary" type="submit">${icon("plus")} سجّل جلسة الطيران</button>
              </div>
            </form>
          </div>
        </section>
      </div>

      <section class="card">
        <div class="card-head"><h3>سجل الطيران</h3><span class="muted small-text">${list.length} جلسة · ${Math.round(
          s.totalMin / 60
        )} ساعة</span></div>
        <div class="card-body">
          ${list.length ? `<ul class="log-list">${rows}</ul>` : rows}
        </div>
      </section>
    </div>`;
}

function handleFlightForm(form) {
  const fd = new FormData(form);
  const minutes = Number(fd.get("minutes"));
  if (!minutes || minutes <= 0) return toast("اكتب مدة الطيران بالدقايق.", "err");
  DB.flights.push({
    id: uid("f"),
    date: String(fd.get("date") || todayISO()),
    part: String(fd.get("part") || "morning"),
    minutes,
    pigeonIds: fd.getAll("pigeonIds").map(String),
    notes: String(fd.get("notes") || "").trim(),
    createdAt: NOW(),
  });
  if (!saveDB()) return;
  render();
  toast("اتسجلت جلسة الطيران.");
}

function exportFlightsCSV() {
  const rows = [["التاريخ", "الفترة", "المدة (دقايق)", "الحمام", "ملاحظات"]];
  (DB.flights || [])
    .slice()
    .sort((a, b) => String(a.date || "").localeCompare(String(b.date || "")))
    .forEach((f) => {
      const codes = (f.pigeonIds || [])
        .map((id) => pigeonById(id))
        .filter(Boolean)
        .map((p) => p.code)
        .join(" ");
      rows.push([f.date, FLIGHT_PARTS[f.part] || "", f.minutes, codes, f.notes || ""]);
    });
  download(`hamam-flights-${todayISO()}.csv`, toCSV(rows));
  toast("اتنزل سجل الطيران CSV.");
}

/* ───────────────────────── العرض: التقويم ───────────────────────── */

const CAL_KINDS = {
  log: { label: "اليوميات" },
  egg: { label: "البيض والفقس" },
  vaccine: { label: "التحصينات" },
  task: { label: "مهام المزرعة" },
  flight: { label: "الطيران" },
  race: { label: "السباقات" },
  challenge: { label: "التحديات" },
};

const CAL_DOW = ["السبت", "الأحد", "الاثنين", "الثلاثاء", "الأربعاء", "الخميس", "الجمعة"];

function shiftMonth(month, delta) {
  const [y, m] = String(month || todayISO().slice(0, 7)).split("-").map(Number);
  const d = new Date(y, m - 1 + delta, 1);
  return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0");
}

function weekStart(iso) {
  const d = parseISO(iso || todayISO());
  const offset = (d.getDay() + 1) % 7; // السبت أول الأسبوع
  d.setDate(d.getDate() - offset);
  return toISO(d);
}

function calCells(month) {
  const [y, m] = month.split("-").map(Number);
  const first = new Date(y, m - 1, 1);
  const offset = (first.getDay() + 1) % 7; // السبت أول الأسبوع
  const out = [];
  for (let i = 0; i < 42; i++) {
    const d = new Date(y, m - 1, 1 - offset + i);
    out.push({ iso: toISO(d), day: d.getDate(), inMonth: d.getMonth() === m - 1 });
  }
  return out;
}

function calendarEvents(rangeStart, rangeEnd) {
  const start = rangeStart || todayISO();
  const end = rangeEnd || addDays(start, 41);
  const map = new Map();
  const add = (date, ev) => {
    const d = String(date || "").slice(0, 10);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(d)) return;
    if (!map.has(d)) map.set(d, []);
    map.get(d).push(ev);
  };

  DB.logs.forEach((l) => {
    const p = pigeonById(l.pigeonId);
    const pr = pairById(l.pairId);
    add(l.date, {
      kind: "log",
      cls: `type-${l.type || "note"}`,
      label: l.title || (LOG_TYPES[l.type] || LOG_TYPES.note).label,
      sub: [(LOG_TYPES[l.type] || LOG_TYPES.note).label, p ? p.code : "", pr ? pairLabel(pr) : ""].filter(Boolean).join(" · "),
      act: p ? "pigeon-pedigree" : pr ? "pair-open" : "",
      id: p ? p.id : pr ? pr.id : "",
    });
  });

  DB.pairs.forEach((pr) => {
    (pr.eggs || []).forEach((eg) => {
      if (eg.status === "hatched" || eg.status === "failed") return;
      add(eggDue(eg), {
        kind: "egg",
        cls: "k-egg",
        label: "فقس متوقع",
        sub: pairLabel(pr) + (eg.date ? " · تبييض " + fmtShort(eg.date) : ""),
        act: "pair-open",
        id: pr.id,
      });
    });
  });

  DB.pigeons.forEach((p) => {
    (p.vaccines || []).forEach((v) => {
      if (!v.nextDue) return;
      add(v.nextDue, {
        kind: "vaccine",
        cls: "k-vaccine",
        label: "تحصين " + v.name,
        sub: pigeonLabel(p),
        act: "pigeon-pedigree",
        id: p.id,
      });
    });
  });

  DB.farm.tasks.forEach((t) => {
    const every = Math.max(1, Number(t.every) || 1);
    let day = t.lastDone ? addDays(t.lastDone, every) : todayISO();
    let guard = 0;
    while (day < start && guard++ < 5000) day = addDays(day, every);
    guard = 0;
    while (day <= end && guard++ < 400) {
      const late = day < todayISO();
      add(day, {
        kind: "task",
        cls: "k-task",
        label: (late ? "متأخرة: " : "") + t.title,
        sub: `مهمة كل ${every} يوم${t.lastDone ? " · آخر مرة " + fmtShort(t.lastDone) : " · لسه مااتعملتش"}`,
        act: "tab",
        view: "farm",
      });
      day = addDays(day, every);
    }
  });

  DB.flights.forEach((f) => {
    add(f.date, {
      kind: "flight",
      cls: "k-flight",
      label: "طيران " + (FLIGHT_PARTS[f.part] || ""),
      sub: `${f.minutes || 0} دقيقة · ${(f.pigeonIds || []).length} حمامة`,
      act: "tab",
      view: "flight",
    });
  });

  DB.races.forEach((race) => {
    add(race.date, {
      kind: "race",
      cls: "k-race",
      label: "سباق: " + race.name,
      sub: `${Number(race.distanceKm) || 0} كم · ${(race.entries || []).length} مشاركة`,
      act: "race-open",
      id: race.id,
    });
  });

  DB.challenges.forEach((c) => {
    add(c.date, {
      kind: "challenge",
      cls: "k-challenge",
      label: "تحدي: " + c.title,
      sub: [CHALLENGE_TYPES[c.type] || "", c.judge || ""].filter(Boolean).join(" · "),
      act: "challenge-open",
      id: c.id,
    });
  });

  return map;
}

function viewCalendar() {
  const mode = state.calendarMode || "month";
  const month = state.calendarMonth || todayISO().slice(0, 7);
  const selected = state.calendarDate || todayISO();
  const filters = state.calendarFilters || {};
  const visible = (ev) => filters[ev.kind] !== false;
  const today = todayISO();

  const cells = calCells(month);
  const weekDays = Array.from({ length: 7 }, (_, i) => addDays(weekStart(selected), i));
  const rangeStart = mode === "week" ? weekDays[0] : mode === "list" ? month + "-01" : cells[0].iso;
  const rangeEnd =
    mode === "week"
      ? weekDays[6]
      : mode === "list"
        ? addDays(addDays(month + "-01", 32).slice(0, 7) + "-01", -1)
        : cells[cells.length - 1].iso;

  const events = calendarEvents(rangeStart, rangeEnd);
  const rangeEvents = [...events.values()].reduce((n, evs) => n + evs.filter(visible).length, 0);
  const dayEvents = (events.get(selected) || []).filter(visible);

  const calChip = (ev) =>
    `<span class="cal-ev ${ev.cls}" title="${esc(ev.label + (ev.sub ? " — " + ev.sub : ""))}">${esc(ev.label)}</span>`;

  const calItem = (ev) => `<li class="cal-item ${ev.cls}">
    <span class="cal-dot"></span>
    <div class="cal-item-main"><strong>${esc(ev.label)}</strong><span>${esc(ev.sub || "")}</span></div>
    ${
      ev.act
        ? `<button type="button" class="btn small ghost" data-act="${ev.act}" data-id="${esc(ev.id || "")}" ${
            ev.view ? `data-view="${ev.view}"` : ""
          }>فتح</button>`
        : ""
    }
  </li>`;

  const monthGrid = `<div class="cal-grid">
    ${CAL_DOW.map((d) => `<div class="cal-dow">${d}</div>`).join("")}
    ${cells
      .map((c) => {
        const evs = (events.get(c.iso) || []).filter(visible);
        return `<button type="button" class="cal-cell ${c.inMonth ? "" : "out"} ${c.iso === today ? "today" : ""} ${
          c.iso === selected ? "sel" : ""
        }" data-act="cal-select" data-date="${c.iso}">
          <span class="cal-day">${c.day}</span>
          <span class="cal-evs">${evs.slice(0, 3).map(calChip).join("")}${evs.length > 3 ? `<span class="cal-more">+${evs.length - 3}</span>` : ""}</span>
        </button>`;
      })
      .join("")}
  </div>`;

  const weekHTML = `<div class="cal-week">
    ${weekDays
      .map((iso) => {
        const evs = (events.get(iso) || []).filter(visible);
        return `<button type="button" class="cal-wday ${iso === today ? "today" : ""} ${
          iso === selected ? "sel" : ""
        }" data-act="cal-select" data-date="${iso}">
          <span class="cal-wday-head"><b>${DAYS[parseISO(iso).getDay()]}</b><span>${fmtShort(iso)}</span></span>
          <span class="cal-evs">${evs.slice(0, 8).map(calChip).join("")}${evs.length > 8 ? `<span class="cal-more">+${evs.length - 8}</span>` : ""}</span>
        </button>`;
      })
      .join("")}
  </div>`;

  const listDays = [...events.keys()].filter((d) => (events.get(d) || []).some(visible)).sort();
  const listHTML = listDays.length
    ? `<div class="cal-agenda">${listDays
        .map(
          (iso) => `<div class="cal-agenda-day">
            <div class="cal-agenda-head"><strong>${fmtDay(iso)}</strong><span class="muted small-text">${
              (events.get(iso) || []).filter(visible).length
            }</span></div>
            <ul class="cal-list">${(events.get(iso) || []).filter(visible).map(calItem).join("")}</ul>
          </div>`
        )
        .join("")}</div>`
    : `<div class="empty"><div class="empty-ico">📅</div><h3>مفيش أحداث في الفترة دي</h3><p>جرّب شهر تاني أو فك فلتر من الفلاتر فوق.</p></div>`;

  const modeBtn = (m, label) =>
    `<button type="button" class="cal-mode ${mode === m ? "active" : ""}" data-act="cal-mode" data-mode="${m}">${label}</button>`;

  return `
    ${logSubTabs("calendar")}
    <div class="section-head">
      <div><h2>تقويم الدفتر</h2><p class="sub">كل أحداثك في مكان واحد: يوميات، فقس متوقع، تحصينات، مهام، طيران، وتحديات</p></div>
      <span class="badge">${rangeEvents} حدث في الفترة المعروضة</span>
    </div>

    <div class="cal-toolbar">
      <button type="button" class="icon-btn" data-act="cal-move" data-dir="-1">›</button>
      <strong class="cal-month">${mode === "week" ? `${fmtShort(weekDays[0])} – ${fmtShort(weekDays[6])}` : monthName(month)}</strong>
      <button type="button" class="icon-btn" data-act="cal-move" data-dir="1">‹</button>
      <button type="button" class="btn small ghost" data-act="cal-move" data-dir="0">${mode === "week" ? "الأسبوع ده" : "الشهر ده"}</button>
      <div class="cal-modes">${modeBtn("month", "شهري")}${modeBtn("week", "أسبوعي")}${modeBtn("list", "قايمة")}</div>
      <span class="spacer"></span>
      <div class="cal-filters">
        ${Object.entries(CAL_KINDS)
          .map(
            ([k, v]) =>
              `<button type="button" class="cal-filter k-${k} ${filters[k] !== false ? "on" : ""}" data-act="cal-filter" data-kind="${k}">${esc(v.label)}</button>`
          )
          .join("")}
      </div>
    </div>

    ${mode === "month" ? monthGrid : mode === "week" ? weekHTML : listHTML}

    ${mode === "list" ? "" : `<section class="card" style="margin-top:16px">
      <div class="card-head"><h3>${fmtDay(selected)}</h3><span class="muted small-text">${dayEvents.length} حدث</span></div>
      <div class="card-body">
        ${
          dayEvents.length
            ? `<ul class="cal-list">${dayEvents
                .map(
                  (ev) => `<li class="cal-item ${ev.cls}">
                    <span class="cal-dot"></span>
                    <div class="cal-item-main"><strong>${esc(ev.label)}</strong><span>${esc(ev.sub || "")}</span></div>
                    ${
                      ev.act
                        ? `<button type="button" class="btn small ghost" data-act="${ev.act}" data-id="${esc(ev.id || "")}" ${
                            ev.view ? `data-view="${ev.view}"` : ""
                          }>فتح</button>`
                        : ""
                    }
                  </li>`
                )
                .join("")}</ul>`
            : `<p class="help">مفيش أحداث في اليوم ده. اختار يوم تاني من التقويم فوق.</p>`
        }
      </div>
    </section>`}`;
}

/* ───────────────────────── العرض: السباقات ───────────────────────── */

const RACE_POINTS = (rank) => Math.max(10, 100 - (rank - 1) * 10);

function parseRaceTime(text) {
  const s = String(text || "").trim().replace(/[،,]/g, ".");
  if (!s) return null;
  const parts = s.split(":").map((x) => Number(x.trim()));
  if (parts.some((x) => !isFinite(x) || x < 0)) return null;
  if (parts.length === 1) return parts[0]; // دقايق
  if (parts.length === 2) return parts[0] + parts[1] / 60; // دقايق:ثواني
  if (parts.length === 3) return parts[0] * 60 + parts[1] + parts[2] / 60; // ساعات:دقايق:ثواني
  return null;
}

function fmtRaceTime(min) {
  const totalSec = Math.round((Number(min) || 0) * 60);
  const h = Math.floor(totalSec / 3600);
  const mm = Math.floor((totalSec % 3600) / 60);
  const ss = totalSec % 60;
  return (h ? h + ":" + String(mm).padStart(2, "0") : mm) + ":" + String(ss).padStart(2, "0");
}

function raceSpeed(race, entry) {
  const minutes = Number(entry.minutes) || 0;
  const km = Number(race.distanceKm) || 0;
  if (!minutes || !km) return 0;
  return (km * 1000) / minutes; // متر/دقيقة
}

function raceRanked(race) {
  return (race.entries || [])
    .slice()
    .sort((a, b) => raceSpeed(race, b) - raceSpeed(race, a) || String(a.createdAt || "").localeCompare(String(b.createdAt || "")));
}

function raceStandings() {
  const map = new Map();
  DB.races.forEach((race) => {
    raceRanked(race).forEach((e, i) => {
      const p = pigeonById(e.pigeonId);
      if (!p) return;
      const cur = map.get(p.id) || { pigeon: p, points: 0, races: 0, wins: 0, best: 0 };
      cur.points += RACE_POINTS(i + 1);
      cur.races++;
      if (i === 0) cur.wins++;
      cur.best = Math.max(cur.best, raceSpeed(race, e));
      map.set(p.id, cur);
    });
  });
  return [...map.values()].sort((a, b) => b.points - a.points || b.best - a.best);
}

function raceDetailHTML(r) {
  const ranked = raceRanked(r);
  const closed = r.status === "closed";
  return `<section class="card challenge-card">
    <div class="card-head">
      <h3>${esc(r.name)} <span class="badge ${closed ? "st-ended" : "st-alive"}">${closed ? "مقفول" : "مفتوح"}</span></h3>
      <div class="row">
        <span class="muted small-text">${fmtDate(r.date)}${r.place ? " · " + esc(r.place) : ""} · ${Number(r.distanceKm) || 0} كم</span>
        <button type="button" class="icon-btn" data-act="race-close-detail" title="إغلاق">${icon("x")}</button>
      </div>
    </div>
    <div class="card-body stack">
      ${
        closed
          ? '<p class="help">السباق مقفول — مفيش مشاركات جديدة. تقدر تفتحه تاني من الأزرار تحت.</p>'
          : `<form id="raceEntryForm" class="form-grid compact">
              ${field("الحمامة", `<select name="pigeonId">${pigeonOptions("", [], "— اختار حمامة —")}</select>`)}
              ${field("زمن الطيران", `<input name="time" placeholder="1:23:45 أو 45:30 أو بالدقايق" required>`)}
              ${field("ملاحظة", `<input name="note" placeholder="اختياري">`)}
              <div class="wide"><button class="btn small primary" type="submit">+ ضيف مشاركة</button></div>
            </form>`
      }

      <div class="table-wrap"><table class="data">
        <thead><tr><th>#</th><th>الحمامة</th><th>الزمن</th><th>السرعة</th><th>النقاط</th><th>ملاحظة</th><th></th></tr></thead>
        <tbody>
          ${
            ranked
              .map((e, i) => {
                const p = pigeonById(e.pigeonId);
                return `<tr>
                  <td>${i === 0 ? "🥇" : i === 1 ? "🥈" : i === 2 ? "🥉" : i + 1}</td>
                  <td>${
                    p
                      ? `<button type="button" class="code-chip" data-act="pigeon-pedigree" data-id="${p.id}">${esc(p.code)}</button>
                         <span class="cell-sub">${esc(p.name || "")}</span>`
                      : '<span class="muted">حمامة محذوفة</span>'
                  }</td>
                  <td>${fmtRaceTime(e.minutes)}</td>
                  <td><b>${Math.round(raceSpeed(r, e))}</b> م/د</td>
                  <td>${RACE_POINTS(i + 1)}</td>
                  <td class="cell-sub">${esc(e.note || "")}</td>
                  <td><button type="button" class="icon-btn sm danger" data-act="race-entry-del" data-id="${e.id}" title="حذف">${icon("trash")}</button></td>
                </tr>`;
              })
              .join("") || '<tr><td colspan="7" class="muted">لسه مفيش مشاركات.</td></tr>'
          }
        </tbody>
      </table></div>

      <div class="row">
        <button type="button" class="btn small" data-act="race-print" data-id="${r.id}">${icon("print")} طباعة النتيجة</button>
        <button type="button" class="btn small" data-act="race-csv" data-id="${r.id}">${icon("download")} CSV</button>
        <button type="button" class="btn small" data-act="race-toggle" data-id="${r.id}">${closed ? "افتح السباق" : "اقفل السباق"}</button>
        <button type="button" class="btn small danger" data-act="race-del" data-id="${r.id}">${icon("trash")} حذف السباق</button>
      </div>
    </div>
  </section>`;
}

function viewRaces() {
  const races = DB.races.slice().sort((a, b) => String(b.date || "").localeCompare(String(a.date || "")));
  const current = state.raceId ? DB.races.find((r) => r.id === state.raceId) : null;
  const standings = raceStandings();

  const listHTML = races.length
    ? `<div class="challenge-grid">${races
        .map((r) => {
          const ranked = raceRanked(r);
          const win = ranked[0];
          const wp = win ? pigeonById(win.pigeonId) : null;
          return `<button type="button" class="challenge-item ${current && current.id === r.id ? "active" : ""}" data-act="race-open" data-id="${r.id}">
            <strong>${esc(r.name)}</strong>
            <span>${fmtDate(r.date)} · ${Number(r.distanceKm) || 0} كم · ${(r.entries || []).length} مشاركة · ${
              r.status === "closed" ? "مقفول" : "مفتوح"
            }</span>
            <em>${wp ? "🥇 " + esc(pigeonLabel(wp)) + " (" + Math.round(raceSpeed(r, win)) + " م/د)" : "لسه مفيش نتائج"}</em>
          </button>`;
        })
        .join("")}</div>`
    : `<div class="empty"><div class="empty-ico">🏁</div><h3>لسه مفيش سباقات</h3><p>افتح سباق جديد وضيف نتايج الحمام فيه.</p></div>`;

  return `
    ${logSubTabs("races")}
    <div class="section-head">
      <div><h2>سباقات الحمام</h2><p class="sub">مسافة وزمن طيران، ترتيب تلقائي بالسرعة (متر/دقيقة)، ونقاط لترتيب الموسم</p></div>
    </div>

    <div class="farm-grid">
      <section class="card">
        <div class="card-head"><h3>سباق جديد</h3></div>
        <div class="card-body">
          <form id="raceForm" class="form-grid compact">
            ${field("اسم السباق", `<input name="name" placeholder="سباق القاهرة الكبير" required>`)}
            ${field("التاريخ", `<input type="date" name="date" value="${todayISO()}">`)}
            ${field("مكان الإطلاق", `<input name="place" placeholder="المحطة أو المنطقة">`)}
            ${field("المسافة (كم)", `<input type="number" name="distanceKm" min="1" step="0.5" placeholder="350" required>`)}
            ${field("ملاحظات", `<input name="notes" placeholder="اختياري">`, true)}
            <div class="wide"><button class="btn small primary" type="submit">+ افتح السباق</button></div>
          </form>
        </div>
      </section>

      <section class="card">
        <div class="card-head"><h3>🏆 ترتيب الموسم</h3><span class="muted small-text">${standings.length} حمامة</span></div>
        <div class="card-body">
          ${
            standings.length
              ? `<ul class="hof-list">${standings
                  .slice(0, 8)
                  .map(
                    (x, i) => `<li>
                      <span class="hof-rank">${i === 0 ? "🥇" : i === 1 ? "🥈" : i === 2 ? "🥉" : i + 1}</span>
                      <div class="hof-main"><strong>${esc(pigeonLabel(x.pigeon))}</strong><span>${x.races} سباق · ${x.wins} فوز · أفضل ${Math.round(
                      x.best
                    )} م/د</span></div>
                      <b class="hof-total">${x.points}</b>
                    </li>`
                  )
                  .join("")}</ul>`
              : '<p class="muted small-text">لسه مفيش نتايج مسجلة.</p>'
          }
        </div>
      </section>
    </div>

    ${listHTML}
    ${current ? raceDetailHTML(current) : ""}`;
}

function handleRaceForm(form) {
  const fd = new FormData(form);
  const name = String(fd.get("name") || "").trim();
  if (!name) return toast("اكتب اسم السباق.", "err");
  const race = {
    id: uid("rc"),
    name,
    date: String(fd.get("date") || todayISO()),
    place: String(fd.get("place") || "").trim(),
    distanceKm: Math.max(1, Number(fd.get("distanceKm")) || 0),
    notes: String(fd.get("notes") || "").trim(),
    status: "open",
    entries: [],
    createdAt: NOW(),
  };
  DB.races.push(race);
  state.raceId = race.id;
  saveDB();
  render();
  toast("اتفتح السباق — ضيف نتايج الحمام.");
}

function handleRaceEntry(form) {
  const race = DB.races.find((r) => r.id === state.raceId);
  if (!race) return;
  if (race.status === "closed") return toast("السباق مقفول.", "err");
  const fd = new FormData(form);
  const pigeonId = String(fd.get("pigeonId") || "");
  if (!pigeonId) return toast("اختار الحمامة.", "err");
  const minutes = parseRaceTime(fd.get("time"));
  if (!minutes || minutes <= 0) return toast("اكتب زمن صحيح (مثال 45:30 أو 1:23:45).", "err");
  if ((race.entries || []).some((e) => e.pigeonId === pigeonId)) return toast("الحمامة دي مسجلة في السباق بالفعل.", "err");
  race.entries.push({
    id: uid("re"),
    pigeonId,
    minutes,
    note: String(fd.get("note") || "").trim(),
    createdAt: NOW(),
  });
  saveDB();
  render();
  toast("اتسجلت نتيجة الحمامة.");
}

function printRace(race) {
  const ranked = raceRanked(race);
  $("#printSheet").innerHTML = `
    <div class="print-page receipt">
      <header class="print-head">
        <div><strong>${esc(DB.settings.farm || "دفتر الحمام")}</strong><span>نتيجة سباق</span></div>
        <div class="print-date">${fmtDate(race.date)}</div>
      </header>
      <h2 style="margin:6px 0 2px">${esc(race.name)}</h2>
      <p class="muted" style="margin:0 0 12px">${race.place ? esc(race.place) + " · " : ""}المسافة ${Number(race.distanceKm) || 0} كم · ${ranked.length} مشاركة</p>
      <table class="print-table">
        <thead><tr><th>#</th><th>الحمامة</th><th>المربي</th><th>الزمن</th><th>السرعة (م/د)</th><th>النقاط</th></tr></thead>
        <tbody>
          ${
            ranked
              .map((e, i) => {
                const p = pigeonById(e.pigeonId);
                return `<tr><td>${i + 1}</td><td>${esc(p ? p.code : "—")}</td><td>${esc(p ? p.name || "" : "")}</td><td>${fmtRaceTime(
                  e.minutes
                )}</td><td>${Math.round(raceSpeed(race, e))}</td><td>${RACE_POINTS(i + 1)}</td></tr>`;
              })
              .join("") || '<tr><td colspan="6">لا يوجد بيانات</td></tr>'
          }
        </tbody>
      </table>
      <p class="muted" style="margin-top:14px">${esc(DB.settings.owner || "")} · ${esc(DB.settings.farm || "")}</p>
    </div>`;
  window.print();
}

function exportRaceCSV(race) {
  const rows = [["الترتيب", "الكود", "الاسم", "الزمن (دقايق)", "السرعة م/د", "النقاط", "ملاحظة"]];
  raceRanked(race).forEach((e, i) => {
    const p = pigeonById(e.pigeonId);
    rows.push([i + 1, p ? p.code : "", p ? p.name : "", (Number(e.minutes) || 0).toFixed(2), Math.round(raceSpeed(race, e)), RACE_POINTS(i + 1), e.note || ""]);
  });
  download(`hamam-race-${race.date || todayISO()}.csv`, toCSV(rows));
  toast("اتنزلت نتيجة السباق CSV.");
}

/* ───────────────────────── العرض: المزرعة والرعاية ───────────────────────── */

const STOCK_KINDS = { feed: "أكل", med: "دوا / تحصين", other: "معدات" };
const INCOME_CATS = ["بيع حمام", "عربون", "بيع أفراخ", "مكافأة / جائزة", "أخرى"];
const EXPENSE_CATS = ["أكل", "دوا وتحصين", "معدات", "بناء الغية", "نقل", "أخرى"];

const WEATHER_TIPS = [
  "برد قارس — دفّي الغية، اقفل التيارات، وراقب أمراض التنفس.",
  "برد وتقلبات — حضانة البيض مهمة، ومتعرضش الحمام للهوا البارد.",
  "بداية الدفء — تحصين قبل موسم التزاوج وبدّل المية أكتر.",
  "اعتدال — موسم تزاوج قوي: زوّد الأكل والكالسيوم للنتايات.",
  "دفء — ظلل السطح عن الشمس المباشرة وضاعف المية النضيفة.",
  "حر — مية نضيفة ٢–٣ مرات، استحمام للحمام، وقلل الطيران وقت الظهيرة.",
  "حر شديد — تهوية قوية وتبريد، وخلي بالك من الأكل إنه مايتعفنش.",
  "حر ورطوبة — راقب الإسهال والأمراض المعوية ونضّف الأرضية باستمرار.",
  "بداية اعتدال — تحصين وتنضيف شامل قبل الشتاء.",
  "اعتدال — موسم تزاوج تاني: زوّد البروتين وراجع الأزواج.",
  "برودة خفيفة — سدّ التيارات وابدأ تدفيّة الليل.",
  "برد — دفّي الغية، مية فاترة، وراجع صحة الزغاليل الصغيرة.",
];

function taskDue(t) {
  const every = Math.max(1, Number(t.every) || 7);
  const base = t.lastDone || "";
  const next = base ? addDays(base, every) : todayISO();
  return { next, left: diffDays(todayISO(), next), every };
}

function stockAlerts() {
  const stock = (DB.farm && DB.farm.stock) || [];
  const today = todayISO();
  return stock
    .map((it) => {
      const qty = Number(it.qty) || 0;
      const min = Number(it.min) || 0;
      const low = min > 0 && qty <= min;
      const expired = it.expiry && it.expiry < today;
      const soon = it.expiry && !expired && diffDays(today, it.expiry) <= 14;
      return { it, low, expired, soon };
    })
    .filter((x) => x.low || x.expired || x.soon);
}

function stockListHTML() {
  const stock = (DB.farm && DB.farm.stock) || [];
  if (!stock.length) return '<p class="muted small-text">المخزن فاضي.</p>';
  const today = todayISO();
  return `<ul class="stock-list" data-sortable="stock">${stock
    .map((it) => {
      const qty = Number(it.qty) || 0;
      const min = Number(it.min) || 0;
      const low = min > 0 && qty <= min;
      const expired = it.expiry && it.expiry < today;
      const soon = it.expiry && !expired && diffDays(today, it.expiry) <= 14;
      return `<li data-stock-id="${esc(it.id)}">
        <span class="drag-handle" title="اسحب لترتيب المخزن">⠿</span>
        <span class="stock-ico">${it.kind === "med" ? "💊" : it.kind === "feed" ? "🌾" : "📦"}</span>
        <div class="stock-main">
          <strong>${esc(it.name)}</strong>
          <span>${qty} ${esc(it.unit || "")}${it.supplier ? " · " + esc(it.supplier) : ""}${it.expiry ? " · صلاحية " + fmtShort(it.expiry) : ""}</span>
        </div>
        ${low ? '<span class="badge st-wait">قرب يخلص</span>' : ""}
        ${expired ? '<span class="badge st-dead">منتهي</span>' : soon ? '<span class="badge st-wait">قرب ينتهي</span>' : ""}
        <button type="button" class="icon-btn sm" data-act="stock-use" data-id="${it.id}" title="استخدم ١">−</button>
        <button type="button" class="icon-btn sm danger" data-act="stock-del" data-id="${it.id}" title="حذف">${icon("trash")}</button>
      </li>`;
    })
    .join("")}</ul>`;
}

function taskListHTML() {
  const tasks = (DB.farm && DB.farm.tasks) || [];
  if (!tasks.length) return '<p class="muted small-text">مفيش مهام.</p>';
  return `<ul class="task-list" data-sortable="tasks">${tasks
    .map((t) => {
      const due = taskDue(t);
      const txt = due.left < 0 ? `متأخرة ${-due.left} يوم` : due.left === 0 ? "النهاردة" : `باقي ${due.left} يوم`;
      return `<li data-task-id="${esc(t.id)}">
        <span class="drag-handle" title="اسحب لترتيب المهام">⠿</span>
        <span class="task-ico">${due.left <= 0 ? "🔔" : "🗓️"}</span>
        <div class="task-main"><strong>${esc(t.title)}</strong><span>كل ${due.every} يوم · آخر مرة ${t.lastDone ? fmtShort(t.lastDone) : "—"}</span></div>
        <span class="badge ${due.left < 0 ? "st-dead" : due.left <= 0 ? "st-wait" : "st-alive"}">${txt}</span>
        <button type="button" class="btn small" data-act="task-done" data-id="${t.id}">تم النهاردة</button>
        <button type="button" class="icon-btn sm danger" data-act="task-del" data-id="${t.id}" title="حذف">${icon("trash")}</button>
      </li>`;
    })
    .join("")}</ul>`;
}

function incubatorListHTML() {
  const eggs = (DB.incubator && DB.incubator.eggs) || [];
  if (!eggs.length) return '<p class="muted small-text">الماكينة فاضية.</p>';
  const list = eggs.slice().sort((a, b) => String(b.date || "").localeCompare(String(a.date || "")));
  return `<ul class="stock-list">${list
    .map((eg) => {
      const pr = eg.pairId ? pairById(eg.pairId) : null;
      const due = incEggDue(eg);
      const left = diffDays(todayISO(), due);
      let badge = "";
      if (eg.status === "waiting") {
        const txt = left < 0 ? `متأخر ${-left} يوم` : left === 0 ? "الفقس النهاردة" : `باقي ${left} يوم`;
        badge = `<span class="badge ${left < 0 ? "st-dead" : left <= 2 ? "st-wait" : "st-alive"}">${txt}</span>`;
      } else if (eg.status === "hatched") {
        const ch = pigeonById(eg.chickId);
        badge = `<span class="badge st-alive">فقس ${fmtShort(eg.hatchDate)}</span>${
          ch ? ` <button type="button" class="link small-text" data-act="pigeon-pedigree" data-id="${ch.id}">${esc(ch.code)}</button>` : ""
        }`;
      } else {
        badge = '<span class="badge st-dead">تالف</span>';
      }
      const actions =
        eg.status === "waiting"
          ? `<button type="button" class="btn small" data-act="inc-hatch" data-id="${eg.id}">فقس</button>
             <button type="button" class="btn small" data-act="inc-fail" data-id="${eg.id}">تالف</button>`
          : "";
      return `<li>
        <span class="stock-ico">🥚</span>
        <div class="stock-main">
          <strong>بيضة ${fmtShort(eg.date)}${eg.note ? " · " + esc(eg.note) : ""}</strong>
          <span>${pr ? "من " + esc(pairLabel(pr)) : "بدون زوج"} · فقس متوقع ${fmtShort(due)} · كشاف ${fmtShort(
            addDays(eg.date, 5)
          )}–${fmtShort(addDays(eg.date, 7))}</span>
        </div>
        ${badge}
        <div class="egg-actions">${actions}<button type="button" class="icon-btn sm danger" data-act="inc-del" data-id="${eg.id}" title="حذف">${icon("trash")}</button></div>
      </li>`;
    })
    .join("")}</ul>`;
}

function handleIncAdd(form) {
  const fd = new FormData(form);
  DB.incubator.eggs.push({
    id: uid("ie"),
    date: String(fd.get("date") || todayISO()),
    pairId: String(fd.get("pairId") || ""),
    note: String(fd.get("note") || "").trim(),
    status: "waiting",
    hatchDate: "",
    chickId: "",
    createdAt: NOW(),
  });
  saveDB();
  render();
  toast("اتضافت البيضة للحضانة.");
}

async function hatchIncEgg(id) {
  const egg = DB.incubator.eggs.find((x) => x.id === id);
  if (!egg || egg.status !== "waiting") return;
  const pr = egg.pairId ? pairById(egg.pairId) : null;
  const ok = await askConfirm({
    title: "تسجيل فقس (حضانة)",
    message: `هيتسجل فرخ جديد بتاريخ النهاردة${pr ? ` من ${esc(pairLabel(pr))}` : ""}، ويتفتح فورًا عشان تكمّل بياناته.`,
    ok: "سجّل الفقس",
    danger: false,
  });
  if (!ok) return;
  const chick = createChick(pr || { id: "", maleId: "", femaleId: "" }, egg);
  egg.status = "hatched";
  egg.hatchDate = todayISO();
  egg.chickId = chick.id;
  saveDB();
  render();
  openPigeonForm(chick.id);
}

const incEggDue = (eg) => addDays(eg.date, Number(DB.settings.incubate) || 18);

function viewFarm() {
  const stock = DB.farm.stock || [];
  const tasks = DB.farm.tasks || [];
  const monthIdx = new Date().getMonth();
  const alerts = stockAlerts().length;
  const due = tasks.filter((t) => taskDue(t).left <= 0).length;

  return `
    ${farmSubTabs("farm")}
    <div class="section-head">
      <div><h2>المزرعة والرعاية</h2><p class="sub">حاسبة الأكل، المخزن، التنضيف والتطعيم، ومقاس الغية</p></div>
      <div class="row">
        ${alerts ? `<span class="badge st-dead">${alerts} تنبيه مخزن</span>` : ""}
        ${due ? `<span class="badge st-wait">${due} مهمة مستحقة</span>` : ""}
      </div>
    </div>

    <div class="farm-grid">
      <section class="card">
        <div class="card-head"><h3>🍽️ حاسبة الأكل</h3></div>
        <div class="card-body">
          <form id="feedCalcForm" class="form-grid compact">
            ${field("عدد الحمام", `<input type="number" name="count" min="0" value="${DB.pigeons.length || 0}">`)}
            ${field("جرام للفرد / يوم", `<input type="number" name="grams" min="1" value="30">`)}
            ${field("سعر الكيلو (اختياري)", `<input type="number" name="price" min="0" step="0.5" placeholder="جنيه">`)}
            <div class="wide"><button class="btn small primary" type="submit">احسب</button></div>
          </form>
          <div id="feedResult" class="calc-result muted small-text">اكتب الأرقام واضغط احسب.</div>
          <p class="help">تقديري: البالغ ٢٥–٣٥ جم يوميًا، والزغلول أقل. عدّل الرقم حسب أنواعك.</p>
        </div>
      </section>

      <section class="card">
        <div class="card-head"><h3>🏠 حاسبة مقاس الغية</h3></div>
        <div class="card-body">
          <form id="loftForm" class="form-grid compact">
            ${field("عدد الحمام", `<input type="number" name="count" min="1" value="${DB.pigeons.length || 10}">`)}
            ${field("م² للفرد", `<input type="number" name="per" min="0.1" step="0.05" value="0.35">`)}
            ${field("عدد العيون", `<input type="number" name="nests" min="0" value="${DB.pairs.length || Math.ceil(DB.pigeons.length / 2)}">`)}
            <div class="wide"><button class="btn small primary" type="submit">احسب</button></div>
          </form>
          <div id="loftResult" class="calc-result muted small-text">تقديري حسب عدد الحمام.</div>
          <p class="help">المساحة تقديرية — الغية الكبيرة أو المربى للزينة محتاجة مساحة أكتر للفرد.</p>
        </div>
      </section>

      <section class="card farm-wide">
        <div class="card-head"><h3>🧪 حاسبات الكلفة والفيتامينات</h3></div>
        <div class="card-body">
          <form id="mixForm" class="form-grid compact">
            ${field("وزن الخلطة (كجم)", `<input type="number" name="total" min="1" step="0.5" value="25">`)}
            ${["ذرة", "فول", "قمح", "بسلة", "قرطم"]
              .map((n, i) =>
                field(n + " %", `<input type="number" name="p${i}" min="0" max="100" value="${[40, 20, 15, 15, 10][i]}">`)
              )
              .join("")}
            <div class="wide"><button class="btn small primary" type="submit">احسب الخلطة</button></div>
          </form>
          <div id="mixResult" class="calc-result muted small-text">حدد الوزن والنسب.</div>
          <hr style="border:0;border-top:1px dashed var(--line);margin:12px 0">
          <form id="vitForm" class="form-grid compact">
            ${field("الجرعة لكل لتر (مل)", `<input type="number" name="perL" min="0.1" step="0.1" value="1">`)}
            ${field("عدد المساقي", `<input type="number" name="troughs" min="1" value="4">`)}
            ${field("لتر لكل سقاية", `<input type="number" name="liters" min="0.1" step="0.1" value="1">`)}
            <div class="wide"><button class="btn small primary" type="submit">احسب الجرعة</button></div>
          </form>
          <div id="vitResult" class="calc-result muted small-text">الجرعة على العبوة × عدد اللترات.</div>
          <div class="row" style="margin-top:8px">
            <button type="button" class="btn small" data-act="vit-start">بدأت الفيتامينات</button>
            <button type="button" class="btn small ghost" data-act="vit-clear">غيّرت المية</button>
            <span class="muted small-text">${vitWaterText()}</span>
          </div>
        </div>
      </section>

      <section class="card farm-wide">
        <div class="card-head"><h3>🍼 حاسبة الزق اليدوي والتدفئة</h3></div>
        <div class="card-body">
          <form id="handForm" class="inline-form">
            <input type="number" name="age" min="0" max="200" placeholder="عمر الزغلول بالأيام" required>
            <button class="btn small primary" type="submit">احسب</button>
          </form>
          <div id="handResult" class="calc-result muted small-text">اكتب العمر.</div>
          <p class="help">إرشادي — راجع مربي خبير للحالات الحرجة.</p>
        </div>
      </section>

      <section class="card farm-wide">
        <div class="card-head"><h3>📦 المخزن</h3><span class="muted small-text">${stock.length} صنف</span></div>
        <div class="card-body stack">
          <form id="stockForm" class="form-grid compact">
            ${field("النوع", `<select name="kind">${opt(STOCK_KINDS, "feed")}</select>`)}
            ${field("الاسم", `<input name="name" placeholder="ذرة، نيوكاسل…" required>`)}
            ${field("الكمية", `<input type="number" name="qty" min="0" step="0.1" value="1">`)}
            ${field("الوحدة", `<input name="unit" value="كجم" placeholder="كجم / علبة">`)}
            ${field("حد التنبيه", `<input type="number" name="min" min="0" step="0.1" value="1">`)}
            ${field("الصلاحية", `<input type="date" name="expiry">`)}
            ${field("المورد", `<input name="supplier" placeholder="اسم المورد">`)}
            <div class="wide"><button class="btn small primary" type="submit">+ أضف للمخزن</button></div>
          </form>
          ${stockListHTML()}
        </div>
      </section>

      <section class="card farm-wide">
        <div class="card-head"><h3>🥚 حضانة البيض (الماكينة)</h3><span class="muted small-text">${(DB.incubator.eggs || []).filter((e) => e.status === "waiting").length} / ${DB.incubator.capacity}</span></div>
        <div class="card-body stack">
          <form id="incSettingsForm" class="inline-form" style="margin:0">
            <label class="lab-mini">سعة الماكينة <input type="number" name="capacity" min="1" max="500" value="${DB.incubator.capacity}" style="max-width:90px"></label>
            <button class="btn small ghost" type="submit">حفظ السعة</button>
          </form>
          <form id="incAddForm" class="form-grid compact">
            ${field("تاريخ وضع البيضة", `<input type="date" name="date" value="${todayISO()}">`)}
            ${field("الزوج (اختياري)", `<select name="pairId">${pairOptions("", "— بدون —")}</select>`)}
            ${field("ملاحظة / رقم البيضة", `<input name="note" placeholder="مثال: بيضة رقم ٣">`)}
            <div class="wide"><button class="btn small primary" type="submit">+ ضيف البيضة للحضانة</button></div>
          </form>
          ${incubatorListHTML()}
          <p class="help">الفقس المتوقع بعد ${Number(DB.settings.incubate) || 18} يوم. قلّب البيض ٢–٣ مرات يوميًا وراقب الحرارة — وتقدر تضيف مهمة «تقليب البيض» في جدول الرعاية.</p>
        </div>
      </section>

      <section class="card farm-wide">
        <div class="card-head"><h3>🧹 جدول التنضيف والتطعيم</h3><span class="muted small-text">${tasks.length} مهمة</span></div>
        <div class="card-body stack">
          <form id="taskForm" class="inline-form">
            <input name="title" placeholder="مهمة جديدة… (مثال: تنظيف العشوش)" required>
            <input type="number" name="every" min="1" value="7" style="max-width:90px" title="كل كام يوم" aria-label="كل كام يوم">
            <button class="btn small primary" type="submit">+ أضف</button>
          </form>
          ${taskListHTML()}
        </div>
      </section>

      <section class="card farm-wide">
        <div class="card-head"><h3>🌡️ تنبيه الحر والبرد</h3><span class="muted small-text">حسب الشهر</span></div>
        <div class="card-body">
          <div class="weather-grid">
            ${MONTHS.map(
              (m, i) => `<div class="weather-cell ${i === monthIdx ? "now" : ""}">
                <strong>${esc(m)}${i === monthIdx ? " · دلوقتي" : ""}</strong>
                <span>${esc(WEATHER_TIPS[i])}</span>
              </div>`
            ).join("")}
          </div>
        </div>
      </section>
    </div>`;
}

/* ───────────────────────── العرض: الحسابات ───────────────────────── */

function viewFinance() {
  const fin = DB.finance;
  const tx = (fin.tx || [])
    .slice()
    .sort((a, b) => String(b.date || "").localeCompare(String(a.date || "")) || String(b.createdAt || "").localeCompare(String(a.createdAt || "")));
  const customers = fin.customers || [];
  const sum = (list) => list.reduce((s, x) => s + (Number(x.amount) || 0), 0);
  const totalIn = sum(tx.filter((x) => x.kind === "income"));
  const totalOut = sum(tx.filter((x) => x.kind === "expense"));
  const month = todayISO().slice(0, 7);
  const monthIn = sum(tx.filter((x) => x.kind === "income" && String(x.date || "").slice(0, 7) === month));
  const monthOut = sum(tx.filter((x) => x.kind === "expense" && String(x.date || "").slice(0, 7) === month));
  const fmtMoney = (n) => (Number(n) || 0).toLocaleString("ar-EG") + " ج";

  const rows = tx.length
    ? tx
        .slice(0, 60)
        .map((x) => {
          const p = pigeonById(x.pigeonId);
          return `<li class="tx-row">
            <span class="tx-ico ${x.kind}">${x.kind === "income" ? "+" : "−"}</span>
            <div class="tx-main">
              <strong>${x.no ? "#" + x.no + " · " : ""}${esc(x.category)} · ${fmtMoney(x.amount)}</strong>
              <span>${fmtDate(x.date)}${x.customer ? " · " + esc(x.customer) : ""}${p ? " · " + esc(p.code) : ""}${x.note ? " · " + esc(x.note) : ""}</span>
            </div>
            ${x.kind === "income" ? `<button type="button" class="icon-btn sm" data-act="receipt" data-id="${x.id}" title="طباعة إيصال">${icon("print")}</button>` : ""}
            <button type="button" class="icon-btn sm danger" data-act="tx-del" data-id="${x.id}" title="حذف">${icon("trash")}</button>
          </li>`;
        })
        .join("")
    : '<p class="muted small-text">مفيش عمليات مسجلة.</p>';

  return `
    ${farmSubTabs("finance")}
    <div class="section-head">
      <div><h2>الحسابات</h2><p class="sub">مصاريف ومكسب، سجل البيع والشرا، وإيصالات</p></div>
    </div>

    <div class="stat-grid">
      ${statCard("الرصيد الصافي", fmtMoney(totalIn - totalOut), "chart", "finance", "tone-green")}
      ${statCard("إيراد الشهر", fmtMoney(monthIn), "download", "finance", "tone-blue")}
      ${statCard("مصروف الشهر", fmtMoney(monthOut), "upload", "finance", "tone-amber")}
      ${statCard("عدد العمليات", tx.length, "people", "finance")}
    </div>

    <section class="card" style="margin-bottom:16px">
      <div class="card-head"><h3>📊 الإيراد والمصروف</h3><span class="muted small-text">آخر ٦ شهور</span></div>
      <div class="card-body"><div class="chart-box"><canvas id="finChart"></canvas></div></div>
    </section>

    ${portfolioHTML()}

    <div class="farm-grid">
      <section class="card farm-wide">
        <div class="card-head"><h3>➕ عملية جديدة</h3></div>
        <div class="card-body">
          <form id="financeForm" class="form-grid compact">
            ${field("النوع", `<select name="kind" id="finKind"><option value="income">إيراد</option><option value="expense">مصروف</option></select>`)}
            ${field("البند", `<select name="category" id="finCategory">${INCOME_CATS.map((c) => `<option value="${esc(c)}">${esc(c)}</option>`).join("")}</select>`)}
            ${field("المبلغ (جنيه)", `<input type="number" name="amount" min="0.5" step="0.5" required>`)}
            ${field("التاريخ", `<input type="date" name="date" value="${todayISO()}">`)}
            ${field("الزبون", `<input name="customer" placeholder="اسم الزبون (اختياري)">`)}
            ${field("الحمامة", `<select name="pigeonId">${pigeonOptions("", [], "— بدون —")}</select>`)}
            ${field("البيان", `<input name="note" placeholder="تفاصيل العملية">`, true)}
            <div class="wide"><button class="btn small primary" type="submit">+ سجّل العملية</button></div>
          </form>
        </div>
      </section>

      <section class="card farm-wide">
        <div class="card-head"><h3>📒 سجل العمليات</h3><span class="muted small-text">${tx.length} عملية</span></div>
        <div class="card-body stack"><ul class="tx-list">${rows}</ul></div>
      </section>

      <section class="card farm-wide">
        <div class="card-head"><h3>👥 دفتر الزباين</h3><span class="muted small-text">${customers.length}</span></div>
        <div class="card-body stack">
          <form id="customerForm" class="inline-form">
            <input name="name" placeholder="اسم الزبون" required>
            <input name="phone" placeholder="التليفون" type="tel">
            <button class="btn small primary" type="submit">+ أضف</button>
          </form>
          ${
            customers.length
              ? `<ul class="customer-list">${customers
                  .map(
                    (c) => `<li><strong>${esc(c.name)}</strong><span>${esc(c.phone || "")}</span>
                      <button type="button" class="icon-btn sm danger" data-act="customer-del" data-id="${c.id}" title="حذف">${icon("trash")}</button></li>`
                  )
                  .join("")}</ul>`
              : '<p class="muted small-text">مفيش زباين مسجلين.</p>'
          }
        </div>
      </section>
    </div>`;
}

/* ───────────────────────── الحسابات والرعاية: التنفيذ ───────────────────────── */

function handleFeedCalc(form) {
  const fd = new FormData(form);
  const count = Math.max(0, Number(fd.get("count")) || 0);
  const grams = Math.max(1, Number(fd.get("grams")) || 30);
  const price = Math.max(0, Number(fd.get("price")) || 0);
  const daily = count * grams;
  const weekly = (daily * 7) / 1000;
  const monthly = (daily * 30) / 1000;
  const cost = price ? monthly * price : 0;
  const box = $("#feedResult");
  if (box)
    box.innerHTML = `<div class="calc-chips">
      <span>في اليوم: <b>${daily.toLocaleString("ar-EG")} جم</b></span>
      <span>في الأسبوع: <b>${weekly.toFixed(2)} كجم</b></span>
      <span>في الشهر: <b>${monthly.toFixed(2)} كجم</b></span>
      ${cost ? `<span>تكلفة الشهر: <b>${cost.toLocaleString("ar-EG", { maximumFractionDigits: 1 })} جنيه</b></span>` : ""}
    </div>`;
}

function handleLoftCalc(form) {
  const fd = new FormData(form);
  const count = Math.max(1, Number(fd.get("count")) || 1);
  const per = Math.max(0.1, Number(fd.get("per")) || 0.35);
  const nests = Math.max(0, Number(fd.get("nests")) || 0);
  const area = count * per;
  const side = Math.sqrt(area);
  const box = $("#loftResult");
  if (box)
    box.innerHTML = `<div class="calc-chips">
      <span>المساحة: <b>${area.toFixed(1)} م²</b></span>
      <span>تقريبًا: <b>${side.toFixed(1)} × ${side.toFixed(1)} م</b></span>
      <span>عيون: <b>${nests}</b></span>
    </div>`;
}

function handleStockForm(form) {
  const fd = new FormData(form);
  const name = String(fd.get("name") || "").trim();
  if (!name) return toast("اكتب اسم الصنف.", "err");
  DB.farm.stock.push({
    id: uid("s"),
    kind: String(fd.get("kind") || "feed"),
    name,
    qty: Math.max(0, Number(fd.get("qty")) || 0),
    unit: String(fd.get("unit") || "").trim(),
    min: Math.max(0, Number(fd.get("min")) || 0),
    expiry: String(fd.get("expiry") || ""),
    supplier: String(fd.get("supplier") || "").trim(),
    createdAt: NOW(),
  });
  saveDB();
  render();
  toast("اتضاف للمخزن.");
}

function handleTaskForm(form) {
  const fd = new FormData(form);
  const title = String(fd.get("title") || "").trim();
  if (!title) return toast("اكتب اسم المهمة.", "err");
  DB.farm.tasks.push({
    id: uid("t"),
    title,
    every: Math.max(1, Number(fd.get("every")) || 7),
    lastDone: "",
    createdAt: NOW(),
  });
  saveDB();
  render();
  toast("اتضافت المهمة.");
}

function handleFinanceForm(form) {
  const fd = new FormData(form);
  const amount = Number(fd.get("amount"));
  if (!amount || amount <= 0) return toast("اكتب مبلغ صحيح.", "err");
  const kind = String(fd.get("kind") || "income");
  const no =
    kind === "income"
      ? DB.finance.tx.filter((x) => x.kind === "income").reduce((m, x) => Math.max(m, Number(x.no) || 0), 0) + 1
      : 0;
  DB.finance.tx.push({
    id: uid("m"),
    kind,
    no,
    category: String(fd.get("category") || "أخرى"),
    amount,
    date: String(fd.get("date") || todayISO()),
    customer: String(fd.get("customer") || "").trim(),
    pigeonId: String(fd.get("pigeonId") || ""),
    note: String(fd.get("note") || "").trim(),
    createdAt: NOW(),
  });
  saveDB();
  render();
  toast(kind === "income" && no ? `اتسجلت العملية — إيصال #${no}.` : "اتسجلت العملية.");
}

function handleCustomerForm(form) {
  const fd = new FormData(form);
  const name = String(fd.get("name") || "").trim();
  if (!name) return toast("اكتب اسم الزبون.", "err");
  DB.finance.customers.push({ id: uid("c"), name, phone: String(fd.get("phone") || "").trim(), createdAt: NOW() });
  saveDB();
  render();
  toast("اتضاف الزبون.");
}

function refreshFinCategories() {
  const kind = $("#finKind");
  const cat = $("#finCategory");
  if (!kind || !cat) return;
  const list = kind.value === "expense" ? EXPENSE_CATS : INCOME_CATS;
  cat.innerHTML = list.map((c) => `<option value="${esc(c)}">${esc(c)}</option>`).join("");
}

function printReceipt(tx) {
  if (!tx) return;
  const p = pigeonById(tx.pigeonId);
  const farm = DB.settings.farm || "دفتر الحمام";
  const father = p ? pigeonById(p.fatherId) : null;
  const mother = p ? pigeonById(p.motherId) : null;
  $("#printSheet").innerHTML = `
    <div class="print-page receipt">
      <div class="receipt-head">
        <div><strong>${esc(farm)}</strong><span>${esc(DB.settings.owner ? "المالك: " + DB.settings.owner : "")}</span></div>
        <div class="receipt-title">إيصال استلام</div>
      </div>
      <div class="receipt-no">رقم الإيصال: ${tx.no ? "#" + tx.no : esc(String(tx.id).slice(-6).toUpperCase())} · ${fmtDate(tx.date)}</div>
      <p class="receipt-line">استلمنا من السيد/السيدة: <b>${esc(tx.customer || "—")}</b></p>
      <p class="receipt-line">مبلغ وقدره: <b>${(Number(tx.amount) || 0).toLocaleString("ar-EG")} جنيه مصري</b></p>
      <p class="receipt-line">وذلك عن: <b>${esc(tx.category)}</b>${
        p
          ? ` — الحمامة <b>${esc(p.code)}${p.name ? " · " + esc(p.name) : ""}</b>${
              father || mother ? ` (أب: ${esc((father && father.code) || "—")} · أم: ${esc((mother && mother.code) || "—")})` : ""
            }`
          : ""
      }</p>
      ${tx.note ? `<p class="receipt-line">ملاحظات: ${esc(tx.note)}</p>` : ""}
      <div class="receipt-sign"><span>توقيع المستلم</span><span>ختم المزرعة</span></div>
      <div class="receipt-foot">شكرًا لتعاملكم مع ${esc(farm)}</div>
    </div>`;
  const sizeStyle = document.createElement("style");
  sizeStyle.textContent = "@page { size: A4 portrait; margin: 12mm; }";
  document.head.appendChild(sizeStyle);
  window.print();
  setTimeout(() => sizeStyle.remove(), 1500);
}

/* ───────────────────────── العرض: التحديات ───────────────────────── */

const CHALLENGE_TYPES = { beauty: "جمال", speed: "سرعة", weight: "وزن", production: "إنتاج", other: "أخرى" };

// معايير التحكيم الافتراضية لكل نوع (مجموعها ١٠٠) — الحكّم هو اللي بيدّي كل بند درجة.
const CHALLENGE_CRITERIA = {
  beauty: [["الشكل العام", 30], ["اللون والنقش", 25], ["الحجم والجسم", 20], ["الصحة والريش", 15], ["الوقفة والانطباع", 10]],
  speed: [["السرعة", 40], ["التحمّل", 30], ["الرجوع للبيت", 20], ["الانطباع", 10]],
  weight: [["الوزن", 50], ["الشكل", 30], ["الصحة", 20]],
  production: [["عدد الأفراخ", 40], ["نسبة الفقس", 30], ["الصحة", 20], ["الانتظام", 10]],
  other: [["التقييم العام", 100]],
};

function defaultCriteria(type) {
  return (CHALLENGE_CRITERIA[type] || CHALLENGE_CRITERIA.other).map(([label, max], i) => ({ id: "cr" + i, label, max }));
}

const challengeCriteria = (c) => (c.criteria && c.criteria.length ? c.criteria : defaultCriteria(c.type));

const breakdownText = (e) =>
  e && e.breakdown ? Object.keys(e.breakdown).map((k) => k + " " + e.breakdown[k]).join(" · ") : "";

function criteriaEditorHTML(c) {
  const criteria = challengeCriteria(c);
  return `<details class="crit-editor">
    <summary>معايير التحكيم (${criteria.length}) — عدّلها لو حابب</summary>
    <form id="challengeCriteriaForm" class="stack" style="gap:6px;margin-top:8px">
      ${criteria
        .map(
          (cr) => `<div class="crit-row">
            <input name="label_${cr.id}" value="${esc(cr.label)}" placeholder="اسم المعيار" required>
            <input type="number" name="max_${cr.id}" min="1" max="100" value="${cr.max}" style="max-width:80px" required title="الحد الأقصى">
            <button type="button" class="icon-btn sm danger" data-act="challenge-crit-del" data-id="${cr.id}" title="حذف المعيار">${icon("trash")}</button>
          </div>`
        )
        .join("")}
      <div class="row">
        <button class="btn small primary" type="submit">حفظ المعايير</button>
        <button type="button" class="btn small ghost" data-act="challenge-crit-reset">رجّع الافتراضي</button>
      </div>
      <p class="help">كل معيار له حد أقصى، والحكّم بيدّي فيه درجة. مجموع المشاركات بيتحسب من البنود دي.</p>
    </form>
  </details>`;
}

function hallOfFame(range = "all") {
  const from =
    range === "week" ? addDays(todayISO(), -7) : range === "month" ? addDays(todayISO(), -30) : "";
  const map = new Map();
  DB.challenges.forEach((c) => {
    if (from && String(c.date || "") < from) return;
    challengeRanked(c).forEach((e, i) => {
      const key = norm(e.breederCode || e.breederName || "مجهول");
      const item = map.get(key) || { name: "مجهول", code: "", total: 0, entries: 0, wins: 0, best: 0 };
      item.total += Number(e.score) || 0;
      item.entries++;
      item.best = Math.max(item.best, Number(e.score) || 0);
      if (i === 0) item.wins++;
      if (e.breederName) item.name = e.breederName;
      if (e.breederCode) item.code = e.breederCode;
      map.set(key, item);
    });
  });
  return [...map.values()].sort((a, b) => b.total - a.total || b.wins - a.wins);
}

/* ───────────────────────── هوية المربي الموقّعة والتحديات المدموجة ───────────────────────── */

const BREEDER_KEY_KEY = "pigeon-breeder-key.v1";

let BREEDER_IDENTITY = null;

function b64url(bytes) {
  let bin = "";
  bytes.forEach((b) => (bin += String.fromCharCode(b)));
  return btoa(bin).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function fromB64url(text) {
  const s = String(text || "").replace(/-/g, "+").replace(/_/g, "/");
  const bin = atob(s + "=".repeat((4 - (s.length % 4)) % 4));
  return Uint8Array.from(bin, (c) => c.charCodeAt(0));
}

async function sha256Hex(bytes) {
  const digest = await crypto.subtle.digest("SHA-256", bytes);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

const subtleAvailable = () => !!(window.crypto && crypto.subtle && crypto.subtle.generateKey && crypto.subtle.sign);

async function loadBreederIdentity() {
  if (BREEDER_IDENTITY) return BREEDER_IDENTITY;
  if (!subtleAvailable()) return null;
  try {
    const raw = localStorage.getItem(BREEDER_KEY_KEY);
    if (!raw) return null;
    const data = JSON.parse(raw);
    const priv = await crypto.subtle.importKey("jwk", data.priv, { name: "ECDSA", namedCurve: "P-256" }, false, ["sign"]);
    BREEDER_IDENTITY = { priv, code: String(data.code || ""), pub: String(data.pub || ""), at: data.at || "" };
    return BREEDER_IDENTITY;
  } catch (err) {
    return null;
  }
}

async function ensureBreederIdentity() {
  const existing = await loadBreederIdentity();
  if (existing) return existing;
  if (!subtleAvailable()) return null;
  try {
    const kp = await crypto.subtle.generateKey({ name: "ECDSA", namedCurve: "P-256" }, true, ["sign", "verify"]);
    const privJwk = await crypto.subtle.exportKey("jwk", kp.privateKey);
    const rawPub = new Uint8Array(await crypto.subtle.exportKey("raw", kp.publicKey));
    const pub = b64url(rawPub);
    const code = "BR-" + (await sha256Hex(rawPub)).slice(0, 8).toUpperCase();
    const priv = await crypto.subtle.importKey("jwk", privJwk, { name: "ECDSA", namedCurve: "P-256" }, false, ["sign"]);
    const data = { priv: privJwk, pub, code, at: NOW() };
    localStorage.setItem(BREEDER_KEY_KEY, JSON.stringify(data));
    BREEDER_IDENTITY = { priv, code, pub, at: data.at };
    return BREEDER_IDENTITY;
  } catch (err) {
    console.error(err);
    return null;
  }
}

const challengeKeyOf = (c) =>
  [String(c.title || "").trim(), c.type || "", c.date || "", String(c.judge || "").trim()].join("|");

function canonicalEntry(c, e) {
  return JSON.stringify({
    app: "hamam-challenge",
    v: 2,
    ch: challengeKeyOf(c),
    id: e.id,
    breederCode: e.breederCode || "",
    breederName: e.breederName || "",
    pigeonCode: e.pigeonCode || "",
    score: Number(e.score) || 0,
    breakdown: e.breakdown || {},
    note: e.note || "",
    createdAt: e.createdAt || "",
  });
}

async function signEntry(c, e) {
  const ident = await ensureBreederIdentity();
  if (!ident) return e;
  try {
    const sig = await crypto.subtle.sign(
      { name: "ECDSA", hash: "SHA-256" },
      ident.priv,
      new TextEncoder().encode(canonicalEntry(c, e))
    );
    e.sig = b64url(new Uint8Array(sig));
    e.pub = ident.pub;
    e.breederKey = ident.code;
  } catch (err) {
    console.error(err);
  }
  return e;
}

async function verifyEntry(c, e) {
  if (!e.sig || !e.pub || !subtleAvailable()) return false;
  try {
    const key = await crypto.subtle.importKey("raw", fromB64url(e.pub), { name: "ECDSA", namedCurve: "P-256" }, false, ["verify"]);
    return await crypto.subtle.verify(
      { name: "ECDSA", hash: "SHA-256" },
      key,
      fromB64url(e.sig),
      new TextEncoder().encode(canonicalEntry(c, e))
    );
  } catch (err) {
    return false;
  }
}

function legacyHash(text) {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0).toString(36);
}

function normalizeImportedEntry(raw) {
  if (!raw || typeof raw !== "object") return null;
  const base = {
    breederCode: String(raw.breederCode || ""),
    breederName: String(raw.breederName || ""),
    pigeonCode: String(raw.pigeonCode || ""),
    score: Number(raw.score) || 0,
    breakdown: raw.breakdown && typeof raw.breakdown === "object" ? raw.breakdown : null,
    note: String(raw.note || ""),
    createdAt: String(raw.createdAt || ""),
  };
  if (!base.breederCode && !base.breederName && !base.pigeonCode) return null;
  const id = String(raw.id || "").trim() || "ce-legacy-" + legacyHash(JSON.stringify(base));
  return {
    id,
    ...base,
    breederKey: String(raw.breederKey || ""),
    pub: String(raw.pub || ""),
    sig: String(raw.sig || ""),
  };
}

async function encodeChallenge(c) {
  const bytes = new TextEncoder().encode(
    JSON.stringify({
      app: "hamam-challenge",
      v: 2,
      title: c.title,
      type: c.type,
      date: c.date,
      judge: c.judge,
      criteria: challengeCriteria(c),
      entries: (c.entries || []).map((e) => ({
        id: e.id,
        breederCode: e.breederCode || "",
        breederName: e.breederName || "",
        pigeonCode: e.pigeonCode || "",
        score: Number(e.score) || 0,
        breakdown: e.breakdown || null,
        note: e.note || "",
        createdAt: e.createdAt || "",
        breederKey: e.breederKey || "",
        pub: e.pub || "",
        sig: e.sig || "",
      })),
    })
  );
  const gz = await gzipBytes(bytes);
  return gz ? "HC3." + b64url(gz) : "HC2." + b64url(bytes);
}

async function decodeChallenge(raw) {
  const text = String(raw || "").replace(/\s+/g, "");
  try {
    if (text.startsWith("HC1.")) return JSON.parse(decodeURIComponent(escape(atob(text.slice(4)))));
    if (text.startsWith("HC2.")) return JSON.parse(new TextDecoder().decode(fromB64url(text.slice(4))));
    if (text.startsWith("HC3.")) {
      const bytes = await gunzipBytes(fromB64url(text.slice(4)));
      if (!bytes) return null;
      return JSON.parse(new TextDecoder().decode(bytes));
    }
  } catch (err) {
    return null;
  }
  return null;
}

const challengeRanked = (c) =>
  (c.entries || []).slice().sort((a, b) => (Number(b.score) || 0) - (Number(a.score) || 0));

function codeBadge(code) {
  if (!code) return "";
  if (/^BR-/i.test(code)) return '<span class="badge" title="كود هوية مربي">هوية مربي</span>';
  const ok = window.PigeonLicense ? PigeonLicense.verify(code).ok : false;
  return ok
    ? '<span class="badge st-alive" title="كود صالح">✓ كود صالح</span>'
    : '<span class="badge st-ended" title="الكود مش متحقق منه">؟</span>';
}

function challengeDetailHTML(c) {
  const ranked = challengeRanked(c);
  const closed = c.status === "closed";
  const breeders = (DB.breeders || [])
    .slice()
    .sort((a, b) => String(a.name || "").localeCompare(String(b.name || ""), "ar"));
  return `<section class="card challenge-card">
    <div class="card-head">
      <h3>${esc(c.title)} <span class="badge">${esc(CHALLENGE_TYPES[c.type] || "")}</span>
        <span class="badge ${closed ? "st-ended" : "st-alive"}">${closed ? "مقفول" : "مفتوح"}</span></h3>
      <div class="row">
        <span class="muted small-text">${fmtDate(c.date)}${c.judge ? " · الحكّم: " + esc(c.judge) : ""}</span>
        <button type="button" class="icon-btn" data-act="challenge-close" title="إغلاق">${icon("x")}</button>
      </div>
    </div>
    <div class="card-body stack">
      ${
        closed
          ? '<p class="help">التحدي مقفول — مفيش مشاركات جديدة. تقدر تفتحه تاني من الأزرار تحت.</p>'
          : `<form id="challengeEntryForm" class="form-grid compact">
        ${
          breeders.length
            ? `<div class="wide lab-mini">اختيار سريع من دفتر المربين: <select id="breederQuick">
                <option value="">— اختار مربي —</option>
                ${breeders
                  .map(
                    (b, i) =>
                      `<option value="${i}" data-code="${esc(b.code || "")}" data-name="${esc(b.name || "")}">${esc(b.name)}${
                        b.code ? " · " + esc(b.code) : ""
                      }</option>`
                  )
                  .join("")}
              </select></div>`
            : ""
        }
        ${field("كود المربي", `<input name="breederCode" dir="ltr" value="${esc(BREEDER_IDENTITY ? BREEDER_IDENTITY.code : LICENSE ? LICENSE.code : "")}" placeholder="BR-XXXXXXXX أو HM-0001-XXXX">`)}
        ${field("اسم المربي", `<input name="breederName" value="${esc(DB.settings.owner || "")}" placeholder="اسم صاحب الغية">`)}
        ${field("كود/اسم الحمامة", `<input name="pigeonCode" placeholder="P-001 أو H-003">`)}
        ${challengeCriteria(c)
          .map((cr) =>
            field(`${esc(cr.label)} <em>(من ${cr.max})</em>`, `<input type="number" name="crit_${cr.id}" min="0" max="${cr.max}" step="0.5" required>`)
          )
          .join("")}
        ${field("ملاحظة", `<input name="note" placeholder="اختياري">`)}
        <div class="wide"><button class="btn small primary" type="submit">+ ضيف مشاركة</button></div>
      </form>`
      }

      ${criteriaEditorHTML(c)}

      <div class="table-wrap"><table class="data">
        <thead><tr><th>#</th><th>المربي</th><th>الكود</th><th>الحمامة</th><th>الدرجة</th><th>ملاحظة</th><th></th></tr></thead>
        <tbody>
          ${
            ranked
              .map(
                (e, i) => `<tr>
                  <td>${i === 0 ? "🥇" : i === 1 ? "🥈" : i === 2 ? "🥉" : i + 1}</td>
                  <td>${esc(e.breederName || "—")}</td>
                  <td><code dir="ltr">${esc(e.breederCode || "—")}</code> ${codeBadge(e.breederCode)} ${
                    e.sig ? '<span class="badge st-alive" title="المشاركة موقّعة بهوية المربي">✓ موقّعة</span>' : ""
                  }</td>
                  <td>${esc(e.pigeonCode || "—")}</td>
                  <td><b>${e.score}</b>${breakdownText(e) ? `<div class="cell-sub">${esc(breakdownText(e))}</div>` : ""}</td>
                  <td class="cell-sub">${esc(e.note || "")}</td>
                  <td><div class="actions">
                    <button type="button" class="icon-btn sm" data-act="challenge-cert" data-id="${e.id}" title="شهادة المشارك">${icon("print")}</button>
                    <button type="button" class="icon-btn sm danger" data-act="challenge-entry-del" data-id="${e.id}" title="حذف">${icon("trash")}</button>
                  </div></td>
                </tr>`
              )
              .join("") || '<tr><td colspan="7" class="muted">لسه مفيش مشاركات.</td></tr>'
          }
        </tbody>
      </table></div>

      <div class="row">
        <button type="button" class="btn small" data-act="challenge-print" data-id="${c.id}">${icon("print")} طباعة النتيجة</button>
        <button type="button" class="btn small" data-act="challenge-csv" data-id="${c.id}">${icon("download")} CSV</button>
        <button type="button" class="btn small" data-act="challenge-export" data-id="${c.id}">${icon("download")} تصدير كود</button>
        <button type="button" class="btn small" data-act="challenge-toggle" data-id="${c.id}">${closed ? "افتح التحدي" : "اقفل التحدي"}</button>
        <button type="button" class="btn small danger" data-act="challenge-del" data-id="${c.id}">${icon("trash")} حذف التحدي</button>
      </div>
    </div>
  </section>`;
}

function viewChallenges() {
  const all = DB.challenges.slice().sort((a, b) => String(b.date || "").localeCompare(String(a.date || "")));
  const list = all.filter((c) =>
    state.challengeFilter === "closed" ? c.status === "closed" : state.challengeFilter === "open" ? c.status !== "closed" : true
  );
  const current = state.challengeId ? DB.challenges.find((c) => c.id === state.challengeId) : null;
  const hof = hallOfFame(state.hofRange || "all");
  const breeders = (DB.breeders || []).slice().sort((a, b) => String(a.name || "").localeCompare(String(b.name || ""), "ar"));

  const listHTML = list.length
    ? `<div class="challenge-grid">${list
        .map((c) => {
          const ranked = challengeRanked(c);
          return `<button type="button" class="challenge-item ${current && current.id === c.id ? "active" : ""}" data-act="challenge-open" data-id="${c.id}">
            <strong>${esc(c.title)}</strong>
            <span>${esc(CHALLENGE_TYPES[c.type] || "")} · ${fmtDate(c.date)} · ${(c.entries || []).length} مشاركة · ${
              c.status === "closed" ? "مقفول" : "مفتوح"
            }</span>
            <em>${
              ranked[0] ? "🥇 " + esc(ranked[0].breederName || ranked[0].breederCode || "") + " (" + ranked[0].score + ")" : "لسه مفيش مشاركات"
            }</em>
          </button>`;
        })
        .join("")}</div>`
    : `<div class="empty"><div class="empty-ico">🏆</div><h3>لسه مفيش تحديات</h3><p>افتح تحدي جديد أو استورد كود من مربي تاني.</p></div>`;

  return `
    ${communitySubTabs("challenges")}
    <div class="section-head">
      <div><h2>التحديات</h2><p class="sub">تحدي بين المربين بالأكواد — درجات، ترتيب، شهادة للبطل، وتصدير ككود</p></div>
    </div>

    <div class="farm-grid">
      <section class="card">
        <div class="card-head"><h3>تحدي جديد</h3></div>
        <div class="card-body">
          <div class="row" style="margin-bottom:8px">
            ${Object.keys(CHALLENGE_TYPES)
              .filter((k) => k !== "other")
              .map(
                (k) =>
                  `<button type="button" class="tag-pill" data-act="challenge-template" data-type="${k}">قالب ${esc(
                    CHALLENGE_TYPES[k]
                  )}</button>`
              )
              .join("")}
          </div>
          <form id="challengeForm" class="form-grid compact">
            ${field("اسم التحدي", `<input name="title" placeholder="تحدي جمال الشتاء" required>`)}
            ${field("النوع", `<select name="type">${opt(CHALLENGE_TYPES, "beauty")}</select>`)}
            ${field("التاريخ", `<input type="date" name="date" value="${todayISO()}">`)}
            ${field("الحكّم / المنظّم", `<input name="judge" placeholder="اسمك" value="${esc(DB.settings.owner || "")}">`)}
            <div class="wide"><button class="btn small primary" type="submit">+ افتح التحدي</button></div>
          </form>
        </div>
      </section>

      <section class="card">
        <div class="card-head"><h3>استيراد تحدي بكود</h3></div>
        <div class="card-body">
          <form id="challengeImportForm" class="stack" style="gap:8px">
            <textarea name="code" rows="3" class="chat-code" placeholder="الصق كود التحدي هنا…"></textarea>
            <button class="btn small" type="submit">استيراد</button>
          </form>
          <p class="help">الكود بيتنسخ من صفحة تحدي عند مربي تاني وبيتبعتلك (واتساب أو أي طريقة). كله أوفلاين.</p>
        </div>
      </section>
    </div>

    <section class="card" style="margin-bottom:16px">
      <div class="card-head"><h3>👥 دفتر المربين</h3><span class="muted small-text">${breeders.length}</span></div>
      <div class="card-body stack">
        <form id="breederForm" class="inline-form">
          <input name="name" placeholder="اسم المربي" required>
          <input name="code" placeholder="كوده HM-..." dir="ltr">
          <input name="phone" placeholder="تليفون" type="tel">
          <button class="btn small primary" type="submit">+ أضف</button>
        </form>
        <div class="row">
          ${
            BREEDER_IDENTITY
              ? `<span class="badge st-alive">هويتك: ${esc(BREEDER_IDENTITY.code)} ✓</span>
                 <button type="button" class="btn small ghost" data-act="breeder-id-copy">نسخ كود الهوية</button>`
              : `<span class="muted small-text">هويتك الموقّعة على الجهاز ده: لسه مااتعملتش</span>
                 <button type="button" class="btn small" data-act="breeder-id-new">${icon("ring")} اعمل هويتي</button>`
          }
        </div>
        <p class="help">هويتك مفتاح بيتخزن على جهازك بس. المشاركات اللي بتوقّعها بيها أي حد يستقبلها يقدر يتأكد إنها منك انت مش من حد تاني.</p>
        ${
          breeders.length
            ? `<ul class="customer-list">${breeders
                .map(
                  (b) => `<li><strong>${esc(b.name)}</strong><span>${esc(b.code || "")}${b.phone ? " · " + esc(b.phone) : ""}</span>
                    <button type="button" class="icon-btn sm danger" data-act="breeder-del" data-id="${b.id}" title="حذف">${icon("trash")}</button></li>`
                )
                .join("")}</ul>`
            : '<p class="muted small-text">مفيش مربين مسجلين.</p>'
        }
      </div>
    </section>

    <section class="card" style="margin-bottom:16px">
      <div class="card-head"><h3>🎖️ استرداد وسام / سلالة</h3><span class="muted small-text">${(DB.medals || []).length} وسام</span></div>
      <div class="card-body stack">
        <form id="redeemForm" class="inline-form">
          <input name="code" class="chat-code" placeholder="الصق كود GIFT-…" dir="ltr">
          <button class="btn small primary" type="submit">استرداد</button>
        </form>
        <p class="help">الكود بيطلع من لوحة المالك (منح وسام أو سلالة) وبيتبعت للمربي.</p>
        ${
          (DB.medals || []).length
            ? `<ul class="medal-list">${DB.medals
                .slice()
                .reverse()
                .map(
                  (m) => `<li><span>🎖️</span><div><strong>${esc(m.title)}</strong><span>${fmtDate(m.date)}${
                    m.from ? " · للمربي " + esc(m.from) : ""
                  }</span></div></li>`
                )
                .join("")}</ul>`
            : ""
        }
        ${
          (DB.customStrains || []).length
            ? `<div class="ref-chips">${DB.customStrains.map((s) => `<span>🕊️ ${esc(s)}</span>`).join("")}</div>`
            : ""
        }
      </div>
    </section>

    <div class="toolbar">
      <button type="button" class="btn small ${state.challengeFilter === "all" ? "primary" : ""}" data-act="challenge-filter" data-filter="all">الكل</button>
      <button type="button" class="btn small ${state.challengeFilter === "open" ? "primary" : ""}" data-act="challenge-filter" data-filter="open">المفتوحة</button>
      <button type="button" class="btn small ${state.challengeFilter === "closed" ? "primary" : ""}" data-act="challenge-filter" data-filter="closed">المقفولة</button>
      <span class="muted small-text" style="margin-inline-start:auto">${list.length} من ${all.length}</span>
    </div>

    ${listHTML}

    ${
      hof.length
        ? `<section class="card">
            <div class="card-head"><h3>🏆 لوحة الشرف</h3><span class="muted small-text">${hof.length} مربي</span></div>
            <div class="card-body">
              <div class="row" style="margin-bottom:8px">
                ${[["all", "الكل"], ["month", "آخر شهر"], ["week", "آخر أسبوع"]]
                  .map(
                    ([r, l]) =>
                      `<button type="button" class="quick-pill ${(state.hofRange || "all") === r ? "active" : ""}" data-act="hof-range" data-range="${r}">${l}</button>`
                  )
                  .join("")}
              </div>
              <ul class="hof-list">${hof
              .slice(0, 8)
              .map(
                (x, i) => `<li>
                  <span class="hof-rank">${i === 0 ? "🥇" : i === 1 ? "🥈" : i === 2 ? "🥉" : i + 1}</span>
                  <div class="hof-main"><strong>${esc(x.name)}</strong><span>${x.code ? esc(x.code) + " · " : ""}${x.entries} مشاركة · ${x.wins} فوز · أفضل ${x.best}</span></div>
                  <b class="hof-total">${x.total}</b>
                </li>`
              )
              .join("")}</ul></div>
          </section>`
        : ""
    }

    ${current ? challengeDetailHTML(current) : ""}`;
}

function netEnabled() {
  try {
    return localStorage.getItem(NET_KEY) === "1";
  } catch (err) {
    return false;
  }
}

function setNetEnabled(on) {
  try {
    localStorage.setItem(NET_KEY, on ? "1" : "0");
  } catch (err) {
    /* ignore */
  }
  render();
}

function viewInternetTools() {
  const netOn = netEnabled();
  return `
    ${communitySubTabs("webtools")}
    <div class="section-head">
      <div><h2>أدوات الإنترنت</h2><p class="sub">معاينة صفحة جوه الدفتر أو فتحها في نافذة · التحقق من التحديثات</p></div>
      <span class="muted small-text">اختياري · v${APP_VERSION}</span>
    </div>

    <section class="card net-gate ${netOn ? "on" : ""}">
      <div class="card-body net-gate-body">
        <span class="net-gate-ico" aria-hidden="true">${netOn ? "🌐" : "🔌"}</span>
        <div class="net-gate-text">
          <strong>${netOn ? "النت مفعّل" : "النت مقفول"}</strong>
          <span>${
            netOn
              ? "أدوات الإنترنت شغالة دلوقتي — تقدر تقفلها في أي وقت والدفتر هيفضل شغال عادي."
              : "الدفتر كله شغال أوفلاين. فعّل النت بس لما تحتاج أدوات الإنترنت."
          }</span>
        </div>
        <button type="button" class="btn ${netOn ? "ghost" : "primary"}" data-act="net-toggle">${netOn ? "اقفل النت" : "فعّل النت"}</button>
      </div>
    </section>

    ${
      netOn
        ? `<section class="card">
            <div class="card-body stack">
              <form id="previewForm" class="inline-form">
                <input name="url" dir="ltr" placeholder="https://…" value="${esc(state.previewUrl)}">
                <button class="btn small" type="submit" name="mode" value="preview">معاينة</button>
                <button class="btn small" type="submit" name="mode" value="open">فتح في نافذة</button>
                ${state.previewUrl ? '<button class="btn small ghost" type="button" data-act="preview-clear">مسح</button>' : ""}
              </form>
              <div class="preview-box">
                ${
                  state.previewUrl
                    ? `<iframe src="${esc(state.previewUrl)}" title="معاينة الصفحة" referrerpolicy="no-referrer" loading="lazy"></iframe>`
                    : '<p class="help" style="padding:14px">الصق رابط صفحة واضغط «معاينة» — بتشتغل مع المواقع اللي بتسمح بالعرض جوا إطار، وغير كده استخدم «فتح في نافذة».</p>'
                }
              </div>
              <div class="row" style="align-items:center">
                <button type="button" class="btn small" data-act="check-update">${icon("download")} تحقق من التحديثات</button>
                <span class="small-text muted" id="updateResult">الإصدار الحالي ${APP_VERSION}</span>
              </div>
              <p class="help">رابط ملف التحديثات بيتحدد من إعدادات المزرعة في قسم البيانات.</p>
            </div>
          </section>`
        : `<section class="card">
            <div class="card-body">
              <p class="help">الأدوات دي محتاجة إنترنت: معاينة صفحة، فتح رابط، والتحقق من التحديثات. اضغط «فعّل النت» فوق عشان تظهر — وبراحتك تقفلها تاني.</p>
            </div>
          </section>`
    }`;
}

function handleChallengeForm(form) {
  const fd = new FormData(form);
  const title = String(fd.get("title") || "").trim();
  if (!title) return toast("اكتب اسم التحدي.", "err");
  const c = {
    id: uid("ch"),
    title,
    type: String(fd.get("type") || "beauty"),
    date: String(fd.get("date") || todayISO()),
    judge: String(fd.get("judge") || "").trim(),
    criteria: defaultCriteria(String(fd.get("type") || "beauty")),
    entries: [],
    createdAt: NOW(),
  };
  DB.challenges.push(c);
  state.challengeId = c.id;
  saveDB();
  render();
  toast("اتفتح التحدي.");
}

async function handleChallengeEntry(form) {
  const c = DB.challenges.find((x) => x.id === state.challengeId);
  if (!c) return;
  const fd = new FormData(form);
  const criteria = challengeCriteria(c);
  if (!criteria.length) return toast("مفيش معايير تحكيم.", "err");
  const breakdown = {};
  let total = 0;
  criteria.forEach((cr) => {
    const v = Math.max(0, Math.min(Number(cr.max) || 0, Number(fd.get("crit_" + cr.id)) || 0));
    breakdown[cr.label] = v;
    total += v;
  });
  const entry = {
    id: uid("ce"),
    breederCode: String(fd.get("breederCode") || "").trim() || (BREEDER_IDENTITY ? BREEDER_IDENTITY.code : ""),
    breederName: String(fd.get("breederName") || "").trim(),
    pigeonCode: String(fd.get("pigeonCode") || "").trim(),
    score: Math.round(total * 10) / 10,
    breakdown,
    note: String(fd.get("note") || "").trim(),
    createdAt: NOW(),
  };
  await signEntry(c, entry);
  c.entries.push(entry);
  saveDB();
  render();
  toast(entry.sig ? "اتضافت المشاركة واتوقّعت بهويتك." : "اتضافت المشاركة (من غير توقيع — مفيش هوية على الجهاز).");
}

async function importChallengeCode(code) {
  const data = await decodeChallenge(code);
  if (!data || data.app !== "hamam-challenge") return toast("الكود مش كود تحدي صحيح.", "err");

  const meta = {
    title: String(data.title || "تحدي مستورد"),
    type: CHALLENGE_TYPES[data.type] ? data.type : "beauty",
    date: String(data.date || todayISO()),
    judge: String(data.judge || ""),
    criteria: Array.isArray(data.criteria)
      ? data.criteria.filter((x) => x && x.id && x.label && Number(x.max) > 0)
      : defaultCriteria(data.type),
  };

  let c = DB.challenges.find((x) => challengeKeyOf(x) === challengeKeyOf(meta));
  if (!c) {
    c = Object.assign({ id: uid("ch"), entries: [], createdAt: NOW() }, meta);
    DB.challenges.push(c);
  }

  const have = new Set(c.entries.map((e) => e.id));
  let added = 0;
  let dup = 0;
  let bad = 0;
  let unsigned = 0;

  for (const raw of data.entries || []) {
    const e = normalizeImportedEntry(raw);
    if (!e) continue;
    if (have.has(e.id)) {
      dup++;
      continue;
    }
    if (e.sig && e.pub) {
      if (!(await verifyEntry(c, e))) {
        bad++;
        continue;
      }
    } else {
      unsigned++;
    }
    c.entries.push(e);
    have.add(e.id);
    added++;
  }

  state.challengeId = c.id;
  saveDB();
  render();

  const parts = [];
  if (added) parts.push(`اتضافت ${added} مشاركة`);
  if (dup) parts.push(`${dup} موجودة بالفعل`);
  if (bad) parts.push(`${bad} مرفوضة (توقيع غلط)`);
  if (unsigned) parts.push(`${unsigned} بدون توقيع`);
  toast(parts.length ? parts.join(" · ") : "مفيش مشاركات جديدة في الكود.");
  if (bad) toast(`${bad} مشاركة مرفوضة — التوقيع مش سليم.`, "err");
}

function printChallenge(c) {
  const ranked = challengeRanked(c);
  const win = ranked[0];
  $("#printSheet").innerHTML = `
    <div class="print-page receipt challenge-print">
      <header class="print-head">
        <div><strong>${esc(DB.settings.farm || "دفتر الحمام")}</strong><span>نتيجة تحدي الحمام</span></div>
        <div class="print-date">${fmtDate(c.date)}</div>
      </header>
      <div class="print-title">${esc(c.title)}</div>
      <div class="print-sub">${esc(CHALLENGE_TYPES[c.type] || "")}${c.judge ? " · الحكّم: " + esc(c.judge) : ""} · ${
        ranked.length
      } مشاركة</div>
      <table class="print-table">
        <thead><tr><th>المركز</th><th>المربي</th><th>كود المربي</th><th>الحمامة</th><th>الدرجة</th><th>ملاحظة</th></tr></thead>
        <tbody>
          ${
            ranked
              .map(
                (e, i) => `<tr><td>${i + 1}</td><td>${esc(e.breederName || "—")}</td><td>${esc(
                  e.breederCode || "—"
                )}</td><td>${esc(e.pigeonCode || "—")}</td><td>${e.score}</td><td>${esc(e.note || "")}${
                  breakdownText(e) ? (e.note ? " · " : "") + esc(breakdownText(e)) : ""
                }</td></tr>`
              )
              .join("") || '<tr><td colspan="6">مفيش مشاركات</td></tr>'
          }
        </tbody>
      </table>
      ${
        win
          ? `<div class="challenge-cert">
              <span class="cert-kicker">شهادة بطل</span>
              <strong>${esc(win.breederName || "المربي")}</strong>
              <span>كود: ${esc(win.breederCode || "—")} · الحمامة: ${esc(win.pigeonCode || "—")}</span>
              <span>المركز الأول بدرجة <b>${win.score}</b> في تحدي «${esc(c.title)}»</span>
              <span class="cert-date">${fmtDate(c.date)}</span>
            </div>`
          : ""
      }
    </div>`;
  window.print();
}

function exportChallengeCSV(c) {
  const rows = [["المركز", "المربي", "الكود", "الحمامة", "الدرجة", "التفاصيل", "ملاحظة"]];
  challengeRanked(c).forEach((e, i) =>
    rows.push([i + 1, e.breederName || "", e.breederCode || "", e.pigeonCode || "", e.score, breakdownText(e), e.note || ""])
  );
  download(`hamam-challenge-${todayISO()}.csv`, toCSV(rows));
  toast("اتنزلت نتيجة التحدي CSV.");
}

function printChallengeCertificate(c, e) {
  const ranked = challengeRanked(c);
  const rank = ranked.findIndex((x) => x.id === e.id) + 1;
  $("#printSheet").innerHTML = `
    <div class="print-page receipt cert-page">
      <div class="cert-frame">
        <div class="cert-head">
          <strong>${esc(DB.settings.farm || "دفتر الحمام")}</strong>
          <span>${fmtDate(c.date)}</span>
        </div>
        <div class="cert-title">شهادة مشاركة</div>
        <div class="cert-sub">تحدي «${esc(c.title)}» · ${esc(CHALLENGE_TYPES[c.type] || "")}</div>
        <div class="cert-name">${esc(e.breederName || "المربي")}</div>
        ${e.breederCode ? `<div class="cert-code" dir="ltr">${esc(e.breederCode)}</div>` : ""}
        <div class="cert-body">
          بحمامة <b>${esc(e.pigeonCode || "—")}</b><br>
          المركز <b>${rank || "—"}</b> من ${ranked.length} مشاركة بدرجة <b>${e.score}</b> من ١٠٠
        </div>
        ${breakdownText(e) ? `<div class="cert-breakdown">${esc(breakdownText(e))}</div>` : ""}
        <div class="cert-sign">
          <span>${esc(c.judge || "الحكّم")}</span>
          <span>${esc(DB.settings.owner || "المالك")}</span>
        </div>
      </div>
    </div>`;
  const sizeStyle = document.createElement("style");
  sizeStyle.textContent = "@page { size: A4 portrait; margin: 12mm; }";
  document.head.appendChild(sizeStyle);
  window.print();
  setTimeout(() => sizeStyle.remove(), 1500);
}

const CHAT_NAME_KEY = "pigeon-chat-name";
/* ───────────────────────── العرض: المحادثة الجماعية ───────────────────────── */

const CHAT_KEY = "pigeon-chat.v1";

const chat = {
  name: "",
  role: "", // hub | member
  room: "",
  offer: "",
  answer: "",
  pendingPc: null,
  conns: [], // { pc, dc, name }
  memberPc: null,
  channel: null,
  hostName: "",
  joinOpen: false,
  quickMode: false,
  quickCode: "",
  quickMemberId: "",
  quickTimer: null,
  quickPcs: {},
  quickOffered: {},
  peerVerified: false,
  peerSerial: 0,
  messages: [],
};

const encodeCode = (obj) => "PC1." + btoa(unescape(encodeURIComponent(JSON.stringify(obj))));

const decodeCode = (raw) => {
  const text = String(raw || "").replace(/\s+/g, "");
  if (!text.startsWith("PC1.")) return null;
  try {
    return JSON.parse(decodeURIComponent(escape(atob(text.slice(4)))));
  } catch (err) {
    return null;
  }
};

const chatConfig = () => ({ iceServers: [{ urls: ["stun:stun.l.google.com:19302"] }] });

function loadChatHistory() {
  try {
    const raw = localStorage.getItem(CHAT_KEY);
    const data = raw ? JSON.parse(raw) : null;
    return data && Array.isArray(data.messages) ? data.messages : [];
  } catch (err) {
    return [];
  }
}

function persistChat() {
  try {
    const map = new Map();
    loadChatHistory()
      .concat(chat.messages)
      .forEach((m) => {
        if (m && m.id) map.set(m.id, m);
      });
    const merged = [...map.values()].sort((a, b) => (a.ts || 0) - (b.ts || 0)).slice(-200);
    localStorage.setItem(CHAT_KEY, JSON.stringify({ messages: merged }));
  } catch (err) {
    /* ignore */
  }
}

function chatPush(msg) {
  if (!msg.id) msg.id = "m" + (msg.ts || Date.now()) + Math.random().toString(36).slice(2, 6);
  if (chat.messages.some((m) => m.id === msg.id)) return;
  chat.messages.push(msg);
  if (chat.messages.length > 200) chat.messages = chat.messages.slice(-200);
  persistChat();
}

function chatBroadcast(data, except) {
  chat.conns.forEach((c) => {
    if (c === except) return;
    try {
      if (c.dc.readyState === "open") c.dc.send(JSON.stringify(data));
    } catch (err) {
      /* ignore */
    }
  });
}

function waitIce(pc) {
  return new Promise((resolve) => {
    if (pc.iceGatheringState === "complete") return resolve();
    let done = false;
    const finish = () => {
      if (done) return;
      done = true;
      pc.removeEventListener("icegatheringstatechange", onChange);
      resolve();
    };
    const onChange = () => {
      if (pc.iceGatheringState === "complete") finish();
    };
    pc.addEventListener("icegatheringstatechange", onChange);
    setTimeout(finish, 6000);
  });
}

// رسالة المصافحة الموثقة اللي بتتبعت أول ما القناة تفتح
function chatAuthMessage() {
  return {
    type: "auth",
    license: LICENSE ? LICENSE.code : "",
    breederKey: BREEDER_IDENTITY ? BREEDER_IDENTITY.code : "",
    name: (DB.settings && DB.settings.owner) || chat.name || "",
  };
}

function checkPeerAuth(data) {
  if (!window.PigeonLicense) return { ok: false, reason: "نظام الترخيص مش محمّل" };
  const res = PigeonLicense.verify(String((data && data.license) || ""));
  if (!res.ok) return { ok: false, reason: res.reason || "كود غير صالح" };
  return { ok: true, serial: res.serial, code: res.code };
}

function wireHubChannel(pc, dc) {
  const entry = { pc, dc, name: "", verified: false, serial: 0, breederKey: "" };

  dc.onopen = () => {
    if (!chat.conns.includes(entry)) chat.conns.push(entry);
    try {
      dc.send(JSON.stringify(chatAuthMessage()));
    } catch (err) {
      /* ignore */
    }
    render();
    toast("اتصل مشترك جديد بالمحادثة.");
  };

  dc.onmessage = (e) => {
    let data;
    try {
      data = JSON.parse(e.data);
    } catch (err) {
      return;
    }
    if (!data) return;

    // المصافحة: لازم كود صالح من المالك
    if (data.type === "auth") {
      const check = checkPeerAuth(data);
      entry.name = String(data.name || entry.name || "مستخدم");
      entry.breederKey = String(data.breederKey || "");
      if (!check.ok) {
        try {
          dc.close();
        } catch (err) {
          /* ignore */
        }
        try {
          pc.close();
        } catch (err) {
          /* ignore */
        }
        chat.conns = chat.conns.filter((c) => c !== entry);
        chatPush({ type: "sys", text: `⛔ اتصال مرفوض من ${entry.name} — الكود غير صالح`, ts: Date.now() });
        render();
        return;
      }
      entry.verified = true;
      entry.serial = check.serial;
      chatPush({ type: "sys", text: `✓ ${entry.name} موثّق من المالك (#${check.serial})`, ts: Date.now() });
      chatBroadcast({ type: "sys", text: `${entry.name} انضم للمحادثة`, ts: Date.now() }, entry);
      render();
      return;
    }

    if (data.type === "hello") {
      entry.name = String(data.name || "مستخدم");
      return;
    }

    if (data.type === "msg") {
      if (!entry.verified) {
        chatPush({ type: "sys", text: "⛔ رسالة مرفوضة من مشترك غير موثّق", ts: Date.now() });
        refreshChatMessages();
        return;
      }
      chatPush({ type: "msg", from: data.from, text: data.text, ts: data.ts, id: data.id });
      chatBroadcast(data, entry);
      refreshChatMessages();
    }
  };

  const drop = () => {
    chat.conns = chat.conns.filter((c) => c !== entry);
    render();
  };
  dc.onclose = drop;
  pc.onconnectionstatechange = () => {
    if (["failed", "disconnected", "closed"].includes(pc.connectionState)) drop();
  };
}

function wireMemberChannel(dc) {
  dc.onopen = () => {
    try {
      dc.send(JSON.stringify(chatAuthMessage()));
    } catch (err) {
      /* ignore */
    }
    render();
    toast("اتصلت بالمحادثة.");
  };
  dc.onmessage = (e) => {
    let data;
    try {
      data = JSON.parse(e.data);
    } catch (err) {
      return;
    }
    if (!data) return;

    if (data.type === "auth") {
      const check = checkPeerAuth(data);
      if (!check.ok) {
        chat.peerVerified = false;
        try {
          dc.close();
        } catch (err) {
          /* ignore */
        }
        try {
          if (chat.memberPc) chat.memberPc.close();
        } catch (err) {
          /* ignore */
        }
        chatPush({ type: "sys", text: "⛔ اتصال مرفوض: صاحب الغرفة كوده غير صالح", ts: Date.now() });
        render();
        return;
      }
      chat.peerVerified = true;
      chat.peerSerial = check.serial;
      chat.hostName = String(data.name || chat.hostName || "");
      chatPush({ type: "sys", text: `✓ صاحب الغرفة موثّق من المالك (#${check.serial})`, ts: Date.now() });
      render();
      return;
    }

    if (data.type === "msg") chatPush({ type: "msg", from: data.from, text: data.text, ts: data.ts, id: data.id });
    else if (data.type === "sys") chatPush({ type: "sys", text: data.text, ts: data.ts });
    refreshChatMessages();
  };
  dc.onclose = () => render();
}

async function chatNewInvite() {
  if (!chat.name) return toast("اكتب اسمك الأول.", "err");
  chat.role = "hub";
  if (!chat.room) chat.room = Math.random().toString(36).slice(2, 8).toUpperCase();
  if (chat.pendingPc) {
    try {
      chat.pendingPc.close();
    } catch (err) {
      /* ignore */
    }
  }
  const pc = new RTCPeerConnection(chatConfig());
  chat.pendingPc = pc;
  wireHubChannel(pc, pc.createDataChannel("hub"));
  chat.offer = "";
  render();
  await pc.setLocalDescription(await pc.createOffer());
  await waitIce(pc);
  chat.offer = encodeCode({ t: "offer", room: chat.room, name: chat.name, sdp: pc.localDescription.sdp });
  render();
}

async function chatJoin(code) {
  if (!chat.name) return toast("اكتب اسمك الأول.", "err");
  const data = decodeCode(code);
  if (!data || data.t !== "offer" || !data.sdp) return toast("كود الدعوة مش صحيح.", "err");
  if (chat.memberPc) {
    try {
      chat.memberPc.close();
    } catch (err) {
      /* ignore */
    }
  }
  chat.role = "member";
  chat.room = data.room || "";
  chat.hostName = data.name || "";
  chat.answer = "";
  chat.joinOpen = false;
  const pc = new RTCPeerConnection(chatConfig());
  chat.memberPc = pc;
  pc.ondatachannel = (e) => {
    chat.channel = e.channel;
    wireMemberChannel(e.channel);
  };
  try {
    await pc.setRemoteDescription({ type: "offer", sdp: data.sdp });
    await pc.setLocalDescription(await pc.createAnswer());
  } catch (err) {
    console.error(err);
    return toast("الكود مش متوافق مع المتصفح ده.", "err");
  }
  await waitIce(pc);
  chat.answer = encodeCode({ t: "answer", sdp: pc.localDescription.sdp });
  render();
  toast("جهز كود الرد — ابعته لصاحب الدعوة.");
}

async function chatAcceptAnswer(code) {
  const data = decodeCode(code);
  if (!data || data.t !== "answer" || !data.sdp) return toast("كود الرد مش صحيح.", "err");
  if (!chat.pendingPc) return toast("اعمل كود دعوة الأول.", "err");
  try {
    await chat.pendingPc.setRemoteDescription({ type: "answer", sdp: data.sdp });
  } catch (err) {
    console.error(err);
    return toast("الرد مش متوافق مع الدعوة دي.", "err");
  }
  chat.pendingPc = null;
  chat.offer = "";
  render();
  toast("تم الربط — استنى لحظة الاتصال.");
}

/* ───────── اتصال سريع بكود قصير (عبر السيرفر المحلي) ───────── */

const postJSON = (url, body) =>
  fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body || {}),
  }).then((r) => {
    if (!r.ok) throw new Error("HTTP " + r.status);
    return r.json();
  });

function pollHubRoom(code) {
  clearTimeout(chat.quickTimer);
  chat.quickTimer = setTimeout(async () => {
    if (chat.quickCode !== code || chat.role !== "hub") return;
    try {
      const data = await postJSON("api/chat/hub-poll", { code });
      for (const id of data.needOffer || []) {
        if (chat.quickOffered[id]) continue;
        chat.quickOffered[id] = true;
        await hubOfferFor(code, id);
      }
      for (const a of data.answers || []) {
        const pc = chat.quickPcs[a.id];
        if (pc && pc.signalingState === "have-local-offer") {
          try {
            await pc.setRemoteDescription({ type: "answer", sdp: a.sdp });
          } catch (err) {
            /* ignore */
          }
        }
      }
    } catch (err) {
      /* السيرفر وقف؟ نحاول تاني */
    }
    pollHubRoom(code);
  }, 2000);
}

async function hubOfferFor(code, memberId) {
  const pc = new RTCPeerConnection(chatConfig());
  chat.quickPcs[memberId] = pc;
  wireHubChannel(pc, pc.createDataChannel("hub"));
  await pc.setLocalDescription(await pc.createOffer());
  await waitIce(pc);
  await postJSON("api/chat/hub-offer", { code, memberId, sdp: pc.localDescription.sdp });
}

function pollMemberRoom(code, memberId) {
  clearTimeout(chat.quickTimer);
  chat.quickTimer = setTimeout(async () => {
    if (chat.quickCode !== code || chat.role !== "member" || chat.channel) return;
    try {
      const data = await postJSON("api/chat/member-poll", { code, memberId });
      if (data.offer) {
        const pc = new RTCPeerConnection(chatConfig());
        chat.memberPc = pc;
        pc.ondatachannel = (e) => {
          chat.channel = e.channel;
          wireMemberChannel(e.channel);
        };
        await pc.setRemoteDescription({ type: "offer", sdp: data.offer });
        await pc.setLocalDescription(await pc.createAnswer());
        await waitIce(pc);
        await postJSON("api/chat/member-answer", { code, memberId, sdp: pc.localDescription.sdp });
        render();
        return;
      }
    } catch (err) {
      /* ignore */
    }
    pollMemberRoom(code, memberId);
  }, 2000);
}

async function chatQuickCreate() {
  if (!chat.name) return toast("اكتب اسمك الأول.", "err");
  try {
    const data = await postJSON("api/chat/create", { name: chat.name });
    chatReset();
    chat.quickMode = true;
    chat.quickCode = data.code;
    chat.role = "hub";
    chat.room = data.code;
    render();
    pollHubRoom(data.code);
  } catch (err) {
    console.error(err);
    toast("الاتصال السريع محتاج السيرفر شغال (start.bat).", "err");
  }
}

async function chatQuickJoin(raw) {
  const code = String(raw || "")
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, "")
    .slice(0, 5);
  if (code.length < 4) return toast("اكتب كود الغرفة.", "err");
  if (!chat.name) return toast("اكتب اسمك الأول.", "err");
  try {
    chatReset();
    const data = await postJSON("api/chat/join", { code });
    chat.quickMode = true;
    chat.quickCode = code;
    chat.quickMemberId = data.memberId;
    chat.role = "member";
    chat.room = code;
    chat.hostName = data.name || "";
    render();
    pollMemberRoom(code, data.memberId);
    toast("داخل الغرفة — استنى صاحبها يقبلك.");
  } catch (err) {
    console.error(err);
    toast("الكود مش موجود أو السيرفر مش شغال.", "err");
  }
}

async function chatCopy(text, label) {
  if (!text) return toast("مفيش كود يتنسخ.", "err");
  try {
    await navigator.clipboard.writeText(text);
    return toast(`اتنسخ ${label}.`);
  } catch (err) {
    const ta = document.createElement("textarea");
    ta.value = text;
    document.body.appendChild(ta);
    ta.select();
    const ok = document.execCommand("copy");
    ta.remove();
    toast(ok ? `اتنسخ ${label}.` : "مش قادر أنسخ — انسخه يدوي.", ok ? "ok" : "err");
  }
}

function chatReset() {
  chat.conns.forEach((c) => {
    try {
      c.pc.close();
    } catch (err) {
      /* ignore */
    }
  });
  if (chat.pendingPc) {
    try {
      chat.pendingPc.close();
    } catch (err) {
      /* ignore */
    }
  }
  if (chat.memberPc) {
    try {
      chat.memberPc.close();
    } catch (err) {
      /* ignore */
    }
  }
  clearTimeout(chat.quickTimer);
  Object.values(chat.quickPcs || {}).forEach((pc) => {
    try {
      pc.close();
    } catch (e) {
      /* ignore */
    }
  });
  Object.assign(chat, {
    role: "",
    room: "",
    offer: "",
    answer: "",
    pendingPc: null,
    conns: [],
    memberPc: null,
    channel: null,
    hostName: "",
    joinOpen: false,
    quickMode: false,
    quickCode: "",
    quickMemberId: "",
    quickTimer: null,
    quickPcs: {},
    quickOffered: {},
    peerVerified: false,
    peerSerial: 0,
  });
  render();
}

function chatSend(text) {
  const clean = String(text || "").trim();
  if (!clean) return;
  const open =
    chat.role === "hub"
      ? chat.conns.some((c) => c.dc.readyState === "open")
      : !!(chat.channel && chat.channel.readyState === "open");
  if (!open) return toast("مفيش اتصال مفتوح بالمحادثة.", "err");

  const msg = {
    type: "msg",
    from: chat.name || "مستخدم",
    text: clean,
    ts: Date.now(),
    id: "m" + Date.now().toString(36) + Math.random().toString(36).slice(2, 5),
  };

  if (chat.role === "hub") {
    chatPush(msg);
    chatBroadcast(msg, null);
  } else {
    try {
      chat.channel.send(JSON.stringify(msg));
    } catch (err) {
      return toast("الرسالة ماتبعتتش.", "err");
    }
    chatPush(msg);
  }
  refreshChatMessages();
}

const highlightMentions = (text) =>
  esc(text).replace(/@([\w\u0600-\u06FF][\w\u0600-\u06FF-]*)/g, '<span class="mention">@$1</span>');

function chatMessagesHTML() {  if (!chat.messages.length) return '<div class="chat-empty muted">لسه مفيش رسايل — ابدأ المحادثة لما تتصل.</div>';
  return chat.messages
    .slice(-150)
    .map((m) => {
      if (m.type === "sys") return `<div class="chat-sys">${esc(m.text)}</div>`;
      const mine = chat.name && m.from === chat.name;
      const d = new Date(m.ts || Date.now());
      const time = `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
      return `<div class="chat-msg ${mine ? "mine" : ""}">
        <div class="chat-meta">${esc(m.from || "")} · ${time}</div>
        <div class="chat-bubble">${highlightMentions(m.text)}</div>
      </div>`;
    })
    .join("");
}

function refreshChatMessages() {
  const box = document.getElementById("chatMessages");
  if (!box) return;
  box.innerHTML = chatMessagesHTML();
  box.scrollTop = box.scrollHeight;
}

function viewChat() {
  const connected =
    chat.role === "hub"
      ? chat.conns.some((c) => c.dc.readyState === "open")
      : !!(chat.channel && chat.channel.readyState === "open");

  const quickStatus = chat.quickMode
    ? `<div class="chat-quick-status">
        <div class="row" style="align-items:center">
          <strong>⚡ ${chat.role === "hub" ? "غرفة مجموعة" : "غرفة سريعة"}</strong>
          ${chat.quickCode ? `<span class="chat-code-badge" dir="ltr">${esc(chat.quickCode)}</span>` : ""}
          <span class="badge ${connected ? "st-alive" : "st-wait"}">${connected ? "متصل" : "مستني…"}</span>
        </div>
        <span class="help">${
          chat.role === "hub"
            ? `${chat.conns.length} مشترك متصل · ${chat.conns.filter((c) => c.verified).length} موثّق · ابعت الكود لأي حد يدخل`
            : `${connected ? "انت متصل بالغرفة" : "مستني صاحب الغرفة يقبلك…"}${
                chat.peerVerified ? ` · ✓ موثّق من المالك (#${chat.peerSerial})` : ""
              }`
        }</span>
        <div class="row">
          ${chat.role === "hub" && chat.quickCode ? `<button type="button" class="btn small" data-act="chat-quick-copy">نسخ الكود</button>` : ""}
          <button type="button" class="btn small ghost" data-act="chat-reset">خروج</button>
        </div>
      </div>`
    : "";

  const connectPanel = chat.quickMode
    ? quickStatus
    : chat.role === "hub"
      ? `
        <div class="chat-room">الغرفة: <b>${esc(chat.room)}</b> · ${chat.conns.length} مشترك متصل · ${chat.conns.filter(
          (c) => c.verified
        ).length} موثّق</div>
        <label class="field"><span class="field-label">كود الدعوة <em>(ابعته للمشترك)</em></span>
          <textarea class="chat-code" readonly rows="3">${esc(chat.offer || "جاري التجهيز…")}</textarea></label>
        <div class="row">
          <button type="button" class="btn small" data-act="chat-copy-offer">نسخ كود الدعوة</button>
          <button type="button" class="btn small ghost" data-act="chat-new-invite">كود دعوة لمشترك جديد</button>
        </div>
        <label class="field"><span class="field-label">كود الرد من المشترك <em>(الصقه هنا)</em></span>
          <textarea class="chat-code" id="chatAnswerInput" rows="3" placeholder="PC1...."></textarea></label>
        <div class="row"><button type="button" class="btn small primary" data-act="chat-accept">ربط الرد</button></div>`
      : chat.role === "member"
        ? `
        <div class="chat-room">الغرفة: <b>${esc(chat.room || "؟")}</b>${
          chat.hostName ? ` · صاحب الدعوة: ${esc(chat.hostName)}` : ""
        } ${chat.peerVerified ? '<span class="badge st-alive">✓ موثّق من المالك</span>' : ""}</div>
        <label class="field"><span class="field-label">كود الرد <em>(ابعته لصاحب الدعوة)</em></span>
          <textarea class="chat-code" readonly rows="3">${esc(chat.answer || "جاري التجهيز…")}</textarea></label>
        <div class="row">
          <button type="button" class="btn small" data-act="chat-copy-answer">نسخ كود الرد</button>
          <button type="button" class="btn small ghost" data-act="chat-reset">خروج</button>
        </div>`
        : `
        <details class="chat-quick">
          <summary>⚡ اتصال سريع بكود قصير (٥ حروف)</summary>
          <div class="stack" style="gap:8px;margin-top:8px">
            <div class="row">
              <button type="button" class="btn small primary" data-act="chat-quick-create">اعمل غرفة سريعة</button>
            </div>
            <form id="chatQuickJoinForm" class="inline-form">
              <input name="code" placeholder="كود الغرفة" maxlength="5" dir="ltr" style="text-transform:uppercase">
              <button class="btn small" type="submit">دخول بالكود</button>
            </form>
            <p class="help">بيشتغل لما الدفتر شغال من start.bat والسيرفر شغال — الكود قصير وسهل تبعته لأي حد.</p>
          </div>
        </details>
        <div class="row">
          <button type="button" class="btn" data-act="chat-create">${icon("people")} غرفة بأكواد طويلة</button>
          <button type="button" class="btn" data-act="chat-join-open">${icon("plus")} عندي كود دعوة</button>
        </div>
        ${
          chat.joinOpen
            ? `<form id="chatJoinForm" class="stack" style="gap:8px">
                 <textarea class="chat-code" name="code" rows="3" placeholder="الصق كود الدعوة هنا (PC1....)"></textarea>
                 <button class="btn small primary" type="submit">تجهيز كود الرد</button>
               </form>`
            : ""
        }`;

  return `
    ${communitySubTabs("chat")}
    <div class="section-head">
      <div><h2>المحادثة الجماعية</h2><p class="sub">الجزء الوحيد اللي محتاج إنترنت للتوصيل — الرسايل بتتنقل مباشرة بين المتصفحات P2P من غير سيرفر</p></div>
    </div>

    <div class="chat-grid">
      <section class="card">
        <div class="card-head"><h3>الاتصال</h3><span class="badge ${connected ? "st-alive" : "st-ended"}">${connected ? "متصل" : "غير متصل"}</span></div>
        <div class="card-body stack">
          <form id="chatNameForm" class="inline-form">
            <input id="chatName" name="name" value="${esc(chat.name)}" placeholder="اسمك في المحادثة">
            <button class="btn small" type="submit">حفظ الاسم</button>
          </form>
          ${connectPanel}
        </div>
      </section>

      <section class="card chat-card">
        <div class="card-head"><h3>الرسايل</h3><span class="muted small-text">${chat.messages.length} رسالة</span></div>
        <div class="card-body">
          <div class="chat-messages" id="chatMessages">${chatMessagesHTML()}</div>
          <form id="chatForm" class="chat-composer">
            <input id="chatInput" placeholder="اكتب رسالة…" autocomplete="off">
            <button class="btn primary" type="submit">إرسال</button>
          </form>
          <p class="help" style="margin:8px 0 0">التوصيل محتاج إنترنت (أو نفس الشبكة) وتبادل الأكواد. مفيش سيرفر بيخزن الرسايل.</p>
        </div>
      </section>
    </div>`;
}

/* ───────────────────────── اللعبة: تحدي الوراثة ───────────────────────── */

const GAME_KEY = "pigeon-genetics-game.v1";
const GAME_LEVELS = 10;

function mulberry32(a) {
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function randomGameGenotype(rand, sex) {
  const geno = {};
  PigeonGenetics.LOCI.forEach((l) => {
    const opts = PigeonGenetics.genotypeOptions(l.key, sex);
    geno[l.key] = opts[Math.floor(rand() * opts.length)];
  });
  return geno;
}

// مستوى ثابت لكل رقم: نفس الحمام ونفس الهدف في كل مرة (بدون إنترنت)
function buildGameLevel(n) {
  const minP = n <= 3 ? 0.6 : n <= 6 ? 0.45 : 0.3;
  const maxP = n <= 3 ? 0.95 : 0.85;

  for (let attempt = 0; attempt < 60; attempt++) {
    const rand = mulberry32(9176 + n * 7919 + attempt * 104729);
    const males = [];
    const females = [];
    for (let i = 0; i < 3; i++) males.push({ id: "gm" + i, geno: randomGameGenotype(rand, "male") });
    for (let i = 0; i < 3; i++) females.push({ id: "gf" + i, geno: randomGameGenotype(rand, "female") });

    const stats = new Map();
    for (const m of males) {
      for (const f of females) {
        const dist = PigeonGenetics.compute(m.geno, f.geno);
        dist.forEach((d) => {
          const key = d.label + "|" + d.color;
          const cur = stats.get(key) || { label: d.label, color: d.color, max: 0, tops: 0 };
          cur.max = Math.max(cur.max, d.p);
          stats.set(key, cur);
        });
        if (dist[0]) stats.get(dist[0].label + "|" + dist[0].color).tops++;
      }
    }

    let best = null;
    for (const st of stats.values()) {
      if (st.tops !== 1) continue;
      if (st.max < minP || st.max > maxP) continue;
      if (!best || st.max > best.max) best = st;
    }
    if (best)
      return {
        level: n,
        target: { label: best.label, color: best.color },
        males,
        females,
        eggsLeft: 3,
        selected: { male: "", female: "" },
        hatched: [],
        result: null,
        won: false,
        lost: false,
      };
  }
  return null;
}

function loadGame() {
  try {
    const g = JSON.parse(localStorage.getItem(GAME_KEY) || "null");
    if (g && typeof g === "object") {
      const active = g.active && typeof g.active === "object" ? g.active : null;
      if (active) {
        active.hatched = Array.isArray(active.hatched) ? active.hatched : [];
        active.selected = active.selected || { male: "", female: "" };
      }
      return {
        unlocked: Math.min(GAME_LEVELS, Math.max(1, Number(g.unlocked) || 1)),
        stars: g.stars && typeof g.stars === "object" ? g.stars : {},
        active,
      };
    }
  } catch (err) {
    /* ignore */
  }
  return { unlocked: 1, stars: {}, active: null };
}

let GAME = loadGame();

function saveGame() {
  try {
    localStorage.setItem(GAME_KEY, JSON.stringify(GAME));
    if (window.__HamamBridge) window.__HamamBridge.notifyChange();
  } catch (err) {
    /* ignore */
  }
}

function startGameLevel(n) {
  const lvl = buildGameLevel(Math.min(GAME_LEVELS, Math.max(1, n)));
  if (!lvl) return toast("مش قادر أبني المستوى ده.", "err");
  GAME.active = lvl;
  saveGame();
}

function gameBird(b, sex, active) {
  const ph = PigeonGenetics.phenotype(b.geno);
  const selected = sex === "male" ? active.selected.male === b.id : active.selected.female === b.id;
  const genes = PigeonGenetics.LOCI.map((l) => l.key + ":" + (b.geno[l.key] || []).join("/")).join(" · ");
  return `<button type="button" class="game-bird ${sex} ${selected ? "active" : ""}" data-act="game-select" data-kind="${sex}" data-id="${esc(b.id)}" ${
    active.won || active.lost ? "disabled" : ""
  }>
    <span class="game-swatch" style="background:${ph.color}"></span>
    <span class="game-bird-info">
      <span class="game-bird-name">${esc(ph.label)}</span>
      <span class="game-bird-genes" dir="ltr">${esc(genes)}</span>
    </span>
  </button>`;
}

function gamePairHTML(active) {
  const m = active.males.find((x) => x.id === active.selected.male);
  const f = active.females.find((x) => x.id === active.selected.female);
  if (!m || !f) return `<p class="help">اختار ذكر وأنثى من فوق عشان تشوف الاحتمالات قبل الفقس.</p>`;
  const full = PigeonGenetics.compute(m.geno, f.geno);
  const targetP = (full.find((d) => d.label === active.target.label && d.color === active.target.color) || { p: 0 }).p;
  const top = full.slice(0, 5);
  const targetInTop = top.some((d) => d.label === active.target.label && d.color === active.target.color);
  return `
    <div class="game-probs">
      ${top
        .map(
          (d) => `<div class="game-prob ${d.label === active.target.label && d.color === active.target.color ? "target" : ""}">
            <span class="game-swatch sm" style="background:${d.color}"></span>
            <span class="game-prob-label">${esc(d.label)}</span>
            <b>${(d.p * 100).toFixed(1)}%</b>
          </div>`
        )
        .join("")}
      ${
        targetP > 0 && !targetInTop
          ? `<div class="game-prob target"><span class="game-swatch sm" style="background:${active.target.color}"></span>
             <span class="game-prob-label">${esc(active.target.label)} (الهدف)</span><b>${(targetP * 100).toFixed(1)}%</b></div>`
          : ""
      }
    </div>
    <div class="row">
      <button type="button" class="btn primary" data-act="game-hatch" ${active.won || active.lost ? "disabled" : ""}>🥚 فقس بيضة (${active.eggsLeft} متبقية)</button>
      <span class="muted small-text">احتمال الهدف مع الزوج ده: <b>${(targetP * 100).toFixed(1)}%</b></span>
    </div>`;
}

function gameResultHTML(active) {
  const r = active.result;
  if (!r)
    return active.hatched.length
      ? `<div class="game-history">${active.hatched
          .map((h) => {
            const ph = PigeonGenetics.phenotype(h.geno);
            return `<span class="game-history-chip"><span class="game-swatch sm" style="background:${ph.color}"></span>${esc(ph.label)}</span>`;
          })
          .join("")}</div>`
      : "";
  return `<div class="game-result ${r.matched ? "win" : "miss"}">
    <span class="game-swatch lg" style="background:${r.color}"></span>
    <div class="game-result-text">
      <strong>${r.matched ? "مبروك! طلع الزغلول المطلوب" : "الزغلول طلع: " + esc(r.label)}</strong>
      <span>${
        r.matched
          ? "النجوم: " + "★".repeat(r.stars) + "☆".repeat(3 - r.stars)
          : active.lost
            ? "خلص البيض — جرّب المستوى تاني"
            : "جرّب زوج تاني بالبيضة الجاية"
      }</span>
    </div>
    ${
      active.won
        ? active.level >= GAME_LEVELS
          ? `<button type="button" class="btn primary" data-act="game-level" data-level="1">كملت اللعبة كلها 🎉 العب من الأول</button>`
          : `<button type="button" class="btn primary" data-act="game-next">المستوى الجاي ←</button>`
        : active.lost
          ? `<button type="button" class="btn" data-act="game-retry">جرّب تاني</button>`
          : ""
    }
  </div>`;
}

function viewGame() {
  if (!GAME.active) startGameLevel(GAME.unlocked);
  const active = GAME.active;
  if (!active)
    return `<div class="empty"><div class="empty-ico">🎮</div><h3>اللعبة مش جاهزة</h3><p>جرّب تفتحها تاني.</p></div>`;

  const totalStars = Object.values(GAME.stars).reduce((a, b) => a + (Number(b) || 0), 0);

  return `
    ${communitySubTabs("game")}
    ${window.__HamamBridge ? window.__HamamBridge.gamesHeaderHTML(totalStars) : ""}
    <div class="section-head">
      <div><h2>🎮 تحدي الوراثة</h2><p class="sub">وصّل لون الزغلول المطلوب بالتزاوج الصح — ٣ بيضات في كل مستوى</p></div>
      <span class="badge">★ ${totalStars} / ${GAME_LEVELS * 3}</span>
    </div>

    <div class="game-levels">
      ${Array.from({ length: GAME_LEVELS }, (_, i) => i + 1)
        .map((n) => {
          const locked = n > GAME.unlocked;
          const stars = Number(GAME.stars[n]) || 0;
          return `<button type="button" class="game-level ${n === active.level ? "active" : ""}" data-act="game-level" data-level="${n}" ${
            locked ? "disabled" : ""
          } title="${locked ? "مقفول — خلص اللي قبله" : "المستوى " + n}">
            ${locked ? "🔒" : n}${stars ? `<span>${"★".repeat(stars)}</span>` : ""}
          </button>`;
        })
        .join("")}
    </div>

    <section class="card game-card">
      <div class="card-head">
        <h3>المستوى ${active.level} من ${GAME_LEVELS}</h3>
        <span class="badge ${active.won ? "st-alive" : ""}">${active.won ? "خلصت ✓" : active.lost ? "خلص البيض" : `🥚 ${active.eggsLeft}`}</span>
      </div>
      <div class="card-body stack">

        <div class="game-target">
          <span class="game-swatch lg" style="background:${active.target.color}"></span>
          <div>
            <div class="detail-label">الهدف</div>
            <strong>${esc(active.target.label)}</strong>
          </div>
        </div>

        <div class="game-cols">
          <div class="game-col">
            <div class="game-col-head">♂ الذكور <span class="muted small-text">${active.males.length}</span></div>
            ${active.males.map((b) => gameBird(b, "male", active)).join("")}
          </div>
          <div class="game-col">
            <div class="game-col-head">♀ الإناث <span class="muted small-text">${active.females.length}</span></div>
            ${active.females.map((b) => gameBird(b, "female", active)).join("")}
          </div>
        </div>

        ${gamePairHTML(active)}
        ${gameResultHTML(active)}
      </div>
    </section>

    ${evolutionCardHTML()}`;
}

function selectGameBird(kind, id) {
  const a = GAME.active;
  if (!a || a.won || a.lost) return;
  if (kind === "male") a.selected.male = a.selected.male === id ? "" : id;
  else a.selected.female = a.selected.female === id ? "" : id;
  saveGame();
  render();
}

function hatchGameEgg() {
  const a = GAME.active;
  if (!a || a.won || a.lost || a.eggsLeft <= 0) return;
  const m = a.males.find((x) => x.id === a.selected.male);
  const f = a.females.find((x) => x.id === a.selected.female);
  if (!m || !f) return toast("اختار الأب والأم الأول.", "err");

  const sex = Math.random() < 0.5 ? "male" : "female";
  const geno = PigeonGenetics.sampleOffspring(m.geno, f.geno, sex, Math.random);
  const ph = PigeonGenetics.phenotype(geno);
  const matched = ph.label === a.target.label && ph.color === a.target.color;

  a.eggsLeft--;
  a.hatched.push({ id: "gh" + Date.now().toString(36), sex, geno });
  (sex === "male" ? a.males : a.females).push({ id: "gc" + Date.now().toString(36) + Math.random().toString(36).slice(2, 5), geno });
  a.result = { label: ph.label, color: ph.color, matched, stars: matched ? a.eggsLeft + 1 : 0 };

  if (matched) {
    a.won = true;
    GAME.stars[a.level] = Math.max(Number(GAME.stars[a.level]) || 0, a.result.stars);
    GAME.unlocked = Math.min(GAME_LEVELS, Math.max(GAME.unlocked, a.level + 1));
  } else if (a.eggsLeft <= 0) {
    a.lost = true;
  }
  saveGame();
  render();
}

/* ───────────────────────── محاكاة التطور ───────────────────────── */

const EVO_KEY = "pigeon-evolution-sim.v1";
const EVO_GENS = 12;
const EVO_POP = 16;

let EVO = null;

function loadEvo() {
  try {
    const e = JSON.parse(localStorage.getItem(EVO_KEY) || "null");
    if (e && Array.isArray(e.population) && e.population.length && e.target) return e;
  } catch (err) {
    /* ignore */
  }
  return null;
}

function saveEvo() {
  try {
    localStorage.setItem(EVO_KEY, JSON.stringify(EVO));
  } catch (err) {
    /* ignore */
  }
}

const evoPheno = (b) => PigeonGenetics.phenotype(b.geno);

function evoProbTarget(m, f, target) {
  const dist = PigeonGenetics.compute(m.geno, f.geno);
  return (dist.find((d) => d.label === target.label && d.color === target.color) || { p: 0 }).p;
}

function evoMetrics(pop, target) {
  const males = pop.filter((x) => x.sex === "male");
  const females = pop.filter((x) => x.sex === "female");
  let sum = 0;
  let n = 0;
  males.forEach((m) =>
    females.forEach((f) => {
      sum += evoProbTarget(m, f, target);
      n++;
    })
  );
  const count = pop.filter((x) => evoPheno(x).label === target.label).length;
  return { p: n ? sum / n : 0, count };
}

function evoBestTarget(pop) {
  const males = pop.filter((x) => x.sex === "male");
  const females = pop.filter((x) => x.sex === "female");
  const totals = new Map();
  males.forEach((m) =>
    females.forEach((f) => {
      PigeonGenetics.compute(m.geno, f.geno).forEach((d) => {
        const key = d.label + "|" + d.color;
        const cur = totals.get(key) || { target: { label: d.label, color: d.color }, p: 0 };
        cur.p += d.p;
        totals.set(key, cur);
      });
    })
  );
  let best = null;
  for (const v of totals.values()) if (!best || v.p > best.p) best = v;
  const n = males.length * females.length;
  return best ? { target: best.target, p: best.p / n } : { target: { label: "أزرق", color: "#5b7a94" }, p: 0 };
}

function evoNew() {
  const population = [];
  for (let i = 0; i < EVO_POP; i++) {
    const sex = i % 2 ? "female" : "male";
    population.push({ id: "g0-" + i, sex, geno: randomGameGenotype(Math.random, sex) });
  }
  const best = evoBestTarget(population);
  const met = evoMetrics(population, best.target);
  EVO = {
    gen: 0,
    population,
    target: best.target,
    mutation: 0.06,
    history: [{ p: met.p, count: met.count }],
    done: false,
  };
  saveEvo();
}

function mutateEvoGeno(geno, sex) {
  if (!EVO || !EVO.mutation) return;
  PigeonGenetics.LOCI.forEach((l) => {
    if (Math.random() >= EVO.mutation) return;
    const opts = PigeonGenetics.genotypeOptions(l.key, sex);
    geno[l.key] = opts[Math.floor(Math.random() * opts.length)];
  });
}

function evoStep() {
  if (!EVO || EVO.done) return;
  const males = EVO.population.filter((x) => x.sex === "male");
  const females = EVO.population.filter((x) => x.sex === "female");
  if (!males.length || !females.length) return;

  const fit = new Map();
  const bump = (id, v) => fit.set(id, Math.max(fit.get(id) || 0, v));
  males.forEach((m) =>
    females.forEach((f) => {
      const p = evoProbTarget(m, f, EVO.target);
      bump(m.id, p);
      bump(f.id, p);
    })
  );

  const pick = (list) => {
    const pool = list.slice();
    const out = [];
    while (out.length < Math.min(4, list.length) && pool.length) {
      const ws = pool.map((x) => Math.max(0.0001, fit.get(x.id) || 0));
      const total = ws.reduce((a, b) => a + b, 0);
      let r = Math.random() * total;
      let idx = 0;
      for (; idx < pool.length - 1; idx++) {
        r -= ws[idx];
        if (r <= 0) break;
      }
      out.push(pool[idx]);
      pool.splice(idx, 1);
    }
    return out;
  };

  const sires = pick(males);
  const dams = pick(females);
  const next = [];
  const breed = (s, d) => {
    const sex = Math.random() < 0.5 ? "male" : "female";
    const geno = PigeonGenetics.sampleOffspring(s.geno, d.geno, sex, Math.random);
    mutateEvoGeno(geno, sex);
    next.push({ id: "g" + (EVO.gen + 1) + "-" + next.length, sex, geno });
  };
  sires.forEach((s) => dams.forEach((d) => breed(s, d)));
  while (next.length < EVO_POP) breed(sires[Math.floor(Math.random() * sires.length)], dams[Math.floor(Math.random() * dams.length)]);

  EVO.population = next.slice(0, EVO_POP);
  EVO.gen++;
  const met = evoMetrics(EVO.population, EVO.target);
  EVO.history.push({ p: met.p, count: met.count });
  if (EVO.gen >= EVO_GENS) EVO.done = true;
  saveEvo();
}

function evolutionCardHTML() {
  if (EVO === null) EVO = loadEvo();
  const history = EVO ? EVO.history : [];
  const first = history[0] || { p: 0 };
  const last = history[history.length - 1] || { p: 0 };

  return `<section class="card">
    <div class="card-head"><h3>🧬 محاكاة التطور</h3>${EVO ? `<span class="badge">الجيل ${EVO.gen} / ${EVO_GENS}</span>` : ""}</div>
    <div class="card-body stack">
      ${
        EVO
          ? `
        <div class="game-target">
          <span class="game-swatch lg" style="background:${EVO.target.color}"></span>
          <div><div class="detail-label">الهدف</div><strong>${esc(EVO.target.label)}</strong></div>
          <span class="spacer"></span>
          <span class="muted small-text">الظاهرين بالهدف: <b>${last.count || 0}</b> من ${EVO.population.length}</span>
        </div>
        <div class="evo-dots">
          ${EVO.population
            .map((b) => {
              const ph = evoPheno(b);
              const hit = ph.label === EVO.target.label && ph.color === EVO.target.color;
              return `<span class="evo-dot ${hit ? "hit" : ""}" style="background:${ph.color}" title="${esc(ph.label)}"></span>`;
            })
            .join("")}
        </div>
        <div class="evo-chart">
          ${history
            .map(
              (h, i) =>
                `<div class="evo-bar" title="الجيل ${i}: ${(h.p * 100).toFixed(1)}%"><span style="height:${Math.max(
                  2,
                  Math.round(h.p * 100)
                )}%"></span><em>${i}</em></div>`
            )
            .join("")}
        </div>
        <div class="row">
          <span class="muted small-text">احتمال هدف الزغلول: <b>${(first.p * 100).toFixed(1)}%</b> → <b>${(last.p * 100).toFixed(
            1
          )}%</b></span>
        </div>
        <div class="row">
          ${
            EVO.done
              ? `<button type="button" class="btn primary" data-act="evo-new">محاكاة جديدة</button>`
              : `<button type="button" class="btn primary" data-act="evo-step">جيل جديد ←</button>`
          }
          <button type="button" class="btn small ghost" data-act="evo-reset">مسح المحاكاة</button>
          <label class="kg-field" style="max-width:170px">نسبة الطفرات
            <select id="evoMut">
              <option value="0" ${EVO.mutation === 0 ? "selected" : ""}>بدون</option>
              <option value="0.06" ${EVO.mutation === 0.06 ? "selected" : ""}>عادية (6%)</option>
              <option value="0.15" ${EVO.mutation === 0.15 ? "selected" : ""}>عالية (15%)</option>
            </select>
          </label>
        </div>
        <p class="help">كل جيل البرنامج بيختار أنسب الأزواج (الأعلى احتمالًا لإنتاج الهدف) وبيورّث صفاتهم، والطفرات بتفتح صفات جديدة. الهدف الافتراضي هو أسهل لون في أول جيل.</p>`
          : `
        <p class="help">جرّب الانتقاء الطبيعي بنفس محرك وراثة الدفتر: مجموعة حمام، هدف تختاره، والبرنامج بيمشي أجيال ويحسّن الاحتمال لوحده.</p>
        <div class="row"><button type="button" class="btn primary" data-act="evo-new">ابدأ المحاكاة</button></div>`
      }
    </div>
  </section>`;
}

/* ───────────────────────── العرض: البيانات ───────────────────────── */

function viewData() {
  const raw = JSON.stringify(DB);
  const bytes = new Blob([raw]).size;
  const limit = 5 * 1024 * 1024;
  const pct = Math.min(100, (bytes / limit) * 100);
  const size = bytes > 1024 * 1024 ? (bytes / 1024 / 1024).toFixed(2) + " ميجا" : (bytes / 1024).toFixed(1) + " كيلو";
  const s = DB.settings;
  const issues = dataIssues();
  const passkey = loadPasskey();
  const notice = loadNotice();
  const noticeKind = notice ? NOTICE_KINDS[notice.kind] || NOTICE_KINDS.info : null;
  let lastBackup = "";
  try {
    lastBackup = localStorage.getItem(BACKUP_KEY) || "";
  } catch (err) {
    /* ignore */
  }

  return `
    <div class="section-head">
      <div><h2>البيانات والإعدادات</h2><p class="sub">نسخ احتياطي، تصدير، وترقيم تسلسلي</p></div>
      <div class="row"><button type="button" class="btn small" data-act="new-window">${icon("plus")} نافذة جديدة</button></div>
    </div>

    <div class="data-grid">
      <section class="card">
        <div class="card-head"><h3>ترخيص النسخة</h3>${
          LICENSE ? '<span class="badge st-alive">مفعّل</span>' : '<span class="badge st-ended">مفتوح</span>'
        }</div>
        <div class="card-body stack">
          <div class="detail-grid">
            <div>
              <div class="detail-label">الرقم التسلسلي</div>
              <div class="detail-value"><code dir="ltr">${LICENSE ? esc(maskedLicense()) : "نسخة مفتوحة"}</code></div>
            </div>
            <div>
              <div class="detail-label">المسلسل</div>
              <div class="detail-value">${LICENSE ? "#" + LICENSE.serial : "—"}</div>
            </div>
            <div>
              <div class="detail-label">تاريخ التفعيل</div>
              <div class="detail-value">${
                LICENSE && LICENSE.activatedAt ? fmtDate(LICENSE.activatedAt.slice(0, 10)) : "—"
              }</div>
            </div>
          </div>
          <p class="help">الرقم متخزن على الجهاز ده. على جهاز جديد: انقل بياناتك بنسخة JSON، وبعدها فعّل النسخة برقم صادر ليك.</p>
          <div class="row">
            <button type="button" class="btn small" data-act="lock" ${LICENSE ? "" : "hidden"}>${icon("lock")} قفل الدفتر</button>
            <button type="button" class="btn small ghost" data-act="change-license" ${LICENSE ? "" : "hidden"}>تغيير الرقم</button>
          </div>
        </div>
      </section>

      <section class="card">
        <div class="card-head"><h3>الفتح السريع</h3><span class="badge ${passkey ? "st-alive" : ""}">${passkey ? "مفعّل" : "اختياري"}</span></div>
        <div class="card-body stack">
          ${
            passkey
              ? `<p class="help">الفتح بالبصمة أو Windows Hello مفعّل على الجهاز ده.</p>
                 <div class="row"><button type="button" class="btn small danger" data-act="passkey-off">إلغاء الفتح السريع</button></div>`
              : `<p class="help">افتح الدفتر ببصمة إصبعك أو Windows Hello بدل كتابة الرقم التسلسلي كل مرة. (قفل راحة — الرقم التسلسلي يفضل الأساس.)</p>
                 <div class="row"><button type="button" class="btn small" data-act="passkey-on">${icon("lock")} فعّل الفتح السريع</button></div>`
          }
        </div>
      </section>

      <section class="card">
        <div class="card-head"><h3>إعلان الإدارة</h3>${notice ? `<span class="badge">${esc(noticeKind.label)}</span>` : ""}</div>
        <div class="card-body stack">
          ${
            notice
              ? `<div class="notice-card ${esc(notice.kind)}">
                  <div class="notice-card-head">
                    <strong>${esc(notice.title || noticeKind.label)}</strong>
                    <span class="muted small-text">${esc(fmtDate(String(notice.at).slice(0, 10)))}</span>
                  </div>
                  <p>${esc(notice.text).replace(/\n/g, "<br>")}</p>
                </div>
                <div class="row">
                  <button type="button" class="btn small" data-act="notice-show">${icon("announce")} عرض الإعلان تاني</button>
                  <button type="button" class="btn small ghost" data-act="notice-import">${icon("upload")} استيراد إعلان جديد</button>
                </div>`
              : `<p class="help">مفيش إعلان من الإدارة دلوقتي. لو المالك بعتلك ملف إعلان (JSON) تقدر تستورده هنا.</p>
                <div class="row"><button type="button" class="btn small" data-act="notice-import">${icon("upload")} استيراد إعلان</button></div>`
          }
          <input type="file" id="noticeImport" accept="application/json,.json" hidden>
        </div>
      </section>

      <section class="card">
        <div class="card-head"><h3>إعدادات المزرعة</h3></div>
        <div class="card-body">
          <form id="settingsForm" class="form-grid">
            ${field("اسم المزرعة", `<input name="farm" value="${esc(s.farm)}" required>`)}
            ${field("المالك", `<input name="owner" value="${esc(s.owner)}" placeholder="اسمك">`)}
            ${field("تليفون للتواصل", `<input name="phone" value="${esc(s.phone || "")}" placeholder="للتواصل في بوستر الحمام التايه" dir="ltr">`)}
            ${field("بادئة الكود", `<input name="prefix" value="${esc(s.prefix)}" maxlength="6" required>`)}
            ${field("عدد الخانات", `<input type="number" name="pad" min="1" max="6" value="${esc(s.pad)}">`)}
            ${field("مدة الحضانة (يوم)", `<input type="number" name="incubate" min="1" max="40" value="${esc(s.incubate)}">`)}
            ${field("سن الفطام (يوم)", `<input type="number" name="wean" min="1" max="120" value="${esc(s.wean)}">`, false, "٢٨ يوم افتراضي — قبل كده الزغلول محتاج حضانة وتغذية يدوية")}
            ${field("سن النضج (يوم)", `<input type="number" name="mature" min="60" max="730" value="${esc(s.mature)}">`)}
            ${field(
              "حجم الخط",
              `<select name="fontSize">
                <option value="normal" ${s.fontSize !== "large" ? "selected" : ""}>عادي</option>
                <option value="large" ${s.fontSize === "large" ? "selected" : ""}>كبير (لكبار السن)</option>
              </select>`
            )}
            ${field(
              "ثيم الألوان",
              `<select name="palette">${opt(
                { "": "الافتراضي (زمردي)", ocean: "محيطي (أزرق)", gold: "ذهبي (غروب)", rose: "وردي (فجر)" },
                s.palette || ""
              )}</select>`
            )}
            <div class="field">
              <span class="field-label">الوضع الليلي</span>
              <label class="loft-pix-switch" for="pixelDark">
                <input type="checkbox" id="pixelDark" class="loft-pix-input" ${
                  document.documentElement.dataset.theme === "dark" ? "checked" : ""
                } />
                <div class="loft-pix-track">
                  <div class="loft-pix-ind loft-pix-on-wrap">
                    <svg viewBox="0 0 8 8" class="loft-pix-icon loft-pix-on" fill="currentColor">
                      <path d="M1,4h2v2H1zm1,1h2v2H2zm1,1h2v2H3zm1,-2h2v3H4zm1,-2h2v3H5zm1,-2h2v3H6z"></path>
                    </svg>
                  </div>
                  <div class="loft-pix-ind loft-pix-off-wrap">
                    <svg viewBox="0 0 8 8" class="loft-pix-icon loft-pix-off" fill="currentColor">
                      <path d="M3,3h2v2H3zM2,2h2v2H2zM1,1h2v2H1zM4,2h2v2H4zM5,1h2v2H5zM2,4h2v2H2zM1,5h2v2H1zM4,4h2v2H4zM5,5h2v2H5z"></path>
                    </svg>
                  </div>
                  <div class="loft-pix-thumb">
                    <div class="loft-pix-face loft-pix-sad">
                      <svg viewBox="0 0 16 16" fill="currentColor">
                        <path d="M3,2h3v1H3zm7,1h3v-1h-3z"></path>
                        <path d="M4,4h2v3H4zm6,0h2v3h-2z"></path>
                        <path d="M3,11h2v2H3zm8,0h2v2h-2zm-6,-2h6v2H5z"></path>
                      </svg>
                    </div>
                    <div class="loft-pix-face loft-pix-happy">
                      <svg viewBox="0 0 16 16" fill="currentColor">
                        <path d="M3,2h3v1H3zm7,0h3v1h-3z"></path>
                        <path d="M4,4h2v3H4zm6,0h2v3h-2z"></path>
                        <path d="M3,9h2v2H3zm8,0h2v2h-2zm-6,2h6v2H5z"></path>
                      </svg>
                    </div>
                  </div>
                </div>
              </label>
            </div>
            ${field("رابط ملف التحديثات (اختياري)", `<input name="updateUrl" dir="ltr" value="${esc(s.updateUrl || "")}" placeholder="https://…/update.json">`, true)}
            <div class="wide"><button type="submit" class="btn primary">حفظ الإعدادات</button></div>
          </form>
          <p class="help" style="margin-top:12px">مثال على الكود: <code>${esc(codeFor(1))}</code> — الترقيم بيتولد تلقائيًا مع كل حمامة جديدة.</p>
        </div>
      </section>

      <section class="card">
        <div class="card-head"><h3>نسخة احتياطية</h3></div>
        <div class="card-body stack">
          <p class="help">البيانات متخزنة في المتصفح على الجهاز ده. نزّل نسخة JSON بانتظام — تنفع للرجوع أو النقل لجهاز تاني.</p>
          <p class="small-text ${lastBackup ? "muted" : ""}" style="${lastBackup ? "" : "color:var(--warn);font-weight:600"}">
            ${lastBackup ? "آخر نسخة احتياطية: " + fmtDate(lastBackup.slice(0, 10)) : "لسه معملتش نسخة احتياطية — نزّل واحدة النهاردة واحفظها بره الجهاز."}
          </p>
          <div class="row">
            <button type="button" class="btn primary" data-act="export-backup">${icon("download")} تنزيل نسخة JSON</button>
            <button type="button" class="btn" data-act="import-db">${icon("upload")} استيراد نسخة</button>
            ${
              (() => {
                try {
                  return localStorage.getItem("pigeon-pre-import")
                    ? '<button type="button" class="btn small" data-act="restore-pre-import">استرجاع ما قبل آخر استيراد</button>'
                    : "";
                } catch (err) {
                  return "";
                }
              })()
            }
            <input type="file" id="importFile" accept="application/json,.json" hidden>
          </div>
          <div class="drop-zone" id="importDrop">
            <b>اسحب ملف النسخة الاحتياطية هنا</b>
            <span class="muted small-text">JSON · أو اضغط للاختيار</span>
          </div>
          <div>
            <div class="small-text muted">المستخدم من التخزين: ${size} (${pct.toFixed(1)}%)</div>
            <div class="storage-bar"><span style="width:${pct}%"></span></div>
            <div class="help">الحد التقريبي للمتصفح ٥ ميجا — الصور بتاخد مساحة أكتر.</div>
          </div>
        </div>
      </section>

      <section class="card">
        <div class="card-head"><h3>نوادي الحلقات</h3><span class="muted small-text">${(DB.clubs || []).length}</span></div>
        <div class="card-body stack">
          <p class="help">سجّل بادئة النادي اللي بتبدأ بيها حلقة الحمامة (زي EG أو HU)، والبرنامج هيوريك اسم النادي أوتوماتيك جنب رقم الحلقة.</p>
          <form id="clubForm" class="inline-form">
            <input name="prefix" placeholder="EG" maxlength="6" dir="ltr" required>
            <input name="name" placeholder="اسم النادي / الاتحاد">
            <button class="btn small primary" type="submit">+ أضف</button>
          </form>
          ${
            (DB.clubs || []).length
              ? `<ul class="customer-list">${DB.clubs
                  .map(
                    (c) => `<li><strong>${esc(c.name || c.prefix)}</strong><span dir="ltr">${esc(c.prefix)}</span>
                      <button type="button" class="icon-btn sm danger" data-act="club-del" data-id="${esc(c.id)}" title="حذف">${icon("trash")}</button></li>`
                  )
                  .join("")}</ul>`
              : '<p class="muted small-text">مفيش نوادي مسجلة.</p>'
          }
        </div>
      </section>

      <section class="card">
        <div class="card-head"><h3>🔄 مزامنة بين الأجهزة</h3><span class="badge ${syncEnabled() ? "st-alive" : "st-ended"}">${
          syncEnabled() ? "مفعّلة" : "متوقفة"
        }</span></div>
        <div class="card-body stack">
          <p class="help">لو فتحت الدفتر من أكتر من جهاز على نفس شبكة الواي فاي (الكمبيوتر هو السيرفر)، المزامنة بتخلي كل الأجهزة على نفس البيانات تلقائيًا.</p>
          <div class="row">
            <button type="button" class="btn small ${syncEnabled() ? "danger" : "primary"}" data-act="sync-toggle">${
              syncEnabled() ? "إيقاف المزامنة" : "تشغيل المزامنة"
            }</button>
            <button type="button" class="btn small" data-act="sync-pull">اسحب من السيرفر</button>
            <button type="button" class="btn small" data-act="sync-push">ارفع للسيرفر</button>
          </div>
          <p class="small-text muted" id="syncStatus">${syncStatusText()}</p>
          ${
            (() => {
              try {
                return localStorage.getItem("pigeon-sync-backup")
                  ? '<div class="row"><button type="button" class="btn small" data-act="sync-restore">رجّع نسخة ما قبل المزامنة</button></div>'
                  : "";
              } catch (err) {
                return "";
              }
            })()
          }
          <p class="help">⚠️ آخر تعديل هو اللي بيفوز لو أكتر من جهاز عدّلوا في نفس الوقت. خليك على جهاز واحد وقت التعديلات الكبيرة.</p>
        </div>
      </section>

      <section class="card">
        <div class="card-head"><h3>📤 نقل ملف بين الأجهزة</h3><span class="muted small-text">شبكة محلية · بدون إنترنت</span></div>
        <div class="card-body stack">
          <p class="help">انقل الـ APK أو النسخة الاحتياطية من الكمبيوتر للموبايل (أو العكس) من غير كابل ولا واتساب.</p>
          <div class="drop-zone" id="shareDrop">
            <input type="file" id="shareFileInput" multiple hidden>
            <b>اسحب الملفات هنا</b>
            <span class="muted small-text">أو اضغط للاختيار · أكتر من ملف مسموح</span>
          </div>
          <div class="row"><button type="button" class="btn small primary" data-act="share-upload">ارفع وطلع أكواد</button></div>
          <div id="shareResult" class="share-result muted small-text">اختار ملف الأول.</div>
          <form id="shareReceiveForm" class="inline-form">
            <input name="code" placeholder="استلم بكود (٥ حروف)" maxlength="5" dir="ltr" style="text-transform:uppercase">
            <button class="btn small" type="submit">نزّل الملف</button>
          </form>
        </div>
      </section>

      <section class="card">
        <div class="card-head"><h3>🩺 فحص البيانات</h3><span class="badge ${issues.length ? "st-wait" : "st-alive"}">${issues.length ? issues.length + " ملاحظة" : "سليم"}</span></div>
        <div class="card-body">
          ${
            issues.length
              ? `<ul class="issue-list">${issues.map((t) => `<li>${icon("alert")} ${esc(t)}</li>`).join("")}</ul>`
              : '<p class="help">كل البيانات مترابطة وسليمة ✓</p>'
          }
        </div>
      </section>

      <section class="card">
        <div class="card-head"><h3>تصدير للطباعة وExcel</h3></div>
        <div class="card-body stack">
          <div class="row">
            <button type="button" class="btn small" data-act="export-pigeons">${icon("download")} الحمام CSV</button>
            <button type="button" class="btn small" data-act="export-logs">${icon("download")} اليوميات CSV</button>
            <button type="button" class="btn small" data-act="export-pairs">${icon("download")} الأزواج CSV</button>
            <button type="button" class="btn small" data-act="export-flights">${icon("download")} الطيران CSV</button>
            <button type="button" class="btn small" data-act="export-excel">${icon("download")} Excel XML</button>
          </div>
          <div class="row">
            <button type="button" class="btn small" data-act="print-pigeons">${icon("print")} طباعة قائمة الحمام</button>
            <button type="button" class="btn small" data-act="print-vaccines">${icon("print")} جدول التحصينات</button>
          </div>
          <p class="help">ملفات CSV بتفتح في Excel بالعربي. لو ظهرت رموز غريبة، افتح الملف من Excel عبر «Data ← From Text».</p>
        </div>
      </section>

      <section class="card">
        <div class="card-head"><h3>أدوات الترقيم</h3></div>
        <div class="card-body stack">
          <p class="help">النظام بيدّي كل حمامة رقم تسلسلي. لو حسّيت الأرقام بقت مش مرتبة بعد الحذف، أقدر أعيد ترقيم الكل من جديد.</p>
          <div class="row">
            <button type="button" class="btn small" data-act="renumber">${icon("ring")} إعادة ترقيم تسلسلي</button>
          </div>
          <p class="help">عدد الحمام: ${DB.pigeons.length} · الأزواج: ${DB.pairs.length} · اليوميات: ${DB.logs.length}</p>
        </div>
      </section>

      <section class="card danger-zone">
        <div class="card-head"><h3>منطقة الخطر</h3></div>
        <div class="card-body stack">
          <p class="help">مسح كل البيانات من المتصفح نهائيًا. مفيش رجوع بعد الخطوة دي.</p>
          <div class="row"><button type="button" class="btn danger" data-act="wipe">${icon("trash")} مسح كل البيانات</button></div>
        </div>
      </section>
    </div>`;
}

/* ───────────────────────── أدوات الإنترنت ───────────────────────── */

function compareVersions(a, b) {
  const pa = String(a).split(".").map((n) => Number(n) || 0);
  const pb = String(b).split(".").map((n) => Number(n) || 0);
  for (let i = 0; i < Math.max(pa.length, pb.length); i++) {
    const d = (pa[i] || 0) - (pb[i] || 0);
    if (d) return d;
  }
  return 0;
}

async function checkUpdate() {
  if (!netEnabled()) return toast("النت مقفول — فعّله من تبويب الإنترنت الأول.", "err");
  const box = $("#updateResult");
  const url = String(DB.settings.updateUrl || "").trim();
  if (!url) {
    if (box) box.textContent = "حدد رابط ملف التحديثات من الإعدادات الأول.";
    return toast("مفيش رابط تحديثات محدد.", "err");
  }
  if (box) box.textContent = "بجرب أتصل…";
  try {
    const res = await fetch(url, { cache: "no-store" });
    if (!res.ok) throw new Error("HTTP " + res.status);
    const data = await res.json();
    const latest = String(data.version || "").trim();
    if (!latest) throw new Error("manifest غير صحيح");
    const newer = compareVersions(latest, APP_VERSION) > 0;
    if (box)
      box.innerHTML = newer
        ? `فيه نسخة أحدث: <b>${esc(latest)}</b> (عندك ${APP_VERSION}) ${
            data.url ? `— <a class="link" href="${esc(data.url)}" target="_blank" rel="noopener">نزّلها من هنا</a>` : ""
          }${data.notes ? ` <span class="cell-sub">${esc(data.notes)}</span>` : ""}`
        : `انت على آخر نسخة (<b>${APP_VERSION}</b>).`;
    toast(newer ? "فيه تحديث جديد!" : "مفيش تحديثات جديدة.");
  } catch (err) {
    console.error(err);
    if (box) box.textContent = "مش قادر أوصل — محتاج اتصال بالإنترنت والرابط صح.";
    toast("التحقق من التحديث محتاج اتصال بالإنترنت.", "err");
  }
}

/* ───────────────────────── التنقل والعرض ───────────────────────── */

let vtBusy = false;

function setView(view) {
  state.view = view;
  try {
    localStorage.setItem(VIEW_KEY, view);
  } catch (err) {
    /* ignore */
  }
  const reduce = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (document.startViewTransition && !reduce && !vtBusy) {
    vtBusy = true;
    try {
      const t = document.startViewTransition(() => render());
      const done = () => {
        vtBusy = false;
      };
      t.finished.then(done, done);
      // لو اتخطت الحركة قبل الرسم، نضمن إن الصفحة تتحدث
      t.updateCallbackDone.catch(() => render());
    } catch (err) {
      vtBusy = false;
      render();
    }
  } else {
    render();
  }
  window.scrollTo({ top: 0, behavior: "smooth" });
}

function render() {
  $("#farmName").textContent = DB.settings.farm || "دفتر الحمام";
  applyUIControls();
  $$(".tab").forEach((b) => {
    const active = VIEW_PARENT[state.view] || state.view;
    const on = b.dataset.view === active;
    b.classList.toggle("active", on);
    b.setAttribute("aria-selected", on ? "true" : "false");
  });

  const V = $("#view");
  V.dataset.section = state.view;
  if (state.view === "pigeons") V.innerHTML = viewPigeons();
  else if (state.view === "pedigree") V.innerHTML = viewPedigree();
  else if (state.view === "pairs") V.innerHTML = viewPairs();
  else if (state.view === "farm") V.innerHTML = viewFarm();
  else if (state.view === "finance") V.innerHTML = viewFinance();
  else if (state.view === "challenges") V.innerHTML = viewChallenges();
  else if (state.view === "game") V.innerHTML = viewGame();
  else if (state.view === "webtools") V.innerHTML = viewInternetTools();
  else if (state.view === "flight") V.innerHTML = viewFlight();
  else if (state.view === "calendar") V.innerHTML = viewCalendar();
  else if (state.view === "races") V.innerHTML = viewRaces();
  else if (state.view === "chat") V.innerHTML = viewChat();
  else if (state.view === "logs") V.innerHTML = viewLogs();
  else if (state.view === "data") V.innerHTML = viewData();
  else V.innerHTML = viewDash();

  $$("#view button:not([aria-label])").forEach((b) => {
    if (b.innerText.trim()) return;
    const t = b.getAttribute("title");
    if (t) b.setAttribute("aria-label", t);
  });

  if (state.view === "flight") updateTimerUI();
  if (state.view === "pigeons") initPigeonCluster();
  if (state.view === "dash") {
    animateStats();
    initKpiChart();
  }
  if (state.view === "finance") initFinanceChart();
  if (state.view === "chat") {
    const box = $("#chatMessages");
    if (box) box.scrollTop = box.scrollHeight;
  }

  const f = $("#footCount");
  if (f) f.textContent = `${DB.pigeons.length} حمامة · ${DB.pairs.length} زوج · ${DB.logs.length} يومية`;

  initSortables();
}

/* سحب وترتيب (Sortable) — المهام والمخزن */
function saveSortableOrder(kind, listEl) {
  if (kind === "tasks") {
    const ids = [...listEl.querySelectorAll("[data-task-id]")].map((x) => x.dataset.taskId);
    DB.farm.tasks.sort((a, b) => ids.indexOf(a.id) - ids.indexOf(b.id));
  } else if (kind === "stock") {
    const ids = [...listEl.querySelectorAll("[data-stock-id]")].map((x) => x.dataset.stockId);
    DB.farm.stock.sort((a, b) => ids.indexOf(a.id) - ids.indexOf(b.id));
  }
  saveDB();
}

function initSortables() {
  if (typeof Sortable === "undefined") return;

  const taskList = document.querySelector('.task-list[data-sortable]');
  if (taskList && !taskList._sortable) {
    taskList._sortable = new Sortable(taskList, {
      animation: 150,
      handle: ".drag-handle",
      ghostClass: "drag-ghost",
      onEnd: () => saveSortableOrder("tasks", taskList),
    });
  }

  const stockList = document.querySelector('.stock-list[data-sortable]');
  if (stockList && !stockList._sortable) {
    stockList._sortable = new Sortable(stockList, {
      animation: 150,
      handle: ".drag-handle",
      ghostClass: "drag-ghost",
      onEnd: () => saveSortableOrder("stock", stockList),
    });
  }
}

function renderTheme() {
  const btn = $("#themeBtn");
  if (!btn) return;
  const dark = document.documentElement.dataset.theme === "dark";
  btn.innerHTML = icon(dark ? "sun" : "moon");
  btn.setAttribute("aria-label", dark ? "الوضع النهاري" : "الوضع الليلي");
  const lockBtn = $("#lockBtn");
  if (lockBtn) {
    lockBtn.innerHTML = icon("lock");
    lockBtn.hidden = FORCED_UNLOCK;
  }
  const pixel = $("#pixelDark");
  if (pixel) pixel.checked = document.documentElement.dataset.theme === "dark";
}

/* ───────────────────────── الأحداث ───────────────────────── */

function applyLockMode() {
  document.body.classList.toggle("lock-mode", !!state.lockMode);
  const b = $("#lockModeBtn");
  if (b) {
    b.classList.toggle("active", !!state.lockMode);
    b.setAttribute("aria-label", state.lockMode ? "فك وضع القفل" : "وضع القفل");
    b.setAttribute("title", state.lockMode ? "فك وضع القفل" : "وضع القفل");
  }
}

const LOCK_SAFE_ACTS = ["lock-toggle", "tab", "theme", "guide", "open-modern"];

async function handleAct(el) {
  const act = el.dataset.act;
  const id = el.dataset.id;

  switch (act) {
    case "tab":
      setView(el.dataset.view);
      break;

    case "world3d-open":
      if (window.__HamamBridge) window.__HamamBridge.openWorld3D();
      break;

    case "kingdom-open":
      if (window.__HamamBridge) window.__HamamBridge.openKingdom();
      break;

    case "players-open":
      if (window.__HamamBridge) window.__HamamBridge.openPlayers();
      break;

    case "auth-toggle":
      if (window.__HamamBridge) window.__HamamBridge.toggleAuth();
      break;

    case "pigeon-quick":
      state.pigeonQuick = el.dataset.q || "";
      render();
      break;

    case "quick-tag":
      applyQuickTag(Number(el.dataset.tag));
      break;

    case "guide":
      openGuide();
      break;

    case "ring-suggest": {
      const input = $("#ringInput");
      if (!input) break;
      const next = proposeRing();
      if (!next) {
        toast("مفيش أرقام دبل مسجلة لسه.", "err");
        break;
      }
      input.value = next;
      input.dispatchEvent(new Event("input", { bubbles: true }));
      toast("الرقم المقترح: " + next);
      break;
    }

    case "vit-start": {
      const d = new Date();
      d.setHours(d.getHours() + 12);
      try {
        localStorage.setItem("pigeon-vit-water", d.toISOString());
      } catch (err) {
        /* ignore */
      }
      render();
      toast("بدأ العدّاد — غيّر المية بعد ١٢ ساعة.");
      break;
    }

    case "vit-clear":
      try {
        localStorage.removeItem("pigeon-vit-water");
      } catch (err) {
        /* ignore */
      }
      render();
      toast("اتمسح مؤقت مية الفيتامينات.");
      break;

    case "open-modern":
      location.href = "modern-loft.html";
      break;

    case "new-window":
      window.open(location.href, "_blank");
      break;

    case "sync-toggle": {
      const on = !syncEnabled();
      try {
        localStorage.setItem(SYNC_KEY, on ? "1" : "0");
      } catch (err) {
        /* ignore */
      }
      if (on) {
        syncStart();
        try {
          await syncPull(true);
        } catch (err) {
          toast("السيرفر مش متاح دلوقتي — شغّل start.bat.", "err");
        }
      } else {
        syncStop();
      }
      render();
      toast(on ? "المزامنة اتفعّلت." : "المزامنة اتوقفت.");
      break;
    }

    case "sync-push":
      try {
        await syncPush();
        render();
        toast("اترفعت البيانات للسيرفر.");
      } catch (err) {
        toast("السيرفر مش متاح دلوقتي.", "err");
      }
      break;

    case "sync-pull":
      try {
        const changed = await syncPull(true);
        render();
        toast(changed ? "اتحدثت البيانات من السيرفر." : "مفيش بيانات على السيرفر.");
      } catch (err) {
        toast("السيرفر مش متاح دلوقتي.", "err");
      }
      break;

    case "sync-restore": {
      let raw = null;
      try {
        raw = localStorage.getItem("pigeon-sync-backup");
      } catch (err) {
        /* ignore */
      }
      if (!raw) return toast("مفيش نسخة محفوظة.", "err");
      const ok = await askConfirm({
        title: "رجوع نسخة",
        message: "هترجع بياناتك اللي كانت قبل آخر استبدال من المزامنة. تكمل؟",
        ok: "رجّع",
        danger: false,
      });
      if (!ok) break;
      try {
        DB = normalizeDB(JSON.parse(raw));
      } catch (err) {
        return toast("النسخة تالفة.", "err");
      }
      try {
        localStorage.removeItem("pigeon-sync-backup");
      } catch (err) {
        /* ignore */
      }
      syncApplying = true;
      saveDB();
      syncApplying = false;
      render();
      toast("اترجعت نسخة ما قبل المزامنة — لو المزامنة شغالة ارفعها للسيرفر.");
      break;
    }

    case "share-upload": {      const input = $("#shareFileInput");
      const files = input && input.files ? Array.from(input.files) : [];
      if (!files.length) return toast("اختار ملف الأول.", "err");
      const box = $("#shareResult");
      if (box) box.textContent = "برفع…";
      let host = location.hostname;
      try {
        const info = await fetch("api/share").then((r) => (r.ok ? r.json() : null));
        if (info && info.addresses && info.addresses.length) host = info.addresses[0];
      } catch (err) {
        /* ignore */
      }
      const lines = [];
      let done = 0;
      for (const file of files) {
        try {
          const res = await fetch("api/share", {
            method: "POST",
            headers: { "x-name": encodeURIComponent(file.name), "x-type": file.type || "application/octet-stream" },
            body: file,
          });
          if (!res.ok) throw new Error("HTTP " + res.status);
          const data = await res.json();
          const link = location.protocol + "//" + host + (location.port ? ":" + location.port : "") + "/api/share/" + data.code;
          done++;
          lines.push(`<div class="share-line">
            <b class="share-code" dir="ltr">${esc(data.code)}</b>
            <span class="muted small-text">${esc(file.name)} · ${Math.max(1, Math.round(file.size / 1024))} ك.ب</span>
            <button type="button" class="btn small" data-act="share-copy" data-code="${esc(data.code)}">نسخ الكود</button>
            <a href="${esc(link)}" target="_blank" dir="ltr" class="small-text">${esc(link)}</a>
          </div>`);
        } catch (err) {
          console.error(err);
          lines.push(`<div class="muted small-text">فشل رفع ${esc(file.name)}</div>`);
        }
      }
      if (box) box.innerHTML = lines.join("");
      toast(done ? `اترفع ${done} ملف` : "نقل الملفات محتاج السيرفر شغال (start.bat).");
      break;
    }

    case "share-copy":
      await chatCopy(el.dataset.code, "كود الملف");
      break;

    case "lock-toggle": {
      state.lockMode = !state.lockMode;
      try {
        localStorage.setItem("pigeon-lock", state.lockMode ? "1" : "0");
      } catch (err) {
        /* ignore */
      }
      applyLockMode();
      toast(state.lockMode ? "وضع القفل اتفعّل." : "وضع القفل اتفك.");
      break;
    }

    case "theme": {      const dark = document.documentElement.dataset.theme === "dark";
      document.documentElement.dataset.theme = dark ? "light" : "dark";
      try {
        localStorage.setItem(THEME_KEY, dark ? "light" : "dark");
      } catch (err) {
        /* ignore */
      }
      renderTheme();
      break;
    }

    case "pigeon-new":
      openPigeonForm();
      break;

    case "pigeon-edit":
      if (id) openPigeonForm(id);
      break;

    case "pigeon-qr":
      if (id) openPigeonQR(id);
      break;

    case "pigeon-card":
      if (id) openShareCard(id);
      break;

    case "card-save":
      await saveCardImage();
      break;

    case "card-share":
      await shareCardImage();
      break;

    case "scan-qr":
      scanPigeonQR();
      break;

    case "health-open":
      if (id) openHealthForm(id);
      break;

    case "pigeon-pedigree": {
      state.pedigreeId = id;
      setView("pedigree");
      break;
    }

    case "pigeon-log":
      if (id) openLogForm(null, { pigeonId: id });
      break;

    case "pigeon-del": {
      const p = id ? pigeonById(id) : null;
      if (p) await deletePigeon(p);
      break;
    }

    case "pigeon-quarantine": {
      const p = pigeonById(id);
      if (!p) break;
      p.quarantine = !p.quarantine;
      p.updatedAt = NOW();
      DB.logs.push({
        id: uid("l"),
        date: todayISO(),
        type: "med",
        pigeonId: p.id,
        pairId: "",
        title: (p.quarantine ? "عزل صحي: " : "خروج من العزل: ") + p.code,
        details: "",
        createdAt: NOW(),
      });
      saveDB();
      render();
      toast(p.quarantine ? `اتعزلت ${p.code} — ابعّدها عن القطيع.` : `خرجت ${p.code} من العزل.`);
      break;
    }

    case "pigeon-lost": {      const p = id ? pigeonById(id) : null;
      if (!p) break;
      const ok = await askConfirm({
        title: "بلاغ حمامة تايهة",
        message: `هتتعلّم <strong>${esc(pigeonLabel(p))}</strong> مفقودة، وهيتفتح بوستر للطباعة فيه صورتها وبياناتها. تكمل؟`,
        ok: "اعمل البوستر",
        danger: false,
      });
      if (!ok) break;
      p.status = "lost";
      p.updatedAt = NOW();
      DB.logs.push({
        id: uid("l"),
        date: todayISO(),
        type: "note",
        pigeonId: p.id,
        pairId: "",
        title: `بلاغ: ${p.code} تايهة`,
        details: "",
        createdAt: NOW(),
      });
      saveDB();
      render();
      printLostPoster(p);
      break;
    }

    case "ped-add":
      openPigeonForm(null, { childId: el.dataset.child, role: el.dataset.role });
      break;

    case "pair-new":
      openPairForm();
      break;

    case "breeding-lab":
      openBreedingLab(el.dataset.pair || null);
      break;

    case "best-pair-lab":
      openBreedingLab(null, el.dataset.male, el.dataset.female);
      break;

    case "pair-edit":
      if (el.dataset.pair) openPairForm(el.dataset.pair);
      break;

    case "pair-del": {
      const pr = el.dataset.pair ? pairById(el.dataset.pair) : null;
      if (pr) await deletePair(pr);
      break;
    }

    case "pair-end": {
      const pr = el.dataset.pair ? pairById(el.dataset.pair) : null;
      if (pr) endPair(pr, pr.status !== "ended");
      break;
    }

    case "pair-open": {
      const pr = el.dataset.pair ? pairById(el.dataset.pair) : pairById(el.dataset.id);
      state.pairFilter = "all";
      setView("pairs");
      if (pr) {
        setTimeout(() => {
          const node = document.getElementById("pair-" + pr.id);
          if (node) node.scrollIntoView({ behavior: "smooth", block: "center" });
        }, 60);
      }
      break;
    }

    case "pair-filter":
      state.pairFilter = el.dataset.filter;
      render();
      break;

    case "egg-add":
      openEggForm(el.dataset.pair);
      break;

    case "egg-hatch":
      await hatchEgg(el.dataset.pair, el.dataset.egg);
      break;

    case "egg-fail": {
      const pr = pairById(el.dataset.pair);
      const egg = pr && (pr.eggs || []).find((e) => e.id === el.dataset.egg);
      if (pr && egg) {
        egg.status = "failed";
        saveDB();
        render();
        toast("اتسجلت البيضة كتالفة.");
      }
      break;
    }

    case "egg-del": {
      const pr = pairById(el.dataset.pair);
      if (!pr) break;
      const egg = (pr.eggs || []).find((e) => e.id === el.dataset.egg);
      if (!egg) break;
      const ok = await askConfirm({
        title: "حذف بيضة",
        message: `هتحذف بيضة ${fmtShort(egg.date)}؟`,
        ok: "احذف",
        danger: true,
      });
      if (!ok) break;
      pr.eggs = pr.eggs.filter((e) => e.id !== egg.id);
      saveDB();
      render();
      break;
    }

    case "chick-add":
      await addChickManually(el.dataset.pair);
      break;

    case "log-new":
      openLogForm();
      break;

    case "log-edit":
      if (id) openLogForm(id);
      break;

    case "log-del": {
      const l = id ? DB.logs.find((x) => x.id === id) : null;
      if (l) await deleteLog(l);
      break;
    }

    case "print-pedigree":
      printPedigree();
      break;

    case "print-pigeons":
      printPigeonList();
      break;

    case "print-nests":
      printNestCards();
      break;

    case "print-vaccines":
      printVaccineYear();
      break;

    case "export-excel":
      exportPigeonsExcel();
      break;

    case "print-report":
      printMonthlyReport();
      break;

    case "export-flights":
      exportFlightsCSV();
      break;

    case "timer-start":
      startTimer();
      break;

    case "timer-stop":
      stopTimer();
      break;

    case "timer-reset":
      resetTimer();
      break;

    case "timer-use": {
      const min = Math.max(1, Math.round(timerSeconds() / 60));
      const input = $("#flightMinutes");
      if (input) {
        input.value = min;
        input.focus();
        toast(`المدة ${min} دقيقة في النموذج.`);
      } else {
        toast("افتح صفحة الطيران الأول.", "err");
      }
      break;
    }

    case "chat-create":
    case "chat-new-invite":
      await chatNewInvite();
      break;

    case "chat-quick-create":
      await chatQuickCreate();
      break;

    case "chat-quick-copy":
      await chatCopy(chat.quickCode, "كود الغرفة");
      break;

    case "chat-copy-offer":
      await chatCopy(chat.offer, "كود الدعوة");
      break;

    case "chat-copy-answer":
      await chatCopy(chat.answer, "كود الرد");
      break;

    case "chat-accept": {
      const input = $("#chatAnswerInput");
      await chatAcceptAnswer(input ? input.value : "");
      break;
    }

    case "chat-reset":
      chatReset();
      break;

    case "chat-join-open":
      chat.joinOpen = true;
      render();
      break;

    case "flight-del": {
      const fl = id ? DB.flights.find((x) => x.id === id) : null;
      if (!fl) break;
      const ok = await askConfirm({
        title: "حذف جلسة طيران",
        message: `هتحذف جلسة ${esc(FLIGHT_PARTS[fl.part] || "")} ${fmtDate(fl.date)} (${fl.minutes} دقيقة)؟`,
        ok: "احذف",
        danger: true,
      });
      if (!ok) break;
      DB.flights = DB.flights.filter((x) => x.id !== fl.id);
      saveDB();
      render();
      toast("اتحذفت الجلسة.");
      break;
    }

    case "stock-use": {
      const it = DB.farm.stock.find((x) => x.id === id);
      if (!it) break;
      it.qty = Math.max(0, (Number(it.qty) || 0) - 1);
      saveDB();
      render();
      break;
    }

    case "stock-del": {
      const it = DB.farm.stock.find((x) => x.id === id);
      if (!it) break;
      const ok = await askConfirm({
        title: "حذف من المخزن",
        message: `هتحذف <strong>${esc(it.name)}</strong> من المخزن؟`,
        ok: "احذف",
        danger: true,
      });
      if (!ok) break;
      DB.farm.stock = DB.farm.stock.filter((x) => x.id !== it.id);
      saveDB();
      render();
      break;
    }

    case "task-done": {
      const t = DB.farm.tasks.find((x) => x.id === id);
      if (!t) break;
      t.lastDone = todayISO();
      saveDB();
      render();
      toast(`اتعملت: ${t.title}`);
      break;
    }

    case "task-del": {
      const t = DB.farm.tasks.find((x) => x.id === id);
      if (!t) break;
      const ok = await askConfirm({
        title: "حذف مهمة",
        message: `هتحذف مهمة <strong>${esc(t.title)}</strong>؟`,
        ok: "احذف",
        danger: true,
      });
      if (!ok) break;
      DB.farm.tasks = DB.farm.tasks.filter((x) => x.id !== t.id);
      saveDB();
      render();
      break;
    }

    case "tx-del": {
      const tx = DB.finance.tx.find((x) => x.id === id);
      if (!tx) break;
      const ok = await askConfirm({
        title: "حذف عملية",
        message: `هتحذف <strong>${esc(tx.category)}</strong> بمبلغ ${tx.amount} جنيه؟`,
        ok: "احذف",
        danger: true,
      });
      if (!ok) break;
      DB.finance.tx = DB.finance.tx.filter((x) => x.id !== tx.id);
      saveDB();
      render();
      break;
    }

    case "receipt": {
      const tx = DB.finance.tx.find((x) => x.id === id);
      if (tx) printReceipt(tx);
      break;
    }

    case "customer-del": {
      const c = DB.finance.customers.find((x) => x.id === id);
      if (!c) break;
      const ok = await askConfirm({
        title: "حذف زبون",
        message: `هتحذف <strong>${esc(c.name)}</strong> من دفتر الزباين؟`,
        ok: "احذف",
        danger: true,
      });
      if (!ok) break;
      DB.finance.customers = DB.finance.customers.filter((x) => x.id !== c.id);
      saveDB();
      render();
      break;
    }

    case "inc-hatch":
      await hatchIncEgg(id);
      break;

    case "inc-fail": {
      const eg = DB.incubator.eggs.find((x) => x.id === id);
      if (!eg) break;
      eg.status = "failed";
      saveDB();
      render();
      toast("اتسجلت البيضة كتالفة.");
      break;
    }

    case "inc-del": {
      const eg = DB.incubator.eggs.find((x) => x.id === id);
      if (!eg) break;
      const ok = await askConfirm({
        title: "حذف بيضة من الحضانة",
        message: `هتحذف بيضة ${fmtShort(eg.date)}؟`,
        ok: "احذف",
        danger: true,
      });
      if (!ok) break;
      DB.incubator.eggs = DB.incubator.eggs.filter((x) => x.id !== eg.id);
      saveDB();
      render();
      break;
    }

    case "breeder-id-new": {
      const ident = await ensureBreederIdentity();
      render();
      toast(ident ? `اتعملت هويتك: ${ident.code}` : "مش قادر أعمل الهوية هنا — افتح البرنامج من localhost.", ident ? "ok" : "err");
      break;
    }

    case "breeder-id-copy":
      if (BREEDER_IDENTITY) chatCopy(BREEDER_IDENTITY.code, "كود الهوية");
      break;

    case "challenge-open":
      if (id) {
        state.challengeId = id;
        render();
      }
      break;

    case "challenge-close":
      state.challengeId = null;
      render();
      break;

    case "challenge-entry-del": {
      const c = DB.challenges.find((x) => x.id === state.challengeId);
      if (!c) break;
      c.entries = c.entries.filter((x) => x.id !== id);
      saveDB();
      render();
      break;
    }

    case "challenge-del": {
      const c = DB.challenges.find((x) => x.id === id);
      if (!c) break;
      const ok = await askConfirm({
        title: "حذف تحدي",
        message: `هتحذف تحدي <strong>${esc(c.title)}</strong> بكل مشاركاته؟`,
        ok: "احذف",
        danger: true,
      });
      if (!ok) break;
      DB.challenges = DB.challenges.filter((x) => x.id !== c.id);
      if (state.challengeId === c.id) state.challengeId = null;
      saveDB();
      render();
      break;
    }

    case "challenge-print": {
      const c = DB.challenges.find((x) => x.id === id);
      if (c) printChallenge(c);
      break;
    }

    case "challenge-export": {
      const c = DB.challenges.find((x) => x.id === id);
      if (c) await chatCopy(await encodeChallenge(c), "كود التحدي");
      break;
    }

    case "challenge-filter":
      state.challengeFilter = el.dataset.filter || "all";
      render();
      break;

    case "hof-range":
      state.hofRange = el.dataset.range || "all";
      render();
      break;

    case "challenge-template": {
      const f = $("#challengeForm");
      if (!f) break;
      const type = el.dataset.type || "beauty";
      f.querySelector('[name="type"]').value = type;
      const title = f.querySelector('[name="title"]');
      if (title && !title.value.trim()) title.value = "تحدي " + (CHALLENGE_TYPES[type] || "") + " " + fmtShort(todayISO());
      const btn = f.querySelector('button[type="submit"]');
      if (btn) btn.focus();
      break;
    }

    case "game-select":
      selectGameBird(el.dataset.kind, el.dataset.id);
      break;

    case "game-hatch":
      hatchGameEgg();
      break;

    case "game-next":
      startGameLevel((GAME.active ? GAME.active.level : 1) + 1);
      render();
      break;

    case "game-retry":
      startGameLevel(GAME.active ? GAME.active.level : 1);
      render();
      break;

    case "game-level":
      startGameLevel(Number(el.dataset.level) || 1);
      render();
      break;

    case "evo-new":
      evoNew();
      render();
      break;

    case "evo-step":
      evoStep();
      render();
      break;

    case "evo-reset":
      EVO = null;
      try {
        localStorage.removeItem(EVO_KEY);
      } catch (err) {
        /* ignore */
      }
      render();
      break;

    case "challenge-toggle": {
      const c = DB.challenges.find((x) => x.id === id);
      if (!c) break;
      c.status = c.status === "closed" ? "open" : "closed";
      saveDB();
      render();
      toast(c.status === "closed" ? "اتقفل التحدي." : "اتفتح التحدي.");
      break;
    }

    case "challenge-cert": {
      const c = DB.challenges.find((x) => x.id === state.challengeId);
      const en = c && (c.entries || []).find((x) => x.id === id);
      if (en) printChallengeCertificate(c, en);
      break;
    }

    case "challenge-csv": {
      const c = DB.challenges.find((x) => x.id === id);
      if (c) exportChallengeCSV(c);
      break;
    }

    case "breeder-del": {
      const br = (DB.breeders || []).find((x) => x.id === id);
      if (!br) break;
      const ok = await askConfirm({
        title: "حذف مربي",
        message: `هتحذف <strong>${esc(br.name)}</strong> من دفتر المربين؟`,
        ok: "احذف",
        danger: true,
      });
      if (!ok) break;
      DB.breeders = DB.breeders.filter((x) => x.id !== br.id);
      saveDB();
      render();
      break;
    }

    case "challenge-crit-del": {
      const c = DB.challenges.find((x) => x.id === state.challengeId);
      if (!c) break;
      c.criteria = challengeCriteria(c).filter((cr) => cr.id !== id);
      saveDB();
      render();
      break;
    }

    case "challenge-crit-reset": {
      const c = DB.challenges.find((x) => x.id === state.challengeId);
      if (!c) break;
      c.criteria = defaultCriteria(c.type);
      saveDB();
      render();
      toast("رجعت المعايير الافتراضية.");
      break;
    }

    case "export-backup":
      exportBackup();
      break;

    case "export-pigeons":
      exportPigeonsCSV();
      break;

    case "export-logs":
      exportLogsCSV();
      break;

    case "export-pairs":
      exportPairsCSV();
      break;

    case "import-db": {
      const input = $("#importFile");
      if (input) input.click();
      break;
    }

    case "restore-pre-import": {
      let raw = null;
      try {
        raw = localStorage.getItem("pigeon-pre-import");
      } catch (err) {
        /* ignore */
      }
      if (!raw) return toast("مفيش نسخة محفوظة.", "err");
      const ok = await askConfirm({
        title: "استرجاع النسخة السابقة",
        message: "هترجع البيانات اللي كانت موجودة قبل آخر استيراد. تكمل؟",
        ok: "استرجع",
        danger: false,
      });
      if (!ok) break;
      try {
        DB = normalizeDB(JSON.parse(raw));
      } catch (err) {
        return toast("النسخة المحفوظة تالفة.", "err");
      }
      state.pedigreeId = DB.pigeons.length ? DB.pigeons[0].id : null;
      saveDB();
      render();
      toast("اترجعت النسخة السابقة.");
      break;
    }

    case "notice-show": {
      const n = loadNotice();
      if (n) openNoticeModal(n, true);
      else toast("مفيش إعلان محفوظ.", "err");
      break;
    }

    case "notice-import": {
      const input = $("#noticeImport");
      if (input) input.click();
      break;
    }

    case "club-del": {
      const club = (DB.clubs || []).find((x) => x.id === id);
      if (!club) break;
      const ok = await askConfirm({
        title: "حذف نادي",
        message: `هتحذف <strong>${esc(club.name || club.prefix)}</strong> من قايمة النوادي؟`,
        ok: "احذف",
        danger: true,
      });
      if (!ok) break;
      DB.clubs = DB.clubs.filter((x) => x.id !== id);
      saveDB();
      render();
      break;
    }

    case "race-open":
      if (id) {
        state.raceId = id;
        render();
      }
      break;

    case "race-close-detail":
      state.raceId = null;
      render();
      break;

    case "race-toggle": {
      const race = DB.races.find((r) => r.id === id);
      if (!race) break;
      race.status = race.status === "closed" ? "open" : "closed";
      saveDB();
      render();
      toast(race.status === "closed" ? "اتقفل السباق." : "اتفتح السباق تاني.");
      break;
    }

    case "race-entry-del": {
      const race = DB.races.find((r) => r.id === state.raceId);
      if (!race) break;
      const entry = (race.entries || []).find((e) => e.id === id);
      if (!entry) break;
      const ok = await askConfirm({
        title: "حذف مشاركة",
        message: "هتحذف نتيجة الحمامة دي من السباق؟",
        ok: "احذف",
        danger: true,
      });
      if (!ok) break;
      race.entries = race.entries.filter((e) => e.id !== id);
      saveDB();
      render();
      break;
    }

    case "race-del": {
      const race = DB.races.find((r) => r.id === id);
      if (!race) break;
      const ok = await askConfirm({
        title: "حذف السباق",
        message: `هتحذف سباق <strong>${esc(race.name)}</strong> وكل نتايجه؟`,
        ok: "احذف",
        danger: true,
      });
      if (!ok) break;
      DB.races = DB.races.filter((r) => r.id !== id);
      if (state.raceId === id) state.raceId = null;
      saveDB();
      render();
      break;
    }

    case "race-csv": {
      const race = DB.races.find((r) => r.id === id);
      if (race) exportRaceCSV(race);
      break;
    }

    case "race-print": {
      const race = DB.races.find((r) => r.id === id);
      if (race) printRace(race);
      break;
    }

    case "cal-move": {
      const dir = Number(el.dataset.dir) || 0;
      const mode = state.calendarMode || "month";
      if (dir === 0) {
        state.calendarMonth = todayISO().slice(0, 7);
        state.calendarDate = todayISO();
      } else if (mode === "week") {
        const d = addDays(state.calendarDate || todayISO(), dir * 7);
        state.calendarDate = d;
        state.calendarMonth = d.slice(0, 7);
      } else {
        const next = shiftMonth(state.calendarMonth || todayISO().slice(0, 7), dir);
        state.calendarMonth = next;
        state.calendarDate = next + "-01";
      }
      render();
      break;
    }

    case "cal-mode":
      state.calendarMode = el.dataset.mode || "month";
      render();
      break;

    case "cal-select":
      state.calendarDate = el.dataset.date || "";
      render();
      break;

    case "cal-filter": {
      const kind = el.dataset.kind;
      state.calendarFilters = Object.assign({}, state.calendarFilters);
      state.calendarFilters[kind] = state.calendarFilters[kind] === false;
      render();
      break;
    }

    case "ped-mode":
      state.pedigreeMode = el.dataset.mode === "map" ? "map" : "table";
      render();
      break;

    case "mm-expand": {
      const open = el.dataset.open === "1";
      document.querySelectorAll(".mm-tree details").forEach((d) => {
        d.open = open;
      });
      break;
    }

    case "ped-zoom": {
      const z = Number(state.pedigreeZoom) || 1;
      const dir = el.dataset.zoom;
      state.pedigreeZoom = Math.round((dir === "in" ? Math.min(1.6, z + 0.1) : dir === "out" ? Math.max(0.5, z - 0.1) : 1) * 10) / 10;
      render();
      break;
    }

    case "album-view": {
      const p = pigeonById(el.dataset.pigeon);
      const ph = p && (p.album || []).find((x) => x.id === el.dataset.id);
      if (ph) showLightbox(ph.photo, [ph.caption, ph.date ? fmtDate(ph.date) : ""].filter(Boolean).join(" · "));
      break;
    }

    case "renumber":
      await renumberPigeons();
      break;

    case "lock": {
      if (FORCED_UNLOCK) {
        toast("النسخة دي مفتوحة ومش محتاجة قفل.");
        break;
      }
      const ok = await askConfirm({
        title: "قفل الدفتر",
        message:
          "هترجع لشاشة القفل، وهتحتاج رقمك التسلسلي تاني عشان تفتح. البيانات مش هتتمسح — الرقم الكامل موجود في سجل <code>owner/keygen.html</code>.",
        ok: "اقفل",
        danger: false,
      });
      if (!ok) break;
      state.view = "dash";
      render();
      showLock("الدفتر مقفول — ادخل رقمك التسلسلي.");
      break;
    }

    case "change-license":
      showLock("ادخل الرقم الجديد اللي عايز تفعّل بيه الدفتر.");
      break;

    case "passkey-on":
      await registerPasskey();
      break;

    case "passkey-off": {
      const ok = await askConfirm({
        title: "إلغاء الفتح السريع",
        message: "هترجع تكتب الرقم التسلسلي كل مرة تفتح فيها الدفتر. تكمل؟",
        ok: "الغِ",
        danger: true,
      });
      if (!ok) break;
      savePasskey(null);
      render();
      toast("اتلغى الفتح السريع.");
      break;
    }

    case "preview-clear":
      state.previewUrl = "";
      render();
      break;

    case "net-toggle": {
      const next = !netEnabled();
      setNetEnabled(next);
      toast(next ? "النت اتفعّل — الأدوات ظاهرة دلوقتي." : "النت اتقفل — الدفتر شغال أوفلاين.");
      break;
    }

    case "check-update":
      await checkUpdate();
      break;

    case "wipe":
      await wipeAll();
      break;

    default:
      break;
  }
}

function bindEvents() {
  document.addEventListener("click", (e) => {
    const numBtn = e.target.closest ? e.target.closest("[data-num]") : null;
    if (numBtn) {
      const pad = numBtn.closest(".numpad");
      const input = pad ? document.getElementById(pad.dataset.numTarget) : null;
      if (input) {
        const k = numBtn.dataset.num;
        if (k === "back") input.value = input.value.slice(0, -1);
        else if (k === "clear") input.value = "";
        else input.value += k;
        input.dispatchEvent(new Event("input", { bubbles: true }));
        input.focus();
      }
      return;
    }
    const drop = e.target.closest ? e.target.closest(".drop-zone") : null;
    if (drop) {
      const input = drop.id === "importDrop" ? $("#importFile") : $("#shareFileInput");
      if (input) input.click();
      return;
    }
    const el = e.target.closest ? e.target.closest("[data-act]") : null;
    if (!el) return;
    e.preventDefault();
    if (state.lockMode && !LOCK_SAFE_ACTS.includes(el.dataset.act)) {
      toast("وضع القفل شغال — افتحه الأول.", "err");
      return;
    }
    handleAct(el).catch((err) => {
      console.error(err);
      toast("حصل خطأ غير متوقع — جرب تاني.", "err");
    });
  });

  // سحب وإفلات الملفات (خانات السحب)
  ["dragover", "dragenter"].forEach((type) =>
    document.addEventListener(type, (e) => {
      const z = e.target.closest && e.target.closest(".drop-zone");
      if (!z) return;
      e.preventDefault();
      z.classList.add("over");
    })
  );
  document.addEventListener("dragleave", (e) => {
    const z = e.target.closest && e.target.closest(".drop-zone");
    if (z) z.classList.remove("over");
  });
  document.addEventListener("drop", (e) => {
    const z = e.target.closest && e.target.closest(".drop-zone");
    if (!z) return;
    e.preventDefault();
    z.classList.remove("over");
    const files = e.dataTransfer && e.dataTransfer.files;
    if (!files || !files.length) return;
    if (z.id === "importDrop") {
      importBackupFile(files[0]);
    } else if (z.id === "shareDrop") {
      const input = $("#shareFileInput");
      if (input) {
        input.files = files;
        const box = $("#shareResult");
        if (box) box.textContent = files.length + " ملف جاهز للرفع — اضغط «ارفع وطلع أكواد».";
      }
    }
  });

  $("#dismissBanner").addEventListener("click", () => {    $("#fileBanner").hidden = true;
    try {
      localStorage.setItem(BANNER_KEY, "1");
    } catch (err) {
      /* ignore */
    }
  });

  const view = $("#view");

  view.addEventListener("input", (e) => {
    const t = e.target;
    if (t.id === "pigeonSearch") {
      state.pigeonQuery = t.value;
      refreshPigeonList();
    } else if (t.id === "logSearch") {
      state.logQuery = t.value;
      refreshLogList();
    }
  });

  view.addEventListener("change", (e) => {
    const t = e.target;
    if (t.id === "pigeonSex") {
      state.pigeonSex = t.value;
      refreshPigeonList();
    } else if (t.id === "pigeonStatus") {
      state.pigeonStatus = t.value;
      refreshPigeonList();
    } else if (t.id === "pigeonStrain") {
      state.pigeonStrain = t.value;
      refreshPigeonList();
    } else if (t.id === "logTypeFilter") {
      state.logType = t.value;
      refreshLogList();
    } else if (t.id === "logPigeonFilter") {
      state.logPigeon = t.value;
      refreshLogList();
    } else if (t.id === "pedSelect") {
      state.pedigreeId = t.value;
      render();
    } else if (t.id === "pedDepth") {
      state.pedigreeDepth = Number(t.value) || 4;
      render();
    } else if (t.id === "finKind") {
      refreshFinCategories();
    } else if (t.id === "evoMut") {
      if (EVO) {
        EVO.mutation = Number(t.value) || 0;
        saveEvo();
      }
    } else if (t.id === "breederQuick") {
      const opt = t.options[t.selectedIndex];
      const codeInput = document.querySelector("#challengeEntryForm [name=breederCode]");
      const nameInput = document.querySelector("#challengeEntryForm [name=breederName]");
      if (opt && opt.dataset.code !== undefined) {
        if (codeInput) codeInput.value = opt.dataset.code || "";
        if (nameInput) nameInput.value = opt.dataset.name || "";
      }
    } else if (t.id === "importFile") {
      const file = t.files && t.files[0];
      t.value = "";
      if (file) importBackupFile(file);
    } else if (t.id === "noticeImport") {
      const file = t.files && t.files[0];
      t.value = "";
      if (file) importNoticeFile(file);
    }
  });

  document.addEventListener("submit", (e) => {
    const f = e.target;
    if (state.lockMode && f.id !== "lockForm" && f.id !== "assistForm") {
      e.preventDefault();
      toast("وضع القفل شغال — افتحه الأول.", "err");
      return;
    }
    if (f.id === "lockForm") {
      e.preventDefault();
      unlockFromForm(f);
    } else if (f.id === "flightForm") {
      e.preventDefault();
      handleFlightForm(f);
    } else if (f.id === "chatNameForm") {
      e.preventDefault();
      chat.name = String(new FormData(f).get("name") || "").trim();
      try {
        localStorage.setItem(CHAT_NAME_KEY, chat.name);
      } catch (err) {
        /* ignore */
      }
      render();
    } else if (f.id === "chatJoinForm") {
      e.preventDefault();
      chatJoin(String(new FormData(f).get("code") || ""));
    } else if (f.id === "chatQuickJoinForm") {
      e.preventDefault();
      chatQuickJoin(String(new FormData(f).get("code") || ""));
    } else if (f.id === "chatForm") {
      e.preventDefault();
      const input = $("#chatInput");
      const text = input ? input.value : "";
      chatSend(text);
      if (input) input.value = "";
    } else if (f.id === "previewForm") {
      e.preventDefault();
      if (!netEnabled()) return toast("النت مقفول — فعّله من تبويب الإنترنت الأول.", "err");
      let url = String(new FormData(f).get("url") || "").trim();
      if (!url) return toast("الصق رابط الأول.", "err");
      if (!/^https?:\/\//i.test(url)) url = "https://" + url;
      const mode = e.submitter ? e.submitter.value : "preview";
      if (mode === "open") {
        window.open(url, "_blank", "noopener");
      } else {
        state.previewUrl = url;
        render();
      }
    } else if (f.id === "feedCalcForm") {
      e.preventDefault();
      handleFeedCalc(f);
    } else if (f.id === "loftForm") {
      e.preventDefault();
      handleLoftCalc(f);
    } else if (f.id === "stockForm") {
      e.preventDefault();
      handleStockForm(f);
    } else if (f.id === "taskForm") {
      e.preventDefault();
      handleTaskForm(f);
    } else if (f.id === "financeForm") {
      e.preventDefault();
      handleFinanceForm(f);
    } else if (f.id === "customerForm") {
      e.preventDefault();
      handleCustomerForm(f);
    } else if (f.id === "incAddForm") {
      e.preventDefault();
      handleIncAdd(f);
    } else if (f.id === "incSettingsForm") {
      e.preventDefault();
      DB.incubator.capacity = Math.max(1, Number(new FormData(f).get("capacity")) || 40);
      saveDB();
      render();
    } else if (f.id === "raceForm") {
      e.preventDefault();
      handleRaceForm(f);
    } else if (f.id === "raceEntryForm") {
      e.preventDefault();
      handleRaceEntry(f);
    } else if (f.id === "challengeForm") {
      e.preventDefault();
      handleChallengeForm(f);
    } else if (f.id === "challengeEntryForm") {
      e.preventDefault();
      handleChallengeEntry(f);
    } else if (f.id === "challengeImportForm") {
      e.preventDefault();
      const code = String(new FormData(f).get("code") || "");
      importChallengeCode(code);
    } else if (f.id === "challengeCriteriaForm") {      e.preventDefault();
      const c = DB.challenges.find((x) => x.id === state.challengeId);
      if (!c) return;
      const fd = new FormData(f);
      c.criteria = challengeCriteria(c).map((cr) => ({
        id: cr.id,
        label: String(fd.get("label_" + cr.id) || cr.label).trim() || cr.label,
        max: Math.max(1, Number(fd.get("max_" + cr.id)) || cr.max),
      }));
      saveDB();
      render();
      toast("اتحفظت معايير التحكيم.");
    } else if (f.id === "breederForm") {      e.preventDefault();
      const fd = new FormData(f);
      const name = String(fd.get("name") || "").trim();
      if (!name) return toast("اكتب اسم المربي.", "err");
      DB.breeders.push({
        id: uid("br"),
        name,
        code: String(fd.get("code") || "").trim(),
        phone: String(fd.get("phone") || "").trim(),
        createdAt: NOW(),
      });
      saveDB();
      render();
      toast("اتضاف المربي.");
    } else if (f.id === "redeemForm") {
      e.preventDefault();
      if (!window.PigeonLicense) return toast("ملف الترخيص مش محمّل.", "err");
      const fd = new FormData(f);
      const raw = String(fd.get("code") || "").trim();
      const res = PigeonLicense.verifyGiftCode(raw);
      if (!res.ok) return toast(res.reason, "err");
      const pay = res.payload || {};
      const target = String(pay.t || "").toUpperCase();
      const mine = [LICENSE && LICENSE.code, BREEDER_IDENTITY && BREEDER_IDENTITY.code]
        .filter(Boolean)
        .map((x) => String(x).toUpperCase());
      if (target && mine.length && !mine.includes(target))
        return toast(`الكود ده لمربي تاني (${target}) — مش ليك.`, "err");
      if ((DB.medals || []).some((m) => m.code === raw)) return toast("الكود ده اتسترد قبل كده.", "err");

      const added = [];
      if (pay.m) {
        DB.medals.push({ id: uid("md"), title: String(pay.m), from: target, date: pay.d || todayISO(), code: raw, createdAt: NOW() });
        added.push("الوسام");
      }
      if (pay.s) {
        DB.customStrains = [...new Set([...(DB.customStrains || []), String(pay.s)])];
        added.push("السلالة");
      }
      if (!added.length) return toast("الكود مفيهوش وسام ولا سلالة.", "err");
      saveDB();
      render();
      toast("اتضاف: " + added.join(" و ") + " 🎉");
      if (window.confetti) confetti({ particleCount: 70, spread: 65, origin: { y: 0.7 } });
    } else if (f.id === "shareReceiveForm") {
      e.preventDefault();
      const code = String(new FormData(f).get("code") || "")
        .toUpperCase()
        .replace(/[^A-Z0-9]/g, "")
        .slice(0, 5);
      if (code.length < 4) return toast("اكتب الكود.", "err");
      window.location.href = "/api/share/" + code;
    } else if (f.id === "mixForm") {
      e.preventDefault();
      const fd = new FormData(f);
      const total = Number(fd.get("total")) || 0;
      const names = ["ذرة", "فول", "قمح", "بسلة", "قرطم"];
      const parts = names.map((n, i) => ({ n, p: Math.max(0, Number(fd.get("p" + i)) || 0) }));
      const sum = parts.reduce((s, x) => s + x.p, 0) || 1;
      const box = $("#mixResult");
      if (box)
        box.innerHTML = `<div class="calc-chips">${parts
          .map((x) => `<span>${x.n}: <b>${Math.round((x.p / sum) * total * 1000).toLocaleString("ar-EG")} جم</b></span>`)
          .join("")}</div><p class="help">المجموع ${(total * 1000).toLocaleString("ar-EG")} جم.</p>`;
    } else if (f.id === "vitForm") {
      e.preventDefault();
      const fd = new FormData(f);
      const perL = Number(fd.get("perL")) || 0;
      const troughs = Math.max(1, Number(fd.get("troughs")) || 1);
      const liters = Number(fd.get("liters")) || 0;
      const totalL = troughs * liters;
      const totalMl = totalL * perL;
      const box = $("#vitResult");
      if (box)
        box.innerHTML = `<div class="calc-chips"><span>إجمالي المية: <b>${totalL.toLocaleString("ar-EG")} لتر</b></span><span>الجرعة الكلية: <b>${totalMl.toLocaleString(
          "ar-EG",
          { maximumFractionDigits: 1 }
        )} مل</b></span></div><p class="help">غيّر مية المساقي بعد ١٢ ساعة من إضافة الفيتامينات.</p>`;
    } else if (f.id === "handForm") {
      e.preventDefault();
      const age = Math.max(0, Number(new FormData(f).get("age")) || 0);
      const st = FEEDING_STAGES.find((x) => age <= x.max) || FEEDING_STAGES[FEEDING_STAGES.length - 1];
      const box = $("#handResult");
      if (box)
        box.innerHTML = `<div class="calc-chips"><span>العمر: <b>${age} يوم</b></span><span>حرارة الحضّانة: <b>${st.temp}</b></span><span>قوام الأكل: <b>${st.food}</b></span><span>الوجبات: <b>${st.meals}</b></span></div>`;
    } else if (f.id === "quickLogForm") {
      e.preventDefault();
      handleQuickLog(f);
    } else if (f.id === "settingsForm") {
      e.preventDefault();
      handleSettings(f);
    } else if (f.id === "clubForm") {
      e.preventDefault();
      const fd = new FormData(f);
      const prefix = String(fd.get("prefix") || "")
        .toUpperCase()
        .replace(/[^A-Z]/g, "")
        .slice(0, 6);
      const name = String(fd.get("name") || "").trim();
      if (prefix.length < 2) return toast("بادئة النادي حرفين على الأقل (A-Z).", "err");
      if ((DB.clubs || []).some((c) => String(c.prefix || "").toUpperCase() === prefix))
        return toast("البادئة دي مسجلة بالفعل.", "err");
      DB.clubs = DB.clubs || [];
      DB.clubs.push({ id: uid("cl"), prefix, name: name || prefix, createdAt: NOW() });
      saveDB();
      render();
      toast("اتضاف النادي.");
    }
  });

  document.addEventListener("change", (e) => {
    const t = e.target;
    if (t && t.id === "pixelDark") {
      const dark = t.checked;
      document.documentElement.dataset.theme = dark ? "dark" : "light";
      try {
        localStorage.setItem(THEME_KEY, dark ? "dark" : "light");
      } catch (err) {
        /* ignore */
      }
      renderTheme();
    }
  });

  document.addEventListener("keydown", (e) => {
    if ((e.ctrlKey || e.metaKey) && String(e.key).toLowerCase() === "k") {
      e.preventDefault();
      if ($("#modal").hidden) openPalette();
      return;
    }
    if (e.key === "Escape" && !$("#modal").hidden) closeModal();
  });

  // تنقل بلوحة المفاتيح بين التابات
  $$(".tab").forEach((b) => b.setAttribute("role", "tab"));
  const tabsNav = $("#tabs");
  if (tabsNav) tabsNav.setAttribute("role", "tablist");
  document.addEventListener("keydown", (e) => {
    const t = e.target.closest && e.target.closest(".tab, .sub-tab");
    if (!t) return;
    if (!["ArrowRight", "ArrowLeft", "Home", "End"].includes(e.key)) return;
    const group = t.closest(".tabs, .sub-tabs");
    if (!group) return;
    const sel = t.classList.contains("tab") ? ".tab" : ".sub-tab";
    const items = [...group.querySelectorAll(sel)].filter((x) => !x.hidden);
    const i = items.indexOf(t);
    if (i < 0) return;
    let next = i;
    if (e.key === "ArrowLeft") next = (i + 1) % items.length;
    else if (e.key === "ArrowRight") next = (i - 1 + items.length) % items.length;
    else if (e.key === "Home") next = 0;
    else next = items.length - 1;
    e.preventDefault();
    items[next].focus();
    items[next].click();
  });

  // تلميحات موحدة بدل title
  let tipEl = null;
  let tipTimer = null;
  const hideTip = () => {
    clearTimeout(tipTimer);
    if (tipEl) {
      tipEl.remove();
      tipEl = null;
    }
  };
  const showTip = (target, text) => {
    hideTip();
    tipEl = document.createElement("div");
    tipEl.className = "floating-tip";
    tipEl.textContent = text;
    document.body.appendChild(tipEl);
    const r = target.getBoundingClientRect();
    const tr = tipEl.getBoundingClientRect();
    let top = r.top - tr.height - 8;
    if (top < 8) top = r.bottom + 8;
    const left = Math.max(8, Math.min(window.innerWidth - tr.width - 8, r.left + r.width / 2 - tr.width / 2));
    tipEl.style.top = top + "px";
    tipEl.style.left = left + "px";
  };
  const armTip = (target) => {
    const text = target.getAttribute("data-tip") || target.getAttribute("title");
    if (!text) return;
    if (target.hasAttribute("title")) {
      target.setAttribute("data-tip", text);
      target.removeAttribute("title");
    }
    clearTimeout(tipTimer);
    tipTimer = setTimeout(() => showTip(target, text), 350);
  };
  document.addEventListener("pointerover", (e) => {
    const t = e.target.closest && e.target.closest("[title], [data-tip]");
    if (t) armTip(t);
  });
  document.addEventListener("pointerout", (e) => {
    const t = e.target.closest && e.target.closest("[data-tip]");
    if (t) hideTip();
  });
  document.addEventListener("focusin", (e) => {
    const t = e.target.closest && e.target.closest("[title], [data-tip]");
    if (t) armTip(t);
  });
  document.addEventListener("focusout", hideTip);
  window.addEventListener("scroll", hideTip, true);

  $("#modal").addEventListener("mousedown", (e) => {
    if (e.target.id === "modal") closeModal();
  });

  const lockInput = $("#lockCode");
  if (lockInput) {
    lockInput.addEventListener("input", () => {
      const clean = lockInput.value
        .toUpperCase()
        .replace(/[^A-Z0-9-]/g, "")
        .replace(/-{2,}/g, "-");
      if (clean !== lockInput.value) lockInput.value = clean;
    });
  }

  const reqBtn = $("#lockRequestBtn");
  if (reqBtn)
    reqBtn.addEventListener("click", () => {
      const box = $("#lockRequest");
      if (!box) return;
      box.hidden = false;
      const req = myRequest();
      if (req) renderRequestOut(req);
      const name = $("#reqName");
      if (name && !req) name.focus();
    });

  const reqClose = $("#lockRequestClose");
  if (reqClose)
    reqClose.addEventListener("click", () => {
      const box = $("#lockRequest");
      if (box) box.hidden = true;
    });

  const reqSend = $("#lockRequestSend");
  if (reqSend) reqSend.addEventListener("click", sendCodeRequest);

  const hintBtn = $("#lockHintBtn");
  if (hintBtn)
    hintBtn.addEventListener("click", () => {
      const hint = $("#lockHint");
      if (!hint) return;
      const showing = !hint.hidden;
      if (showing) {
        hint.hidden = true;
        hintBtn.textContent = "الرقم المحفوظ على الجهاز؟";
        return;
      }
      hint.hidden = false;
      hint.textContent = LICENSE
        ? `الرقم المتفعّل على الجهاز ده: ${maskedLicense()} — الرقم الكامل في سجل لوحة المفاتيح (owner/keygen.html) عند المسلسل #${LICENSE.serial}.`
        : "مفيش رقم متفعّل على الجهاز ده. لازم رقم صادر من مالك البرنامج.";
      hintBtn.textContent = "إخفاء";
    });

  // المساعد العائم
  const assistFab = $("#assistFab");
  const assistPanel = $("#assistPanel");
  if (assistFab && assistPanel) {
    assistFab.addEventListener("click", () => {
      assistPanel.hidden = !assistPanel.hidden;
      if (!assistPanel.hidden) {
        const i = $("#assistForm input");
        if (i) i.focus();
      }
    });
    const assistClose = $("#assistClose");
    if (assistClose)
      assistClose.addEventListener("click", () => {
        assistPanel.hidden = true;
      });
    const assistForm = $("#assistForm");
    if (assistForm)
      assistForm.addEventListener("submit", (e) => {
        e.preventDefault();
        const input = assistForm.querySelector("input");
        const text = String(input.value || "").trim();
        if (!text) return;
        input.value = "";
        assistPush("user", text);
        setTimeout(() => assistPush("bot", assistReply(text)), 180);
      });
  }
}

/* ───────────────────────── التشغيل ───────────────────────── */

function checkFileBanner() {
  if (location.protocol !== "file:") return;
  try {
    if (localStorage.getItem(BANNER_KEY) === "1") return;
  } catch (err) {
    /* ignore */
  }
  $("#fileBanner").hidden = false;
}

function init() {
  DB = loadDB();
  LICENSE = loadLicense();
  state.pedigreeId = DB.pigeons.length ? DB.pigeons[0].id : null;
  applyFontSize();
  loadImageList();

  try {
    chat.name = localStorage.getItem(CHAT_NAME_KEY) || "";
  } catch (err) {
    chat.name = "";
  }
  chat.messages = loadChatHistory();

  let theme = "dark";
  try {
    // مرة واحدة: تحويل تلقائي للواجهة الداكنة العصرية الجديدة
    if (!localStorage.getItem("pigeon-theme-v2")) {
      localStorage.setItem(THEME_KEY, "dark");
      localStorage.setItem("pigeon-theme-v2", "1");
    }
    theme = localStorage.getItem(THEME_KEY) || "dark";
  } catch (err) {
    /* ignore */
  }
  document.documentElement.dataset.theme = theme;
  if (theme === "dark") {
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute("content", "#12161a");
  }

  try {
    const savedView = localStorage.getItem(VIEW_KEY);
    if (["dash", "pigeons", "pedigree", "pairs", "farm", "flight", "chat", "logs", "finance", "challenges", "webtools", "data"].includes(savedView)) state.view = savedView;
  } catch (err) {
    /* ignore */
  }

  bindEvents();
  renderTheme();
  applyLockMode();

  if (LICENSE || FORCED_UNLOCK) {
    hideLock();
    render();
    checkFileBanner();
    setTimeout(maybeShowNotice, 500);
    startSyncIfEnabled();
  } else {
    showLock("");
  }

  loadBreederIdentity().then((ident) => {
    if (ident && state.view === "challenges") render();
  });
}

init();
