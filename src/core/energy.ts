export interface EnergyPool {
  value: number;
  max: number;
  regenPerSec: number;
}

export function createPool(max: number, regenPerSec: number, start = 0): EnergyPool {
  return { value: Math.min(start, max), max, regenPerSec };
}

export function tickPool(p: EnergyPool, dtMs: number): void {
  p.value = Math.min(p.max, p.value + (p.regenPerSec * dtMs) / 1000);
}

export function trySpend(p: EnergyPool, cost: number): boolean {
  if (p.value < cost) return false;
  p.value -= cost;
  return true;
}

export function addEnergy(p: EnergyPool, amount: number): void {
  p.value = Math.min(p.max, p.value + amount);
}
