import React, { useState, useCallback } from 'react';
import { Plus, Minus, Pencil, ChevronDown } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { InventoryItem } from '../../lib/services/inventory';
import { useSelectedCurrency } from '../../hooks/useSelectedCurrency';
import { formatPrice } from '../../utils/currency';
import { UNITS_T } from '../../lib/utils/constants';
import {
  isKeg, getKegUnitOptions, kegStoredToWorking, kegWorkingToStored,
  kegPricePerWorkingUnit, computeKegServingHint, roundFloat, KegUnitOption,
} from '../../lib/utils/kegutils';

// ── Standard unit conversion (non-keg) ───────────────────────────────────────

const TO_BASE: Record<string, number> = {
  'Milligram (mg)': 0.001, 'Gram (g)': 1, 'Kilogram (Kg)': 1000,
  'Milliliter (mL)': 1, 'Centiliter (cl)': 10, 'Liter (L)': 1000,
  'Fluid Ounce (fl oz)': 29.5735,
  'Piece': 1, 'Bottle': 1, 'Can': 1,
  'Case': 1, 'Carton': 1, 'Bag': 1, 'Packet': 1, 'Dozen': 1,
};

const UNIT_FAMILIES: string[][] = [
  ['Milligram (mg)', 'Gram (g)', 'Kilogram (Kg)'],
  ['Milliliter (mL)', 'Centiliter (cl)', 'Liter (L)', 'Fluid Ounce (fl oz)'],
  ['Piece'], ['Bottle'], ['Can'],
  ['Case', 'Carton', 'Bag', 'Packet', 'Dozen'],
];

const CONTAINER_UNIT_IDS = ['Case', 'Carton', 'Bag', 'Packet', 'Dozen'];
const BOTTLE_UNIT_IDS    = ['Bottle', 'Can'];

function getCompatibleUnits(unitId: string): string[] {
  const family = UNIT_FAMILIES.find(f => f.includes(unitId));
  return family ?? [unitId];
}

export function convertUnit(value: number, from: string, to: string): number {
  if (from === to || !Number.isFinite(value)) return value;
  const f = TO_BASE[from]; const t = TO_BASE[to];
  if (!f || !t) return value;
  return (value * f) / t;
}

function convertContainer(value: number, from: string, to: string, packetUnit: string, subUnit: string, ppp: number): number {
  if (from === to || !Number.isFinite(value) || ppp <= 0) return value;
  if (from === packetUnit && to === subUnit) return value * ppp;
  if (from === subUnit    && to === packetUnit) return value / ppp;
  return value;
}

function convertWithServe(value: number, from: string, to: string, serveLabel: string, storedUnit: string, subUnit: string, ppp: number, bottleVolCl: number, serveSizeCl: number): number {
  if (from === to || !Number.isFinite(value) || bottleVolCl <= 0 || serveSizeCl <= 0) return value;
  const spb = bottleVolCl / serveSizeCl;
  const isContainer = storedUnit !== subUnit && ppp > 1;
  const spStored = isContainer ? spb * ppp : spb;
  if (from === serveLabel && to === storedUnit) return value / spStored;
  if (from === storedUnit && to === serveLabel) return value * spStored;
  if (isContainer) {
    if (from === serveLabel && to === subUnit) return value / spb;
    if (from === subUnit    && to === serveLabel) return value * spb;
  }
  return value;
}

function fmtQty(v: number): string {
  if (!Number.isFinite(v)) return '0';
  const a = Math.abs(v);
  if (a === 0)      return '0';
  if (a >= 1000)    return v.toFixed(0);
  if (a >= 1)       return parseFloat(v.toPrecision(5)).toString();
  if (a >= 0.001)   return parseFloat(v.toPrecision(4)).toString();
  if (a >= 0.00001) return parseFloat(v.toPrecision(3)).toString();
  return '0';
}

// ── Serving hint for bottles ──────────────────────────────────────────────────
function computeBottleServingHint(item: InventoryItem): { servesPerBottle: number; totalBottles: number; totalServes: number } | null {
  const vol   = Number(item.bottle_volume_cl);
  const serve = Number(item.serve_size_cl);
  if (!vol || !serve || serve <= 0 || vol <= 0) return null;
  const ppp      = Number((item as any).pieces_per_packet) || 0;
  const subUnit  = (item as any).sub_unit ?? '';
  const isContainer = !!(subUnit && ppp > 1);
  const qty      = roundFloat(item.quantity || 0);
  const totalBottles = roundFloat(isContainer ? qty * ppp : qty);
  return { servesPerBottle: vol / serve, totalBottles, totalServes: roundFloat(totalBottles * (vol / serve)) };
}

