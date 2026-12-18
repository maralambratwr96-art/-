export type LocusKey = 'B' | 'C' | 'S' | 'E' | 'D' | 'G';
export type GenotypeMap = Record<LocusKey, string[]>;

export interface AlleleInfo {
  name: string;
  short?: string;
  rank: number;
  color?: string;
}

export interface LocusDef {
  key: LocusKey;
  label: string;
  sexLinked?: boolean;
  alleles: Record<string, AlleleInfo>;
}

export const LOCI: LocusDef[] = [
  {
    key: 'B',
    label: 'اللون الأساسي',
    sexLinked: true,
    alleles: {
      BA: { name: 'أشقر / أحمر', short: 'أشقر', rank: 3, color: '#bf7a52' },
      B: { name: 'أزرق / أسود', short: 'أزرق', rank: 2, color: '#5b7a94' },
      b: { name: 'بني', short: 'بني', rank: 1, color: '#8a5a3b' },
    },
  },
  {
    key: 'C',
    label: 'النمط',
    alleles: {
      C: { name: 'مخطط (تشيكر)', rank: 2 },
      c: { name: 'أشرطة (بار)', rank: 1 },
    },
  },
  {
    key: 'S',
    label: 'الانتشار',
    alleles: {
      S: { name: 'منتشر (سبريد)', rank: 2 },
      s: { name: 'عادي', rank: 1 },
    },
  },
  {
    key: 'E',
    label: 'الأحمر المتنحي',
    alleles: {
      E: { name: 'عادي', rank: 2 },
      e: { name: 'أحمر', rank: 1 },
    },
  },
  {
    key: 'D',
    label: 'الديلوت (لون فاتح)',
    alleles: {
      D: { name: 'عادي', rank: 2 },
      d: { name: 'فاتح', rank: 1 },
    },
  },
  {
    key: 'G',
    label: 'الجريزل (القرقفة)',
    alleles: {
      G: { name: 'مقرقف', rank: 2 },
      g: { name: 'عادي', rank: 1 },
    },
  },
];

const locusByKey: Record<LocusKey, LocusDef> = LOCI.reduce(
  (acc, l) => {
    acc[l.key] = l;
    return acc;
  },
  {} as Record<LocusKey, LocusDef>
);

function topAllele(key: LocusKey, genotype: string[]): string {
  const locus = locusByKey[key];
  let best = genotype[0];
  for (const a of genotype) {
    if ((locus.alleles[a]?.rank ?? 0) > (locus.alleles[best]?.rank ?? 0)) {
      best = a;
    }
  }
  return best;
}

function hexToRgb(hex: string): [number, number, number] {
  const h = hex.replace('#', '');
  return [
    parseInt(h.slice(0, 2), 16),
    parseInt(h.slice(2, 4), 16),
    parseInt(h.slice(4, 6), 16),
  ];
}

function rgbToHex(rgb: [number, number, number]): string {
  return (
    '#' +
    rgb
      .map((v) => Math.round(Math.max(0, Math.min(255, v))).toString(16).padStart(2, '0'))
      .join('')
  );
}

function mix(a: string, b: string, t: number): string {
  const A = hexToRgb(a);
  const B = hexToRgb(b);
  return rgbToHex([
    A[0] + (B[0] - A[0]) * t,
    A[1] + (B[1] - A[1]) * t,
    A[2] + (B[2] - A[2]) * t,
  ]);
}

function shade(a: string, amount: number): string {
  return mix(a, amount < 0 ? '#000000' : '#ffffff', Math.abs(amount));
}

export function phenotype(geno: GenotypeMap): { label: string; color: string } {
  const base = topAllele('B', geno.B);
  const pattern = topAllele('C', geno.C);
  const spread = topAllele('S', geno.S);
  const red = topAllele('E', geno.E);
  const dilute = topAllele('D', geno.D);
  const grizzle = topAllele('G', geno.G);

  let color = '#5b7a94';
  let name = 'أزرق';

  if (red === 'e') {
    color = '#b5533c';
    name = 'أحمر مصمت';
  } else if (base === 'BA') {
    color = '#bf7a52';
    name = 'أشقر';
  } else if (base === 'b') {
    color = '#8a5a3b';
    name = 'بني';
  }

  if (red !== 'e') {
    if (spread === 'S') {
      name += ' منتشر';
      color = shade(color, -0.3);
    } else if (pattern === 'C') {
      name += ' مخطط';
    } else {
      name += ' أشرطة';
    }
  }

  if (grizzle === 'G') {
    name += ' مقرقف';
    color = mix(color, '#e8e2d6', 0.25);
  }
  if (dilute === 'd') {
    name += ' فاتح';
    color = mix(color, '#ffffff', 0.45);
  }

  return { label: name, color };
}

function gametes(genotype: string[]): Map<string, number> {
  const map = new Map<string, number>();
  if (!genotype || genotype.length === 0) return map;
  if (genotype.length === 1) {
    map.set(genotype[0], 1);
    return map;
  }
  const [a, b] = genotype;
  if (a === b) {
    map.set(a, 1);
  } else {
    map.set(a, 0.5);
    map.set(b, 0.5);
  }
  return map;
}

function sortedGenotype(a: string, b: string): string[] {
  return a === b ? [a, a] : [a, b].sort();
}

