const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

declare const Deno: {
  env: { get(name: string): string | undefined };
  serve(handler: (req: Request) => Response | Promise<Response>): void;
};

const MODEL = Deno.env.get("CLAUDE_MODEL") ?? "claude-sonnet-5-5";

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });

  try {
    const apiKey = Deno.env.get("ANTHROPIC_API_KEY");
    if (!apiKey) return json({ error: "ANTHROPIC_API_KEY n'est pas configurée dans les secrets Supabase." }, 500);

    const { data } = await req.json();
    if (!data || typeof data !== "object") return json({ error: "Données manquantes." }, 400);

    const prompt = `Tu es l'assistant du gérant d'un restaurant. Voici les indicateurs du jour, déjà calculés, au format JSON :
${JSON.stringify(data, null, 2)}

Rédige un brief court (4 à 6 phrases), en français, clair et actionnable :
1. le chiffre d'affaires attendu ;
2. les ruptures et commandes prioritaires ;
3. un ou deux plats à surveiller pour leur marge.
Règles : utilise uniquement les chiffres fournis, n'en invente et n'en recalcule aucun. Pas de formules creuses.
Si "ventes_simulees" vaut true, précise en une phrase que la prévision repose sur des ventes simulées.`;

    const r = await fetch("https://api.anthropic.com/v1/messages", {
      method: "POST",
      headers: { "x-api-key": apiKey, "anthropic-version": "2023-06-01", "content-type": "application/json" },
      body: JSON.stringify({ model: MODEL, max_tokens: 500, messages: [{ role: "user", content: prompt }] }),
    });
    const out = await r.json();
    if (!r.ok) return json({ error: out?.error?.message ?? `Erreur API Claude (${r.status})` }, 502);

    const brief = (out.content ?? [])
      .filter((c: { type: string }) => c.type === "text")
      .map((c: { text: string }) => c.text)
      .join("\n");
    return json({ brief });
  } catch (e) {
    return json({ error: (e as Error).message }, 500);
  }
});