// ── Props ─────────────────────────────────────────────────────────────────────

interface InventoryItemCardProps {
  item: InventoryItem | null | undefined;
  onDelete:         (itemId: string) => void;
  onQuantityChange: (itemId: string, changeInStoredUnits: number, unit: 'pieces') => void;
  onEdit?:          (item: InventoryItem) => void;
  delta?: { amount: number; unit: string; startTime: number } | null;
  mobile?: boolean;
}

// ── SVG helpers ───────────────────────────────────────────────────────────────

const TrashIcon = () => (
  <svg width={12} height={12} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
    <polyline points="3 6 5 6 21 6" /><path d="M19 6l-1 14H6L5 6" />
    <path d="M10 11v6M14 11v6" /><path d="M9 6V4h6v2" />
  </svg>
);

const ImagePlaceholder = ({ color = '#86EFAC' }: { color?: string }) => (
  <svg width={20} height={20} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="1.5">
    <rect x="3" y="3" width="18" height="18" rx="2" />
    <circle cx="8.5" cy="8.5" r="1.5" /><polyline points="21 15 16 10 5 21" />
  </svg>
);

// ── Card logic hook ───────────────────────────────────────────────────────────

function useCardLogic(
  item: InventoryItem,
  onQuantityChange: (id: string, n: number, u: 'pieces') => void,
  t: (k: string) => string,
  delta?: { amount: number; unit: string; startTime: number } | null,
) {
  const itemIsKeg       = isKeg(item.unit);
  const ppp             = Number((item as any).pieces_per_packet) || 0;
  const subUnit         = (item as any).sub_unit as string ?? '';
  const bottleVolCl     = Number(item.bottle_volume_cl) || 0;
  const serveSizeCl     = Number(item.serve_size_cl) || 0;
  const hasBottleServe  = !itemIsKeg && bottleVolCl > 0 && serveSizeCl > 0;
  const isContainer     = !itemIsKeg && !!(subUnit && ppp > 1);
  const kegVolL         = Number(item.keg_volume_l) || 0;
  const kegOptions      = itemIsKeg ? getKegUnitOptions(item) : [];
  const hasKegServe     = itemIsKeg && kegVolL > 0 && kegOptions.length > 1;

  const sanitizedQty = roundFloat(item.quantity || 0);

  // ── Default working unit ──────────────────────────────────────────────────
  const defaultWorkingUnit = itemIsKeg
    ? (kegOptions[0]?.id ?? item.unit)
    : item.unit;

  const [workingUnitId,  setWorkingUnitId]  = useState(defaultWorkingUnit);
  const [showUnitPicker, setShowUnitPicker] = useState(false);
  const [displayDelta,   setDisplayDelta]   = useState(0);

  // Standard (non-keg) compatible units
  const standardServeLabel = hasBottleServe ? `Verre ${serveSizeCl}cl` : '';
  const standardBaseUnits  = isContainer ? [item.unit, subUnit] : getCompatibleUnits(item.unit);
  const standardAllUnits   = hasBottleServe ? [...standardBaseUnits, standardServeLabel] : standardBaseUnits;

  const compatibleUnits: string[] = itemIsKeg
    ? kegOptions.map(o => o.id)
    : standardAllUnits;

  const hasConversion = compatibleUnits.length > 1;

  // ── Convert stored → display ──────────────────────────────────────────────
  const displayQty = itemIsKeg
    ? kegStoredToWorking(sanitizedQty, workingUnitId, kegVolL, kegOptions)
    : (() => {
        const isServe = workingUnitId === standardServeLabel;
        if (isServe) return convertWithServe(sanitizedQty, item.unit, standardServeLabel, standardServeLabel, item.unit, subUnit, ppp, bottleVolCl, serveSizeCl);
        if (isContainer) return convertContainer(sanitizedQty, item.unit, workingUnitId, item.unit, subUnit, ppp);
        return convertUnit(sanitizedQty, item.unit, workingUnitId);
      })();

  // Step: 1 working unit → how many stored units
  const stepFactor = itemIsKeg
    ? roundFloat(kegWorkingToStored(1, workingUnitId, kegVolL, kegOptions))
    : (() => {
        const isServe = workingUnitId === standardServeLabel;
        if (isServe) return roundFloat(convertWithServe(1, standardServeLabel, item.unit, standardServeLabel, item.unit, subUnit, ppp, bottleVolCl, serveSizeCl));
        if (isContainer) return roundFloat(convertContainer(1, workingUnitId, item.unit, item.unit, subUnit, ppp));
        return roundFloat(convertUnit(1, workingUnitId, item.unit));
      })();

  // Secondary label (e.g. "= 12 Bottles" for a Case)
  const otherUnit = (!itemIsKeg && isContainer && workingUnitId !== standardServeLabel)
    ? (workingUnitId === item.unit ? subUnit : item.unit)
    : null;
  const otherQty = otherUnit
    ? convertContainer(sanitizedQty, item.unit, otherUnit, item.unit, subUnit, ppp)
    : 0;
  const containerQtyLabel = otherUnit ? `= ${fmtQty(otherQty)} ${otherUnit}` : null;

  const totalValue = sanitizedQty * (item.value || 0);
  const stockPct   = item.par_level && item.par_level > 0 ? (sanitizedQty / item.par_level) * 100 : 0;

  const getUnitLabel = useCallback((uid: string) => {
    if (itemIsKeg) {
      const opt = kegOptions.find(o => o.id === uid);
      return opt ? opt.label : uid;
    }
    if (uid === standardServeLabel) return standardServeLabel;
    const found = UNITS_T.find(u => u.id === uid);
    return found ? t(found.tKey) : uid;
  }, [itemIsKeg, kegOptions, standardServeLabel, t]);

  const getBadgeStyle = (): React.CSSProperties => {
    if (stockPct >= 70) return { background: '#dcfce7', color: '#16a34a' };
    if (stockPct >= 40) return { background: '#fefce8', color: '#ca8a04' };
    return { background: '#fef2f2', color: '#ef4444' };
  };
  const getImgBg     = () => stockPct >= 70 ? '#F0FDF4' : stockPct >= 40 ? '#FEFCE8' : '#FEF2F2';
  const getImgStroke = () => stockPct >= 70 ? '#86EFAC' : stockPct >= 40 ? '#FCD34D' : '#FCA5A5';

  const handleUnitChange = (uid: string) => { setWorkingUnitId(uid); setDisplayDelta(0); setShowUnitPicker(false); };

  const handleIncrement = () => {
    const cs = stepFactor;
    if (roundFloat(sanitizedQty + cs) >= 0) { setDisplayDelta(d => d + 1); onQuantityChange(item.id, cs, 'pieces'); }
  };
  const handleDecrement = () => {
    const cs = -stepFactor;
    if (roundFloat(sanitizedQty + cs) >= 0) { setDisplayDelta(d => d - 1); onQuantityChange(item.id, cs, 'pieces'); }
  };
  const handleInput = (e: React.ChangeEvent<HTMLInputElement>) => {
    const raw = e.target.value.trim();
    if (raw === '' || raw === '-') { setDisplayDelta(0); return; }
    const parsed = parseFloat(raw);
    if (!Number.isFinite(parsed)) return;
    const cs = (parsed - displayDelta) * stepFactor;
    if (roundFloat(sanitizedQty + cs) >= 0) { setDisplayDelta(parsed); onQuantityChange(item.id, cs, 'pieces'); }
  };

  const extDeltaBase    = delta?.amount ?? 0;
  const extDeltaWorking = extDeltaBase !== 0
    ? (itemIsKeg ? kegStoredToWorking(extDeltaBase, workingUnitId, kegVolL, kegOptions)
        : convertUnit(extDeltaBase, item.unit, workingUnitId))
    : 0;

  const qtyLabel    = `${fmtQty(displayQty)} ${getUnitLabel(workingUnitId)}`;
  const deltaColor  = (n: number) => n > 0 ? '#16a34a' : '#ef4444';

  // Serving hints
  const kegServingHint    = itemIsKeg ? computeKegServingHint(item) : null;
  const bottleServingHint = !itemIsKeg ? computeBottleServingHint(item) : null;

  return {
    workingUnitId, compatibleUnits, hasConversion,
    showUnitPicker, setShowUnitPicker, handleUnitChange,
    displayDelta, displayQty, qtyLabel, containerQtyLabel,
    totalValue, stockPct,
    getUnitLabel, getBadgeStyle, getImgBg, getImgStroke, deltaColor,
    handleIncrement, handleDecrement, handleInput,
    isContainer, otherUnit, extDeltaBase, extDeltaWorking,
    kegServingHint, bottleServingHint,
    itemIsKeg, kegOptions, standardServeLabel,
  };
}

