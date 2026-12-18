/* ═══════════════════════════════════════════════════════════
   وراثة ألوان الحمام — محرك حساب بسيط (تقريبي)
   بيحسب احتمالات ألوان الزغاليل من genotypes الأب والأم.
   بيشتغل أوفلاين بالكامل.
   ═══════════════════════════════════════════════════════════ */

(function () {
  "use strict";

  // لوكس مبسطة: كل لوكس ليه أليلات بترتيب سيادة (rank الأعلى هو السائد).
  const LOCI = [
    {
      key: "B",
      label: "اللون الأساسي",
      sexLinked: true, // في الحمام: الذكر ZZ والأنثى ZW
      alleles: {
        BA: { name: "أشقر / أحمر", short: "أشقر", rank: 3, color: "#bf7a52" },
        B: { name: "أزرق / أسود", short: "أزرق", rank: 2, color: "#5b7a94" },
        b: { name: "بني", short: "بني", rank: 1, color: "#8a5a3b" },
      },
    },
    {
      key: "C",
      label: "النمط",
      alleles: {
        C: { name: "مخطط (تشيكر)", rank: 2 },
        c: { name: "أشرطة (بار)", rank: 1 },
      },
    },
    {
      key: "S",
      label: "الانتشار",
      alleles: { S: { name: "منتشر (سبريد)", rank: 2 }, s: { name: "عادي", rank: 1 } },
    },
    {
      key: "E",
      label: "الأحمر المتنحي",
      alleles: { E: { name: "عادي", rank: 2 }, e: { name: "أحمر", rank: 1 } },
    },
    {
      key: "D",
      label: "الديلوت (لون فاتح)",
      alleles: { D: { name: "عادي", rank: 2 }, d: { name: "فاتح", rank: 1 } },
    },
    {
      key: "G",
      label: "الجريزل (القرقفة)",
      alleles: { G: { name: "مقرقف", rank: 2 }, g: { name: "عادي", rank: 1 } },
    },
  ];

  const locusByKey = {};
  LOCI.forEach((l) => {
    locusByKey[l.key] = l;
  });

  const normText = (s) =>
    String(s || "")
      .toLowerCase()
      .replace(/[\u064B-\u065F\u0670\u0640]/g, "")
      .replace(/[أإآٱ]/g, "ا")
      .replace(/ى/g, "ي")
      .replace(/ة/g, "ه");

  function topAllele(key, genotype) {
    const locus = locusByKey[key];
    let best = genotype[0];
    for (const a of genotype) {
      if ((locus.alleles[a] || {}).rank > (locus.alleles[best] || {}).rank) best = a;
    }
    return best;
  }

  // ───────── أدوات ألوان ─────────

  const hexToRgb = (hex) => {
    const h = String(hex).replace("#", "");
    return [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16)];
  };

  const rgbToHex = (rgb) =>
    "#" +
    rgb
      .map((v) => Math.round(Math.max(0, Math.min(255, v))).toString(16).padStart(2, "0"))
      .join("");

  const mix = (a, b, t) => {
    const A = hexToRgb(a);
    const B = hexToRgb(b);
    return rgbToHex(A.map((v, i) => v + (B[i] - v) * t));
  };

  const shade = (a, amount) => mix(a, amount < 0 ? "#000000" : "#ffffff", Math.abs(amount));

  // ───────── الشكل الظاهر (phenotype) ─────────

  function phenotype(geno) {
    const base = topAllele("B", geno.B);
    const pattern = topAllele("C", geno.C);
    const spread = topAllele("S", geno.S);
    const red = topAllele("E", geno.E);
    const dilute = topAllele("D", geno.D);
    const grizzle = topAllele("G", geno.G);

    let color;
    let name;

    if (red === "e") {
      color = "#b5533c";
      name = "أحمر مصمت";
    } else if (base === "BA") {
      color = "#bf7a52";
      name = "أشقر";
    } else if (base === "b") {
      color = "#8a5a3b";
      name = "بني";
    } else {
      color = "#5b7a94";
      name = "أزرق";
    }

    if (red !== "e") {
      if (spread === "S") {
        name += " منتشر";
        color = shade(color, -0.3);
      } else if (pattern === "C") {
        name += " مخطط";
      } else {
        name += " أشرطة";
      }
    }

    if (grizzle === "G") {
      name += " مقرقف";
      color = mix(color, "#e8e2d6", 0.25);
    }
    if (dilute === "d") {
      name += " فاتح";
      color = mix(color, "#ffffff", 0.45);
    }

    return { label: name, color };
  }

  // ───────── الأمشاج والتوزيع ─────────

  function gametes(genotype) {
    const map = new Map();
    if (!genotype || !genotype.length) return map;
    if (genotype.length === 1) {
      map.set(genotype[0], 1);
      return map;
    }
    const a = genotype[0];
    const b = genotype[1];
    if (a === b) {
      map.set(a, 1);
    } else {
      map.set(a, 0.5);
      map.set(b, 0.5);
    }
    return map;
  }

  const sortedGenotype = (a, b) => (a === b ? [a, a] : [a, b].sort());

  function locusDist(locus, fatherGeno, motherGeno, sex) {
    const out = new Map();
    const fg = gametes(fatherGeno);
    const mg = gametes(motherGeno);

    const add = (geno, p) => {
      const key = geno.join("/");
      const prev = out.get(key);
      if (prev) prev.p += p;
      else out.set(key, { geno: geno.slice(), p });
    };

    if (locus.sexLinked) {
      if (sex === "male") {
        // الذكر ZZ: بياخد Z من الأب و Z من الأم
        fg.forEach((pf, af) => mg.forEach((pm, am) => add(sortedGenotype(af, am), pf * pm)));
      } else {
        // الأنثى ZW: بتاخد Z من الأب بس
        fg.forEach((pf, af) => add([af], pf));
      }
    } else {
      fg.forEach((pf, af) => mg.forEach((pm, am) => add(sortedGenotype(af, am), pf * pm)));
    }
    return [...out.values()];
  }

  // ───────── الحساب الكامل ─────────

  function compute(fatherGeno, motherGeno) {
    const results = new Map();

    ["male", "female"].forEach((sex) => {
      const dists = LOCI.map((l) =>
        locusDist(l, (fatherGeno || {})[l.key] || ["?"], (motherGeno || {})[l.key] || ["?"], sex)
      );

      let combos = [{ p: 0.5, geno: {} }];
      LOCI.forEach((l, i) => {
        const next = [];
        combos.forEach((c) => {
          dists[i].forEach((d) => {
            const geno = Object.assign({}, c.geno);
            geno[l.key] = d.geno;
            next.push({ p: c.p * d.p, geno });
          });
        });
        combos = next;
      });

      combos.forEach((c) => {
        const ph = phenotype(c.geno);
        const key = ph.label + "|" + ph.color;
        const prev = results.get(key) || { label: ph.label, color: ph.color, p: 0, geno: c.geno };
        prev.p += c.p;
        results.set(key, prev);
      });
    });

    return [...results.values()]
      .filter((r) => r.p > 0.0005)
      .sort((a, b) => b.p - a.p);
  }

  // ───────── استنتاج الجينات من بيانات الحمامة ─────────

  function inferGenotype(p) {
    p = p || {};
    const t = normText([p.color, p.name, p.strain, p.notes].join(" "));
    const female = p.sex === "female";
    const g = {};

    if (/اشقر|اشهب|طاؤوس/.test(t)) g.B = ["BA"];
    else if (/بني|نحاس/.test(t)) g.B = ["b", "b"];
    else g.B = ["B", "b"];
    if (female) g.B = [g.B[0]];

    g.C = /بار|اشرطه/.test(t) ? ["c", "c"] : /مخطط|تشيكر/.test(t) ? ["C", "C"] : ["C", "c"];
    g.S = /منتشر|سبريد|اسود/.test(t) ? ["S", "s"] : ["s", "s"];
    g.E = /احمر/.test(t) ? ["e", "e"] : ["E", "e"];
    g.D = /فاتح|ديلوت|رمادي/.test(t) ? ["d", "d"] : ["D", "D"];
    g.G = /مقرقف|جريزل|اغبر/.test(t) ? ["G", "g"] : ["g", "g"];

    return g;
  }

  // ───────── اختيار زغلول عشوائي بالأوزان ─────────

  function sampleOffspring(fatherGeno, motherGeno, sex, rand) {
    const r = typeof rand === "function" ? rand : Math.random;
    const geno = {};
    LOCI.forEach((l) => {
      const dist = locusDist(l, (fatherGeno || {})[l.key] || ["?"], (motherGeno || {})[l.key] || ["?"], sex);
      let pick = r();
      let chosen = dist[dist.length - 1];
      for (const d of dist) {
        if (pick < d.p) {
          chosen = d;
          break;
        }
        pick -= d.p;
      }
      geno[l.key] = chosen.geno.slice();
    });
    return geno;
  }

  // ───────── خيارات الجينات للواجهة ─────────

  function genotypeOptions(key, sex) {
    const locus = locusByKey[key];
    const ids = Object.keys(locus.alleles).sort((a, b) => locus.alleles[b].rank - locus.alleles[a].rank);
    const out = [];
    if (locus.sexLinked && sex === "female") {
      ids.forEach((a) => out.push([a]));
    } else {
      for (let i = 0; i < ids.length; i++) {
        for (let j = i; j < ids.length; j++) out.push([ids[i], ids[j]]);
      }
    }
    return out;
  }

  window.PigeonGenetics = {
    LOCI,
    inferGenotype,
    genotypeOptions,
    compute,
    phenotype,
    topAllele,
    sampleOffspring,
  };
})();
