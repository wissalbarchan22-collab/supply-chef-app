import React from 'react';
import { NavLink } from 'react-router-dom';
import { LayoutDashboard, ChefHat, TrendingUp, ShoppingCart, Sparkles, Loader2, AlertTriangle } from 'lucide-react';
import { useBusiness } from '../../lib/context/BusinessContext';

/**
 * Restaurant utilisé par le module IA.
 * Par défaut : le restaurant actif de l'utilisateur.
 * Mode démonstration : si VITE_AI_BUSINESS_ID est défini dans .env, on utilise ce restaurant
 * (ex. « Test Import Datasets ») pour présenter le module avec des données complètes.
 */
export function useAiBusinessId(): { businessId: string | null; demo: boolean } {
  const { businessId } = useBusiness();
  const forced = (import.meta.env.VITE_AI_BUSINESS_ID as string | undefined)?.trim();
  return forced ? { businessId: forced, demo: true } : { businessId: businessId ?? null, demo: false };
}

const TABS = [
  { to: '/restaurant/ai', label: 'Vue d’ensemble', icon: LayoutDashboard, end: true },
  { to: '/restaurant/ai/margins', label: 'Recettes & marges', icon: ChefHat },
  { to: '/restaurant/ai/forecast', label: 'Prévisions', icon: TrendingUp },
  { to: '/restaurant/ai/orders', label: 'Commandes', icon: ShoppingCart },
  { to: '/restaurant/ai/brief', label: 'Brief IA', icon: Sparkles },
];

/** Cadre commun des 5 écrans SupplyChef AI : titre + onglets. */
export const AiShell: React.FC<{ title: string; subtitle?: string; children: React.ReactNode }> = ({ title, subtitle, children }) => {
  const { demo } = useAiBusinessId();
  return (
  <div className="min-h-screen bg-gray-50">
    {demo && (
      <div className="bg-orange-50 border-b border-orange-200 text-orange-800 text-sm px-6 py-2">
        Mode démonstration : le module affiche les données du restaurant de test défini dans la configuration.
      </div>
    )}
    <div className="bg-white border-b border-gray-200 px-6 pt-6">
      <h1 className="text-2xl font-semibold text-gray-900">{title}</h1>
      {subtitle && <p className="text-sm text-gray-500 mt-1">{subtitle}</p>}
      <nav className="flex gap-1 mt-4 overflow-x-auto">
        {TABS.map(({ to, label, icon: Icon, end }) => (
          <NavLink
            key={to}
            to={to}
            end={end}
            className={({ isActive }: { isActive: boolean }) =>
              `flex items-center gap-2 px-4 py-2 text-sm font-medium whitespace-nowrap border-b-2 ${
                isActive ? 'border-green-600 text-green-700' : 'border-transparent text-gray-500 hover:text-gray-800'
              }`
            }
          >
            <Icon className="w-4 h-4" />
            {label}
          </NavLink>
        ))}
      </nav>
    </div>
    <div className="p-6 max-w-6xl">{children}</div>
  </div>
  );
};

type Tone = 'neutral' | 'green' | 'yellow' | 'red';
const TONES: Record<Tone, string> = {
  neutral: 'bg-white border-gray-200',
  green: 'bg-green-50 border-green-100',
  yellow: 'bg-yellow-50 border-yellow-100',
  red: 'bg-red-50 border-red-100',
};

export const Kpi: React.FC<{ label: string; value: string | null; tone?: Tone; hint?: string }> = ({ label, value, tone = 'neutral', hint }) => (
  <div className={`rounded-2xl border p-4 ${TONES[tone]}`}>
    <div className="text-xs uppercase tracking-wide text-gray-500">{label}</div>
    <div className={`mt-1 text-2xl font-semibold ${value == null ? 'text-gray-400 text-base' : 'text-gray-900'}`}>
      {value ?? 'Donnée indisponible'}
    </div>
    {hint && <div className="mt-1 text-xs text-gray-500">{hint}</div>}
  </div>
);

export const SimulatedBadge: React.FC = () => (
  <span className="inline-block rounded-full bg-orange-100 text-orange-700 text-xs px-2 py-0.5">données simulées</span>
);

export const Loading: React.FC<{ label?: string }> = ({ label = 'Calcul en cours…' }) => (
  <div className="flex items-center gap-2 text-gray-500 py-10">
    <Loader2 className="w-5 h-5 animate-spin" /> {label}
  </div>
);

export const ErrorBox: React.FC<{ message: string; onRetry?: () => void }> = ({ message, onRetry }) => (
  <div className="rounded-2xl border border-red-200 bg-red-50 p-4 text-red-700 flex items-start gap-3">
    <AlertTriangle className="w-5 h-5 mt-0.5" />
    <div>
      <div className="font-medium">Impossible de charger les données</div>
      <div className="text-sm">{message}</div>
      {onRetry && (
        <button onClick={onRetry} className="mt-2 text-sm underline">
          Réessayer
        </button>
      )}
    </div>
  </div>
);

export const Empty: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <div className="rounded-2xl border border-dashed border-gray-300 bg-white p-6 text-gray-500">{children}</div>
);

export const fmt = (n: number | null | undefined, digits = 1) =>
  n == null ? '—' : n.toLocaleString('fr-FR', { maximumFractionDigits: digits });
export const dh = (n: number | null | undefined) => (n == null ? '—' : `${fmt(n, 0)} DH`);

/** Petit hook de chargement réutilisé par les 5 écrans. refresh() recharge sans effacer l'écran. */
export function useAsync<T>(fn: () => Promise<T>, deps: unknown[]) {
  const [state, setState] = React.useState<{ status: 'loading' | 'ready' | 'error'; data?: T; error?: string }>({ status: 'loading' });
  const load = React.useCallback(
    (silent: boolean) => {
      if (!silent) setState({ status: 'loading' });
      return fn()
        .then((data) => setState({ status: 'ready', data }))
        .catch((e: Error) => setState({ status: 'error', error: e.message }));
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    deps
  );
  React.useEffect(() => {
    load(false);
  }, [load]);
  return { ...state, reload: () => load(false), refresh: () => load(true) };
}
