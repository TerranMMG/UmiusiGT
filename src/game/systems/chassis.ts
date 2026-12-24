export type ChassisId = 'classic' | 'zero' | 'lemon';

export interface ChassisSpec {
  id: ChassisId;
  baseIceDelta: number;
  maxIce: number;
  speedMult: number;
  focusSpeedMult: number;
  grazeRadius: number;
  grazeFizzMult: number;
  dashCost: number;
  heatRateMult: number;
  hurtClearR: number;
  shotDmgMult: number;
  scoreMult: number;
  accentColor: string;
}

export const CHASSIS_LIST: readonly ChassisId[] = ['classic', 'zero', 'lemon'];

const CHASSIS_TABLE: Record<ChassisId, ChassisSpec> = {
  classic: {
    id: 'classic',
    baseIceDelta: 0,
    maxIce: 4,
    speedMult: 1.0,
    focusSpeedMult: 1.0,
    grazeRadius: 40,
    grazeFizzMult: 1.0,
    dashCost: 30,
    heatRateMult: 1.0,
    hurtClearR: 95,
    shotDmgMult: 1.0,
    scoreMult: 1.0,
    accentColor: '#F5A642',
  },
  zero: {
    id: 'zero',
    baseIceDelta: -1,
    maxIce: 3,
    speedMult: 1.14,
    focusSpeedMult: 1.08,
    grazeRadius: 52,
    grazeFizzMult: 1.25,
    dashCost: 20,
    heatRateMult: 1.05,
    hurtClearR: 95,
    shotDmgMult: 1.0,
    scoreMult: 1.12,
    accentColor: '#32E6B7',
  },
  lemon: {
    id: 'lemon',
    baseIceDelta: 0,
    maxIce: 4,
    speedMult: 0.93,
    focusSpeedMult: 0.96,
    grazeRadius: 42,
    grazeFizzMult: 1.0,
    dashCost: 30,
    heatRateMult: 0.45,
    hurtClearR: 145,
    shotDmgMult: 1.15,
    scoreMult: 0.96,
    accentColor: '#FFE359',
  },
};

export function getChassisSpec(id: ChassisId): ChassisSpec {
  return { ...CHASSIS_TABLE[id] };
}

export function sanitizeChassisId(raw: unknown): ChassisId {
  if (raw === 'classic' || raw === 'zero' || raw === 'lemon') {
    return raw;
  }
  return 'classic';
}
