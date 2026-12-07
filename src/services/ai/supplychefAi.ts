/**
 * SupplyChef AI — couche de données du module IA (marges, prévisions, commandes, brief).
 *
 * Règles du module :
 *  - tout est filtré par le restaurant actif (businessId venant de useBusiness()) ;
 *  - les données externes (inventory_items.is_external = true) ne sont jamais traitées comme du stock réel ;
 *  - aucune valeur n'est inventée : si une donnée manque, on renvoie null et l'écran l'indique ;
 *  - les ventes marquées "SIMULATION" dans dish_sales sont signalées comme simulées.
 */
import { supabase } from '../../lib/supabase';
import { InventoryService } from '../../lib/services/inventory';

/* ------------------------------------------------------------------ */
/* Outils                                                              */
/* ------------------------------------------------------------------ */

const PAGE_SIZE = 1000;

/** Supabase renvoie au maximum 1000 lignes par appel : on pagine pour tout récupérer. */
async function fetchAll<T>(
  table: string,
  columns: string,
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  filter?: (q: any) => any
): Promise<T[]> {
  let rows: T[] = [];
  for (let start = 0; ; start += PAGE_SIZE) {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    let q: any = supabase.from(table).select(columns).range(start, start + PAGE_SIZE - 1);
    if (filter) q = filter(q);
    const { data, error } = await q;
    if (error) throw new Error(`${table} : ${error.message}`);
    if (!data || data.length === 0) break;
    rows = rows.concat(data as T[]);
    if (data.length < PAGE_SIZE) break;
  }
  return rows;
}

/** Découpe une liste d'identifiants pour les filtres .in() (URL trop longue sinon). */
function chunk<T>(arr: T[], size = 150): T[][] {
  const out: T[][] = [];
  for (let i = 0; i < arr.length; i += size) out.push(arr.slice(i, i + size));
  return out;
}

const UNIT_FACTORS: Record<string, { base: string; factor: number }> = {
  kg: { base: 'kg', factor: 1 },
  g: { base: 'kg', factor: 0.001 },
  mg: { base: 'kg', factor: 0.000001 },
  l: { base: 'l', factor: 1 },
  cl: { base: 'l', factor: 0.01 },
  ml: { base: 'l', factor: 0.001 },
};

/**
 * Convertit une quantité d'une unité vers une autre (g → kg, ml → L, ...).
 * Si les unités ne sont pas compatibles (ex. "pièce" vs "kg"), renvoie la quantité telle quelle
 * et ok = false, pour que l'écran puisse le signaler.
 */
export function convertQuantity(qty: number, from?: string | null, to?: string | null) {
  const f = UNIT_FACTORS[(from || '').trim().toLowerCase()];
  const t = UNIT_FACTORS[(to || '').trim().toLowerCase()];
  if (!from || !to || (from || '').toLowerCase() === (to || '').toLowerCase()) return { value: qty, ok: true };
  if (f && t && f.base === t.base) return { value: (qty * f.factor) / t.factor, ok: true };
  return { value: qty, ok: false };
}

export const DRINK_CATEGORIES = ['Boissons', 'Vins', 'Bieres', 'Botteilles VIP', 'Verres', 'Cocktails', 'Mocktails'];
const isDrink = (category?: string | null) => DRINK_CATEGORIES.includes(category || '');

/* ------------------------------------------------------------------ */
/* Types                                                               */
/* ------------------------------------------------------------------ */

interface DishRow {
  id: string;
  name: string;
  category: string | null;
  selling_price: number | null;
  recipe_yield: number | null;
  status: string | null;
}
interface RecipeLineRow {
  id: string;
  dish_id: string;
  inventory_item_id: string;
  quantity: number | null;
  unit: string | null;
  cost_at_time: number | null;
}
interface InventoryRow {
  id: string;
  name: string;
  quantity: number | null;
  unit: string | null;
  threshold: number | null;
  value: number | null;
  is_external: boolean | null;
}
interface SaleRow {
  dish_id: string;
  quantity_sold: number;
  total_revenue: number;
  sale_date: string;
  notes: string | null;
}

