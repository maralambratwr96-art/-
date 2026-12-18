import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import type { BirdSpecialty } from '../data/worldData';
import type {
  GeneticsProgress,
  LogRecord,
  LogType,
  PairRecord,
  PairStatus,
  PigeonRecord,
  PigeonStatus,
  SharedChatMessage,
  UserProfileDoc,
} from '../types/logbook';
import { OperationType, db, handleFirestoreError } from './firebase';

const VALID_BREEDS: BirdSpecialty[] = ['غزار', 'زاجل', 'كرزلي', 'صافي', 'بلدي'];
const VALID_PIGEON_STATUS: PigeonStatus[] = [
  'جاهز للطيران',
  'راقد',
  'فرخ صغير',
  'مبطّل راحة',
  'مباع',
];
const VALID_PAIR_STATUS: PairStatus[] = ['نشط', 'راقد على بيض', 'فقس', 'مفصول'];
const VALID_LOG_TYPES: LogType[] = [
  'تزاوج',
  'تبييض',
  'فقس',
  'طيران',
  'تغذية',
  'دواء',
  'بيع',
  'إنجاز لعبة',
  'ملاحظة',
];

function clampStr(v: unknown, max: number, fallback = ''): string {
  const s = typeof v === 'string' ? v.trim() : fallback;
  return s.slice(0, max);
}

function clampInt(v: unknown, min: number, max: number, fallback = min): number {
  const n = Math.round(Number(v));
  if (!Number.isFinite(n)) return fallback;
  return Math.min(max, Math.max(min, n));
}

function safeBreed(v: unknown): BirdSpecialty {
  return VALID_BREEDS.includes(v as BirdSpecialty) ? (v as BirdSpecialty) : 'غزار';
}

function safeHex(v: unknown): string {
  return typeof v === 'string' && /^#[0-9a-fA-F]{6}$/.test(v) ? v : '#1f6f5c';
}

export function safeId(raw: string): string {
  const cleaned = raw.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 64);
  return cleaned || `id_${Date.now()}`;
}

export function makeDocId(prefix: string): string {
  return safeId(`${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`);
}

// ─── User Profile (/users/{uid}) ───

