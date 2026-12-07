import { useEffect, useMemo, useState } from 'react';
import { Plus, Trash2, Loader2, Check } from 'lucide-react';
import {
  DishMargin,
  IngredientChoice,
  addRecipeLine,
  removeRecipeLine,
  convertQuantity,
  getIngredientChoices,
} from '../../services/ai/supplychefAi';
import { fmt } from './AiShell';

const UNITS = ['g', 'kg', 'ml', 'cl', 'l', 'piece'];

/**
 * Recette d'un plat + formulaire d'ajout d'ingrédient.
 * Chaque ajout ou suppression est enregistré immédiatement dans Supabase (table dish_ingredients),
 * puis la marge est recalculée (onChanged).
 */
export function RecipeEditor({ dish, businessId, onChanged }: { dish: DishMargin; businessId: string; onChanged: () => void }) {
  const [choices, setChoices] = useState<IngredientChoice[]>([]);
  const [search, setSearch] = useState('');
  const [itemId, setItemId] = useState('');
  const [quantity, setQuantity] = useState('');
  const [unit, setUnit] = useState('g');
  const [cost, setCost] = useState('');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);

  useEffect(() => {
    getIngredientChoices(businessId)
      .then(setChoices)
      .catch((e: Error) => setMessage({ ok: false, text: e.message }));
  }, [businessId]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return (q ? choices.filter((c) => c.name.toLowerCase().includes(q)) : choices).slice(0, 200);
  }, [choices, search]);

  const item = choices.find((c) => c.id === itemId);

  // Aperçu du coût calculé automatiquement si l'utilisateur ne saisit pas de prix
  const autoCost = useMemo(() => {
    const q = parseFloat(quantity.replace(',', '.'));
    if (!item?.value || !q) return null;
    const conv = convertQuantity(q, unit, item.unit);
    return conv.ok ? conv.value * item.value : null;
  }, [item, quantity, unit]);

  function pick(id: string) {
    setItemId(id);
    const c = choices.find((x) => x.id === id);
    if (c?.unit) setUnit(UNITS.includes(c.unit.toLowerCase()) ? c.unit.toLowerCase() : c.unit);
  }

  async function save() {
    const q = parseFloat(quantity.replace(',', '.'));
    if (!itemId) return setMessage({ ok: false, text: 'Choisissez un ingrédient.' });
    if (!q || q <= 0) return setMessage({ ok: false, text: 'Indiquez une quantité supérieure à 0.' });
    const c = cost.trim() ? parseFloat(cost.replace(',', '.')) : null;
    setBusy(true);
    setMessage(null);
    try {
      await addRecipeLine({ dishId: dish.id, inventoryItemId: itemId, quantity: q, unit, cost: c });
      setMessage({ ok: true, text: `${item?.name} ajouté et enregistré.` });
      setItemId('');
      setQuantity('');
      setCost('');
      setSearch('');
      onChanged();
    } catch (e) {
      setMessage({ ok: false, text: (e as Error).message });
    } finally {
      setBusy(false);
    }
  }

  async function remove(lineId: string, name: string) {
    if (!window.confirm(`Retirer « ${name} » de la recette ?`)) return;
    setBusy(true);
    try {
      await removeRecipeLine(lineId);
      setMessage({ ok: true, text: `${name} retiré de la recette.` });
      onChanged();
    } catch (e) {
      setMessage({ ok: false, text: (e as Error).message });
    } finally {
      setBusy(false);
    }
  }

  return (
    <div>
      <h3 className="mt-6 mb-2 font-medium">Recette ({dish.ingredientsCount} ingrédients)</h3>
      {dish.lines.length === 0 ? (
        <div className="rounded-xl border border-dashed border-gray-300 p-4 text-sm text-gray-500">
          Aucun ingrédient relié à ce plat. Ajoutez-en ci-dessous.
        </div>
      ) : (
        <table className="w-full text-sm">
          <tbody className="divide-y">
            {dish.lines.map((l) => (
              <tr key={l.id}>
                <td className="py-2">{l.ingredient}</td>
                <td className="py-2 text-right text-gray-500">
                  {fmt(l.quantity, 3)} {l.unit}
                </td>
                <td className="py-2 text-right">
                  {l.lineCost != null ? `${fmt(l.lineCost, 2)} DH` : <span className="text-orange-600">prix manquant</span>}
                </td>
                <td className="py-2 pl-2 text-right">
                  <button onClick={() => remove(l.id, l.ingredient)} disabled={busy} aria-label="Retirer" className="text-gray-400 hover:text-red-600">
                    <Trash2 className="w-4 h-4" />
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}

      <div className="mt-6 rounded-xl border border-gray-200 bg-gray-50 p-4 space-y-3">
        <div className="font-medium text-sm">Ajouter un ingrédient</div>
        <input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Rechercher dans le stock…"
          className="w-full rounded-lg border border-gray-200 px-3 py-2 text-sm"
        />
        <select value={itemId} onChange={(e) => pick(e.target.value)} className="w-full rounded-lg border border-gray-200 px-3 py-2 text-sm">
          <option value="">— Choisir un ingrédient ({filtered.length}) —</option>
          {filtered.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
              {c.value ? ` · ${fmt(c.value, 2)} DH/${c.unit ?? 'unité'}` : ' · sans prix'}
            </option>
          ))}
        </select>
        <div className="flex gap-2">
          <input
            value={quantity}
            onChange={(e) => setQuantity(e.target.value)}
            placeholder="Quantité"
            inputMode="decimal"
            className="flex-1 rounded-lg border border-gray-200 px-3 py-2 text-sm"
          />
          <select value={unit} onChange={(e) => setUnit(e.target.value)} className="rounded-lg border border-gray-200 px-3 py-2 text-sm">
            {[...new Set([...UNITS, unit])].map((u) => (
              <option key={u} value={u}>
                {u}
              </option>
            ))}
          </select>
        </div>
        <div>
          <input
            value={cost}
            onChange={(e) => setCost(e.target.value)}
            placeholder="Prix de cette quantité en DH (optionnel)"
            inputMode="decimal"
            className="w-full rounded-lg border border-gray-200 px-3 py-2 text-sm"
          />
          <p className="mt-1 text-xs text-gray-500">
            {cost.trim()
              ? 'Le prix saisi sera utilisé pour le calcul de la marge.'
              : autoCost != null
                ? `Laissé vide : coût calculé automatiquement depuis le prix du stock ≈ ${fmt(autoCost, 2)} DH.`
                : 'Laissé vide : le coût sera calculé depuis le prix du stock, s’il existe.'}
          </p>
        </div>
        <button
          onClick={save}
          disabled={busy}
          className="w-full flex items-center justify-center gap-2 rounded-lg bg-green-600 text-white py-2 text-sm font-medium hover:bg-green-700 disabled:opacity-60"
        >
          {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : <Plus className="w-4 h-4" />}
          Ajouter à la recette
        </button>
        {message && (
          <div className={`text-sm flex items-center gap-1 ${message.ok ? 'text-green-700' : 'text-red-600'}`}>
            {message.ok && <Check className="w-4 h-4" />}
            {message.text}
          </div>
        )}
      </div>
    </div>
  );
}