export interface RecipeLine {
  id: string;
  ingredient: string;
  quantity: number | null;
  unit: string | null;
  lineCost: number | null;
  costSource: 'recette' | 'prix du stock' | 'manquant';
}

export interface DishMargin {
  id: string;
  name: string;
  category: string | null;
  type: 'food' | 'boisson';
  sellingPrice: number;
  costPerPortion: number | null;
  margin: number | null;
  marginPct: number | null;
  ingredientsCount: number;
  missingCosts: number;
  lines: RecipeLine[];
}

/* ------------------------------------------------------------------ */
/* Chargement commun                                                    */
/* ------------------------------------------------------------------ */

async function loadDishes(businessId: string) {
  return fetchAll<DishRow>('dishes', 'id,name,category,selling_price,recipe_yield,status', (q) =>
    q.eq('business_id', businessId)
  );
}

async function loadRecipeLines(dishIds: string[]) {
  let lines: RecipeLineRow[] = [];
  for (const ids of chunk(dishIds)) {
    const part = await fetchAll<RecipeLineRow>(
      'dish_ingredients',
      'id,dish_id,inventory_item_id,quantity,unit,cost_at_time',
      (q) => q.in('dish_id', ids)
    );
    lines = lines.concat(part);
  }
  return lines;
}

async function loadInventory(businessId: string) {
  return fetchAll<InventoryRow>('inventory_items', 'id,name,quantity,unit,threshold,value,is_external', (q) =>
    q.eq('business_id', businessId)
  );
}

async function loadSales(businessId: string) {
  return fetchAll<SaleRow>('dish_sales', 'dish_id,quantity_sold,total_revenue,sale_date,notes', (q) =>
    q.eq('business_id', businessId).order('sale_date', { ascending: true })
  );
}

/* ------------------------------------------------------------------ */
/* 1. Recettes et marges                                                */
/* ------------------------------------------------------------------ */

/**
 * Coût d'une ligne de recette :
 *  - cost_at_time si renseigné (coût de la ligne enregistré dans la recette) ;
 *  - sinon quantité (convertie dans l'unité du stock) × prix unitaire du stock (inventory_items.value).
 * Coût par portion = somme des lignes / rendement de la recette. Marge = prix de vente − coût.
 */
export async function getDishMargins(businessId: string): Promise<DishMargin[]> {
  const dishes = (await loadDishes(businessId)).filter((d) => (d.status ?? 'active') === 'active');
  const lines = await loadRecipeLines(dishes.map((d) => d.id));
  const inventory = await loadInventory(businessId);
  const inv = new Map(inventory.map((i) => [i.id, i]));

  const byDish = new Map<string, RecipeLineRow[]>();
  lines.forEach((l) => byDish.set(l.dish_id, [...(byDish.get(l.dish_id) || []), l]));

  return dishes
    .map((d) => {
      const recipe = byDish.get(d.id) || [];
      let missing = 0;
      const detail: RecipeLine[] = recipe.map((l) => {
        const item = inv.get(l.inventory_item_id);
        let lineCost: number | null = null;
        let costSource: RecipeLine['costSource'] = 'manquant';
        if (l.cost_at_time != null && l.cost_at_time > 0) {
          lineCost = Number(l.cost_at_time);
          costSource = 'recette';
        } else if (item?.value && l.quantity != null) {
          const conv = convertQuantity(Number(l.quantity), l.unit, item.unit);
          if (conv.ok) {
            lineCost = conv.value * Number(item.value);
            costSource = 'prix du stock';
          }
        }
        if (lineCost == null) missing += 1;
        return {
          id: l.id,
          ingredient: item?.name || 'Ingrédient introuvable',
          quantity: l.quantity,
          unit: l.unit,
          lineCost,
          costSource,
        };
      });

      const price = Number(d.selling_price || 0);
      const known = detail.filter((x) => x.lineCost != null);
      const totalCost = known.length ? known.reduce((s, x) => s + (x.lineCost || 0), 0) : null;
      const yieldN = d.recipe_yield && d.recipe_yield > 1 ? d.recipe_yield : 1;
      const costPerPortion = totalCost != null ? totalCost / yieldN : null;
      const margin = costPerPortion != null && price > 0 ? price - costPerPortion : null;
      const marginPct = margin != null && price > 0 ? (margin / price) * 100 : null;

      return {
        id: d.id,
        name: d.name,
        category: d.category,
        type: isDrink(d.category) ? 'boisson' : 'food',
        sellingPrice: price,
        costPerPortion,
        margin,
        marginPct,
        ingredientsCount: recipe.length,
        missingCosts: missing,
        lines: detail,
      } as DishMargin;
    })
    .sort((a, b) => (a.marginPct ?? 999) - (b.marginPct ?? 999));
}

