import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { CampaignCard } from '../../../components/marketing/CampaignCard';
import { MarketingService } from '../../../lib/services/marketing';
import { Campaign } from '../../../lib/types';
import { useBusiness } from '../../../lib/context/BusinessContext';
import Spinner from '../../../components/ui/Spinner';
import { isPast } from 'date-fns';
import {
  Plus, Search, Calendar, Zap, Eye,
  MousePointer, ShoppingCart, DollarSign, Users,
  ChevronRight, Package, Edit, Trash2, X,
  BarChart2, PenSquare, ArrowLeft,
} from 'lucide-react';
import { supabase } from '../../../lib/supabase';
import { useTranslation } from 'react-i18next';

import CampaignInsights   from './CampaignInsights';
import NewCampaign        from './NewCampaign';
import EditCampaign       from './EditCampaign';
import SelectProduct      from './SelectProduct';
import SelectCustomer     from './SelectCustomer';

const C = {
  primary:   '#1a8a3c', primaryFg: '#e8f5ed', dark: '#0f5c28',
  ink:       '#111827', sub: '#374151', muted: '#6b7280',
  hairline:  '#d1d5db', surface: '#ffffff', bg: '#ffffff',
  yellowFg:  '#fef3c7', yellow: '#f59e0b',
  redFg:     '#fee2e2', red: '#ef4444',
  blueFg:    '#dbeafe', blue: '#3b82f6',
};

type FilterKey = 'all' | 'active' | 'scheduled' | 'inactive' | 'ended';
type VisualStatus = 'active' | 'inactive' | 'scheduled' | 'ended';

type RightPanelView =
  | { type: 'insights';  campaignId: string }
  | { type: 'new' }
  | { type: 'edit';      campaignId: string }
  | { type: 'select-product'; campaignData: any }
  | { type: 'select-customer'; campaignData: any; selectedProductIds: string[] }
  | null;

const getVisualStatus = (c: Campaign): VisualStatus => {
  if (c.end_date && isPast(new Date(c.end_date))) return 'ended';
  if (c.status === 'scheduled') return 'scheduled';
  if (c.status === 'active' && isPast(new Date(c.start_date))) return 'active';
  return 'inactive';
};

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
        ...(status === 'active' ? { animation: 'mc-pulse 2s infinite' } : {}),
      }} />
      {cfg.label}
    </span>
  );
};

const moneyShort = (n: number) => n >= 1000 ? `$${(n / 1000).toFixed(1)}k` : `$${n}`;
const safePct = (n: number, d: number) => d > 0 ? `${Math.round((n / d) * 100)}%` : '0%';

const sortNewestFirst = (list: Campaign[]): Campaign[] =>
  [...list].sort((a, b) => {
    const ta = Math.max(new Date(a.updated_at ?? 0).getTime(), new Date(a.created_at ?? 0).getTime());
    const tb = Math.max(new Date(b.updated_at ?? 0).getTime(), new Date(b.created_at ?? 0).getTime());
    return tb - ta;
  });

