(function () {
  "use strict";

  var bridgeState = {
    isCloudSynced: false,
    userId: null,
    displayName: "",
    loftName: "",
    points: 120,
    grain: 6,
    kingdomPower: 0,
    kingdomWins: 0,
    kingdomStreak: 0,
    kingdomReports: 0,
    players: [],
  };

  function safeEsc(v) {
    return String(v == null ? "" : v).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }

  function postToParent(type, payload) {
    try {
      if (window.parent && window.parent !== window) {
        window.parent.postMessage(Object.assign({ type: type }, payload || {}), window.location.origin);
      }
    } catch (e) {
      /* ignore */
    }
  }

  function getSafeLicenseInfo() {
    try {
      if (typeof LICENSE === "undefined" || !LICENSE || !LICENSE.code) {
        return {
          hasLicense: false,
          licenseSerial: 0,
          licensePrefix: "",
          licenseMask: "",
          licenseTag: "",
        };
      }
      var parsed =
        window.PigeonLicense && window.PigeonLicense.parse
          ? window.PigeonLicense.parse(LICENSE.code)
          : null;
      var prefix = parsed ? parsed.prefix : "HM";
      var serial = Number(LICENSE.serial || (parsed && parsed.serial) || 0);
      var mask =
        window.PigeonLicense && window.PigeonLicense.mask
          ? window.PigeonLicense.mask(LICENSE.code)
          : prefix + "-••••";
      return {
        hasLicense: true,
        licenseSerial: serial,
        licensePrefix: prefix,
        licenseMask: mask,
        licenseTag: prefix + "-#" + String(serial).padStart(4, "0"),
      };
    } catch (e) {
      return {
        hasLicense: false,
        licenseSerial: 0,
        licensePrefix: "",
        licenseMask: "",
        licenseTag: "",
      };
    }
  }

  function computeGeneticsSummary() {
    try {
      var g = typeof GAME !== "undefined" && GAME ? GAME : { unlocked: 1, stars: {} };
      var starsObj = g.stars || {};
      var totalStars = 0;
      Object.keys(starsObj).forEach(function (k) {
        totalStars += Number(starsObj[k]) || 0;
      });
      return {
        geneticsUnlocked: Math.max(1, Math.min(10, Number(g.unlocked) || 1)),
        geneticsStars: Math.max(0, Math.min(30, totalStars)),
        stars: starsObj,
      };
    } catch (e) {
      return { geneticsUnlocked: 1, geneticsStars: 0, stars: {} };
    }
  }

  function buildSummary() {
    var dbObj = typeof DB !== "undefined" && DB ? DB : { pigeons: [], settings: {} };
    var settings = dbObj.settings || {};
    var pigeons = Array.isArray(dbObj.pigeons) ? dbObj.pigeons : [];
    var g = computeGeneticsSummary();
    var lic = getSafeLicenseInfo();
    return Object.assign(
      {
        pigeonsCount: pigeons.length,
        pigeonNames: pigeons.map(function (p) { return p.name; }).filter(Boolean),
        farmName: String(settings.farm || "دفتر الحمام"),
        ownerName: String(settings.owner || ""),
        prefix: String(settings.prefix || "P"),
        geneticsUnlocked: g.geneticsUnlocked,
        geneticsStars: g.geneticsStars,
        stars: g.stars,
      },
      lic
    );
  }

  function updateLicenseButton() {
    var label = document.getElementById("authBtnLabel");
    var btn = document.getElementById("authBtn");
    if (!label || !btn) return;
    var lic = getSafeLicenseInfo();
    if (lic.hasLicense) {
      label.textContent = lic.licenseTag;
      btn.setAttribute("title", "حساب النسخة: " + lic.licenseMask);
    } else {
      label.textContent = "الترخيص";
      btn.setAttribute("title", "غير مفعل — ادخل كود الترخيص");
    }
  }

  function getRankLabel(points) {
    var pts = Math.max(0, Math.round(Number(points) || 0));
    if (pts >= 1500) return "أسطورة مدينة الأمل";
    if (pts >= 900) return "كبير كيلو ٤.٥";
    if (pts >= 500) return "معلم غية";
    if (pts >= 200) return "غاوي حيّ";
    return "مبتدئ في الغية";
  }

  function gamesHeaderHTML() {
    var lic = getSafeLicenseInfo();
    var players = Array.isArray(bridgeState.players) ? bridgeState.players : [];
    var rankTitle = getRankLabel(bridgeState.points);
    var leaderboardRows = players.slice(0, 8).map(function (u, i) {
      var isMe =
        (bridgeState.userId && u.uid === bridgeState.userId) ||
        (lic.hasLicense && u.uid === "lic_" + lic.licenseTag);
      return (
        "<tr" + (isMe ? ' style="background:rgba(31,111,92,0.12)"' : "") + ">" +
          "<td><strong>#" + (i + 1) + "</strong></td>" +
          '<td><span style="display:inline-block;width:9px;height:9px;border-radius:99px;margin-left:6px;background:' +
            safeEsc(u.shirtColor || "#1f6f5c") + '"></span>' +
            "<strong>" + safeEsc(u.displayName || "غاوي") + "</strong>" +
            (isMe ? ' <span class="muted small-text">(أنت)</span>' : "") +
          "</td>" +
          "<td>" + safeEsc(u.loftName || "—") + "</td>" +
          "<td>" + (Number(u.pigeonsCount) || 0) + "</td>" +
          "<td>" + (Number(u.geneticsStars) || 0) + "/30</td>" +
          "<td><strong>" + (Number(u.points) || 0) + "</strong></td>" +
        "</tr>"
      );
    }).join("");

    var playersBody = players.length === 0
      ? '<p class="muted small-text">ادخل عالم الغواة 3D أو سجّل أول إنجاز لظهور حساب نسختك هنا.</p>'
      : '<div style="overflow-x:auto"><table class="table"><thead><tr>' +
          "<th>#</th><th>الغاوي</th><th>الغية / النسخة</th><th>الحمام</th><th>الوراثة</th><th>النقاط</th>" +
        "</tr></thead><tbody>" + leaderboardRows + "</tbody></table></div>";

    return (
      '<section class="card" style="margin-bottom:16px;border-color:rgba(169,117,43,0.45)">' +
        '<div class="card-head">' +
          "<h3>🏙️ عالم الغواة 3D — مدينة الأمل (كيلو ٤.٥)</h3>" +
          '<span class="badge">🏅 ' + safeEsc(rankTitle) + " · " + (Number(bridgeState.points) || 0) + " نقطة · " + (Number(bridgeState.grain) || 0) + " كُلفة</span>" +
        "</div>" +
        '<div class="card-body stack">' +
          '<p class="sub">مسجّل الدخول برقم ترخيص النسخة: <strong dir="ltr">' + safeEsc(lic.licenseTag || "—") + '</strong>' +
            (lic.licenseMask ? ' <span class="muted small-text" dir="ltr">(' + safeEsc(lic.licenseMask) + ")</span>" : "") +
            " — يضم الآن <strong>مهام اليوم</strong> و<strong>سباق العودة للغية</strong> بعلامة ذهبية و<strong>شراء كُلفة سريعة</strong>، وأي طائر أو إنجاز يُسجَّل تلقائياً في دفتر الحمام.</p>" +
          '<div style="display:flex;flex-wrap:wrap;gap:8px;align-items:center">' +
            '<button type="button" class="btn primary" data-act="world3d-open">🎮 دخول عالم الغواة 3D</button>' +
            '<button type="button" class="btn" style="border-color:rgba(217,165,88,0.6);color:#d9a558;font-weight:700" data-act="kingdom-open">👑 مملكة الغاوي (هجوم ٥ حمامات)</button>' +
            '<button type="button" class="btn" data-act="players-open">👥 المستخدمون والترخيص (' + players.length + ")</button>" +
          "</div>" +
          (bridgeState.kingdomPower > 0
            ? '<p class="muted small-text">قوة المملكة: <strong>' + bridgeState.kingdomPower + "</strong> · الانتصارات: <strong>" + bridgeState.kingdomWins + "</strong> · التقارير: <strong>" + bridgeState.kingdomReports + "</strong>" +
              (bridgeState.kingdomStreak >= 2 ? " · سلسلة " + bridgeState.kingdomStreak + "×" : "") + "</p>"
            : "") +
        "</div>" +
      "</section>" +
      '<section class="card" style="margin-bottom:20px">' +
        '<div class="card-head">' +
          "<h3>🏆 لوحة لاعبي دفتر الحمام</h3>" +
          '<button type="button" class="btn small ghost" data-act="players-open">عرض الكل ←</button>' +
        "</div>" +
        '<div class="card-body">' + playersBody + "</div>" +
      "</section>"
    );
  }

  function addTradedBirdToDB(offer, npcName) {
    if (typeof DB === "undefined" || !DB || typeof proposeCode !== "function") return null;
    if (DB.pigeons.some(function (p) { return p.name === offer.name; })) return null;
    var code = proposeCode();
    var now = new Date().toISOString();
    var rec = {
      id: typeof uid === "function" ? uid("p") : "p" + Date.now(),
      code: code,
      name: String(offer.name || "طائر"),
      strain: String(offer.breed || "غزار"),
      sex: "male",
      hatchDate: "",
      ring: "",
      color: String(offer.colorDesc || ""),
      fatherId: "",
      motherId: "",
      status: "alive",
      acquired: "شراء",
      generation: "",
      source: "شراء من " + (npcName || "مدينة الأمل") + " (عالم الغواة 3D)",
      price: 0,
      notes: "أُضيف تلقائياً من لعبة عالم الغواة 3D مقابل " + (Number(offer.pricePoints) || 0) + " نقطة.",
      titles: [],
      photo: "",
      weights: [],
      illnesses: [],
      vaccines: [],
      album: [],
      quarantine: false,
      createdAt: now,
      updatedAt: now,
    };
    DB.pigeons.push(rec);
    DB.logs.push({
      id: typeof uid === "function" ? uid("l") : "l" + Date.now(),
      date: typeof todayISO === "function" ? todayISO() : now.slice(0, 10),
      type: "sale",
      pigeonId: rec.id,
      title: "شراء من عالم الغواة 3D (" + code + ")",
      details: "«" + rec.name + "» من " + (npcName || "مدينة الأمل") + " مقابل " + (Number(offer.pricePoints) || 0) + " نقطة",
      createdAt: now,
    });
    if (typeof saveDB === "function") saveDB();
    if (typeof render === "function") render();
    if (typeof toast === "function") toast("تمت إضافة «" + rec.name + "» بالكود " + code + " إلى الدفتر!");
    return rec;
  }

  function addGameLogToDB(note) {
    if (typeof DB === "undefined" || !DB || !note) return;
    var now = new Date().toISOString();
    DB.logs.push({
      id: typeof uid === "function" ? uid("l") : "l" + Date.now(),
      date: typeof todayISO === "function" ? todayISO() : now.slice(0, 10),
      type: "note",
      pigeonId: "",
      title: "إنجاز من عالم الغواة 3D",
      details: String(note),
      createdAt: now,
    });
    if (typeof saveDB === "function") saveDB();
  }

  var notifyTimer = null;
  function notifyChange() {
    updateLicenseButton();
    clearTimeout(notifyTimer);
    notifyTimer = setTimeout(function () {
      postToParent("LOGBOOK_SUMMARY", buildSummary());
    }, 250);
  }

  function notifyLock() {
    updateLicenseButton();
    postToParent("LOGBOOK_LOCKED");
  }

  window.addEventListener("message", function (event) {
    if (event.origin !== window.location.origin) return;
    var msg = event.data;
    if (!msg || typeof msg !== "object") return;

    if (msg.type === "AUTH_STATE") {
      bridgeState.isCloudSynced = Boolean(msg.isSignedIn);
      bridgeState.userId = msg.userId || null;
      bridgeState.displayName = String(msg.displayName || "");
      bridgeState.loftName = String(msg.loftName || "");
      bridgeState.points = Number(msg.points) || 0;
      bridgeState.grain = Number(msg.grain) || 0;
      bridgeState.kingdomPower = Number(msg.kingdomPower) || 0;
      bridgeState.kingdomWins = Number(msg.kingdomWins) || 0;
      bridgeState.kingdomStreak = Number(msg.kingdomStreak) || 0;
      bridgeState.kingdomReports = Number(msg.kingdomReports) || 0;
      bridgeState.players = Array.isArray(msg.players) ? msg.players : [];
      updateLicenseButton();
      if (typeof state !== "undefined" && state && state.view === "game" && typeof render === "function") {
        render();
      }
    } else if (msg.type === "WORLD_TRADE_BIRD" && msg.offer) {
      addTradedBirdToDB(msg.offer, msg.npcName);
    } else if (msg.type === "WORLD_LOG_EVENT" && msg.note) {
      addGameLogToDB(msg.note);
    } else if (msg.type === "LOCK_NOW") {
      if (typeof showLock === "function") showLock("");
    } else if (msg.type === "REQUEST_SUMMARY") {
      postToParent("LOGBOOK_SUMMARY", buildSummary());
    }
  });

  window.__HamamBridge = {
    gamesHeaderHTML: gamesHeaderHTML,
    notifyChange: notifyChange,
    notifyLock: notifyLock,
    openWorld3D: function () {
      var lic = getSafeLicenseInfo();
      if (!lic.hasLicense) {
        if (typeof toast === "function") toast("فعّل رقم الترخيص الأول عشان تدخل اللعبة.", "err");
        return;
      }
      postToParent("OPEN_WORLD_3D", buildSummary());
    },
    openKingdom: function () {
      var lic = getSafeLicenseInfo();
      if (!lic.hasLicense) {
        if (typeof toast === "function") toast("فعّل رقم الترخيص الأول عشان تدخل مملكتك.", "err");
        return;
      }
      postToParent("OPEN_KINGDOM", buildSummary());
    },
    openPlayers: function () {
      postToParent("OPEN_PLAYERS", buildSummary());
    },
    toggleAuth: function () {
      postToParent("OPEN_PLAYERS", buildSummary());
    },
  };

  setTimeout(function () {
    updateLicenseButton();
    postToParent("LOGBOOK_READY", buildSummary());
  }, 150);
})();