/* ------------------------------------------------------------------ */
/* 2. Ventes et prévisions                                               */
/* ------------------------------------------------------------------ */

export interface DailyPoint {
  date: string;
  total: number;
}

export interface ForecastResult {
  hasSales: boolean;
  salesAreSimulated: boolean;
  history: DailyPoint[];
  forecast: DailyPoint[];
  /** 'modele' = résultats du modèle ML (table forecast_cache) ; 'reference' = moyenne par jour de semaine */
  forecastSource: 'modele' | 'reference' | null;
  topDishes: { name: string; qty: number }[];
  dishShare: Record<string, number>;
}

const addDays = (iso: string, n: number) => {
  const d = new Date(iso + 'T00:00:00');
  d.setDate(d.getDate() + n);
  return d.toISOString().slice(0, 10);
};

export async function getForecast(businessId: string, horizon = 7): Promise<ForecastResult> {
  const sales = await loadSales(businessId);
  if (sales.length === 0) {
    return { hasSales: false, salesAreSimulated: false, history: [], forecast: [], forecastSource: null, topDishes: [], dishShare: {} };
  }
  const salesAreSimulated = sales.every((s) => (s.notes || '').includes('SIMULATION'));

  const byDay = new Map<string, number>();
  sales.forEach((s) => byDay.set(s.sale_date, (byDay.get(s.sale_date) || 0) + Number(s.total_revenue || 0)));
  const history = [...byDay.entries()].map(([date, total]) => ({ date, total })).sort((a, b) => a.date.localeCompare(b.date));

  // Part de chaque plat dans le chiffre d'affaires historique
  const totalCA = sales.reduce((s, r) => s + Number(r.total_revenue || 0), 0);
  const dishShare: Record<string, number> = {};
  const qtyByDish: Record<string, number> = {};
  sales.forEach((s) => {
    dishShare[s.dish_id] = (dishShare[s.dish_id] || 0) + Number(s.total_revenue || 0) / (totalCA || 1);
    qtyByDish[s.dish_id] = (qtyByDish[s.dish_id] || 0) + Number(s.quantity_sold || 0);
  });

  // 1) Résultats du modèle ML s'ils existent pour ce restaurant
  const { data: cached, error } = await supabase
    .from('forecast_cache')
    .select('sale_date,total_revenue')
    .eq('business_id', businessId)
    .order('sale_date', { ascending: true })
    .limit(horizon);

  let forecast: DailyPoint[] = [];
  let forecastSource: ForecastResult['forecastSource'] = null;
  if (!error && cached && cached.length > 0) {
    forecast = cached.map((r: { sale_date: string; total_revenue: number }) => ({ date: r.sale_date, total: Number(r.total_revenue) }));
    forecastSource = 'modele';
  } else {
    // 2) Sinon, prévision de référence : pour chaque jour à venir (à partir de demain),
    //    moyenne des 4 derniers mêmes jours de la semaine présents dans l'historique.
    const weekday = (iso: string) => new Date(iso + 'T00:00:00').getDay();
    const today = new Date().toISOString().slice(0, 10);
    for (let i = 1; i <= horizon; i++) {
      const date = addDays(today, i);
      const same = history
        .filter((p) => weekday(p.date) === weekday(date))
        .slice(-4)
        .map((p) => p.total);
      if (same.length) forecast.push({ date, total: same.reduce((a, b) => a + b, 0) / same.length });
    }
    forecastSource = forecast.length ? 'reference' : null;
  }

  // Plats les plus vendus
  const ids = Object.keys(qtyByDish);
  let names: Record<string, string> = {};
  for (const part of chunk(ids)) {
    const rows = await fetchAll<{ id: string; name: string }>('dishes', 'id,name', (q) => q.in('id', part));
    names = { ...names, ...Object.fromEntries(rows.map((r) => [r.id, r.name])) };
  }
  const topDishes = Object.entries(qtyByDish)
    .map(([id, qty]) => ({ name: names[id] || id, qty }))
    .sort((a, b) => b.qty - a.qty)
    .slice(0, 8);

  return { hasSales: true, salesAreSimulated, history, forecast, forecastSource, topDishes, dishShare };
}

