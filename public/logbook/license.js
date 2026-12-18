/* ═══════════════════════════════════════════════════════════
   ترخيص دفتر الحمام — توليد والتحقق من الأرقام التسلسلية
   الملف ده بيدخل في التطبيق، ومولّد الأرقام في فولدر owner.
   مهم: الأسرار هنا بتخلي الأرقام قابلة للتحقق أوفلاين.
   ═══════════════════════════════════════════════════════════ */

(function () {
  "use strict";

  // سر التوقيع — لو غيّرته كل الأرقام القديمة هتبقى غير صالحة.
  var SECRET = ["PLB-2026", "7f3c9a1e5b2d48c6a0f7e2d9b4c1a8f5", "HM-DO-NOT-EDIT"].join("::");

  // بدون I / O / 0 / 1 عشان مايحصلش لبس وقت الكتابة.
  var ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

  function fnv1a(text, seed) {
    var h = seed >>> 0;
    for (var i = 0; i < text.length; i++) {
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
    var bytes = [];
    ["a", "b", "c"].forEach(function (tag, i) {
      var seeds = [0x811c9dc5, 0x1000193, 0x9e3779b9];
      var h = mix(fnv1a(text + "|" + tag + "|" + i, seeds[i]));
      bytes.push((h >>> 24) & 255, (h >>> 16) & 255, (h >>> 8) & 255, h & 255);
    });
    var out = "";
    var acc = 0;
    var bits = 0;
    for (var b = 0; b < bytes.length; b++) {
      acc = (acc << 8) | bytes[b];
      bits += 8;
      while (bits >= 5) {
        bits -= 5;
        out += ALPHABET.charAt((acc >>> bits) & 31);
        if (out.length === 10) return out;
      }
    }
    return out;
  }

  // أول حرف في التوقيع لازم يكون حرف (مش رقم) عشان الفصل بين
  // الرقم التسلسلي والتوقيع يبقى آمن وقت القراءة.
  function signature(prefix, digits) {
    for (var attempt = 0; attempt < 80; attempt++) {
      var base = prefix + "-" + digits + (attempt ? "#" + attempt : "");
      var out = encode50(SECRET + "|sig|" + base);
      if (/^[A-Z]$/.test(out.charAt(0))) return out;
    }
    return encode50(SECRET + "|sig|" + prefix + "-" + digits);
  }

  function cleanPrefix(prefix) {
    var p = String(prefix == null ? "" : prefix)
      .toUpperCase()
      .replace(/[^A-Z]/g, "")
      .slice(0, 6);
    return p.length >= 2 ? p : "HM";
  }

  function cleanPad(pad) {
    var n = Number(pad) || 4;
    return Math.min(8, Math.max(3, Math.floor(n)));
  }

  function cleanSerial(serial) {
    var n = Math.floor(Number(serial));
    if (!isFinite(n) || n < 0) n = 0;
    return Math.min(99999999, n);
  }

  function makeCode(serial, options) {
    options = options || {};
    var prefix = cleanPrefix(options.prefix);
    var pad = cleanPad(options.pad);
    var digits = String(cleanSerial(serial)).padStart(pad, "0");
    return prefix + "-" + digits + "-" + signature(prefix, digits);
  }

  function parse(raw) {
    var clean = String(raw == null ? "" : raw)
      .toUpperCase()
      .replace(/[^A-Z0-9]/g, "");
    if (clean.length < 15 || clean.length > 26) return null;
    var m = clean.match(/^([A-Z]{2,6})(\d{3,8})([A-Z][A-Z2-9]{9})$/);
    if (!m) return null;
    return {
      prefix: m[1],
      digits: m[2],
      sig: m[3],
      code: m[1] + "-" + m[2] + "-" + m[3],
      serial: Number(m[2]),
    };
  }

  function verify(raw) {
    var p = parse(raw);
    if (!p) {
      return { ok: false, reason: "صيغة الرقم مش صحيحة — راجع الرقم وخليه زي ما هو مكتوب." };
    }
    if (signature(p.prefix, p.digits) !== p.sig) {
      return { ok: false, reason: "الرقم غلط أو مش صادر من مالك البرنامج." };
    }
    return { ok: true, code: p.code, serial: p.serial, prefix: p.prefix };
  }

  function mask(code) {
    var p = parse(code);
    if (!p) return "—";
    return p.prefix + "-" + "•".repeat(p.digits.length) + "-" + "•".repeat(7) + p.sig.slice(-3);
  }

  /* ───────── أكواد الهدايا: وسام أو سلالة مخصصة ───────── */

  function signText(text) {
    for (var attempt = 0; attempt < 80; attempt++) {
      var out = encode50(SECRET + "|txt|" + text + (attempt ? "#" + attempt : ""));
      if (/^[A-Z]$/.test(out.charAt(0))) return out;
    }
    return encode50(SECRET + "|txt|" + text);
  }

  function b64urlEncode(str) {
    return btoa(unescape(encodeURIComponent(str))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
  }

  function b64urlDecode(str) {
    var s = String(str).replace(/-/g, "+").replace(/_/g, "/");
    while (s.length % 4) s += "=";
    return decodeURIComponent(escape(atob(s)));
  }

  function makeGiftCode(payload) {
    var body = b64urlEncode(JSON.stringify(payload || {}));
    return "GIFT-" + body + "-" + signText(body);
  }

  function verifyGiftCode(raw) {
    var m = String(raw == null ? "" : raw)
      .trim()
      .replace(/\s+/g, "")
      .match(/^GIFT-([A-Za-z0-9_-]{4,800})-([A-Z][A-Z2-9]{9})$/);
    if (!m) return { ok: false, reason: "صيغة الكود مش صحيحة." };
    if (signText(m[1]) !== m[2]) return { ok: false, reason: "الكود غلط أو مش صادر من مالك البرنامج." };
    try {
      return { ok: true, payload: JSON.parse(b64urlDecode(m[1])) };
    } catch (err) {
      return { ok: false, reason: "الكود تالف." };
    }
  }

  window.PigeonLicense = {
    makeCode: makeCode,
    parse: parse,
    verify: verify,
    signature: signature,
    mask: mask,
    makeGiftCode: makeGiftCode,
    verifyGiftCode: verifyGiftCode,
    ALPHABET: ALPHABET,
  };
})();