const MyCampaigns = () => {
  const { t } = useTranslation();
  const { businessId, loading: businessLoading } = useBusiness();
  const navigate = useNavigate();

  const [campaigns, setCampaigns]   = useState<Campaign[]>([]);
  const [isLoading, setIsLoading]   = useState(true);
  const [error, setError]           = useState<string | null>(null);
  const [filter, setFilter]         = useState<FilterKey>('all');
  const [search, setSearch]         = useState('');
  const [rightPanel, setRightPanel] = useState<RightPanelView>(null);

  useEffect(() => {
    const load = async () => {
      if (!businessId) return;
      setIsLoading(true);
      try {
        await MarketingService.syncScheduledCampaigns(businessId);
        const fetched = await MarketingService.getCampaigns(businessId);
        setCampaigns(sortNewestFirst((fetched as Campaign[]) || []));
      } catch (err) {
        console.error('Error fetching campaigns:', err);
        setError(t('myCampaigns.error.loadFailed'));
      } finally {
        setIsLoading(false);
      }
    };
    if (!businessLoading) load();
  }, [businessId, businessLoading, t]);

  const handleActivateCampaign = async (campaignId: string) => {
    try {
      await MarketingService.activateCampaign(campaignId);
      setCampaigns(prev =>
        sortNewestFirst(prev.map(c => c.id === campaignId
          ? { ...c, status: 'active', start_date: new Date().toISOString() } : c))
      );
    } catch (err: any) {
      if (err?.message === 'CAMPAIGN_EXPIRED') {
        alert(t('myCampaigns.error.campaignExpired'));
      } else {
        alert(t('myCampaigns.error.activateFailed'));
      }
    }
  };

  const handleDeactivateCampaign = async (campaignId: string) => {
    try {
      await MarketingService.deactivateCampaign(campaignId);
      setCampaigns(prev =>
        sortNewestFirst(prev.map(c => c.id === campaignId ? { ...c, status: 'draft' } : c))
      );
    } catch (err) {
      alert(t('myCampaigns.error.deactivateFailed'));
    }
  };

  const handleDeleteCampaign = async (campaignId: string) => {
    if (!window.confirm(t('myCampaigns.confirm.delete'))) return;
    try {
      await supabase.from('campaign_products').delete().eq('campaign_id', campaignId);
      await supabase.from('campaign_targets').delete().eq('campaign_id', campaignId);
      await supabase.from('campaigns').delete().eq('id', campaignId);
      setCampaigns(prev => prev.filter(c => c.id !== campaignId));
      if (rightPanel && 'campaignId' in rightPanel && rightPanel.campaignId === campaignId) {
        setRightPanel(null);
      }
    } catch (err) {
      alert(t('myCampaigns.error.deleteFailed'));
    }
  };

  const filteredCampaigns = campaigns.filter(c => {
    const passesFilter = (() => {
      if (filter === 'all')       return true;
      if (filter === 'active')    return c.status === 'active' && !isPast(new Date(c.end_date));
      if (filter === 'scheduled') return c.status === 'scheduled';
      if (filter === 'inactive')  return c.status === 'draft' && !isPast(new Date(c.end_date));
      if (filter === 'ended')     return isPast(new Date(c.end_date));
      return true;
    })();
    const passesSearch = !search ||
      c.title.toLowerCase().includes(search.toLowerCase()) ||
      (c.message ?? '').toLowerCase().includes(search.toLowerCase());
    return passesFilter && passesSearch;
  });

  const counts: Record<FilterKey, number> = {
    all:       campaigns.length,
    active:    campaigns.filter(c => c.status === 'active' && !isPast(new Date(c.end_date))).length,
    scheduled: campaigns.filter(c => c.status === 'scheduled').length,
    inactive:  campaigns.filter(c => c.status === 'draft' && !isPast(new Date(c.end_date))).length,
    ended:     campaigns.filter(c => isPast(new Date(c.end_date))).length,
  };

  const handleNewCampaignDesktop = () => setRightPanel({ type: 'new' });
  const handleNewCampaignNext = (campaignData: any) =>
    setRightPanel({ type: 'select-product', campaignData });
  const handleSelectProductNext = (campaignData: any, selectedProductIds: string[]) =>
    setRightPanel({ type: 'select-customer', campaignData, selectedProductIds });
  const handleCampaignCreated = async () => {
    if (!businessId) return;
    try {
      const fetched = await MarketingService.getCampaigns(businessId);
      setCampaigns(sortNewestFirst((fetched as Campaign[]) || []));
    } catch {}
    setRightPanel(null);
  };

  if (businessLoading || isLoading) {
    return (
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: '100vh' }}>
        <Spinner />
      </div>
    );
  }
  if (error) {
    return <div style={{ textAlign: 'center', padding: '40px 20px', color: C.red, fontSize: 14 }}>{error}</div>;
  }

  // ─── Shared CSS (unchanged) ──────────────────────────────
  const sharedStyles = `
    .mc-root * { box-sizing: border-box; }
    ::-webkit-scrollbar { height: 4px; width: 4px; }
    ::-webkit-scrollbar-thumb { background: ${C.hairline}; border-radius: 4px; }
    @keyframes mc-fadeUp { from{opacity:0;transform:translateY(8px)} to{opacity:1;transform:translateY(0)} }
    @keyframes mc-pulse  { 0%,100%{opacity:1} 50%{opacity:0.4} }
    @keyframes mc-slideIn { from{opacity:0;transform:translateX(18px)} to{opacity:1;transform:translateX(0)} }
    .mc-body { animation: mc-fadeUp 0.28s ease; }
    .mc-panel-in { animation: mc-slideIn 0.22s ease; }
    .mc-ftab { background: none; border: none; cursor: pointer; padding: 7px 12px; border-radius: 22px; font-size: 12px; font-weight: 500; color: ${C.muted}; white-space: nowrap; transition: all 0.15s; display: inline-flex; align-items: center; gap: 5px; font-family: inherit; }
    .mc-ftab.on { background: ${C.ink}; color: #fff; font-weight: 700; }
    .mc-cnt { font-size: 10px; font-weight: 700; padding: 1px 5px; border-radius: 10px; background: rgba(255,255,255,0.25); }
    .mc-ftab:not(.on) .mc-cnt { background: ${C.hairline}; color: ${C.muted}; }
    .mc-search { position: relative; }
    .mc-search input { width: 100%; padding: 10px 12px 10px 36px; border: 1px solid ${C.hairline}; border-radius: 10px; font-size: 13px; color: ${C.ink}; background: ${C.surface}; outline: none; transition: border-color 0.15s; font-family: inherit; }
    .mc-search input:focus { border-color: ${C.primary}; }
    .mc-search input::placeholder { color: ${C.muted}; }
    .mc-search-icon { position: absolute; left: 10px; top: 50%; transform: translateY(-50%); pointer-events: none; }
    .mc-table { width: 100%; border-collapse: collapse; }
    .mc-table .mc-th-group th { padding: 6px 14px; font-size: 9px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.08em; border-bottom: none; white-space: nowrap; }
    .mc-table .mc-th-group .mc-th-empty { background: #fff; }
    .mc-table .mc-th-group .mc-th-perf { background: #f0fdf4; color: ${C.primary}; border-left: 2px solid #d1fae5; text-align: center; }
    .mc-table .mc-th-group .mc-th-act { background: #fafafa; }
    .mc-table .mc-th-sub th { padding: 8px 14px; text-align: left; font-size: 10px; font-weight: 700; color: ${C.muted}; text-transform: uppercase; letter-spacing: 0.06em; border-bottom: 2px solid ${C.hairline}; white-space: nowrap; background: #fafafa; }
    .mc-table .mc-th-sub .mc-th-perf-col { background: #f7fef9; border-left: 1px solid #d1fae5; }
    .mc-table .mc-th-sub .mc-th-perf-col:last-of-type { border-right: 1px solid #d1fae5; }
    .mc-table td { padding: 0 14px; height: 72px; font-size: 13px; color: ${C.sub}; border-bottom: 1px solid ${C.hairline}; vertical-align: middle; }
    .mc-table td.mc-td-perf { background: #fafffe; border-left: 1px solid #ecfdf5; }
    .mc-table td.mc-td-perf:last-of-type { border-right: 1px solid #ecfdf5; }
    .mc-row { transition: background 0.14s; cursor: default; }
    .mc-row:last-child td { border-bottom: none; }
    .mc-row:hover td { background: #f9fafb; }
    .mc-row:hover td.mc-td-perf { background: #f0fdf4; }
    .mc-row.mc-row-active td { background: #f0fdf4 !important; }
    .mc-row.mc-row-active td.mc-td-perf { background: #e8faf0 !important; }
    .mc-stat-num { font-size: 14px; font-weight: 800; color: ${C.ink}; letter-spacing: -0.02em; display: block; }
    .mc-stat-pct { font-size: 10px; font-weight: 600; color: ${C.primary}; display: block; margin-top: 1px; }
    .mc-stat-bar { width: 100%; height: 3px; background: #e5e7eb; border-radius: 3px; margin-top: 5px; overflow: hidden; }
    .mc-stat-bar-fill { height: 3px; border-radius: 3px; background: ${C.primary}; transition: width 0.4s; }
    .mc-stat-zero { font-size: 13px; font-weight: 600; color: ${C.hairline}; }
    .mc-disc { display: inline-flex; align-items: center; background: ${C.yellowFg}; color: #92400e; font-size: 10px; font-weight: 700; padding: 2px 7px; border-radius: 20px; margin-top: 4px; white-space: nowrap; }
    .mc-accent-td { padding-left: 0 !important; padding-right: 0 !important; width: 4px; }
    .mc-accent-bar { width: 4px; min-height: 72px; border-radius: 0 2px 2px 0; }
    .mc-btn-activate { padding: 7px 15px; border-radius: 8px; border: none; background: ${C.primary}; color: #fff; font-size: 12px; font-weight: 700; cursor: pointer; white-space: nowrap; font-family: inherit; transition: background 0.15s; }
    .mc-btn-activate:hover { background: ${C.dark}; }
    .mc-btn-activate:disabled { opacity: 0.5; cursor: not-allowed; }
    .mc-btn-deactivate { padding: 7px 13px; border-radius: 8px; border: 1px solid ${C.hairline}; background: none; color: ${C.muted}; font-size: 12px; font-weight: 600; cursor: pointer; white-space: nowrap; font-family: inherit; transition: all 0.15s; }
    .mc-btn-deactivate:hover { border-color: ${C.red}; color: ${C.red}; }
    .mc-btn-new { display: inline-flex; align-items: center; gap: 6px; padding: 9px 16px; border-radius: 10px; border: none; background: ${C.primary}; color: #fff; font-size: 13px; font-weight: 700; cursor: pointer; font-family: inherit; white-space: nowrap; text-decoration: none; transition: background 0.15s; }
    .mc-btn-new:hover { background: ${C.dark}; }
    .mc-link-btn { display: inline-flex; align-items: center; gap: 3px; color: ${C.primary}; font-size: 11px; font-weight: 600; text-decoration: none; font-family: inherit; background: none; border: none; cursor: pointer; }
    .mc-link-btn:hover { text-decoration: underline; }
    .mc-icon-btn { display: inline-flex; align-items: center; justify-content: center; width: 28px; height: 28px; border-radius: 6px; border: none; background: none; cursor: pointer; color: ${C.muted}; text-decoration: none; transition: all 0.12s; flex-shrink: 0; }
    .mc-icon-btn:hover { background: #f3f4f6; color: ${C.primary}; }
    .mc-icon-btn.del:hover { background: ${C.redFg}; color: ${C.red}; }
    .mc-filter-scroll { overflow-x: auto; padding-bottom: 14px; -webkit-overflow-scrolling: touch; scrollbar-width: none; }
    .mc-filter-scroll::-webkit-scrollbar { display: none; }
    .mc-mobile  { display: flex !important; }
    .mc-desktop { display: none !important; }
    @media (min-width: 640px) {
      .mc-mobile       { display: none !important; }
      .mc-desktop      { display: table !important; }
      .mc-header-inner { padding: 20px 28px 0 !important; }
      .mc-page-inner   { padding: 16px 28px 40px !important; }
      .mc-table-wrap   { border: 1px solid ${C.hairline}; border-radius: 14px; overflow: hidden; box-shadow: 0 1px 6px rgba(0,0,0,0.04); }
      .mc-ftab         { font-size: 13px; padding: 7px 14px; }
    }
  `;

  const renderRightPanel = () => {
    if (!rightPanel) return null;
    if (rightPanel.type === 'insights') {
      return <CampaignInsights embedded campaignId={rightPanel.campaignId} onClose={() => setRightPanel(null)} />;
    }
    if (rightPanel.type === 'new') {
      return <NewCampaign embedded onClose={() => setRightPanel(null)} onNext={handleNewCampaignNext} />;
    }
    if (rightPanel.type === 'edit') {
      return <EditCampaign embedded campaignId={rightPanel.campaignId} onClose={() => setRightPanel(null)} onSaved={handleCampaignCreated} />;
    }
    if (rightPanel.type === 'select-product') {
      return <SelectProduct embedded campaignData={rightPanel.campaignData} onClose={() => setRightPanel({ type: 'new' })} onNext={handleSelectProductNext} />;
    }
    if (rightPanel.type === 'select-customer') {
      return <SelectCustomer embedded campaignData={rightPanel.campaignData} selectedProductIds={rightPanel.selectedProductIds} onClose={() => setRightPanel({ type: 'select-product', campaignData: rightPanel.campaignData })} onSent={handleCampaignCreated} />;
    }
    return null;
  };

  const leftPanel = (
    <>
      <div style={{ background: C.surface, borderBottom: `1px solid ${C.hairline}`, position: 'sticky', top: 0, zIndex: 40 }}>
        <div className="mc-header-inner" style={{ padding: '16px 16px 0' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 14 }}>
            <div>
              <h1 style={{ fontSize: 22, fontWeight: 800, color: C.ink, letterSpacing: '-0.03em', margin: 0, lineHeight: 1 }}>
                {t('myCampaigns.title')}
              </h1>
              <p style={{ fontSize: 12, color: C.muted, margin: '4px 0 0' }}>
                {counts.active} {t('myCampaigns.filters.active')} · {counts.scheduled} {t('myCampaigns.filters.scheduled')} · {counts.inactive} {t('myCampaigns.filters.inactive')} · {counts.ended} {t('myCampaigns.filters.ended')}
              </p>
            </div>
            <button
              className="mc-btn-new"
              onClick={() => {
                if (window.innerWidth >= 640) {
                  handleNewCampaignDesktop();
                } else {
                  navigate('/supplier/new-campaign');
                }
              }}
            >
              <Plus size={15} strokeWidth={2.5} />
              {t('myCampaigns.newCampaign')}
            </button>
          </div>

          <div className="mc-search" style={{ marginBottom: 10 }}>
            <Search className="mc-search-icon" size={14} color={C.muted} strokeWidth={1.8} />
            <input value={search} onChange={e => setSearch(e.target.value)} placeholder={t('myCampaigns.searchPlaceholder')} />
          </div>

          <div className="mc-filter-scroll">
            <div style={{ display: 'inline-flex', gap: 3, background: '#f3f4f6', borderRadius: 28, padding: 3 }}>
              {([
                { key: 'all',       label: t('myCampaigns.filters.all') },
                { key: 'active',    label: t('myCampaigns.filters.active') },
                { key: 'scheduled', label: t('myCampaigns.filters.scheduled') },
                { key: 'inactive',  label: t('myCampaigns.filters.inactive') },
                { key: 'ended',     label: t('myCampaigns.filters.ended') },
              ] as const).map(f => (
                <button key={f.key} className={`mc-ftab${filter === f.key ? ' on' : ''}`} onClick={() => setFilter(f.key)}>
                  {f.label}
                  <span className="mc-cnt">{counts[f.key]}</span>
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>

      <div className="mc-page-inner mc-body" style={{ padding: '16px 14px 40px' }}>
        {filteredCampaigns.length === 0 && (
          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', padding: '64px 20px', gap: 10 }}>
            <Zap size={40} color={C.hairline} strokeWidth={1.2} />
            <p style={{ fontSize: 15, fontWeight: 700, color: C.sub, margin: 0 }}>
              {campaigns.length === 0 ? t('myCampaigns.empty.noCampaigns') : t('myCampaigns.empty.noMatch')}
            </p>
            {campaigns.length === 0 && (
              <button
                onClick={() => window.innerWidth >= 640 ? handleNewCampaignDesktop() : navigate('/supplier/new-campaign')}
                style={{ fontSize: 13, color: C.primary, fontWeight: 600, background: 'none', border: 'none', cursor: 'pointer', marginTop: 4 }}
              >
                {t('myCampaigns.empty.createFirst')}
              </button>
            )}
          </div>
        )}

        {filteredCampaigns.length > 0 && (
          <>
            <div className="mc-mobile" style={{ flexDirection: 'column', gap: 14 }}>
              {filteredCampaigns.map(campaign => (
                <CampaignCard
                  key={campaign.id}
                  id={campaign.id}
                  schedule={campaign.start_date}
                  promotedProducts={campaign.promotedProducts || 0}
                  title={campaign.title}
                  message={campaign.message || ''}
                  active={campaign.status === 'active' && isPast(new Date(campaign.start_date))}
                  scheduled={campaign.status === 'scheduled'}
                  recipients={campaign.recipients || 0}
                  viewed={campaign.viewed || 0}
                  viewedPercentage={campaign.viewedPercentage || 0}
                  clicked={campaign.clicked || 0}
                  clickedPercentage={campaign.clickedPercentage || 0}
                  placedOrder={campaign.placedOrder || 0}
                  placedOrderPercentage={campaign.placedOrderPercentage || 0}
                  revenue={campaign.revenue || 0}
                  image_url={campaign.image_url || ''}
                  end_date={campaign.end_date}
                  onActivate={() => handleActivateCampaign(campaign.id)}
                  onDeactivate={() => handleDeactivateCampaign(campaign.id)}
                  onDelete={() => handleDeleteCampaign(campaign.id)}
                />
              ))}
            </div>

            <div className="mc-desktop mc-table-wrap">
              <table className="mc-table">
                <thead>
                  <tr className="mc-th-group">
                    <th className="mc-th-empty" colSpan={4} />
                    <th className="mc-th-perf" colSpan={5}>
                      <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                        <Eye size={9} strokeWidth={2.5} /> {t('myCampaigns.table.performance')}
                      </span>
                    </th>
                    <th className="mc-th-act" colSpan={1} />
                  </tr>
                  <tr className="mc-th-sub">
                    <th style={{ width: 4, padding: 0 }} />
                    <th style={{ minWidth: 180 }}>{t('myCampaigns.table.campaign')}</th>
                    <th>{t('myCampaigns.table.status')}</th>
                    <th><span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}><Package size={10} strokeWidth={2} /> {t('myCampaigns.table.products')}</span></th>
                    <th className="mc-th-perf-col"><span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}><Users size={10} strokeWidth={2} /> {t('myCampaigns.table.recipients')}</span></th>
                    <th className="mc-th-perf-col"><span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}><Eye size={10} strokeWidth={2} /> {t('myCampaigns.table.viewed')}</span></th>
                    <th className="mc-th-perf-col"><span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}><MousePointer size={10} strokeWidth={2} /> {t('myCampaigns.table.clicked')}</span></th>
                    <th className="mc-th-perf-col"><span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}><ShoppingCart size={10} strokeWidth={2} /> {t('myCampaigns.table.orders')}</span></th>
                    <th className="mc-th-perf-col"><span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}><DollarSign size={10} strokeWidth={2} /> {t('myCampaigns.table.revenue')}</span></th>
                    <th style={{ width: 130 }}>{t('myCampaigns.table.actions')}</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredCampaigns.map(campaign => {
                    const vs        = getVisualStatus(campaign);
                    const isExpired = vs === 'ended';
                    const isActive  = vs === 'active';
                    const recip     = campaign.recipients || 0;
                    const accentColor = vs === 'active' ? C.primary : vs === 'scheduled' ? C.blue : vs === 'ended' ? C.red : C.hairline;
                    const viewedPct  = recip > 0 ? (campaign.viewed || 0) / recip : 0;
                    const clickedPct = recip > 0 ? (campaign.clicked || 0) / recip : 0;
                    const orderPct   = recip > 0 ? (campaign.placedOrder || 0) / recip : 0;
                    const isSelected = rightPanel && 'campaignId' in rightPanel && rightPanel.campaignId === campaign.id;

                    return (
                      <tr key={campaign.id} className={`mc-row${isSelected ? ' mc-row-active' : ''}`} style={{ opacity: isExpired ? 0.7 : 1 }}>
                        <td className="mc-accent-td">
                          <div className="mc-accent-bar" style={{ background: isSelected ? C.primary : accentColor }} />
                        </td>
                        <td>
                          <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                            <div style={{ position: 'relative', flexShrink: 0 }}>
                              <img
                                src={campaign.image_url || 'https://images.pexels.com/photos/1435904/pexels-photo-1435904.jpeg?auto=compress&cs=tinysrgb&w=200'}
                                alt={campaign.title}
                                style={{ width: 44, height: 44, borderRadius: 10, objectFit: 'cover', border: `2px solid ${C.hairline}`, display: 'block' }}
                              />
                              {isActive && (
                                <span style={{ position: 'absolute', bottom: -3, right: -3, width: 10, height: 10, borderRadius: '50%', background: C.primary, border: '2px solid #fff', animation: 'mc-pulse 2s infinite' }} />
                              )}
                            </div>
                            <div style={{ minWidth: 0 }}>
                              <div style={{ fontSize: 12, fontWeight: 700, color: isExpired ? C.muted : C.ink, letterSpacing: '-0.02em', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', maxWidth: 160, textDecoration: isExpired ? 'line-through' : 'none' }}>
                                {campaign.title}
                              </div>
                              <div style={{ fontSize: 10, color: C.muted, marginTop: 1, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', maxWidth: 160 }}>
                                {campaign.message}
                              </div>
                              <div style={{ display: 'flex', alignItems: 'center', gap: 5, marginTop: 3 }}>
                                {campaign.discount_value > 0 && (
                                  <span className="mc-disc">
                                    {campaign.discount_type === 'percentage' ? `-${campaign.discount_value}%` : `-$${campaign.discount_value}`}
                                  </span>
                                )}
                                {campaign.end_date && (
                                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: 3, fontSize: 10, color: isExpired ? C.red : C.muted, fontWeight: isExpired ? 600 : 400 }}>
                                    <Calendar size={9} color={isExpired ? C.red : C.muted} strokeWidth={2} />
                                    {isExpired ? t('myCampaigns.status.expired') : t('myCampaigns.status.ends')} {new Date(campaign.end_date).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}
                                  </span>
                                )}
                              </div>
                            </div>
                          </div>
                        </td>
                        <td>
                          <StatusBadge status={vs} />
                          {campaign.start_date && (
                            <div style={{ fontSize: 10, color: C.muted, marginTop: 5 }}>
                              {vs === 'scheduled' ? t('myCampaigns.status.starts') : t('myCampaigns.status.since')} {new Date(campaign.start_date).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}
                            </div>
                          )}
                        </td>
                        <td>
                          {(campaign.promotedProducts || 0) > 0 ? (
                            <div style={{ display: 'inline-flex', alignItems: 'center', gap: 5, background: C.primaryFg, color: C.dark, borderRadius: 8, padding: '4px 8px' }}>
                              <Package size={11} color={C.primary} strokeWidth={2} />
                              <span style={{ fontSize: 13, fontWeight: 700 }}>{campaign.promotedProducts}</span>
                            </div>
                          ) : <span className="mc-stat-zero">—</span>}
                        </td>
                        <td className="mc-td-perf">
                          {recip > 0 ? <span className="mc-stat-num">{recip.toLocaleString()}</span> : <span className="mc-stat-zero">—</span>}
                        </td>
                        <td className="mc-td-perf">
                          <span className="mc-stat-num">{(campaign.viewed || 0).toLocaleString()}</span>
                          {recip > 0 && <span className="mc-stat-pct">{safePct(campaign.viewed || 0, recip)}</span>}
                          <div className="mc-stat-bar"><div className="mc-stat-bar-fill" style={{ width: `${Math.round(viewedPct * 100)}%` }} /></div>
                        </td>
                        <td className="mc-td-perf">
                          <span className="mc-stat-num">{(campaign.clicked || 0).toLocaleString()}</span>
                          {recip > 0 && <span className="mc-stat-pct">{safePct(campaign.clicked || 0, recip)}</span>}
                          <div className="mc-stat-bar"><div className="mc-stat-bar-fill" style={{ width: `${Math.round(clickedPct * 100)}%`, background: C.blue }} /></div>
                        </td>
                        <td className="mc-td-perf">
                          <span className="mc-stat-num">{(campaign.placedOrder || 0).toLocaleString()}</span>
                          {recip > 0 && <span className="mc-stat-pct">{safePct(campaign.placedOrder || 0, recip)}</span>}
                          <div className="mc-stat-bar"><div className="mc-stat-bar-fill" style={{ width: `${Math.round(orderPct * 100)}%`, background: C.yellow }} /></div>
                        </td>
                        <td className="mc-td-perf">
                          {(campaign.revenue || 0) > 0
                            ? <span className="mc-stat-num" style={{ color: C.primary }}>{moneyShort(campaign.revenue || 0)}</span>
                            : <span className="mc-stat-zero">—</span>}
                        </td>
                        <td>
                          <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                            <div>
                              {isExpired ? (
                                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4, padding: '5px 10px', borderRadius: 8, border: `1px solid ${C.hairline}`, background: '#f9fafb', color: C.muted, fontSize: 11, fontWeight: 600, opacity: 0.7 }}>
                                  {t('myCampaigns.filters.ended')}
                                </span>
                              ) : isActive ? (
                                <button className="mc-btn-deactivate" onClick={() => handleDeactivateCampaign(campaign.id)}>
                                  {t('myCampaigns.actions.deactivate')}
                                </button>
                              ) : (
                                <button className="mc-btn-activate" onClick={() => handleActivateCampaign(campaign.id)}>
                                  {t('myCampaigns.actions.activate')}
                                </button>
                              )}
                            </div>
                            <div style={{ display: 'flex', alignItems: 'center', gap: 2 }}>
                              <button
                                className="mc-link-btn"
                                style={{ marginRight: 4 }}
                                onClick={() => setRightPanel({ type: 'insights', campaignId: campaign.id })}
                              >
                                {t('myCampaigns.actions.details')} <ChevronRight size={10} strokeWidth={2.5} />
                              </button>
                              {!isActive && (
                                <>
                                  <button
                                    className="mc-icon-btn"
                                    title={t('myCampaigns.actions.edit')}
                                    onClick={() => setRightPanel({ type: 'edit', campaignId: campaign.id })}
                                  >
                                    <Edit size={13} strokeWidth={1.8} />
                                  </button>
                                  <button className="mc-icon-btn del" title={t('myCampaigns.actions.delete')} onClick={() => handleDeleteCampaign(campaign.id)}>
                                    <Trash2 size={13} strokeWidth={1.8} />
                                  </button>
                                </>
                              )}
                            </div>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </>
        )}
      </div>
    </>
  );

  const desktopSplit = (
    <div style={{ display: 'none' }} className="mc-split">
      <style>{`
        .mc-split { display: flex !important; width: 100%; height: 100vh; overflow: hidden; }
        .mc-split-left { flex: 0 0 70%; width: 70%; height: 100%; overflow-y: auto; border-right: 1px solid ${C.hairline}; }
        .mc-split-right { flex: 0 0 30%; width: 30%; height: 100%; overflow-y: auto; background: #f9fafb; }
        .mc-split-empty { display: flex; flex-direction: column; align-items: center; justify-content: center; height: 100%; gap: 12px; color: ${C.muted}; }
        @media (max-width: 639px) { .mc-split { display: none !important; } }
      `}</style>
      <div className="mc-split-left">{leftPanel}</div>
      <div className="mc-split-right">
        {rightPanel ? (
          <div className="mc-panel-in" style={{ height: '100%' }}>{renderRightPanel()}</div>
        ) : (
          <div className="mc-split-empty">
            <div style={{ width: 56, height: 56, borderRadius: 16, background: C.primaryFg, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              <BarChart2 size={24} color={C.primary} strokeWidth={1.8} />
            </div>
            <p style={{ fontSize: 15, fontWeight: 700, color: C.sub, margin: 0 }}>{t('myCampaigns.rightPanel.selectCampaign')}</p>
            <p style={{ fontSize: 13, color: C.muted, margin: 0, textAlign: 'center', maxWidth: 220 }}>
              {t('myCampaigns.rightPanel.hint')}
            </p>
            <button className="mc-btn-new" style={{ marginTop: 8 }} onClick={handleNewCampaignDesktop}>
              <Plus size={15} strokeWidth={2.5} />
              {t('myCampaigns.newCampaign')}
            </button>
          </div>
        )}
      </div>
    </div>
  );

  const mobileView = (
    <div style={{ minHeight: '100vh', background: C.bg }} className="mc-mobile-only">
      <style>{`.mc-mobile-only { display: block; } @media (min-width: 640px) { .mc-mobile-only { display: none !important; } }`}</style>
      {leftPanel}
    </div>
  );

  return (
    <div style={{ minHeight: '100vh', background: C.bg }}>
      <style>{sharedStyles}</style>
      <div className="mc-root">
        {mobileView}
        {desktopSplit}
      </div>
    </div>
  );
};

export default MyCampaigns;