/* ------------------------------------------------------------------ */
/* 3. Moteur de commande                                                 */
/* ------------------------------------------------------------------ */

export interface OrderSuggestion {
  id: string;
  name: string;
  unit: string | null;
  stock: number;
  threshold: number;
  need: number;
  toOrder: number;
  estimatedCost: number | null;
  ruptureDay: number | null;
  unitWarning: boolean;
}

export interface OrderPlan {
  available: boolean;
  reason?: string;
  forecastSource: ForecastResult['forecastSource'];
  salesAreSimulated: boolean;
  horizonRevenue: number;
  suggestions: OrderSuggestion[];
  totalCost: number;
}

/**
 * Règle (explicable) pour chaque ingrédient :
 *   besoin   = Σ (ventes prévues du plat × quantité de l'ingrédient dans la recette), converti dans l'unité du stock
 *   commande = max(0, besoin + seuil − stock actuel)      (le seuil sert de stock de sécurité)
 * Les ventes prévues d'un plat = CA prévu × part historique du plat ÷ prix de vente.
 */
export async function getOrderPlan(businessId: string, horizon = 7): Promise<OrderPlan> {
  const fc = await getForecast(businessId, horizon);
  const base = { forecastSource: fc.forecastSource, salesAreSimulated: fc.salesAreSimulated, horizonRevenue: 0, suggestions: [], totalCost: 0 };
  if (!fc.hasSales) return { ...base, available: false, reason: 'Aucune vente enregistrée pour ce restaurant.' };
  if (fc.forecast.length === 0) return { ...base, available: false, reason: 'Pas assez d’historique pour prévoir la demande.' };

  const dishes = await loadDishes(businessId);
  const price = new Map(dishes.map((d) => [d.id, Number(d.selling_price || 0)]));
  const lines = await loadRecipeLines(dishes.map((d) => d.id));
  const inventory = (await loadInventory(businessId)).filter((i) => !i.is_external);
  const inv = new Map(inventory.map((i) => [i.id, i]));

  // Consommation journalière prévue par ingrédient
  const dailyNeed: Record<string, number[]> = {};
  const warning = new Set<string>();
  fc.forecast.forEach((day, idx) => {
    Object.entries(fc.dishShare).forEach(([dishId, share]) => {
      const p = price.get(dishId);
      if (!p) return;
      const dishesSold = (share * day.total) / p;
      lines
        .filter((l) => l.dish_id === dishId && l.quantity != null)
        .forEach((l) => {
          const item = inv.get(l.inventory_item_id);
          if (!item) return;
          const conv = convertQuantity(dishesSold * Number(l.quantity), l.unit, item.unit);
          if (!conv.ok) warning.add(item.id);
          dailyNeed[item.id] = dailyNeed[item.id] || new Array(fc.forecast.length).fill(0);
          dailyNeed[item.id][idx] += conv.value;
        });
    });
  });

  const suggestions: OrderSuggestion[] = Object.entries(dailyNeed)
    .map(([id, days]) => {
      const item = inv.get(id)!;
      const stock = Number(item.quantity || 0);
      const threshold = Number(item.threshold || 0);
      const need = days.reduce((a, b) => a + b, 0);
      let remaining = stock;
      let ruptureDay: number | null = null;
      days.forEach((d, i) => {
        remaining -= d;
        if (ruptureDay == null && remaining < threshold) ruptureDay = i + 1;
      });
      const toOrder = Math.max(0, need + threshold - stock);
      return {
        id,
        name: item.name,
        unit: item.unit,
        stock,
        threshold,
        need,
        toOrder,
        estimatedCost: item.value ? toOrder * Number(item.value) : null,
        ruptureDay,
        unitWarning: warning.has(id),
      };
    })
    .filter((s) => s.toOrder > 0.01)
    .sort((a, b) => (a.ruptureDay ?? 99) - (b.ruptureDay ?? 99) || b.toOrder - a.toOrder);

  return {
    ...base,
    available: true,
    horizonRevenue: fc.forecast.reduce((s, d) => s + d.total, 0),
    suggestions,
    totalCost: suggestions.reduce((s, x) => s + (x.estimatedCost || 0), 0),
  };
}

