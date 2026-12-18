// يجهّز بيانات عرض واقعية للدفتر (بيتستخدم مرة واحدة)
import { readFileSync, writeFileSync } from "node:fs";

let photo = "";
try {
  photo = "data:image/jpeg;base64," + readFileSync("C:/Users/dell/Downloads/download (11).jfif").toString("base64");
} catch (e) {
  console.warn("مفيش صورة:", e.message);
}

const today = new Date().toISOString().slice(0, 10);
const ago = (n) => {
  const d = new Date();
  d.setDate(d.getDate() - n);
  return d.toISOString().slice(0, 10);
};

const P = (id, code, name, strain, sex, hatchDate, extra = {}) => ({
  id,
  code,
  name,
  strain,
  sex,
  hatchDate,
  ring: "",
  color: "",
  fatherId: "",
  motherId: "",
  status: "alive",
  acquired: "bred",
  generation: "1",
  source: "",
  notes: "",
  photo: "",
  weights: [],
  illnesses: [],
  vaccines: [],
  album: [],
  createdAt: "2026-01-0" + (Number(id.slice(1)) || 1) + "T00:00:00.000Z",
  updatedAt: today + "T00:00:00.000Z",
  ...extra,
});

const pigeons = [
  P("p1", "P-001", "الشاهين", "زاجل", "male", "2023-04-12", {
    ring: "8842", color: "أزرق", acquired: "bought", generation: "1", photo,
    weights: [
      { id: "w1", date: ago(40), grams: 405 },
      { id: "w2", date: ago(10), grams: 425 },
      { id: "w3", date: today, grams: 432 },
    ],
    vaccines: [{ id: "v1", name: "نيوكاسل", date: ago(40), nextDue: today }],
  }),
  P("p2", "P-002", "الغزالة", "كنج", "female", "2023-06-01", { ring: "1120", color: "أحمر", acquired: "gift" }),
  P("p3", "P-003", "برق", "زاجل", "male", "2024-03-20", { fatherId: "p1", motherId: "p2", generation: "2", color: "أزرق فاتح" }),
  P("p4", "P-004", "لؤلؤة", "زاجل", "female", "2024-01-15", { fatherId: "p1", motherId: "p2", generation: "2", color: "أبيض", ring: "6733" }),
  P("p5", "P-005", "صقر", "شامي", "male", "2025-05-10", { color: "بني" }),
  P("p6", "P-006", "نجمة", "كنج", "female", ago(22), {
    fatherId: "p1", motherId: "p2", generation: "3", color: "أحمر",
    weights: [
      { id: "w4", date: ago(14), grams: 160 },
      { id: "w5", date: ago(7), grams: 240 },
      { id: "w6", date: today, grams: 285 },
    ],
    album: [
      { id: "a1", date: ago(20), caption: "أول زغب", photo },
      { id: "a2", date: ago(10), caption: "بداية الريش", photo },
    ],
    illnesses: [{ id: "i1", date: ago(5), illness: "التهاب زور", treatment: "مضاد حيوي ٥ أيام", status: "improving", endDate: "" }],
  }),
  P("p7", "P-007", "فجر", "زاجل", "male", ago(21), { fatherId: "p5", motherId: "p4", generation: "3", color: "أزرق" }),
  P("p8", "P-008", "عنبر", "هزاز", "female", "2024-09-02", { color: "أشقر" }),
];