export async function ensureUserProfile(
  uid: string,
  defaults: {
    displayName: string;
    loftName: string;
    specialty: BirdSpecialty;
    shirtColor: string;
    prefix?: string;
    points?: number;
    grain?: number;
    pigeonsCount?: number;
  }
): Promise<UserProfileDoc> {
  const path = `users/${uid}`;
  const ref = doc(db, 'users', uid);
  let snap;
  try {
    snap = await getDoc(ref);
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, path);
  }
  if (snap.exists()) {
    return snap.data() as UserProfileDoc;
  }
  const payload = {
    uid,
    displayName: clampStr(defaults.displayName, 40, 'غاوي جديد') || 'غاوي جديد',
    loftName: clampStr(defaults.loftName, 50, 'غية الأمل') || 'غية الأمل',
    specialty: safeBreed(defaults.specialty),
    shirtColor: safeHex(defaults.shirtColor),
    prefix: clampStr(defaults.prefix, 6, 'P') || 'P',
    points: clampInt(defaults.points, 0, 1000000, 120),
    grain: clampInt(defaults.grain, 0, 10000, 6),
    pigeonsCount: clampInt(defaults.pigeonsCount, 0, 5000, 0),
    geneticsStars: 0,
    geneticsUnlocked: 1,
    whistleCount: 0,
    fedCount: 0,
    collectedCount: 0,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };
  try {
    await setDoc(ref, payload);
    return { ...payload, createdAt: Date.now(), updatedAt: Date.now() };
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function updateUserProfileFields(
  uid: string,
  fields: Partial<
    Pick<
      UserProfileDoc,
      | 'displayName'
      | 'loftName'
      | 'specialty'
      | 'shirtColor'
      | 'prefix'
      | 'points'
      | 'grain'
      | 'pigeonsCount'
      | 'geneticsStars'
      | 'geneticsUnlocked'
      | 'whistleCount'
      | 'fedCount'
      | 'collectedCount'
    >
  >
): Promise<void> {
  const path = `users/${uid}`;
  const ref = doc(db, 'users', uid);
  const patch: Record<string, unknown> = { updatedAt: serverTimestamp() };
  if (fields.displayName !== undefined) patch.displayName = clampStr(fields.displayName, 40, 'غاوي') || 'غاوي';
  if (fields.loftName !== undefined) patch.loftName = clampStr(fields.loftName, 50, 'غيتي') || 'غيتي';
  if (fields.specialty !== undefined) patch.specialty = safeBreed(fields.specialty);
  if (fields.shirtColor !== undefined) patch.shirtColor = safeHex(fields.shirtColor);
  if (fields.prefix !== undefined) patch.prefix = clampStr(fields.prefix, 6, 'P') || 'P';
  if (fields.points !== undefined) patch.points = clampInt(fields.points, 0, 1000000, 0);
  if (fields.grain !== undefined) patch.grain = clampInt(fields.grain, 0, 10000, 0);
  if (fields.pigeonsCount !== undefined) patch.pigeonsCount = clampInt(fields.pigeonsCount, 0, 5000, 0);
  if (fields.geneticsStars !== undefined) patch.geneticsStars = clampInt(fields.geneticsStars, 0, 30, 0);
  if (fields.geneticsUnlocked !== undefined) patch.geneticsUnlocked = clampInt(fields.geneticsUnlocked, 1, 10, 1);
  if (fields.whistleCount !== undefined) patch.whistleCount = clampInt(fields.whistleCount, 0, 100000, 0);
  if (fields.fedCount !== undefined) patch.fedCount = clampInt(fields.fedCount, 0, 100000, 0);
  if (fields.collectedCount !== undefined) patch.collectedCount = clampInt(fields.collectedCount, 0, 100000, 0);

  try {
    await updateDoc(ref, patch);
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function fetchAllUsersDirectory(): Promise<UserProfileDoc[]> {
  const path = 'users';
  try {
    const q = query(
      collection(db, path),
      where('points', '>=', 0),
      orderBy('points', 'desc'),
      limit(60)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data() as UserProfileDoc);
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

// ─── Pigeons (/users/{uid}/pigeons) ───

export async function fetchUserPigeons(uid: string): Promise<PigeonRecord[]> {
  const path = `users/${uid}/pigeons`;
  try {
    const q = query(collection(db, path), where('ownerId', '==', uid), limit(150));
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ ...(d.data() as Omit<PigeonRecord, 'id'>), id: d.id }));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export async function saveUserPigeon(uid: string, pigeon: PigeonRecord): Promise<void> {
  const docId = safeId(pigeon.id);
  const path = `users/${uid}/pigeons/${docId}`;
  const ref = doc(db, `users/${uid}/pigeons`, docId);
  const payload = {
    ownerId: uid,
    code: clampStr(pigeon.code, 20, 'P-001') || 'P-001',
    name: clampStr(pigeon.name, 40, 'حمامة') || 'حمامة',
    breed: safeBreed(pigeon.breed),
    sex: pigeon.sex === 'female' ? 'female' : 'male',
    colorDesc: clampStr(pigeon.colorDesc, 100),
    status: VALID_PIGEON_STATUS.includes(pigeon.status) ? pigeon.status : 'جاهز للطيران',
    hatchDate: clampStr(pigeon.hatchDate, 20),
    ring: clampStr(pigeon.ring, 30),
    fatherId: clampStr(pigeon.fatherId, 128),
    motherId: clampStr(pigeon.motherId, 128),
    source: clampStr(pigeon.source, 40),
    notes: clampStr(pigeon.notes, 300),
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };
  try {
    await setDoc(ref, payload);
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function updateUserPigeon(
  uid: string,
  pigeonId: string,
  fields: Partial<Omit<PigeonRecord, 'id' | 'ownerId'>>
): Promise<void> {
  const docId = safeId(pigeonId);
  const path = `users/${uid}/pigeons/${docId}`;
  const ref = doc(db, `users/${uid}/pigeons`, docId);
  const patch: Record<string, unknown> = { updatedAt: serverTimestamp() };
  if (fields.code !== undefined) patch.code = clampStr(fields.code, 20, 'P-001') || 'P-001';
  if (fields.name !== undefined) patch.name = clampStr(fields.name, 40, 'حمامة') || 'حمامة';
  if (fields.breed !== undefined) patch.breed = safeBreed(fields.breed);
  if (fields.sex !== undefined) patch.sex = fields.sex === 'female' ? 'female' : 'male';
  if (fields.colorDesc !== undefined) patch.colorDesc = clampStr(fields.colorDesc, 100);
  if (fields.status !== undefined) {
    patch.status = VALID_PIGEON_STATUS.includes(fields.status) ? fields.status : 'جاهز للطيران';
  }
  if (fields.hatchDate !== undefined) patch.hatchDate = clampStr(fields.hatchDate, 20);
  if (fields.ring !== undefined) patch.ring = clampStr(fields.ring, 30);
  if (fields.fatherId !== undefined) patch.fatherId = clampStr(fields.fatherId, 128);
  if (fields.motherId !== undefined) patch.motherId = clampStr(fields.motherId, 128);
  if (fields.source !== undefined) patch.source = clampStr(fields.source, 40);
  if (fields.notes !== undefined) patch.notes = clampStr(fields.notes, 300);

  try {
    await updateDoc(ref, patch);
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function deleteUserPigeon(uid: string, pigeonId: string): Promise<void> {
  const docId = safeId(pigeonId);
  const path = `users/${uid}/pigeons/${docId}`;
  try {
    await deleteDoc(doc(db, `users/${uid}/pigeons`, docId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

// ─── Pairs (/users/{uid}/pairs) ───

export async function fetchUserPairs(uid: string): Promise<PairRecord[]> {
  const path = `users/${uid}/pairs`;
  try {
    const q = query(collection(db, path), where('ownerId', '==', uid), limit(100));
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ ...(d.data() as Omit<PairRecord, 'id'>), id: d.id }));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export async function saveUserPair(uid: string, pair: PairRecord): Promise<void> {
  const docId = safeId(pair.id);
  const path = `users/${uid}/pairs/${docId}`;
  const payload = {
    ownerId: uid,
    code: clampStr(pair.code, 20, 'PR-01') || 'PR-01',
    maleId: clampStr(pair.maleId, 128, 'male') || 'male',
    femaleId: clampStr(pair.femaleId, 128, 'female') || 'female',
    eggDate: clampStr(pair.eggDate, 20),
    incubateDays: clampInt(pair.incubateDays, 14, 24, 18),
    status: VALID_PAIR_STATUS.includes(pair.status) ? pair.status : 'نشط',
    chicksCount: clampInt(pair.chicksCount, 0, 200, 0),
    notes: clampStr(pair.notes, 240),
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };
  try {
    await setDoc(doc(db, `users/${uid}/pairs`, docId), payload);
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function updateUserPair(
  uid: string,
  pairId: string,
  fields: Partial<Omit<PairRecord, 'id' | 'ownerId'>>
): Promise<void> {
  const docId = safeId(pairId);
  const path = `users/${uid}/pairs/${docId}`;
  const patch: Record<string, unknown> = { updatedAt: serverTimestamp() };
  if (fields.code !== undefined) patch.code = clampStr(fields.code, 20, 'PR-01') || 'PR-01';
  if (fields.maleId !== undefined) patch.maleId = clampStr(fields.maleId, 128, 'male') || 'male';
  if (fields.femaleId !== undefined) patch.femaleId = clampStr(fields.femaleId, 128, 'female') || 'female';
  if (fields.eggDate !== undefined) patch.eggDate = clampStr(fields.eggDate, 20);
  if (fields.incubateDays !== undefined) patch.incubateDays = clampInt(fields.incubateDays, 14, 24, 18);
  if (fields.status !== undefined) {
    patch.status = VALID_PAIR_STATUS.includes(fields.status) ? fields.status : 'نشط';
  }
  if (fields.chicksCount !== undefined) patch.chicksCount = clampInt(fields.chicksCount, 0, 200, 0);
  if (fields.notes !== undefined) patch.notes = clampStr(fields.notes, 240);

  try {
    await updateDoc(doc(db, `users/${uid}/pairs`, docId), patch);
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function deleteUserPair(uid: string, pairId: string): Promise<void> {
  const docId = safeId(pairId);
  const path = `users/${uid}/pairs/${docId}`;
  try {
    await deleteDoc(doc(db, `users/${uid}/pairs`, docId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

// ─── Logs (/users/{uid}/logs) ───

export async function fetchUserLogs(uid: string): Promise<LogRecord[]> {
  const path = `users/${uid}/logs`;
  try {
    const q = query(collection(db, path), where('ownerId', '==', uid), limit(100));
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => ({ ...(d.data() as Omit<LogRecord, 'id'>), id: d.id }))
      .sort((a, b) => b.date.localeCompare(a.date));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export async function saveUserLog(uid: string, log: LogRecord): Promise<void> {
  const docId = safeId(log.id);
  const path = `users/${uid}/logs/${docId}`;
  const payload = {
    ownerId: uid,
    date: clampStr(log.date, 20, new Date().toISOString().slice(0, 10)),
    type: VALID_LOG_TYPES.includes(log.type) ? log.type : 'ملاحظة',
    pigeonCode: clampStr(log.pigeonCode, 20),
    note: clampStr(log.note, 300, '—') || '—',
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };
  try {
    await setDoc(doc(db, `users/${uid}/logs`, docId), payload);
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function deleteUserLog(uid: string, logId: string): Promise<void> {
  const docId = safeId(logId);
  const path = `users/${uid}/logs/${docId}`;
  try {
    await deleteDoc(doc(db, `users/${uid}/logs`, docId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

// ─── Genetics Game Progress (/users/{uid}/gameState/genetics) ───

export async function fetchGeneticsProgress(uid: string): Promise<GeneticsProgress | null> {
  const path = `users/${uid}/gameState/genetics`;
  try {
    const snap = await getDoc(doc(db, `users/${uid}/gameState`, 'genetics'));
    if (!snap.exists()) return null;
    const d = snap.data() as Partial<GeneticsProgress>;
    return {
      unlocked: clampInt(d.unlocked, 1, 10, 1),
      totalStars: clampInt(d.totalStars, 0, 30, 0),
      stars: d.stars && typeof d.stars === 'object' ? (d.stars as Record<string, number>) : {},
    };
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, path);
  }
}

export async function saveGeneticsProgress(uid: string, progress: GeneticsProgress): Promise<void> {
  const path = `users/${uid}/gameState/genetics`;
  const cleanStars: Record<string, number> = {};
  Object.entries(progress.stars)
    .slice(0, 10)
    .forEach(([k, v]) => {
      if (/^([1-9]|10)$/.test(k)) {
        cleanStars[k] = clampInt(v, 0, 3, 0);
      }
    });
  const totalStars = Object.values(cleanStars).reduce((a, b) => a + b, 0);
  const payload = {
    ownerId: uid,
    unlocked: clampInt(progress.unlocked, 1, 10, 1),
    totalStars: clampInt(totalStars, 0, 30, 0),
    stars: cleanStars,
    updatedAt: serverTimestamp(),
  };
  try {
    await setDoc(doc(db, `users/${uid}/gameState`, 'genetics'), payload);
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

// ─── Shared Neighborhood Chat (/chatMessages) ───

export async function fetchSharedChatMessages(): Promise<SharedChatMessage[]> {
  const path = 'chatMessages';
  try {
    const q = query(
      collection(db, path),
      where('specialty', 'in', VALID_BREEDS),
      orderBy('createdAt', 'desc'),
      limit(30)
    );
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => {
        const data = d.data();
        const ts = data.createdAt?.toMillis ? data.createdAt.toMillis() : Date.now();
        return {
          id: d.id,
          ownerId: String(data.ownerId || ''),
          senderName: String(data.senderName || 'غاوي'),
          specialty: safeBreed(data.specialty),
          text: String(data.text || ''),
          createdAtMs: ts,
        };
      })
      .reverse();
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export async function postSharedChatMessage(
  uid: string,
  senderName: string,
  specialty: BirdSpecialty,
  text: string
): Promise<string> {
  const msgId = makeDocId('msg');
  const path = `chatMessages/${msgId}`;
  const payload = {
    ownerId: uid,
    senderName: clampStr(senderName, 40, 'غاوي') || 'غاوي',
    specialty: safeBreed(specialty),
    text: clampStr(text, 240),
    createdAt: serverTimestamp(),
  };
  try {
    await setDoc(doc(db, 'chatMessages', msgId), payload);
    return msgId;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}
