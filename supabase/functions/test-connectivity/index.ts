// supabase/functions/test-connectivity/index.ts

import { serve } from "https://deno.land/std@0.177.0/http/server.ts";
import { corsHeaders } from '../_shared/cors.ts';

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  try {
    console.log("*** test-connectivity: Function SUCCESSFULLY received and is executing request! ***");
    const body = await req.json().catch(() => ({ message: "No JSON body or invalid JSON" })); // Safely parse body
    console.log("test-connectivity: Request method:", req.method);
    console.log("test-connectivity: Request body (parsed):", body);
    console.log("test-connectivity: Request headers:", [...req.headers.entries()]);

    return new Response(JSON.stringify({ message: "Connectivity test OK", receivedMethod: req.method, receivedBody: body }), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      status: 200,
    });
  } catch (error: any) {
    console.error("test-connectivity: CRITICAL ERROR:", error.message || error.toString());
    return new Response(JSON.stringify({ error: error.message || error.toString() }), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      status: 500,
    });
  }
});