// ── Sub-components ────────────────────────────────────────────────────────────

function Stepper({ displayDelta, onDecrement, onIncrement, onInput }: {
  displayDelta: number; onDecrement: () => void; onIncrement: () => void;
  onInput: (e: React.ChangeEvent<HTMLInputElement>) => void;
}) {
  return (
    <div style={{ display: 'flex', alignItems: 'center', border: '1.5px solid #22C55E', borderRadius: '999px', overflow: 'hidden', background: '#fff', height: 30, flexShrink: 0 }}>
      <button onClick={onDecrement} aria-label="Diminuer" style={{ width: 30, height: 30, display: 'flex', alignItems: 'center', justifyContent: 'center', background: 'none', border: 'none', cursor: 'pointer', color: '#22C55E', flexShrink: 0 }}>
        <Minus style={{ width: 11, height: 11 }} />
      </button>
      <input type="text" inputMode="decimal" value={displayDelta.toString()} onChange={onInput} aria-label="Quantité"
        style={{ width: 38, textAlign: 'center', fontSize: '12px', fontWeight: 700, color: '#1a1a2e', background: 'transparent', border: 'none', outline: 'none' }} />
      <button onClick={onIncrement} aria-label="Augmenter" style={{ width: 30, height: 30, display: 'flex', alignItems: 'center', justifyContent: 'center', background: '#22C55E', color: '#fff', border: 'none', cursor: 'pointer', flexShrink: 0 }}>
        <Plus style={{ width: 11, height: 11 }} />
      </button>
    </div>
  );
}

