import { useState } from 'react';
import { Link } from 'react-router-dom';
import { format, isPast } from 'date-fns';
import {
  Calendar, ChevronRight, Package,
  Users, Eye, MousePointer, ShoppingCart, DollarSign,
  AlertCircle, X, Edit, Trash2,
} from 'lucide-react';
import { useSelector } from 'react-redux';
import { MarketingService } from '../../lib/services/marketing';
import { RootState } from '../../store';
import { useTranslation } from 'react-i18next';

const C = {
  primary:   '#1a8a3c', primaryFg: '#e8f5ed', dark: '#0f5c28',
  ink:       '#111827', sub: '#374151', muted: '#6b7280',
  hairline:  '#d1d5db', surface: '#ffffff',
  yellowFg:  '#fef3c7', yellow: '#f59e0b',
  redFg:     '#fee2e2', red: '#ef4444',
  blueFg:    '#dbeafe', blue: '#3b82f6',
};

const CURRENCY_SYMBOLS: Record<string, string> = {
  USD: '$', EUR: '€', SAR: 'SR', AED: 'Dhs', QAR: 'QR', MAD: 'DH',
};

type VisualStatus = 'active' | 'inactive' | 'scheduled' | 'ended';

const STATUS_CFG: Record<VisualStatus, { label: string; bg: string; color: string; dot: string }> = {
  active:    { label: 'Active',    bg: C.primaryFg, color: C.dark,    dot: C.primary  },
  inactive:  { label: 'Inactive',  bg: '#f3f4f6',   color: C.muted,   dot: C.hairline },
  scheduled: { label: 'Scheduled', bg: C.blueFg,    color: '#1d4ed8', dot: C.blue     },
  ended:     { label: 'Ended',     bg: C.redFg,     color: C.red,     dot: C.red      },
};

const StatusBadge = ({ status }: { status: VisualStatus }) => {
  const cfg = STATUS_CFG[status];
  return (
    <span style={{
      display: 'inline-flex', alignItems: 'center', gap: 5,
      background: cfg.bg, color: cfg.color, fontSize: 11,
      fontWeight: 600, padding: '3px 9px', borderRadius: 20, whiteSpace: 'nowrap',
    }}>
      <span style={{
        width: 6, height: 6, borderRadius: '50%', background: cfg.dot, flexShrink: 0,
        ...(status === 'active' ? { animation: 'camp-pulse 2s infinite' } : {}),
      }} />
      {cfg.label}
    </span>
  );
};

export interface CampaignCardProps {
  id: string;
  schedule: string;
  promotedProducts: number;
  title: string;
  message: string;
  active: boolean;
  scheduled: boolean;
  recipients: number;
  viewed: number;
  viewedPercentage: number;
  clicked: number;
  clickedPercentage: number;
  placedOrder: number;
  placedOrderPercentage: number;
  revenue: number;
  image_url: string;
  end_date: string;
  onActivate: () => void;
  onDeactivate?: () => void;
  onDelete?: () => void;
}

const fmtSchedule = (s: string) => {
  if (!s) return 'N/A';
  try {
    const d = new Date(s);
    return isNaN(d.getTime()) ? 'Invalid date' : format(d, 'dd/MM/yyyy, hh:mm a');
  } catch { return 'Date error'; }
};