/* ------------------------------------------------------------------ */
/* 4. Indicateurs du tableau de bord                                    */
/* ------------------------------------------------------------------ */

export async function getAiOverview(businessId: string) {
  const [margins, plan] = await Promise.all([getDishMargins(businessId), getOrderPlan(businessId)]);
  const withCost = margins.filter((m) => m.marginPct != null);
  const avg = (arr: DishMargin[]) => (arr.length ? arr.reduce((s, m) => s + (m.marginPct || 0), 0) / arr.length : null);
  const inventory = (await loadInventory(businessId)).filter((i) => !i.is_external);
  return {
    dishes: margins.length,
    dishesWithCost: withCost.length,
    avgMarginFood: avg(withCost.filter((m) => m.type === 'food')),
    avgMarginDrinks: avg(withCost.filter((m) => m.type === 'boisson')),
    lowestMargins: withCost.slice(0, 5),
    belowThreshold: inventory.filter((i) => (i.threshold || 0) > 0 && Number(i.quantity || 0) < Number(i.threshold)).length,
    plan,
  };
}

/* ------------------------------------------------------------------ */
/* 5. Brief quotidien (Claude, via Edge Function)                       */
/* ------------------------------------------------------------------ */

/**
 * Les chiffres sont calculés ici, puis envoyés à l'Edge Function "daily-brief",
 * qui demande seulement à Claude de les rédiger (la clé API reste côté serveur).
 */
export async function generateDailyBrief(businessId: string) {
  const o = await getAiOverview(businessId);
  const payload = {
    date: new Date().toISOString().slice(0, 10),
    ca_prevu_7_jours_dh: Math.round(o.plan.horizonRevenue) || null,
    source_prevision: o.plan.forecastSource,
    ventes_simulees: o.plan.salesAreSimulated,
    produits_deja_sous_le_seuil_aujourdhui: o.belowThreshold,
    nombre_total_ruptures_prevues_sur_7_jours: o.plan.suggestions.filter((s) => s.ruptureDay != null).length,
    note: "Les produits sous le seuil aujourd'hui et les ruptures prévues sur 7 jours sont deux comptages indépendants : ne pas les combiner.",
    ruptures_prioritaires_extrait: o.plan.suggestions
      .filter((s) => s.ruptureDay != null)
      .slice(0, 6)
      .map((s) => ({ ingredient: s.name, jour: s.ruptureDay, a_commander: +s.toOrder.toFixed(2), unite: s.unit })),
    cout_commande_estime_dh: Math.round(o.plan.totalCost) || null,
    plats_marge_la_plus_faible: o.lowestMargins.map((m) => ({ plat: m.name, marge_pct: +(m.marginPct || 0).toFixed(1) })),
    marge_moyenne_food_pct: o.avgMarginFood != null ? +o.avgMarginFood.toFixed(1) : null,
  };

  const { data, error } = await supabase.functions.invoke('daily-brief', { body: { data: payload } });
  if (error) {
    // Fonction pas encore déployée sur Supabase, ou réseau coupé
    if (/Failed to send a request/i.test(error.message || '')) {
      throw new Error("Le service du brief ne répond pas : l'Edge Function « daily-brief » n'est pas déployée ou a planté au démarrage (voir ses Logs dans Supabase).");
    }
    // La fonction a répondu avec une erreur : on affiche son message (ex. clé API manquante)
    let detail = error.message;
    try {
      const body = await (error as { context?: Response }).context?.json();
      if (body?.error) detail = body.error;
    } catch {
      /* corps illisible : on garde le message générique */
    }
    throw new Error(detail || 'Le service du brief est indisponible.');
  }
  return { brief: cleanBrief((data as { brief: string }).brief), data: payload, generatedAt: new Date().toISOString() };
}

