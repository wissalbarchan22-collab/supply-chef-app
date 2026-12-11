// ─────────────────────────────────────────────────────────────────────────────
// lib/utils/kegUtils.ts
// Shared helpers for Keg unit logic across AddStockCount, InventoryItemCard, AddWaste.
// Import from here — never duplicate in individual components.
// ─────────────────────────────────────────────────────────────────────────────

import { KEG_UNIT_ID } from './constants';

export { KEG_UNIT_ID };

// ── Type helpers ──────────────────────────────────────────────────────────────

export interface KegItem {
  unit: string;
  quantity: number;
  value: number;
  keg_volume_l?:    number | null;
  serve_size_cl_1?: number | null;
  serve_size_cl_2?: number | null;
  // bottle fields kept for backward compat
  bottle_volume_cl?: number | null;
  serve_size_cl?:    number | null;
  sub_unit?:         string;
  pieces_per_packet?: number;
}

// ── Detection ────────────────────────────────────────────────────────────────

export function isKeg(unit: string): boolean {
  return unit === KEG_UNIT_ID;
}

// ── Conversion constants ──────────────────────────────────────────────────────

// cl in one liter
const CL_PER_LITER = 100;

// ── Core keg math ─────────────────────────────────────────────────────────────

/**
 * Total cl in stock for a keg item.
 * e.g. 2 kegs × 30L = 6000cl
 */
export function kegTotalCl(quantity: number, kegVolumeL: number): number {
  return roundFloat(quantity * kegVolumeL * CL_PER_LITER);
}

/**
 * Serves per keg for a given glass size in cl.
 * e.g. 30L keg / 25cl = 120 serves
 */
export function servesPerKeg(kegVolumeL: number, serveSizeCl: number): number {
  if (serveSizeCl <= 0) return 0;
  return roundFloat((kegVolumeL * CL_PER_LITER) / serveSizeCl);
}

/**
 * Total serves across all kegs in stock.
 */
export function totalServes(quantity: number, kegVolumeL: number, serveSizeCl: number): number {
  return roundFloat(kegTotalCl(quantity, kegVolumeL) / serveSizeCl);
}

// ── Selectable unit list for a keg item ───────────────────────────────────────

export interface KegUnitOption {
  id: string;          // unique key / value used in state
  label: string;       // display label
  isServe: boolean;
  serveSizeCl?: number;
}

/**
 * Returns the selectable unit options for an item.
 * For a keg: [Keg, Serve (25cl), Serve (50cl)]
 * For a bottle: [Bottle, Serve (Xcl)]  (via existing bottle logic)
 * For anything else: []  (handled by existing UNIT_FAMILIES logic)
 */
export function getKegUnitOptions(item: KegItem): KegUnitOption[] {
  if (!isKeg(item.unit)) return [];

  const options: KegUnitOption[] = [
    { id: KEG_UNIT_ID, label: 'Fût', isServe: false },
  ];

  if (item.serve_size_cl_1 && item.serve_size_cl_1 > 0) {
    options.push({
      id:          `serve_${item.serve_size_cl_1}cl`,
      label:       `Verre ${item.serve_size_cl_1}cl`,
      isServe:     true,
      serveSizeCl: item.serve_size_cl_1,
    });
  }

  if (item.serve_size_cl_2 && item.serve_size_cl_2 > 0) {
    options.push({
      id:          `serve_${item.serve_size_cl_2}cl`,
      label:       `Verre ${item.serve_size_cl_2}cl`,
      isServe:     true,
      serveSizeCl: item.serve_size_cl_2,
    });
  }

  return options;
}

/**
 * Convert a quantity from a keg unit option back to stored unit (number of kegs).
 *
 * e.g. workingUnitId = 'serve_25cl', value = 3 glasses
 *      kegVolumeL = 30
 *      → 3 × 0.25L = 0.75L → 0.75 / 30 = 0.025 kegs
 */
export function kegWorkingToStored(
  value: number,
  workingUnitId: string,
  kegVolumeL: number,
  options: KegUnitOption[],
): number {
  if (workingUnitId === KEG_UNIT_ID) return value;
  const option = options.find(o => o.id === workingUnitId);
  if (!option || !option.serveSizeCl || kegVolumeL <= 0) return value;

  // 1 serve = serveSizeCl / 100 liters = serveSizeCl / (100 × kegVolumeL) kegs
  const kegsPerServe = option.serveSizeCl / (CL_PER_LITER * kegVolumeL);
  return roundFloat(value * kegsPerServe);
}

/**
 * Convert stored quantity (kegs) to working unit display value.
 */
export function kegStoredToWorking(
  kegs: number,
  workingUnitId: string,
  kegVolumeL: number,
  options: KegUnitOption[],
): number {
  if (workingUnitId === KEG_UNIT_ID) return kegs;
  const option = options.find(o => o.id === workingUnitId);
  if (!option || !option.serveSizeCl || kegVolumeL <= 0) return kegs;

  const servesPerKegUnit = (kegVolumeL * CL_PER_LITER) / option.serveSizeCl;
  return roundFloat(kegs * servesPerKegUnit);
}

/**
 * Price per working unit.
 * e.g. keg = €200, 30L keg, 25cl glass → €200 / (30×100/25) = €200/120 ≈ €1.67/verre
 */
export function kegPricePerWorkingUnit(
  pricePerKeg: number,
  workingUnitId: string,
  kegVolumeL: number,
  options: KegUnitOption[],
): number {
  if (workingUnitId === KEG_UNIT_ID) return pricePerKeg;
  const option = options.find(o => o.id === workingUnitId);
  if (!option || !option.serveSizeCl || kegVolumeL <= 0) return pricePerKeg;
  const spk = servesPerKeg(kegVolumeL, option.serveSizeCl);
  if (spk <= 0) return pricePerKeg;
  return roundFloat(pricePerKeg / spk);
}

// ── Keg serving hint (for card badge + AddStockCount preview) ─────────────────

export interface KegServingHint {
  kegVolumeL:     number;
  totalCl:        number;
  serve1?: { sizeCl: number; servesPerKeg: number; totalServes: number };
  serve2?: { sizeCl: number; servesPerKeg: number; totalServes: number };
}

export function computeKegServingHint(item: KegItem): KegServingHint | null {
  if (!isKeg(item.unit)) return null;
  const vol = Number(item.keg_volume_l);
  if (!vol || vol <= 0) return null;

  const qty     = roundFloat(item.quantity || 0);
  const totalCl = kegTotalCl(qty, vol);

  const hint: KegServingHint = { kegVolumeL: vol, totalCl };

  const s1 = Number(item.serve_size_cl_1);
  if (s1 > 0) {
    hint.serve1 = {
      sizeCl:       s1,
      servesPerKeg: servesPerKeg(vol, s1),
      totalServes:  totalServes(qty, vol, s1),
    };
  }

  const s2 = Number(item.serve_size_cl_2);
  if (s2 > 0) {
    hint.serve2 = {
      sizeCl:       s2,
      servesPerKeg: servesPerKeg(vol, s2),
      totalServes:  totalServes(qty, vol, s2),
    };
  }

  return hint;
}

// ── Shared float helper ───────────────────────────────────────────────────────

export function roundFloat(v: number): number {
  if (!Number.isFinite(v)) return 0;
  const r = parseFloat(v.toPrecision(10));
  return Math.abs(r) < 1e-9 ? 0 : r;
}