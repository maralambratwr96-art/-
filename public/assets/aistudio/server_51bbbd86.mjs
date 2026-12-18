// سيرفر دفتر الحمام + المملكة الأونلاين — بدون أي مكتبات خارجية.
// تشغيل: node server.mjs   (أو دوس start.bat)
import { createServer } from "node:http";
import { networkInterfaces } from "node:os";
import { readFile, readdir, stat } from "node:fs/promises";
import { readFileSync, writeFileSync, renameSync, existsSync } from "node:fs";
import { createRequire } from "node:module";
import { extname, join, normalize, sep, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = dirname(fileURLToPath(import.meta.url));
const PORT = Number(process.env.PORT) || 4322;
const HOST = process.env.HOST || "127.0.0.1";

const require = createRequire(import.meta.url);
const G = require("./online-kingdom/game.js");

const DB_FILE = process.env.DB_FILE || join(ROOT, "kingdom-data.json");
const ADMIN = process.env.ADMIN_PASSWORD || "hm-owner-2026";

const db = existsSync(DB_FILE)
  ? JSON.parse(readFileSync(DB_FILE, "utf8"))
  : { nextId: 1, codes: {}, users: {}, sessions: {}, pigeons: {}, market: {}, alliances: {}, chat: [], notice: "", adminLog: [] };

const saveDB = () => {
  writeFileSync(DB_FILE + ".tmp", JSON.stringify(db));
  renameSync(DB_FILE + ".tmp", DB_FILE);
};

const fail = (m) => {
  const e = new Error(m);
  e.user = true;
  throw e;
};

/* ───────── التحقق من الأكواد الموقّعة (نفس نظام المالك) ───────── */

const LICENSE_SECRET = ["PLB-2026", "7f3c9a1e5b2d48c6a0f7e2d9b4c1a8f5", "HM-DO-NOT-EDIT"].join("::");
const LICENSE_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

function fnv1a(text, seed) {
  let h = seed >>> 0;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function mix(h) {
  h ^= h >>> 16;
  h = Math.imul(h, 2246822507);
  h ^= h >>> 13;
  h = Math.imul(h, 3266489909);
  h ^= h >>> 16;
  return h >>> 0;
}

function encode50(text) {
  const bytes = [];
  ["a", "b", "c"].forEach((tag, i) => {
    const seeds = [0x811c9dc5, 0x1000193, 0x9e3779b9];
    const h = mix(fnv1a(text + "|" + tag + "|" + i, seeds[i]));
    bytes.push((h >>> 24) & 255, (h >>> 16) & 255, (h >>> 8) & 255, h & 255);
  });
  let out = "";
  let acc = 0;
  let bits = 0;
  for (const b of bytes) {
    acc = (acc << 8) | b;
    bits += 8;
    while (bits >= 5) {
      bits -= 5;
      out += LICENSE_ALPHABET.charAt((acc >>> bits) & 31);
      if (out.length === 10) return out;
    }
  }
  return out;
}

function licenseSignature(prefix, digits) {
  for (let attempt = 0; attempt < 80; attempt++) {
    const base = prefix + "-" + digits + (attempt ? "#" + attempt : "");
    const out = encode50(LICENSE_SECRET + "|sig|" + base);
    if (/^[A-Z]$/.test(out.charAt(0))) return out;
  }
  return encode50(LICENSE_SECRET + "|sig|" + prefix + "-" + digits);
}

function verifyCode(raw) {
  const clean = String(raw == null ? "" : raw)
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, "");
  if (clean.length < 15 || clean.length > 26) return { ok: false };
  const m = clean.match(/^([A-Z]{2,6})(\d{3,8})([A-Z][A-Z2-9]{9})$/);
  if (!m) return { ok: false };
  if (licenseSignature(m[1], m[2]) !== m[3]) return { ok: false };
  return { ok: true, code: m[1] + "-" + m[2] + "-" + m[3], serial: Number(m[2]) };
}

/* ───────── مزامنة بين الأجهزة على نفس الشبكة ───────── */

const SYNC_FILE = join(ROOT, "pigeon-shared.json");

function handleSync(req, res, pathname) {
  if (pathname !== "/api/sync") return false;

  if (req.method === "GET") {
    res.writeHead(200, { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" });
    try {
      res.end(readFileSync(SYNC_FILE, "utf8"));
    } catch {
      res.end(JSON.stringify({ at: 0, db: null }));
    }
    return true;
  }

  if (req.method === "POST") {
    const chunks = [];
    let size = 0;
    req.on("data", (d) => {
      size += d.length;
      if (size > 30 * 1024 * 1024) req.destroy();
      else chunks.push(d);
    });
    req.on("end", () => {
      try {
        const body = JSON.parse(Buffer.concat(chunks).toString("utf8"));
        if (!body || !body.db || !Array.isArray(body.db.pigeons)) throw new Error("bad payload");
        body.at = Number(body.at) || Date.now();
        writeFileSync(SYNC_FILE + ".tmp", JSON.stringify(body));
        renameSync(SYNC_FILE + ".tmp", SYNC_FILE);
        res.writeHead(200, { "Content-Type": "application/json; charset=utf-8" });
        res.end(JSON.stringify({ ok: true, at: body.at }));
      } catch {
        res.writeHead(400, { "Content-Type": "application/json; charset=utf-8" });
        res.end(JSON.stringify({ error: "bad payload" }));
      }
    });
    return true;
  }

  res.writeHead(405, { "Content-Type": "text/plain; charset=utf-8" });
  res.end("method not allowed");
  return true;
}

/* ───────── نقل ملفات بين الأجهزة على نفس الشبكة ───────── */

const sharedFiles = new Map();

function shareCode() {
  const A = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let c = "";
  for (let i = 0; i < 5; i++) c += A[Math.floor(Math.random() * A.length)];
  return c;
}

function handleShare(req, res, pathname) {
  if (pathname === "/api/share" && req.method === "GET") {
    const out = [];
    const nets = networkInterfaces();
    for (const list of Object.values(nets)) {
      for (const n of list || []) {
        if (n.family === "IPv4" && !n.internal) out.push(n.address);
      }
    }
    res.writeHead(200, { "Content-Type": "application/json; charset=utf-8" });
    res.end(JSON.stringify({ addresses: out }));
    return;
  }

  if (pathname === "/api/share" && req.method === "POST") {
    const chunks = [];
    let size = 0;
    let tooBig = false;
    req.on("data", (d) => {
      size += d.length;
      if (size > 60 * 1024 * 1024) {
        tooBig = true;
        req.destroy();
        return;
      }
      chunks.push(d);
    });
    req.on("end", () => {
      if (tooBig) return;
      const data = Buffer.concat(chunks);
      if (!data.length) {
        res.writeHead(400, { "Content-Type": "text/plain; charset=utf-8" });
        res.end("الملف فاضي");
        return;
      }
      const now = Date.now();
      for (const [k, v] of sharedFiles) if (now - v.at > 30 * 60 * 1000) sharedFiles.delete(k);
      let code = shareCode();
      while (sharedFiles.has(code)) code = shareCode();
      const name = decodeURIComponent(req.headers["x-name"] || "file.bin");
      const type = req.headers["x-type"] || "application/octet-stream";
      sharedFiles.set(code, { name, type, data, at: now });
      res.writeHead(200, { "Content-Type": "application/json; charset=utf-8" });
      res.end(JSON.stringify({ code, size: data.length }));
    });
    return;
  }

  if (pathname.startsWith("/api/share/")) {
    const code = pathname.slice("/api/share/".length).toUpperCase();
    const f = sharedFiles.get(code);
    if (!f) {
      res.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" });
      res.end("الملف مش موجود أو انتهت مدته");
      return;
    }
    res.writeHead(200, {
      "Content-Type": f.type,
      "Content-Disposition": `attachment; filename*=UTF-8''${encodeURIComponent(f.name)}`,
      "Content-Length": f.data.length,
      "Cache-Control": "no-store",
    });
    res.end(f.data);
    return;
  }

  res.writeHead(405, { "Content-Type": "text/plain; charset=utf-8" });
  res.end("method not allowed");
}

/* ───────── غرف الاتصال السريع للمحادثة (إشارات قصيرة) ───────── */

const chatRooms = new Map();

function chatRoomCode() {
  const A = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let c = "";
  for (let i = 0; i < 5; i++) c += A[Math.floor(Math.random() * A.length)];
  return c;
}

function handleChatApi(path, body) {
  const code = String(body.code || "")
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, "")
    .slice(0, 5);
  const now = Date.now();
  for (const [k, r] of chatRooms) if (now - r.at > 30 * 60 * 1000) chatRooms.delete(k);

  if (path === "/api/chat/create") {
    let c = chatRoomCode();
    while (chatRooms.has(c)) c = chatRoomCode();
    chatRooms.set(c, { code: c, at: now, name: String(body.name || "").slice(0, 30), members: {}, next: 1 });
    return { code: c };
  }

  const room = chatRooms.get(code);
  if (!room) fail("الغرفة مش موجودة أو اتقفلت");
  room.at = now;

  if (path === "/api/chat/join") {
    const id = "m" + room.next++;
    room.members[id] = { id, at: now, offer: "", answer: "" };
    return { memberId: id, name: room.name };
  }

  if (path === "/api/chat/hub-poll") {
    const needOffer = [];
    const answers = [];
    for (const m of Object.values(room.members)) {
      if (!m.offer) needOffer.push(m.id);
      else if (m.answer) answers.push({ id: m.id, sdp: m.answer });
    }
    return { needOffer, answers, count: Object.keys(room.members).length };
  }

  if (path === "/api/chat/hub-offer") {
    const m = room.members[String(body.memberId || "")];
    if (!m) fail("المشترك مش موجود");
    m.offer = String(body.sdp || "");
    return { ok: true };
  }

  const member = room.members[String(body.memberId || "")];
  if (!member) fail("انت مش في الغرفة");

  if (path === "/api/chat/member-poll") return { offer: member.offer, name: room.name };
  if (path === "/api/chat/member-answer") {
    member.answer = String(body.sdp || "");
    return { ok: true };
  }
  if (path === "/api/chat/close") {
    chatRooms.delete(code);
    return { ok: true };
  }
  fail("طلب غير معروف");
}

/* ───────── واجهة اللعبة (نفس منطق مملکتنا الأونلاين) ───────── */

function api(url, body, headers) {
  if (url === "/api/ping") return { online: true };

  if (url === "/api/login") {
    const v = verifyCode(body.code);
    if (!v.ok) fail("الكود غير صالح — اطلب كود من المالك");
    const code = v.code;
    const device = String(body.device || "");
    if (!db.codes[code]) db.codes[code] = { status: "new", user: null, device: null };
    const c = db.codes[code];
    if (c.status === "banned") fail("الكود موقوف");
    if (!device) fail("جهاز غير معروف");
    if (c.device && c.device !== device) fail("الكود مربوط بجهاز تاني، كلم المالك");
    if (!c.user) {
      const name = String(body.name || "").trim().slice(0, 20);
      if (!name) fail("اكتب اسمك");
      c.user = "u" + db.nextId++;
      db.users[c.user] = { name, code };
      G.newLoft(db, c.user);
    }
    c.device = device;
    c.status = "active";
    for (const [t, u] of Object.entries(db.sessions)) if (u === c.user) delete db.sessions[t];
    const token = Math.random().toString(36).slice(2) + Date.now().toString(36);
    db.sessions[token] = c.user;
    return { token };
  }

  if (url.startsWith("/api/admin/")) {
    if (String(headers["x-admin"] || "") !== encodeURIComponent(ADMIN)) fail("كلمة سر المالك غلط");
    const what = url.slice(11);
    const code = String(body.code || "");
    const c = Object.hasOwn(db.codes, code) ? db.codes[code] : null;
    if (what === "ban" && c) c.status = "banned";
    else if (what === "unban" && c) c.status = c.user ? "active" : "new";
    else if (what === "resetDevice" && c) c.device = null;
    else if (what === "notice") db.notice = String(body.text || "").slice(0, 200);
    else if (what !== "list") fail("طلب غير معروف");
    if (what !== "list") db.adminLog.push({ at: new Date().toISOString(), what, code });
    return {
      codes: Object.entries(db.codes).map(([k, v]) => ({
        code: k,
        status: v.status,
        name: (db.users[v.user] && db.users[v.user].name) || "",
      })),
      notice: db.notice,
    };
  }

  const uid = db.sessions[headers["x-token"]];
  if (!uid || !db.users[uid] || db.codes[db.users[uid].code].status !== "active") fail("سجل دخول من جديد");
  G.tick(db, uid);
  let message;
  if (url !== "/api/state") {
    const name = url.slice(5);
    if (!Object.hasOwn(G.actions, name)) fail("طلب غير معروف");
    message = G.actions[name](db, uid, db.users[uid].loft, body);
    G.tick(db, uid);
  }
  return { ...G.view(db, uid), message };
}

function sendJSON(res, status, data) {
  res.writeHead(status, { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff" });
  res.end(JSON.stringify(data));
}

async function handleApi(req, res, pathname) {
  let raw = "";
  await new Promise((resolve) => {
    req.on("data", (d) => {
      raw += d;
      if (raw.length > 20000) req.destroy();
    });
    req.on("end", resolve);
    req.on("error", resolve);
  });
  let body = {};
  try {
    body = JSON.parse(raw || "{}") || {};
  } catch {
    body = {};
  }
  try {
    if (pathname.startsWith("/api/chat/")) {
      sendJSON(res, 200, handleChatApi(pathname, body));
      return;
    }
    const out = api(pathname, body, req.headers);
    if (pathname !== "/api/state" && pathname !== "/api/ping") saveDB();
    sendJSON(res, 200, out);
  } catch (e) {
    if (!e.user) console.error(e);
    sendJSON(res, 400, { error: e.user ? e.message : "حصل خطأ" });
  }
}

/* ───────── الملفات ───────── */

const TYPES = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".webp": "image/webp",
  ".ico": "image/x-icon",
  ".txt": "text/plain; charset=utf-8",
  ".md": "text/markdown; charset=utf-8",
};

const server = createServer(async (req, res) => {
  try {
    const url = new URL(req.url || "/", "http://localhost");
    let pathname = decodeURIComponent(url.pathname);
    if (pathname === "/" || pathname === "") pathname = "/index.html";

    // واجهة المملكة الأونلاين
    if (pathname.startsWith("/api/sync")) {
      handleSync(req, res, pathname);
      return;
    }

    if (pathname.startsWith("/api/share")) {
      handleShare(req, res, pathname);
      return;
    }

    if (pathname.startsWith("/api/")) {
      await handleApi(req, res, pathname);
      return;
    }

    // قايمة صور الحمام من الفولدر المحلي (الاسم بيوصف الصفات)
    if (pathname === "/images" || pathname === "/images/") {
      let files = [];
      try {
        files = (await readdir(join(ROOT, "images"))).filter((f) => /\.(png|jpe?g|webp|gif|svg)$/i.test(f));
      } catch {
        files = [];
      }
      res.writeHead(200, { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" });
      res.end(JSON.stringify(files));
      return;
    }

    // واجهة اللعبة بتتقدم من فولدر online-kingdom
    if (pathname === "/online" || pathname === "/online/") pathname = "/online/index.html";
    if (pathname.startsWith("/online/")) {
      pathname = "/online-kingdom/public/" + pathname.slice("/online/".length);
    }

    // منع الخروج عن مجلد المشروع
    const target = normalize(join(ROOT, pathname));
    if (!target.startsWith(ROOT + sep) && target !== ROOT) {
      res.writeHead(403, { "Content-Type": "text/plain; charset=utf-8" });
      res.end("ممنوع الوصول لهذا المسار");
      return;
    }

    let info;
    try {
      info = await stat(target);
    } catch {
      res.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" });
      res.end("الصفحة غير موجودة");
      return;
    }

    let filePath = target;
    if (info.isDirectory()) filePath = join(target, "index.html");

    const data = await readFile(filePath);
    res.writeHead(200, {
      "Content-Type": TYPES[extname(filePath).toLowerCase()] || "application/octet-stream",
      "Cache-Control": "no-store",
    });
    res.end(data);
  } catch (err) {
    console.error(err);
    res.writeHead(500, { "Content-Type": "text/plain; charset=utf-8" });
    res.end("حصل خطأ في السيرفر");
  }
});

server.on("error", (err) => {
  if (err.code === "EADDRINUSE") {
    console.error("");
    console.error(`  البورت ${PORT} مشغول — فيه نسخة تانية من السيرفر شغالة.`);
    console.error(`  اقفل النسخة التانية، أو شغّل على بورت تاني:  set PORT=4400 && node server.mjs`);
    console.error("");
  } else {
    console.error(err);
  }
  process.exit(1);
});

server.listen(PORT, HOST, () => {
  console.log("");
  console.log("  دفتر الحمام شغال ✓");
  console.log(`  افتح المتصفح على: http://localhost:${PORT}`);
  console.log("  عشان توقف السيرفر: اقفل النافذة دي أو اضغط Ctrl+C");
  console.log("");
});
