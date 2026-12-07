import { Link } from 'react-router-dom';
import { getAiOverview } from '../../../services/ai/supplychefAi';
import { AiShell, useAiBusinessId, Kpi, Loading, ErrorBox, Empty, SimulatedBadge, useAsync, fmt, dh } from '../../../components/ai/AiShell';

export default function AiDashboard() {
  const { businessId } = useAiBusinessId();
  const res = useAsync(() => (businessId ? getAiOverview(businessId) : Promise.reject(new Error('Aucun restaurant sélectionné.'))), [businessId]);

  return (
    <AiShell title="SupplyChef AI" subtitle="Marges, prévisions et commandes calculées à partir de vos données.">
      {res.status === 'loading' && <Loading />}
      {res.status === 'error' && <ErrorBox message={res.error!} onRetry={res.reload} />}
      {res.status === 'ready' && res.data && (() => {
        const o = res.data;
        const ruptures = o.plan.suggestions.filter((s) => s.ruptureDay != null);
        return (
          <div className="space-y-6">
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
              <Kpi label="Plats avec coût calculé" value={`${o.dishesWithCost} / ${o.dishes}`} />
              <Kpi label="Marge moyenne food" value={o.avgMarginFood != null ? `${fmt(o.avgMarginFood)} %` : null} tone="green" />
              <Kpi label="Marge moyenne boissons" value={o.avgMarginDrinks != null ? `${fmt(o.avgMarginDrinks)} %` : null} tone="green" />
              <Kpi label="Produits sous le seuil" value={String(o.belowThreshold)} tone={o.belowThreshold ? 'red' : 'neutral'} />
              <Kpi
                label="CA prévu (7 jours)"
                value={o.plan.available ? dh(o.plan.horizonRevenue) : null}
                tone="yellow"
                hint={o.plan.forecastSource === 'reference' ? 'Prévision de référence' : o.plan.forecastSource === 'modele' ? 'Modèle de prévision' : undefined}
              />
              <Kpi label="Ruptures prévues" value={o.plan.available ? String(ruptures.length) : null} tone={ruptures.length ? 'red' : 'neutral'} />
              <Kpi label="Coût de commande estimé" value={o.plan.available ? dh(o.plan.totalCost) : null} />
            </div>
            {o.plan.salesAreSimulated && (
              <p className="text-sm text-gray-500">
                <SimulatedBadge /> Les prévisions reposent sur un historique de ventes simulé.
              </p>
            )}

            <div className="grid md:grid-cols-2 gap-4">
              <div className="rounded-2xl border border-gray-200 bg-white p-4">
                <div className="flex justify-between items-center mb-3">
                  <h2 className="font-semibold">Plats à surveiller (marge la plus faible)</h2>
                  <Link to="/restaurant/ai/margins" className="text-sm text-green-700">Voir tout</Link>
                </div>
                {o.lowestMargins.length === 0 ? (
                  <Empty>Aucun plat n’a encore de coût calculé.</Empty>
                ) : (
                  <ul className="divide-y">
                    {o.lowestMargins.map((m) => (
                      <li key={m.id} className="py-2 flex justify-between text-sm">
                        <span>{m.name}</span>
                        <span className="font-medium text-red-600">{fmt(m.marginPct)} %</span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
              <div className="rounded-2xl border border-gray-200 bg-white p-4">
                <div className="flex justify-between items-center mb-3">
                  <h2 className="font-semibold">Ruptures prévues</h2>
                  <Link to="/restaurant/ai/orders" className="text-sm text-green-700">Voir les commandes</Link>
                </div>
                {!o.plan.available ? (
                  <Empty>{o.plan.reason}</Empty>
                ) : ruptures.length === 0 ? (
                  <Empty>Aucune rupture prévue sur 7 jours.</Empty>
                ) : (
                  <ul className="divide-y">
                    {ruptures.slice(0, 5).map((s) => (
                      <li key={s.id} className="py-2 flex justify-between text-sm">
                        <span>{s.name}</span>
                        <span className="text-red-600">jour {s.ruptureDay}</span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </div>
          </div>
        );
      })()}
    </AiShell>
  );
}
