export interface ProfitPreset {
  label: string;
  amountIdr: number;
}

export const DEFAULT_SIMULATION_CAPITAL_IDR = 1_000_000;

export const PROFIT_PRESET_AMOUNTS: readonly ProfitPreset[] = [
  { label: '500rb', amountIdr: 500_000 },
  { label: '1jt', amountIdr: 1_000_000 },
  { label: '5jt', amountIdr: 5_000_000 },
  { label: '10jt', amountIdr: 10_000_000 },
] as const;

export interface ProfitSimulationResult {
  capitalIdr: number;
  predictedChangePercent: number;
  finalValueIdr: number;
  netProfitIdr: number;
  isProfit: boolean;
  isNeutral: boolean;
}

export function parseIdrCapitalInput(raw: string): number {
  const digitsOnly = raw.replace(/[^0-9]/g, '');
  if (!digitsOnly) return 0;
  const parsed = Number.parseInt(digitsOnly, 10);
  if (!Number.isFinite(parsed) || parsed < 0) return 0;
  // Cap at Rp 100 miliar to prevent floating-point display overflow
  return Math.min(parsed, 100_000_000_000);
}

export function formatIdrNominal(amountIdr: number): string {
  if (!Number.isFinite(amountIdr)) return 'Rp 0';
  const rounded = Math.round(amountIdr);
  const absFormatted = Math.abs(rounded).toLocaleString('id-ID');
  return rounded < 0 ? `-Rp ${absFormatted}` : `Rp ${absFormatted}`;
}

export function formatSignedIdrNominal(amountIdr: number): string {
  if (!Number.isFinite(amountIdr) || Math.round(amountIdr) === 0) return 'Rp 0';
  const rounded = Math.round(amountIdr);
  const absFormatted = Math.abs(rounded).toLocaleString('id-ID');
  return rounded > 0 ? `+Rp ${absFormatted}` : `-Rp ${absFormatted}`;
}

export function calculateProfitSimulation(
  capitalIdr: number,
  predictedChangePercent: number
): ProfitSimulationResult {
  const safeCapital = Number.isFinite(capitalIdr) && capitalIdr > 0 ? Math.round(capitalIdr) : 0;
  const safePct = Number.isFinite(predictedChangePercent) ? predictedChangePercent : 0;
  const netProfitIdr = Math.round(safeCapital * (safePct / 100));
  const finalValueIdr = Math.max(0, safeCapital + netProfitIdr);

  return {
    capitalIdr: safeCapital,
    predictedChangePercent: safePct,
    finalValueIdr,
    netProfitIdr,
    isProfit: netProfitIdr > 0,
    isNeutral: netProfitIdr === 0,
  };
}

export function formatRelativeScanTime(isoTimestamp: string, nowMs = Date.now()): string {
  const ts = Date.parse(isoTimestamp);
  if (!Number.isFinite(ts)) return 'Baru saja';
  const diffSec = Math.max(0, Math.floor((nowMs - ts) / 1000));

  if (diffSec < 45) return 'Baru saja';
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin} menit lalu`;
  const diffHours = Math.floor(diffMin / 60);
  if (diffHours < 24) return `${diffHours} jam lalu`;
  const diffDays = Math.floor(diffHours / 24);
  return `${diffDays} hari lalu`;
}