export const CampaignCard: React.FC<CampaignCardProps> = ({
  id, schedule, promotedProducts, title, message,
  active: initialActive, scheduled,
  recipients, viewed, viewedPercentage,
  clicked, clickedPercentage,
  placedOrder, placedOrderPercentage,
  revenue, image_url, end_date,
  onActivate, onDeactivate, onDelete,
}) => {
  const { t } = useTranslation();
  const [isEnabled, setIsEnabled] = useState(initialActive);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError]         = useState<string | null>(null);

  const selectedCurrency = useSelector((state: RootState) => state.currency.selectedCurrency);
  const currencySymbol   = CURRENCY_SYMBOLS[selectedCurrency] ?? selectedCurrency;

  const money = (n: number) =>
    `${currencySymbol}${n.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

  const isExpired = end_date ? isPast(new Date(end_date)) : false;

  const visualStatus: VisualStatus = isExpired
    ? 'ended'
    : scheduled ? 'scheduled'
    : isEnabled ? 'active' : 'inactive';

  const handleActivate = async () => {
    if (isExpired || isLoading) return;
    setIsLoading(true);
    setError(null);
    try {
      await MarketingService.activateCampaign(id);
      setIsEnabled(true);
      onActivate();
    } catch (err: any) {
      if (err?.message === 'CAMPAIGN_EXPIRED') {
        setError(t('campaignCard.error.expired'));
      } else {
        setError(t('campaignCard.error.activateFailed'));
      }
    } finally {
      setIsLoading(false);
    }
  };

  const handleDeactivate = async () => {
    if (isExpired || isLoading) return;
    setIsLoading(true);
    setError(null);
    setIsEnabled(false);
    try {
      await MarketingService.deactivateCampaign(id);
      onDeactivate?.();
    } catch (err) {
      setIsEnabled(true);
      setError(t('campaignCard.error.deactivateFailed'));
    } finally {
      setIsLoading(false);
    }
  };

  const renderActionButton = () => {
    if (isExpired) {
      return (
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: 5 }}>
          <button disabled style={{
            padding: '7px 13px', borderRadius: 8, border: `1px solid ${C.hairline}`,
            background: '#f9fafb', color: C.muted, fontSize: 12, fontWeight: 600,
            cursor: 'not-allowed', whiteSpace: 'nowrap', opacity: 0.6,
          }}>
            {t('campaignCard.expired')}
          </button>
          <Link to={`/supplier/edit-campaign/${id}`} style={{
            display: 'inline-flex', alignItems: 'center', gap: 3,
            fontSize: 11, color: C.primary, fontWeight: 600, textDecoration: 'none',
          }}>
            <Edit size={10} strokeWidth={2.2} />
            {t('campaignCard.editCampaign')}
          </Link>
        </div>
      );
    }

    if (isEnabled && !scheduled) {
      return (
        <button onClick={handleDeactivate} disabled={isLoading} style={{
          padding: '7px 13px', borderRadius: 8, border: `1px solid ${C.hairline}`,
          background: 'none', color: C.muted, fontSize: 12, fontWeight: 600,
          cursor: isLoading ? 'wait' : 'pointer', whiteSpace: 'nowrap',
          transition: 'all 0.15s', opacity: isLoading ? 0.6 : 1,
        }}>
          {isLoading ? '…' : t('campaignCard.deactivate')}
        </button>
      );
    }

    return (
      <button onClick={handleActivate} disabled={isLoading} style={{
        padding: '7px 16px', borderRadius: 8, border: 'none',
        background: isLoading ? C.dark : C.primary, color: '#fff',
        fontSize: 12, fontWeight: 700, cursor: isLoading ? 'wait' : 'pointer',
        whiteSpace: 'nowrap', transition: 'background 0.15s', opacity: isLoading ? 0.7 : 1,
      }}>
        {isLoading ? '…' : t('campaignCard.activate')}
      </button>
    );
  };

  const stats = [
    { label: t('campaignCard.stats.recipients'), icon: <Users       size={10} color={C.muted} strokeWidth={1.8} />, value: recipients,     pct: null },
    { label: t('campaignCard.stats.viewed'),     icon: <Eye          size={10} color={C.muted} strokeWidth={1.8} />, value: viewed,         pct: `${viewedPercentage}%` },
    { label: t('campaignCard.stats.clicked'),    icon: <MousePointer size={10} color={C.muted} strokeWidth={1.8} />, value: clicked,        pct: `${clickedPercentage}%` },
    { label: t('campaignCard.stats.orders'),     icon: <ShoppingCart size={10} color={C.muted} strokeWidth={1.8} />, value: placedOrder,    pct: `${placedOrderPercentage}%` },
    { label: t('campaignCard.stats.revenue'),    icon: <DollarSign   size={10} color={C.muted} strokeWidth={1.8} />, value: money(revenue), pct: null },
  ];

  return (
    <>
      <style>{`
        @keyframes camp-pulse { 0%,100%{opacity:1} 50%{opacity:0.35} }
        .cc-root * { box-sizing: border-box; }
        .cc-detail-link { display:flex; align-items:center; gap:4px; background:none; border:none; cursor:pointer; font-size:12px; color:${C.primary}; font-weight:600; padding:0; font-family:inherit; text-decoration:none; }
        .cc-detail-link:hover { text-decoration:underline; }
        .cc-icon-btn { background:none; border:none; cursor:pointer; padding:5px; border-radius:7px; display:flex; align-items:center; justify-content:center; transition:all 0.12s; color:${C.muted}; text-decoration:none; flex-shrink:0; }
        .cc-icon-btn:hover { background:${C.hairline}; color:${C.primary}; }
        .cc-icon-btn.del:hover { background:${C.redFg}; color:${C.red}; }
        .cc-stats { display:grid; grid-template-columns:repeat(5,1fr); gap:4px; padding:12px 0; border-top:1px solid ${C.hairline}; border-bottom:1px solid ${C.hairline}; margin-bottom:12px; }
        @media (max-width:359px) { .cc-stats { gap:2px; } }
        .cc-meta { display:flex; justify-content:space-between; align-items:center; gap:6px; flex-wrap:wrap; }
      `}</style>

      <div className="cc-root" style={{
        background: C.surface, borderRadius: 14,
        border: `1px solid ${isExpired ? '#fecaca' : C.hairline}`,
        overflow: 'hidden', boxShadow: '0 1px 4px rgba(0,0,0,0.05)',
        opacity: isExpired ? 0.85 : 1,
      }}>

        {/* META STRIP */}
        <div style={{
          background: isExpired ? '#fff5f5' : '#f9fafb',
          borderBottom: `1px solid ${isExpired ? '#fecaca' : C.hairline}`,
          padding: '9px 14px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8,
        }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 5 }}>
            <Calendar size={11} color={C.muted} strokeWidth={1.8} />
            <span style={{ fontSize: 11, color: C.muted }}>
              {scheduled ? t('campaignCard.scheduledFor') : t('campaignCard.sentOn')} {fmtSchedule(schedule)}
            </span>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 5 }}>
            <Package size={11} color={C.muted} strokeWidth={1.8} />
            <span style={{ fontSize: 11, color: C.muted }}>
              {t('campaignCard.promotedProducts', { count: promotedProducts })}
            </span>
          </div>
        </div>

        {/* MAIN CONTENT */}
        <div style={{ padding: '14px' }}>
          <div style={{ display: 'flex', gap: 12, alignItems: 'flex-start', marginBottom: 14 }}>
            <img
              src={image_url || 'https://images.pexels.com/photos/1435904/pexels-photo-1435904.jpeg?auto=compress&cs=tinysrgb&w=200'}
              alt={title}
              style={{ width: 52, height: 52, borderRadius: 10, objectFit: 'cover', border: `1px solid ${C.hairline}`, flexShrink: 0 }}
            />

            <div style={{ flex: 1, minWidth: 0 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 6 }}>
                <div style={{ minWidth: 0 }}>
                  <div style={{ fontSize: 15, fontWeight: 700, color: C.ink, letterSpacing: '-0.02em', lineHeight: 1.25, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                    {title}
                  </div>
                  <div style={{ fontSize: 12, color: C.muted, marginTop: 2, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                    {message}
                  </div>
                </div>
                {!(isEnabled && !scheduled && !isExpired) && (
                  <div style={{ display: 'flex', gap: 2, flexShrink: 0 }}>
                    <Link to={`/supplier/edit-campaign/${id}`} className="cc-icon-btn" title={t('campaignCard.editCampaign')}>
                      <Edit size={15} strokeWidth={1.8} />
                    </Link>
                    <button className="cc-icon-btn del" title={t('campaignCard.deleteCampaign')} onClick={() => onDelete?.()}>
                      <Trash2 size={15} strokeWidth={1.8} />
                    </button>
                  </div>
                )}
              </div>

              <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginTop: 8, flexWrap: 'wrap' }}>
                <StatusBadge status={visualStatus} />
                <div style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
                  <Calendar size={10} color={isExpired ? C.red : C.muted} strokeWidth={1.8} />
                  <span style={{ fontSize: 11, color: isExpired ? C.red : C.muted, fontWeight: isExpired ? 600 : 400 }}>
                    {isExpired
                      ? t('campaignCard.expiredOn', { date: format(new Date(end_date), 'MMM dd') })
                      : end_date
                        ? t('campaignCard.endsOn', { date: format(new Date(end_date), 'MMMM dd') })
                        : t('campaignCard.noDeadline')}
                  </span>
                </div>
              </div>
            </div>

            <div style={{ flexShrink: 0, paddingTop: 2 }}>
              {renderActionButton()}
            </div>
          </div>

          {/* EXPIRED BANNER */}
          {isExpired && (
            <div style={{
              display: 'flex', alignItems: 'center', gap: 8,
              background: C.redFg, borderRadius: 8, padding: '9px 12px',
              border: '1px solid #fecaca', marginBottom: 12,
            }}>
              <AlertCircle size={13} color={C.red} strokeWidth={2} style={{ flexShrink: 0 }} />
              <span style={{ fontSize: 12, color: '#7f1d1d', flex: 1, lineHeight: 1.4 }}>
                {t('campaignCard.expiredBanner')}{' '}
                <Link to={`/supplier/edit-campaign/${id}`} style={{ color: C.red, fontWeight: 700, textDecoration: 'underline' }}>
                  {t('campaignCard.editCampaign')}
                </Link>{' '}
                {t('campaignCard.expiredBannerSuffix')}
              </span>
            </div>
          )}

          {/* STATS */}
          <div className="cc-stats">
            {stats.map((s, i) => (
              <div key={i} style={{ textAlign: 'center' }}>
                <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', gap: 3, marginBottom: 3 }}>
                  {s.icon}
                  <span style={{ fontSize: 9, color: C.muted, textTransform: 'uppercase', letterSpacing: '0.04em', fontWeight: 500 }}>{s.label}</span>
                </div>
                <div style={{ fontSize: 14, fontWeight: 800, color: C.ink, letterSpacing: '-0.02em', lineHeight: 1 }}>{s.value}</div>
                {s.pct && <div style={{ fontSize: 10, color: C.primary, fontWeight: 600, marginTop: 2 }}>{s.pct}</div>}
              </div>
            ))}
          </div>

          {/* FOOTER */}
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <Link to={`/supplier/campaign-insights/${id}`} className="cc-detail-link">
              {t('campaignCard.viewDetails')} <ChevronRight size={13} strokeWidth={2.2} />
            </Link>
          </div>
        </div>
      </div>

      {error && (
        <div style={{
          position: 'fixed', bottom: 20, right: 20, zIndex: 9999,
          background: C.red, color: '#fff', padding: '12px 16px',
          borderRadius: 10, boxShadow: '0 4px 16px rgba(0,0,0,0.2)',
          display: 'flex', alignItems: 'center', gap: 10,
          fontSize: 13, fontWeight: 500, maxWidth: 340,
        }}>
          <AlertCircle size={16} color="#fff" strokeWidth={2} style={{ flexShrink: 0 }} />
          <span style={{ flex: 1 }}>{error}</span>
          <button onClick={() => setError(null)} style={{ background: 'none', border: 'none', cursor: 'pointer', padding: 2 }}>
            <X size={15} color="#fff" strokeWidth={2.5} />
          </button>
        </div>
      )}
    </>
  );
};

export default CampaignCard;