const db = {
  version: 1,
  settings: { farm: "مزرعة النور", owner: "أحمد", phone: "01000000000", prefix: "P", pad: 3, incubate: 18, wean: 28, mature: 180, updateUrl: "", fontSize: "normal" },
  pigeons,
  pairs: [
    {
      id: "b1", code: "B-001", maleId: "p1", femaleId: "p2", startDate: "2025-04-01", endDate: "", status: "active", notes: "أفضل زوج",
      eggs: [
        { id: "e1", date: "2026-02-20", status: "hatched", hatchDate: "2026-03-20", chickId: "p3", note: "" },
        { id: "e2", date: "2026-10-28", status: "hatched", hatchDate: "2026-11-17", chickId: "p6", note: "" },
        { id: "e3", date: ago(4), status: "waiting", hatchDate: "", chickId: "", note: "البيضة الأولى" },
      ],
      createdAt: "2026-01-02T00:00:00.000Z",
    },
    {
      id: "b2", code: "B-002", maleId: "p5", femaleId: "p8", startDate: "2025-11-01", endDate: "", status: "active", notes: "",
      eggs: [{ id: "e4", date: ago(17), status: "waiting", hatchDate: "", chickId: "", note: "" }],
      createdAt: "2026-01-03T00:00:00.000Z",
    },
  ],
  logs: [
    { id: "l1", date: today, type: "feed", pigeonId: "", pairId: "", title: "خلطة تغذية جديدة", details: "عدس + ذرة + فول", createdAt: today + "T09:00:00.000Z" },
    { id: "l2", date: ago(1), type: "med", pigeonId: "p1", pairId: "", title: "تحصين الشاهين", details: "جرعة نيوكاسل", nextDue: ago(-15), createdAt: ago(1) + "T10:00:00.000Z" },
    { id: "l3", date: ago(2), type: "hatch", pigeonId: "p6", pairId: "b1", title: "فقس نجمة", details: "من B-001", createdAt: ago(2) + "T10:00:00.000Z" },
    { id: "l4", date: ago(4), type: "egg", pigeonId: "", pairId: "b1", title: "تبييض B-001", details: "الفقس المتوقع بعد ١٨ يوم", createdAt: ago(4) + "T10:00:00.000Z" },
    { id: "l5", date: ago(6), type: "weight", pigeonId: "p6", pairId: "", title: "وزن نجمة ٢٤٠ جم", details: "", createdAt: ago(6) + "T10:00:00.000Z" },
    { id: "l6", date: ago(9), type: "sale", pigeonId: "", pairId: "", title: "بيع زوج زاجل", details: "٤٥٠ جنيه", createdAt: ago(9) + "T10:00:00.000Z" },
  ],
  flights: [
    { id: "f1", date: today, part: "morning", minutes: 45, pigeonIds: ["p1", "p2"], notes: "جو صافي", createdAt: today + "T07:00:00.000Z" },
    { id: "f2", date: ago(1), part: "evening", minutes: 30, pigeonIds: ["p5"], notes: "", createdAt: ago(1) + "T17:00:00.000Z" },
    { id: "f3", date: ago(3), part: "morning", minutes: 60, pigeonIds: ["p1", "p2", "p5"], notes: "ريح", createdAt: ago(3) + "T07:00:00.000Z" },
  ],
  farm: {
    stock: [
      { id: "s1", kind: "feed", name: "ذرة صفراء", qty: 8, unit: "كجم", min: 5, expiry: "", supplier: "العم سيد", createdAt: today + "T00:00:00.000Z" },
      { id: "s2", kind: "med", name: "نيوكاسل", qty: 2, unit: "علبة", min: 3, expiry: ago(-6), supplier: "صيدلية الزراعة", createdAt: today + "T00:00:00.000Z" },
      { id: "s3", kind: "feed", name: "عدس", qty: 4, unit: "كجم", min: 2, expiry: "", supplier: "", createdAt: today + "T00:00:00.000Z" },
    ],
    tasks: [
      { id: "t1", title: "تنظيف الأرضية والعشوش", every: 7, lastDone: ago(9) },
      { id: "t2", title: "تبديل مية السقاية", every: 1, lastDone: ago(2) },
      { id: "t3", title: "تحصين نيوكاسل", every: 90, lastDone: ago(85) },
    ],
    seeded: true,
  },
  finance: {
    tx: [
      { id: "m1", kind: "income", category: "بيع حمام", amount: 450, date: ago(9), customer: "محمد", pigeonId: "", note: "زوج زاجل", createdAt: ago(9) + "T10:00:00.000Z" },
      { id: "m2", kind: "expense", category: "أكل", amount: 220, date: ago(12), customer: "", pigeonId: "", note: "ذرة وعدس", createdAt: ago(12) + "T10:00:00.000Z" },
      { id: "m3", kind: "income", category: "بيع أفراخ", amount: 180, date: ago(3), customer: "سيد", pigeonId: "", note: "", createdAt: ago(3) + "T10:00:00.000Z" },
    ],
    customers: [
      { id: "c1", name: "محمد", phone: "01011111111", createdAt: ago(20) + "T00:00:00.000Z" },
      { id: "c2", name: "سيد", phone: "01222222222", createdAt: ago(15) + "T00:00:00.000Z" },
    ],
  },
  incubator: {
    capacity: 30,
    eggs: [
      { id: "ie1", date: ago(16), pairId: "b2", note: "بيضة رقم ١", status: "waiting", hatchDate: "", chickId: "", createdAt: ago(16) + "T00:00:00.000Z" },
      { id: "ie2", date: ago(3), pairId: "", note: "من عش تاني", status: "waiting", hatchDate: "", chickId: "", createdAt: ago(3) + "T00:00:00.000Z" },
    ],
  },
  challenges: [
    {
      id: "ch1", title: "تحدي جمال الشتاء", type: "beauty", date: ago(5), judge: "أحمد",
      criteria: [
        { id: "cr0", label: "الشكل العام", max: 30 },
        { id: "cr1", label: "اللون والنقش", max: 25 },
        { id: "cr2", label: "الحجم والجسم", max: 20 },
        { id: "cr3", label: "الصحة والريش", max: 15 },
        { id: "cr4", label: "الوقفة والانطباع", max: 10 },
      ],
      entries: [
        { id: "ce1", breederCode: "HM-0005-UL9GVV4H4V", breederName: "أحمد", pigeonCode: "P-001", score: 92, breakdown: { "الشكل العام": 28, "اللون والنقش": 22, "الحجم والجسم": 18, "الصحة والريش": 14, "الوقفة والانطباع": 10 }, note: "حمامة ممتازة", createdAt: ago(5) + "T00:00:00.000Z" },
        { id: "ce2", breederCode: "", breederName: "محمود", pigeonCode: "H-003", score: 88, breakdown: { "الشكل العام": 26, "اللون والنقش": 20, "الحجم والجسم": 17, "الصحة والريش": 15, "الوقفة والانطباع": 10 }, note: "", createdAt: ago(5) + "T00:00:00.000Z" },
        { id: "ce3", breederCode: "", breederName: "محمود", pigeonCode: "H-007", score: 95, breakdown: { "الشكل العام": 29, "اللون والنقش": 24, "الحجم والجسم": 19, "الصحة والريش": 13, "الوقفة والانطباع": 10 }, note: "بطل", createdAt: ago(5) + "T00:00:00.000Z" },
      ],
      createdAt: ago(5) + "T00:00:00.000Z",
    },
  ],
};

writeFileSync("demo-db.json", JSON.stringify(db, null, 2), "utf8");
console.log("demo-db.json written · pigeons:", pigeons.length, "· photo bytes:", photo.length);