function locusDist(
  locus: LocusDef,
  fatherGeno: string[],
  motherGeno: string[],
  sex: 'male' | 'female'
): { geno: string[]; p: number }[] {
  const out = new Map<string, { geno: string[]; p: number }>();
  const fg = gametes(fatherGeno);
  const mg = gametes(motherGeno);

  const add = (geno: string[], p: number) => {
    const key = geno.join('/');
    const prev = out.get(key);
    if (prev) prev.p += p;
    else out.set(key, { geno: geno.slice(), p });
  };

  if (locus.sexLinked) {
    if (sex === 'male') {
      fg.forEach((pf, af) => mg.forEach((pm, am) => add(sortedGenotype(af, am), pf * pm)));
    } else {
      fg.forEach((pf, af) => add([af], pf));
    }
  } else {
    fg.forEach((pf, af) => mg.forEach((pm, am) => add(sortedGenotype(af, am), pf * pm)));
  }

  return [...out.values()];
}

export interface OffspringDist {
  label: string;
  color: string;
  p: number;
  geno: GenotypeMap;
}

export function computeCross(fatherGeno: GenotypeMap, motherGeno: GenotypeMap): OffspringDist[] {
  const results = new Map<string, OffspringDist>();

  (['male', 'female'] as const).forEach((sex) => {
    const dists = LOCI.map((l) =>
      locusDist(l, fatherGeno[l.key] || ['?'], motherGeno[l.key] || ['?'], sex)
    );

    let combos: { p: number; geno: Partial<GenotypeMap> }[] = [{ p: 0.5, geno: {} }];
    LOCI.forEach((l, i) => {
      const next: { p: number; geno: Partial<GenotypeMap> }[] = [];
      combos.forEach((c) => {
        dists[i].forEach((d) => {
          next.push({
            p: c.p * d.p,
            geno: { ...c.geno, [l.key]: d.geno },
          });
        });
      });
      combos = next;
    });

    combos.forEach((c) => {
      const g = c.geno as GenotypeMap;
      const ph = phenotype(g);
      const key = `${ph.label}|${ph.color}`;
      const prev = results.get(key);
      if (prev) prev.p += c.p;
      else results.set(key, { label: ph.label, color: ph.color, p: c.p, geno: g });
    });
  });

  return [...results.values()].filter((r) => r.p > 0.0005).sort((a, b) => b.p - a.p);
}

export function sampleOffspring(
  fatherGeno: GenotypeMap,
  motherGeno: GenotypeMap,
  sex: 'male' | 'female',
  rand: () => number = Math.random
): GenotypeMap {
  const geno = {} as GenotypeMap;
  LOCI.forEach((l) => {
    const dist = locusDist(l, fatherGeno[l.key] || ['?'], motherGeno[l.key] || ['?'], sex);
    let pick = rand();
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

export function genotypeOptions(key: LocusKey, sex: 'male' | 'female'): string[][] {
  const locus = locusByKey[key];
  const ids = Object.keys(locus.alleles).sort((a, b) => locus.alleles[b].rank - locus.alleles[a].rank);
  const out: string[][] = [];
  if (locus.sexLinked && sex === 'female') {
    ids.forEach((a) => out.push([a]));
  } else {
    for (let i = 0; i < ids.length; i++) {
      for (let j = i; j < ids.length; j++) out.push([ids[i], ids[j]]);
    }
  }
  return out;
}

function mulberry32(seed: number): () => number {
  let a = seed;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function randomGameGenotype(rand: () => number, sex: 'male' | 'female'): GenotypeMap {
  const geno = {} as GenotypeMap;
  LOCI.forEach((l) => {
    const opts = genotypeOptions(l.key, sex);
    geno[l.key] = opts[Math.floor(rand() * opts.length)];
  });
  return geno;
}

export interface GeneticsBird {
  id: string;
  geno: GenotypeMap;
}

export interface GeneticsLevel {
  level: number;
  target: { label: string; color: string };
  males: GeneticsBird[];
  females: GeneticsBird[];
}

export const GENETICS_LEVELS = 10;

export function buildGeneticsLevel(level: number): GeneticsLevel | null {
  const n = Math.min(GENETICS_LEVELS, Math.max(1, level));
  const minP = n <= 3 ? 0.6 : n <= 6 ? 0.45 : 0.3;
  const maxP = n <= 3 ? 0.95 : 0.85;

  for (let attempt = 0; attempt < 60; attempt++) {
    const rand = mulberry32(9176 + n * 7919 + attempt * 104729);
    const males: GeneticsBird[] = [];
    const females: GeneticsBird[] = [];
    for (let i = 0; i < 3; i++) males.push({ id: `gm${i}`, geno: randomGameGenotype(rand, 'male') });
    for (let i = 0; i < 3; i++) females.push({ id: `gf${i}`, geno: randomGameGenotype(rand, 'female') });

    const stats = new Map<string, { label: string; color: string; max: number; tops: number }>();
    for (const m of males) {
      for (const f of females) {
        const dist = computeCross(m.geno, f.geno);
        dist.forEach((d) => {
          const key = `${d.label}|${d.color}`;
          const cur = stats.get(key) || { label: d.label, color: d.color, max: 0, tops: 0 };
          cur.max = Math.max(cur.max, d.p);
          stats.set(key, cur);
        });
        if (dist[0]) {
          const key = `${dist[0].label}|${dist[0].color}`;
          const top = stats.get(key);
          if (top) top.tops++;
        }
      }
    }

    let best: { label: string; color: string; max: number; tops: number } | null = null;
    for (const st of stats.values()) {
      if (st.tops !== 1) continue;
      if (st.max < minP || st.max > maxP) continue;
      if (!best || st.max > best.max) best = st;
    }

    if (best) {
      return {
        level: n,
        target: { label: best.label, color: best.color },
        males,
        females,
      };
    }
  }
  return null;
}
