import { useCallback, useEffect, useState } from 'react';
import { RefreshCw, Loader2 } from 'lucide-react';
import { generateDailyBrief } from '../../../services/ai/supplychefAi';
import { AiShell, useAiBusinessId, ErrorBox, SimulatedBadge } from '../../../components/ai/AiShell';

type BriefResult = Awaited<ReturnType<typeof generateDailyBrief>>;

/** Un brief par restaurant et par jour : on le garde pour ne pas rappeler Claude à chaque visite. */
const cacheKey = (businessId: string) => `supplychef-ai-brief:${businessId}:${new Date().toISOString().slice(0, 10)}`;

export default function AiBrief() {
  const { businessId } = useAiBusinessId();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<BriefResult | null>(null);
  const [showData, setShowData] = useState(false);

  const run = useCallback(
    async (force: boolean) => {
      if (!businessId) return setError('Aucun restaurant sélectionné.');
      if (!force) {
        try {
          const cached = localStorage.getItem(cacheKey(businessId));
          if (cached) return setResult(JSON.parse(cached) as BriefResult);
        } catch {
          /* stockage indisponible : on génère */
        }
      }
      setLoading(true);
      setError(null);
      try {
        const r = await generateDailyBrief(businessId);
        setResult(r);
        try {
          localStorage.setItem(cacheKey(businessId), JSON.stringify(r));
        } catch {
          /* ignore */
        }
      } catch (e) {
        setError((e as Error).message);
      } finally {
        setLoading(false);
      }
    },
    [businessId]
  );

  // Génération automatique à l'ouverture de la page (une fois par jour)
  useEffect(() => {
    run(false);
  }, [run]);

  return (
    <AiShell
      title="Brief quotidien"
      subtitle="Généré automatiquement chaque jour. Les chiffres sont calculés par l’application ; Claude les reformule sans en inventer."
    >
      <button
        onClick={() => run(true)}
        disabled={loading}
        className="flex items-center gap-2 rounded-xl border border-green-600 text-green-700 px-4 py-2 text-sm font-medium hover:bg-green-50 disabled:opacity-60"
      >
        {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <RefreshCw className="w-4 h-4" />}
        {loading ? 'Génération du brief…' : 'Régénérer'}
      </button>

      <div className="mt-6 space-y-4">
        {error && <ErrorBox message={error} />}
        {loading && !result && <div className="text-gray-500">Claude rédige le brief du jour…</div>}
        {result && (
          <div className="rounded-2xl border border-gray-200 bg-white p-6">
            <div className="flex justify-between items-center mb-3">
              <h2 className="font-semibold">Brief du {new Date(result.generatedAt).toLocaleDateString('fr-FR')}</h2>
              {result.data.ventes_simulees && <SimulatedBadge />}
            </div>
            <p className="whitespace-pre-line leading-relaxed text-gray-800">{result.brief}</p>
            <button onClick={() => setShowData((v) => !v)} className="mt-4 text-sm text-green-700 underline">
              {showData ? 'Masquer' : 'Voir'} les données envoyées à Claude
            </button>
            {showData && <pre className="mt-2 bg-gray-50 rounded-xl p-3 text-xs overflow-x-auto">{JSON.stringify(result.data, null, 2)}</pre>}
          </div>
        )}
      </div>
    </AiShell>
  );
}
