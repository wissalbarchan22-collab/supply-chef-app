import { useMemo, useState } from 'react';
import { X } from 'lucide-react';
import { getDishMargins } from '../../../services/ai/supplychefAi';
import { RecipeEditor } from '../../../components/ai/RecipeEditor';
import { AiShell, useAiBusinessId, Kpi, Loading, ErrorBox, Empty, useAsync, fmt, dh } from '../../../components/ai/AiShell';

const marginColor = (p: number | null) => (p == null ? 'text-gray-400' : p < 60 ? 'text-red-600' : p < 70 ? 'text-orange-600' : 'text-green-700');

export default function RecipesMargins() {
  const { businessId } = useAiBusinessId();
  const res = useAsync(() => (businessId ? getDishMargins(businessId) : Promise.reject(new Error('Aucun restaurant sélectionné.'))), [businessId]);
  const [search, setSearch] = useState('');
  const [type, setType] = useState<'all' | 'food' | 'boisson'>('all');
  const [onlyMissing, setOnlyMissing] = useState(false);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const selected = (res.data || []).find((d) => d.id === selectedId) || null;

  const rows = useMemo(() => {
    let r = res.data || [];
    if (type !== 'all') r = r.filter((d) => d.type === type);
    if (onlyMissing) r = r.filter((d) => d.marginPct == null);
    if (search.trim()) r = r.filter((d) => d.name.toLowerCase().includes(search.trim().toLowerCase()));
    return r;
  }, [res.data, type, onlyMissing, search]);

  const withCost = (res.data || []).filter((d) => d.marginPct != null);
  const avg = (t: string) => {
    const a = withCost.filter((d) => d.type === t);
    return a.length ? a.reduce((s, d) => s + (d.marginPct || 0), 0) / a.length : null;
  };

  return (
    <AiShell title="Recettes & marges" subtitle="Coût de chaque plat = somme (quantité × prix de l’ingrédient). Marge = prix de vente − coût.">
      {res.status === 'loading' && <Loading />}
      {res.status === 'error' && <ErrorBox message={res.error!} onRetry={res.reload} />}
      {res.status === 'ready' && (
        <div className="space-y-4">
          <div className="grid grid-cols-3 gap-4">
            <Kpi label="Plats avec coût calculé" value={`${withCost.length} / ${res.data!.length}`} />
            <Kpi label="Marge moyenne food" value={avg('food') != null ? `${fmt(avg('food'))} %` : null} tone="green" />
            <Kpi label="Marge moyenne boissons" value={avg('boisson') != null ? `${fmt(avg('boisson'))} %` : null} tone="green" />
          </div>

          <div className="flex flex-wrap gap-3 items-center">
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Rechercher un plat…"
              className="flex-1 min-w-[200px] rounded-xl border border-gray-200 px-4 py-2 text-sm"
            />
            <select value={type} onChange={(e) => setType(e.target.value as typeof type)} className="rounded-xl border border-gray-200 px-3 py-2 text-sm">
              <option value="all">Food + boissons</option>
              <option value="food">Food</option>
              <option value="boisson">Boissons</option>
            </select>
            <label className="text-sm flex items-center gap-2">
              <input type="checkbox" checked={onlyMissing} onChange={(e) => setOnlyMissing(e.target.checked)} />
              Sans coût calculé
            </label>
            <span className="text-sm text-gray-500">{rows.length} plats</span>
          </div>

          {rows.length === 0 ? (
            <Empty>Aucun plat ne correspond.</Empty>
          ) : (
            <div className="rounded-2xl border border-gray-200 bg-white overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-gray-50 text-gray-500 text-xs uppercase">
                  <tr>
                    <th className="text-left px-4 py-3">Plat</th>
                    <th className="text-left px-4 py-3">Type</th>
                    <th className="text-right px-4 py-3">Prix de vente</th>
                    <th className="text-right px-4 py-3">Coût / portion</th>
                    <th className="text-right px-4 py-3">Marge</th>
                    <th className="text-right px-4 py-3">Marge %</th>
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {rows.map((d) => (
                    <tr key={d.id} onClick={() => setSelectedId(d.id)} className="hover:bg-gray-50 cursor-pointer">
                      <td className="px-4 py-2">
                        {d.name}
                        {d.missingCosts > 0 && d.marginPct != null && (
                          <span className="ml-2 text-xs text-orange-600">({d.missingCosts} coût manquant)</span>
                        )}
                      </td>
                      <td className="px-4 py-2 text-gray-500">{d.type}</td>
                      <td className="px-4 py-2 text-right">{dh(d.sellingPrice)}</td>
                      <td className="px-4 py-2 text-right">{d.costPerPortion != null ? `${fmt(d.costPerPortion)} DH` : '—'}</td>
                      <td className="px-4 py-2 text-right">{d.margin != null ? `${fmt(d.margin)} DH` : '—'}</td>
                      <td className={`px-4 py-2 text-right font-medium ${marginColor(d.marginPct)}`}>
                        {d.marginPct != null ? `${fmt(d.marginPct)} %` : 'recette incomplète'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {selected && (
        <div className="fixed inset-0 bg-black/30 flex justify-end z-50" onClick={() => setSelectedId(null)}>
          <div className="bg-white w-full max-w-md h-full p-6 overflow-y-auto" onClick={(e) => e.stopPropagation()}>
            <div className="flex justify-between items-start">
              <div>
                <h2 className="text-lg font-semibold">{selected.name}</h2>
                <p className="text-sm text-gray-500">Prix de vente : {dh(selected.sellingPrice)}</p>
              </div>
              <button onClick={() => setSelectedId(null)} aria-label="Fermer">
                <X className="w-5 h-5" />
              </button>
            </div>
            <RecipeEditor dish={selected} businessId={businessId!} onChanged={res.refresh} />
            <div className="mt-4 text-sm flex justify-between font-medium">
              <span>Coût par portion</span>
              <span>{selected.costPerPortion != null ? `${fmt(selected.costPerPortion, 2)} DH` : '—'}</span>
            </div>
            <div className={`text-sm flex justify-between font-medium ${marginColor(selected.marginPct)}`}>
              <span>Marge</span>
              <span>{selected.marginPct != null ? `${fmt(selected.marginPct)} %` : '—'}</span>
            </div>
          </div>
        </div>
      )}
    </AiShell>
  );
}