function UnitPicker({ workingUnitId, compatibleUnits, showUnitPicker, onToggle, onSelect, getUnitLabel, itemIsKeg, kegOptions }: {
  workingUnitId: string; compatibleUnits: string[]; showUnitPicker: boolean;
  onToggle: () => void; onSelect: (u: string) => void;
  getUnitLabel: (u: string) => string; itemIsKeg: boolean; kegOptions: KegUnitOption[];
}) {
  const currentOpt  = kegOptions.find(o => o.id === workingUnitId);
  const isServeMode = itemIsKeg ? (currentOpt?.isServe ?? false) : false;

  return (
    <div style={{ position: 'relative' }}>
      <button onClick={onToggle} style={{
        display: 'flex', alignItems: 'center', gap: 2, fontSize: '10px', padding: '2px 7px',
        background: isServeMode ? '#FFFBEB' : '#EFF6FF',
        border: `1px solid ${isServeMode ? '#FCD34D' : '#BFDBFE'}`,
        borderRadius: '5px', cursor: 'pointer',
        color: isServeMode ? '#B45309' : '#1D4ED8',
        minHeight: '20px', fontWeight: 600,
      }}>
        {isServeMode ? `🍺 ${getUnitLabel(workingUnitId)}` : getUnitLabel(workingUnitId)}
        <ChevronDown style={{ width: 10, height: 10 }} />
      </button>
      {showUnitPicker && (
        <div style={{ position: 'fixed', background: '#fff', border: '1px solid #E5E7EB', borderRadius: 8, boxShadow: '0 4px 12px rgba(0,0,0,0.12)', zIndex: 9999, minWidth: 'max-content' }}>
          {compatibleUnits.map(uid => {
            const isServe    = itemIsKeg ? (kegOptions.find(o => o.id === uid)?.isServe ?? false) : false;
            const isSelected = uid === workingUnitId;
            return (
              <button key={uid} onClick={() => onSelect(uid)} style={{
                display: 'block', width: '100%', textAlign: 'left', padding: '6px 14px', fontSize: '12px',
                background: isSelected ? (isServe ? '#FFFBEB' : '#EFF6FF') : 'none',
                border: 'none', cursor: 'pointer',
                color: isSelected ? (isServe ? '#B45309' : '#1D4ED8') : '#374151',
                fontWeight: isSelected ? 700 : 400,
                borderTop: isServe && !isSelected ? '1px solid #F3F4F6' : 'none',
              }}>
                {isServe ? `🍺 ${getUnitLabel(uid)}` : getUnitLabel(uid)}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}

function DeltaBadge({ extDeltaWorking, unitLabel, deltaColor }: {
  extDeltaWorking: number; unitLabel: string; deltaColor: (n: number) => string;
}) {
  if (extDeltaWorking === 0) return null;
  const sign = extDeltaWorking > 0 ? '+' : '';
  const color = deltaColor(extDeltaWorking);
  return (
    <span style={{ fontSize: 9, fontWeight: 700, padding: '1px 6px', borderRadius: 999, background: extDeltaWorking > 0 ? '#dcfce7' : '#fef2f2', color, lineHeight: 1.6, whiteSpace: 'nowrap' }}>
      {sign}{fmtQty(extDeltaWorking)} {unitLabel}
    </span>
  );
}

// ── Keg serving badge ─────────────────────────────────────────────────────────
function KegServingBadge({ hint }: { hint: NonNullable<ReturnType<typeof computeKegServingHint>> }) {
  const parts: string[] = [];
  if (hint.serve1) parts.push(`${hint.serve1.sizeCl}cl: ${Math.floor(hint.serve1.totalServes)} verres`);
  if (hint.serve2) parts.push(`${hint.serve2.sizeCl}cl: ${Math.floor(hint.serve2.totalServes)} verres`);
  if (parts.length === 0) return null;
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 4, marginTop: 2, flexWrap: 'wrap' }}>
      {parts.map((p, i) => (
        <span key={i} style={{ fontSize: 9, fontWeight: 600, padding: '1px 6px', borderRadius: 999, background: '#FFFBEB', color: '#B45309', border: '1px solid #FCD34D', lineHeight: 1.6, whiteSpace: 'nowrap' }}>
          🍺 {p}
        </span>
      ))}
    </div>
  );
}

// ── Bottle serving badge ──────────────────────────────────────────────────────
function BottleServingBadge({ hint, serveSizeCl }: {
  hint: NonNullable<ReturnType<typeof computeBottleServingHint>>; serveSizeCl: number;
}) {
  const total = parseFloat(hint.totalBottles.toPrecision(6));
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 4, marginTop: 2 }}>
      <span style={{ fontSize: 9, fontWeight: 600, padding: '1px 6px', borderRadius: 999, background: '#EFF6FF', color: '#1D4ED8', border: '1px solid #BFDBFE', lineHeight: 1.6, whiteSpace: 'nowrap' }}>
        🍺 {Math.floor(hint.totalServes)} verres ({serveSizeCl}cl)
        {' · '}{fmtQty(total)} bouteille{total !== 1 ? 's' : ''}
        {' · '}{hint.servesPerBottle.toFixed(1)}/bout.
      </span>
    </div>
  );
}

// ── Card inner ────────────────────────────────────────────────────────────────

function CardInner({ item, onDelete, onQuantityChange, onEdit, delta, maxNameWidth }: Omit<InventoryItemCardProps, 'mobile'> & { maxNameWidth: number }) {
  const { t }        = useTranslation();
  const { currency } = useSelectedCurrency();
  const logic        = useCardLogic(item!, onQuantityChange, t, delta);

  const {
    workingUnitId, compatibleUnits, hasConversion,
    showUnitPicker, setShowUnitPicker, handleUnitChange,
    displayDelta, qtyLabel, containerQtyLabel,
    totalValue, stockPct,
    getUnitLabel, getBadgeStyle, getImgBg, getImgStroke,
    handleIncrement, handleDecrement, handleInput,
    extDeltaWorking, deltaColor,
    kegServingHint, bottleServingHint,
    itemIsKeg, kegOptions,
  } = logic;

  const serveSizeCl = Number(item!.serve_size_cl) || 0;

  return (
    <div style={{ width: '100%', minHeight: '116px', border: '1.5px solid #22C55E', borderRadius: '8px', padding: '12px', background: '#fff', display: 'flex', flexDirection: 'column', justifyContent: 'space-between', boxSizing: 'border-box', flexShrink: 0 }}>
      <div style={{ display: 'flex', alignItems: 'flex-start', gap: '10px', width: '100%', minWidth: 0 }}>

        {/* Image */}
        <div style={{ width: 40, height: 40, borderRadius: 6, background: getImgBg(), display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0, overflow: 'hidden' }}>
          {item!.image_url
            ? <img src={item!.image_url} alt={item!.name} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
            : <ImagePlaceholder color={getImgStroke()} />}
        </div>

        <div style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: 2 }}>

          {/* Row 1: name + value + actions */}
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 6, width: '100%' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 4, minWidth: 0, flex: 1 }}>
              <span style={{ fontSize: 13, fontWeight: 700, color: '#1a1a2e', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', maxWidth: maxNameWidth, lineHeight: 1.2 }}>
                {itemIsKeg && <span style={{ marginRight: 3 }}>🍺</span>}{item!.name}
              </span>
              <span style={{ fontSize: 9, fontWeight: 700, padding: '1px 5px', borderRadius: 999, flexShrink: 0, lineHeight: 1.5, ...getBadgeStyle() }}>
                {stockPct.toFixed(0)}%
              </span>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 4, flexShrink: 0 }}>
              <span style={{ fontSize: 13, fontWeight: 800, color: totalValue < 0 ? '#ef4444' : '#111827', whiteSpace: 'nowrap' }}>
                {formatPrice(totalValue, currency)}
              </span>
              {onEdit && (
                <button onClick={() => onEdit(item!)} aria-label="Modifier" style={{ width: 24, height: 24, border: 'none', borderRadius: 5, background: 'none', color: '#6B7280', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0, padding: 0 }}
                  onMouseEnter={e => (e.currentTarget.style.background = '#F3F4F6')} onMouseLeave={e => (e.currentTarget.style.background = 'none')}>
                  <Pencil style={{ width: 11, height: 11 }} />
                </button>
              )}
              <button onClick={() => onDelete(item!.id)} aria-label="Supprimer" style={{ width: 24, height: 24, border: 'none', borderRadius: 5, background: 'none', color: '#ef4444', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0, padding: 0 }}
                onMouseEnter={e => (e.currentTarget.style.background = '#FEF2F2')} onMouseLeave={e => (e.currentTarget.style.background = 'none')}>
                <TrashIcon />
              </button>
            </div>
          </div>

          {/* Row 2: qty + secondary + unit picker */}
          <div style={{ display: 'flex', alignItems: 'center', gap: 5, flexWrap: 'wrap' }}>
            <span style={{ fontSize: 11, color: '#6b7280', fontWeight: 500 }}>{qtyLabel}</span>
            {containerQtyLabel && <span style={{ fontSize: 9, color: '#9CA3AF', fontWeight: 500 }}>{containerQtyLabel}</span>}
            {hasConversion && (
              <UnitPicker
                workingUnitId={workingUnitId} compatibleUnits={compatibleUnits}
                showUnitPicker={showUnitPicker}
                onToggle={() => setShowUnitPicker(v => !v)}
                onSelect={handleUnitChange}
                getUnitLabel={getUnitLabel}
                itemIsKeg={itemIsKeg} kegOptions={kegOptions}
              />
            )}
          </div>

          {/* Row 3: serving badge */}
          {itemIsKeg && kegServingHint && <KegServingBadge hint={kegServingHint} />}
          {!itemIsKeg && bottleServingHint && serveSizeCl > 0 && <BottleServingBadge hint={bottleServingHint} serveSizeCl={serveSizeCl} />}

          {/* Row 4: delta */}
          {extDeltaWorking !== 0 && (
            <div style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
              <DeltaBadge extDeltaWorking={extDeltaWorking} unitLabel={getUnitLabel(workingUnitId)} deltaColor={deltaColor} />
            </div>
          )}
        </div>
      </div>

      {/* Bottom: step label + stepper */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'flex-end', gap: 8, width: '100%', marginTop: 8 }}>
        {displayDelta !== 0 && (
          <span style={{ fontSize: 10, color: displayDelta > 0 ? '#16a34a' : '#ef4444', fontWeight: 600, flexShrink: 0 }}>
            {displayDelta > 0 ? '+' : ''}{displayDelta} {getUnitLabel(workingUnitId)}
          </span>
        )}
        <Stepper displayDelta={displayDelta} onDecrement={handleDecrement} onIncrement={handleIncrement} onInput={handleInput} />
      </div>
    </div>
  );
}

// ── Export ────────────────────────────────────────────────────────────────────

export default function InventoryItemCard({ item, onDelete, onQuantityChange, onEdit, delta, mobile = true }: InventoryItemCardProps) {
  if (!item) return null;
  return <CardInner item={item} onDelete={onDelete} onQuantityChange={onQuantityChange} onEdit={onEdit} delta={delta} maxNameWidth={mobile ? 120 : 160} />;
}