/** Le texte est affiché tel quel : on retire le Markdown et le titre que Claude ajoute parfois. */
function cleanBrief(text: string) {
  const lines = (text || '')
    .replace(/\*\*|__/g, '')
    .split('\n')
    .map((l) => l.replace(/^#+\s*/, ''));
  while (lines.length && (lines[0].trim() === '' || /^brief\b/i.test(lines[0].trim()))) lines.shift();
  return lines.join('\n').trim();
}

/* ------------------------------------------------------------------ */
/* 6. Modifier une recette (ajout / suppression d'ingrédients)          */
/* ------------------------------------------------------------------ */

export interface IngredientChoice {
  id: string;
  name: string;
  unit: string | null;
  value: number | null;
}

/** Ingrédients du stock réel du restaurant (jamais les données externes). */
export async function getIngredientChoices(businessId: string): Promise<IngredientChoice[]> {
  const rows = await fetchAll<IngredientChoice & { is_external: boolean | null }>(
    'inventory_items',
    'id,name,unit,value,is_external',
    (q) => q.eq('business_id', businessId).or('is_external.is.false,is_external.is.null').order('name')
  );
  return rows.map(({ id, name, unit, value }) => ({ id, name, unit, value }));
}

/**
 * Enregistre une ligne de recette dans dish_ingredients.
 * cost = coût de cette quantité en DH (optionnel) : s'il est vide, le coût sera calculé
 * automatiquement à partir du prix du stock (quantité × prix unitaire).
 */
export async function addRecipeLine(input: {
  dishId: string;
  inventoryItemId: string;
  quantity: number;
  unit: string;
  cost?: number | null;
}) {
  const payload: Record<string, unknown> = {
    dish_id: input.dishId,
    inventory_item_id: input.inventoryItemId,
    quantity: input.quantity,
    unit: input.unit,
  };
  if (input.cost != null && !Number.isNaN(input.cost)) payload.cost_at_time = input.cost;
  const { error } = await supabase.from('dish_ingredients').insert(payload);
  if (error) throw new Error(`Enregistrement impossible : ${error.message}`);
}

export async function removeRecipeLine(lineId: string) {
  const { error } = await supabase.from('dish_ingredients').delete().eq('id', lineId);
  if (error) throw new Error(`Suppression impossible : ${error.message}`);
}

/**
 * Crée un nouvel ingrédient dans le stock du restaurant (inventory_items), avec son unité et
 * son prix unitaire (DH par unité de stock, ex. DH/kg). Quantité en stock initiale : 0.
 * Il est rangé dans la zone de stockage par défaut, comme le fait l'écran Inventaire.
 */
export async function createStockIngredient(input: { businessId: string; name: string; unit: string; unitPrice: number | null }) {
  const name = input.name.trim();
  if (!name) throw new Error("Donnez un nom à l'ingrédient.");
  const area = await InventoryService.getOrCreateDefaultStorageArea(input.businessId);
  const { data, error } = await supabase
    .from('inventory_items')
    .insert({
      business_id: input.businessId,
      name,
      unit: input.unit,
      quantity: 0,
      threshold: 0,
      value: input.unitPrice ?? 0,
      is_external: false,
      storage_area_id: area.id,
    })
    .select('id,name,unit,value')
    .single();
  if (error) throw new Error(`Création impossible : ${error.message}`);
  return data as IngredientChoice;
}