import type { BirdSpecialty } from '../data/worldData';

export type AppTab = 'dash' | 'pigeons' | 'pairs' | 'logs' | 'games' | 'users';
export type ActiveGame = 'hub' | 'world3d' | 'genetics';

export type PigeonStatus = 'جاهز للطيران' | 'راقد' | 'فرخ صغير' | 'مبطّل راحة' | 'مباع';
export type PairStatus = 'نشط' | 'راقد على بيض' | 'فقس' | 'مفصول';
export type LogType =
  | 'تزاوج'
  | 'تبييض'
  | 'فقس'
  | 'طيران'
  | 'تغذية'
  | 'دواء'
  | 'بيع'
  | 'إنجاز لعبة'
  | 'ملاحظة';

export interface UserProfileDoc {
  uid: string;
  displayName: string;
  loftName: string;
  specialty: BirdSpecialty;
  shirtColor: string;
  prefix: string;
  points: number;
  grain: number;
  pigeonsCount: number;
  geneticsStars: number;
  geneticsUnlocked: number;
  whistleCount: number;
  fedCount: number;
  collectedCount: number;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface PigeonRecord {
  id: string;
  ownerId: string;
  code: string;
  name: string;
  breed: BirdSpecialty;
  sex: 'male' | 'female';
  colorDesc: string;
  status: PigeonStatus;
  hatchDate?: string;
  ring?: string;
  fatherId?: string;
  motherId?: string;
  source?: string;
  notes?: string;
}

export interface PairRecord {
  id: string;
  ownerId: string;
  code: string;
  maleId: string;
  femaleId: string;
  eggDate?: string;
  incubateDays: number;
  status: PairStatus;
  chicksCount: number;
  notes?: string;
}

export interface LogRecord {
  id: string;
  ownerId: string;
  date: string;
  type: LogType;
  pigeonCode?: string;
  note: string;
}

export interface GeneticsProgress {
  unlocked: number;
  totalStars: number;
  stars: Record<string, number>;
}

export interface SharedChatMessage {
  id: string;
  ownerId: string;
  senderName: string;
  specialty: BirdSpecialty;
  text: string;
  createdAtMs: number;
}
