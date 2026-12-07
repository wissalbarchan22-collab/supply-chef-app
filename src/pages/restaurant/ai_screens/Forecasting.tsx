import { ResponsiveContainer, ComposedChart, Line, XAxis, YAxis, Tooltip, CartesianGrid, Legend, ReferenceArea } from 'recharts';
import { getForecast } from '../../../services/ai/supplychefAi';
import { AiShell, useAiBusinessId, Kpi, Loading, ErrorBox, Empty, SimulatedBadge, useAsync, fmt, dh } from '../../../components/ai/AiShell';

const shift = (iso: string, n: number) => {
  const d = new Date(iso + 'T00:00:00Z');
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
};
const nextDay = (iso: string) => shift(iso, 1);
const prevDay = (iso: string) => shift(iso, -1);

const day = (iso: string) => new Date(iso + 'T00:00:00').toLocaleDateString('fr-FR', { weekday: 'short', day: 'numeric', month: 'short' });

export default function Forecasting() {
  const { businessId } = useAiBusinessId();
  const res = useAsync(() => (businessId ? getForecast(businessId) : Promise.reject(new Error('Aucun restaurant sélectionné.'))), [businessId]);

  return (
    <AiShell title="Prévisions" subtitle="Historique du chiffre d’affaires et prévision des 7 prochains jours.">
      {res.status === 'loading' && <Loading />}
      {res.status === 'error' && <ErrorBox message={res.error!} onRetry={res.reload} />}
      {res.status === 'ready' && res.data && (() => {
        const f = res.data;
        if (!f.hasSales) return <Empty>Aucune vente enregistrée pour ce restaurant : la prévision n’est pas possible.</Empty>;
        // Axe du temps continu : chaque jour apparaît, même sans vente enregistrée.
        // Les jours sans données restent vides (on n'invente aucune valeur) et sont signalés en gris.
        const recent = f.history.slice(-28);
        const real = new Map(recent.map((p) => [p.date, Math.round(p.total)]));
        const pred = new Map(f.forecast.map((p) => [p.date, Math.round(p.total)]));
        const lastReal = recent.length ? recent[recent.length - 1].date : null;
        const firstPred = f.forecast.length ? f.forecast[0].date : null;
        const chart: { date: string; reel: number | null; prevu: number | null }[] = [];
        if (recent.length) {
          const end = f.forecast.length ? f.forecast[f.forecast.length - 1].date : lastReal!;
          for (let d = recent[0].date; d <= end; d = nextDay(d)) {
            chart.push({ date: d, reel: real.get(d) ?? null, prevu: pred.get(d) ?? null });
          }
        }
        const gapStart = lastReal ? nextDay(lastReal) : null;
        const gapEnd = firstPred ? prevDay(firstPred) : null;
        const hasGap = gapStart != null && gapEnd != null && gapStart <= gapEnd;
        const total = f.forecast.reduce((s, p) => s + p.total, 0);
        const best = [...f.forecast].sort((a, b) => b.total - a.total)[0];
        return (
          <div className="space-y-4">
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
              <Kpi label="Jours d’historique" value={String(f.history.length)} />
              <Kpi label="CA prévu demain" value={f.forecast[0] ? dh(f.forecast[0].total) : null} tone="yellow" />
              <Kpi label="CA prévu 7 jours" value={f.forecast.length ? dh(total) : null} tone="yellow" />
              <Kpi label="Jour le plus chargé" value={best ? day(best.date) : null} />
            </div>
            <p className="text-sm text-gray-500 flex flex-wrap gap-2 items-center">
              {f.salesAreSimulated && <SimulatedBadge />}
              {f.forecastSource === 'modele' && 'Prévision issue du modèle (table forecast_cache, calculée en Python).'}
              {f.forecastSource === 'reference' && `Prévision de référence à partir de demain : moyenne des 4 derniers mêmes jours de la semaine (historique jusqu’au ${f.history[f.history.length - 1].date}).`}
            </p>

            {hasGap && (
              <div className="rounded-2xl border border-gray-200 bg-white p-4 text-sm text-gray-600">
                Aucune vente n’est enregistrée du {day(gapStart!)} au {day(gapEnd!)} : ces jours apparaissent vides dans le graphique.
                Dès que les ventes quotidiennes seront saisies dans SupplyChef, ils se rempliront automatiquement.
              </div>
            )}

            <div className="rounded-2xl border border-gray-200 bg-white p-4">
              <h2 className="font-semibold mb-3">Chiffre d’affaires journalier (DH)</h2>
              <div className="h-72">
                <ResponsiveContainer width="100%" height="100%">
                  <ComposedChart data={chart}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#eee" />
                    <XAxis dataKey="date" tickFormatter={(d: string) => d.slice(8, 10) + "/" + d.slice(5, 7)} fontSize={11} minTickGap={20} />
                    <YAxis fontSize={11} />
                    <Tooltip labelFormatter={(d) => day(String(d))} formatter={(v) => `${fmt(Number(v), 0)} DH`} />
                    <Legend />
                    {hasGap && (
                      <ReferenceArea
                        x1={gapStart!}
                        x2={gapEnd!}
                        fill="#9ca3af"
                        fillOpacity={0.12}
                        label={{ value: 'Aucune vente enregistrée', position: 'insideTop', fontSize: 11, fill: '#6b7280' }}
                      />
                    )}
                    <Line type="monotone" dataKey="reel" name="Réel" stroke="#16a34a" dot={false} strokeWidth={2} />
                    <Line type="monotone" dataKey="prevu" name="Prévu" stroke="#f59e0b" strokeDasharray="5 4" strokeWidth={2} />
                  </ComposedChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="grid md:grid-cols-2 gap-4">
              <div className="rounded-2xl border border-gray-200 bg-white p-4">
                <h2 className="font-semibold mb-3">Prévision jour par jour</h2>
                <ul className="divide-y text-sm">
                  {f.forecast.map((p) => (
                    <li key={p.date} className="py-2 flex justify-between">
                      <span className="capitalize">{day(p.date)}</span>
                      <span className="font-medium">{dh(p.total)}</span>
                    </li>
                  ))}
                </ul>
              </div>
              <div className="rounded-2xl border border-gray-200 bg-white p-4">
                <h2 className="font-semibold mb-3">Plats les plus vendus</h2>
                <ul className="divide-y text-sm">
                  {f.topDishes.map((d) => (
                    <li key={d.name} className="py-2 flex justify-between">
                      <span>{d.name}</span>
                      <span className="text-gray-500">{fmt(d.qty, 0)} portions</span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          </div>
        );
      })()}
    </AiShell>
  );
}
