// File: supabase/functions/send-notification/index.ts
import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

// This Edge Function is designed to be called from a trusted source (e.g., a database trigger via pg_net,
// or another backend service). It uses the service_role key to bypass RLS and insert notifications.
serve(async (req) => {
  try {
    const { business_id, user_id, type, payload } = await req.json();

    // Input validation
    if (!business_id || !user_id || !type || !payload) {
      return new Response(JSON.stringify({ error: "Missing required parameters." }), { status: 400 });
    }

    // Use the Service Role Key to bypass RLS for this internal operation
    const supabaseAdmin = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!
    );

    // 1. First, check if the 'communication' module is enabled for the target business
    const { data: feature, error: featureError } = await supabaseAdmin
      .from('business_features')
      .select('enabled')
      .eq('business_id', business_id)
      .eq('module_name', 'communication')
      .single();
      
    if (featureError || !feature?.enabled) {
      return new Response(JSON.stringify({ error: "Communication module is disabled for this business." }), { status: 403 });
    }

    // 2. Proceed to insert the notification
    const { data, error } = await supabaseAdmin.from('notifications').insert({
      business_id,
      user_id,
      type,
      payload,
    }).select();

    if (error) {
      throw error;
    }

    return new Response(JSON.stringify(data), { 
      headers: { "Content-Type": "application/json" },
      status: 201 
    });

  } catch (e) {
    return new Response(JSON.stringify({ error: e.message }), { 
      headers: { "Content-Type": "application/json" },
      status: 500 
    });
  }
});
