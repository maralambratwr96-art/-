export type UpgradePath = 'hawk' | 'fortress' | 'commander';

export type BirdRarity = 'common' | 'rare' | 'epic' | 'legendary';

export type MedalId =
  | 'first_blood'
  | 'iron_wing'
  | 'sky_hawk'
  | 'streak_flame'
  | 'giant_slayer'
  | 'crowned_star';

export type BuildingKey = 'citadel' | 'nests' | 'store' | 'training' | 'tower';

export interface KingdomPigeon {
  id: string;
  name: string;
  breed: string;
  fromLogbook: boolean;
  level: number;
  stars: number; // 1..5
  rarity: BirdRarity;
  path: UpgradePath;
  pathTier: number; // 0..3 inside chosen path
  baseAtk: number;
  baseDef: number;
  baseSpd: number;
  baseHp: number;
  hpPct: number; // 20..100 (fatigue after battle)
  medals: MedalId[];
  wins: number;
  battles: number;
  colorHex: string;
}

export interface BuildingState {
  level: number; // 1..10
}

export interface KingdomState {
  kingdomName: string;
  wood: number;
  shards: number; // شظايا نجوم للتطوير
  shieldUntil: number; // timestamp ms
  lastTributeMs: number;
  winStreak: number;
  bestStreak: number;
  totalWins: number;
  totalLosses: number;
  buildings: Record<BuildingKey, BuildingState>;
  pigeons: KingdomPigeon[];
  squadIds: string[]; // up to 5 pigeon IDs
  reports: BattleReport[];
  lastBattleMs: number;
}

export interface RivalKingdom {
  id: string;
  name: string;
  leader: string;
  district: string;
  difficulty: 'سهل' | 'متوسط' | 'تحدّي' | 'صعب' | 'خبير' | 'زعيم';
  power: number;
  rewardPoints: number;
  rewardGrain: number;
  rewardWood: number;
  rewardShards: number;
  shieldLabel: string;
  accentHex: string;
  roster: {
    name: string;
    breed: string;
    stars: number;
    level: number;
    path: UpgradePath;
    atk: number;
    def: number;
    spd: number;
    hp: number;
  }[];
}

export interface ComputedBirdStats {
  atk: number;
  def: number;
  spd: number;
  maxHp: number;
  critPct: number;
  dodgePct: number;
  power: number;
}

export interface SquadSynergy {
  label: string;
  bonusDesc: string;
  atkMult: number;
  defMult: number;
  spdMult: number;
}

export interface BattleUnitReport {
  id: string;
  name: string;
  breed: string;
  stars: number;
  path: UpgradePath;
  side: 'attacker' | 'defender';
  maxHp: number;
  hpLeft: number;
  damageDealt: number;
  damageBlocked: number;
  crits: number;
  dodges: number;
  kos: number;
  isMvp: boolean;
}

export interface BattleRoundLog {
  round: number;
  title: string;
  attackerHpPct: number;
  defenderHpPct: number;
  highlights: string[];
  tag: 'crit' | 'rally' | 'block' | 'clash' | 'ko';
}

export interface BattleLoot {
  points: number;
  grain: number;
  wood: number;
  shards: number;
}

export interface BattleReport {
  id: string;
  createdAtMs: number;
  rivalId: string;
  rivalName: string;
  rivalLeader: string;
  victory: boolean;
  attackerPower: number;
  defenderPower: number;
  synergyLabel: string;
  winStreakAfter: number;
  loot: BattleLoot;
  newMedals: { birdName: string; medalId: MedalId }[];
  rounds: BattleRoundLog[];
  attackerUnits: BattleUnitReport[];
  defenderUnits: BattleUnitReport[];
  summaryText: string;
}
