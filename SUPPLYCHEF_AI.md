# Module SupplyChef AI

Module ajouté par Wissal BARCHAN (stage 2026, encadrant : Nabil FOURATY).
Il ajoute une entrée **SupplyChef AI** dans le menu restaurant, avec 5 écrans :

| Route | Écran | Rôle |
|---|---|---|
| `/restaurant/ai` | Vue d'ensemble | Indicateurs clés, plats à surveiller, ruptures prévues |
| `/restaurant/ai/margins` | Recettes & marges | Coût et marge de chaque plat ; détail, ajout et suppression des ingrédients de la recette (enregistré dans `dish_ingredients`) |
| `/restaurant/ai/forecast` | Prévisions | CA historique + prévision 7 jours, plats les plus vendus |
| `/restaurant/ai/orders` | Commandes recommandées | Quantité à commander par ingrédient, coût estimé, jour de rupture |
| `/restaurant/ai/brief` | Brief IA | Résumé du jour rédigé par Claude à partir des chiffres calculés |

## Fichiers

- `src/services/ai/supplychefAi.ts` : tous les calculs (marges, prévision, moteur de commande, préparation du brief)
- `src/components/ai/AiShell.tsx` : cadre commun (titre, onglets, cartes KPI)
- `src/components/ai/RecipeEditor.tsx` : recette d'un plat + ajout / suppression d'ingrédients
- `src/pages/restaurant/ai_screens/*.tsx` : les 5 écrans
- `src/App.tsx` : 5 routes ajoutées (zone restaurant protégée)
- `src/components/BottomNavigation.tsx` : entrée de menu « SupplyChef AI »
- `supabase/functions/daily-brief/index.ts` : Edge Function qui appelle Claude
- `supabase/migrations/20261115000000_supplychef_ai_module.sql` : tables `dishes`, `dish_ingredients`, `dish_sales`, `forecast_cache` + RLS

## Principes

- Tout est filtré par le restaurant actif (`useBusiness().businessId`) et protégé par RLS (`is_accepted_member`).
- Les articles `is_external = true` (données externes) ne sont jamais traités comme du stock réel.
- Les calculs sont faits dans l'application ; Claude ne fait que reformuler (aucun chiffre inventé).
- Les ventes marquées `SIMULATION` sont signalées à l'écran comme données simulées.
- Pagination automatique (Supabase limite à 1000 lignes par requête).

## Règles de calcul

- Coût d'une ligne de recette = `cost_at_time` s'il existe, sinon quantité (convertie g→kg, ml→L) × `inventory_items.value`.
- Coût par portion = somme des lignes ÷ `recipe_yield` ; marge = prix de vente − coût.
- Prévision : table `forecast_cache` (modèle Python) si elle contient des lignes pour le restaurant,
  sinon prévision de référence = moyenne des 4 derniers mêmes jours de la semaine.
- Besoin d'un ingrédient = Σ (ventes prévues du plat × quantité dans la recette).
- Quantité à commander = max(0, besoin 7 jours + seuil − stock actuel) ; le seuil sert de stock de sécurité.

## Mise en service

1. Appliquer la migration : `supabase db push` (ou coller le fichier SQL dans le SQL Editor).
2. Déployer la fonction `daily-brief` : `supabase functions deploy daily-brief`,
   ou depuis le tableau de bord Supabase (Edge Functions → Deploy a new function → Via Editor,
   coller `supabase/functions/daily-brief/index.ts`, fichier autonome).
3. Ajouter le secret `ANTHROPIC_API_KEY` (Edge Functions → Secrets), optionnellement `CLAUDE_MODEL`.
4. Le notebook de prévision doit écrire `business_id` dans `forecast_cache`.

## Mode démonstration

Pour présenter le module avec des données complètes sans changer de restaurant,
ajouter dans `.env` : `VITE_AI_BUSINESS_ID=<id du restaurant de test>`.
Un bandeau « Mode démonstration » s'affiche alors. Ne pas définir cette variable en production.

## Brief quotidien

Généré automatiquement à l'ouverture de l'écran, une fois par jour et par restaurant
(mis en cache dans le navigateur), avec un bouton « Régénérer ».
