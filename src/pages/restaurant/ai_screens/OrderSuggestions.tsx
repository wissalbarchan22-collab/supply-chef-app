import { getOrderPlan } from '../../../services/ai/supplychefAi';
import { AiShell, useAiBusinessId, Kpi, Loading, ErrorBox, Empty, SimulatedBadge, useAsync, fmt, dh } from '../../../components/ai/AiShell';

export default function OrderSuggestions() {
  const { businessId } = useAiBusinessId();
  const res = useAsync(() => (businessId ? getOrderPlan(businessId) : Promise.reject(new Error('Aucun restaurant sélectionné.'))), [businessId]);

  return (
    <AiShell
      title="Commandes recommandées"
      subtitle="Quantité à commander = besoin prévu sur 7 jours + seuil de sécurité − stock actuel."
    >
      {res.status === 'loading' && <Loading />}
      {res.status === 'error' && <ErrorBox message={res.error!} onRetry={res.reload} />}
      {res.status === 'ready' && res.data && (() => {
        const p = res.data;
        if (!p.available) return <Empty>{p.reason}</Empty>;
        const ruptures = p.suggestions.filter((s) => s.ruptureDay != null).length;
        return (
          <div className="space-y-4">
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
              <Kpi label="Ingrédients à commander" value={String(p.suggestions.length)} />
              <Kpi label="Ruptures prévues" value={String(ruptures)} tone={ruptures ? 'red' : 'neutral'} />
              <Kpi label="CA prévu (7 jours)" value={dh(p.horizonRevenue)} tone="yellow" />
              <Kpi label="Coût estimé de la commande" value={dh(p.totalCost)} tone="green" />
            </div>
            {p.salesAreSimulated && (
              <p className="text-sm text-gray-500">
                <SimulatedBadge /> Recommandations calculées à partir d’un historique de ventes simulé.
              </p>
            )}

            {p.suggestions.length === 0 ? (
              <Empty>Le stock actuel couvre les besoins prévus : aucune commande nécessaire.</Empty>
            ) : (
              <div className="rounded-2xl border border-gray-200 bg-white overflow-x-auto">
                <table className="w-full text-sm">
                  <thead className="bg-gray-50 text-gray-500 text-xs uppercase">
                    <tr>
                      <th className="text-left px-4 py-3">Ingrédient</th>
                      <th className="text-right px-4 py-3">Stock</th>
                      <th className="text-right px-4 py-3">Seuil</th>
                      <th className="text-right px-4 py-3">Besoin 7 j</th>
                      <th className="text-right px-4 py-3">À commander</th>
                      <th className="text-right px-4 py-3">Coût estimé</th>
                      <th className="text-left px-4 py-3">Rupture</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y">
                    {p.suggestions.map((s) => (
                      <tr key={s.id}>
                        <td className="px-4 py-2">
                          {s.name}
                          {s.unitWarning && <span className="ml-2 text-xs text-orange-600" title="Unités recette / stock différentes">⚠ unité</span>}
                        </td>
                        <td className="px-4 py-2 text-right">{fmt(s.stock, 2)} {s.unit}</td>
                        <td className="px-4 py-2 text-right text-gray-500">{fmt(s.threshold, 2)}</td>
                        <td className="px-4 py-2 text-right">{fmt(s.need, 2)}</td>
                        <td className="px-4 py-2 text-right font-semibold">{fmt(s.toOrder, 2)} {s.unit}</td>
                        <td className="px-4 py-2 text-right">{s.estimatedCost != null ? dh(s.estimatedCost) : '—'}</td>
                        <td className="px-4 py-2">
                          {s.ruptureDay != null ? (
                            <span className="rounded-full bg-red-100 text-red-700 text-xs px-2 py-0.5">jour {s.ruptureDay}</span>
                          ) : (
                            <span className="text-gray-400 text-xs">—</span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        );
      })()}
    </AiShell>
  );
}
