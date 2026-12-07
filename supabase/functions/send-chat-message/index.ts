// supabase/functions/send-chat-message/index.ts

import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';
import { corsHeaders } from '../_shared/cors.ts';

const TWILIO_ACCOUNT_SID = Deno.env.get('TWILIO_ACCOUNT_SID')!;
const TWILIO_AUTH_TOKEN = Deno.env.get('TWILIO_AUTH_TOKEN')!;
const RAW_TWILIO_WHATSAPP_FROM = Deno.env.get('TWILIO_WHATSAPP_FROM')!;

// FIX: Ensure the Twilio WhatsApp number is clean before use
const TWILIO_WHATSAPP_FROM = RAW_TWILIO_WHATSAPP_FROM.replace(/[^0-9+]/g, '');

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  try {
    console.log("Incoming request to send-chat-message function.");
    
    const userSupabaseClient = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_ANON_KEY")!,
      { global: { headers: { Authorization: req.headers.get("Authorization")! } } }
    );

    const { data: { user }, error: userError } = await userSupabaseClient.auth.getUser();
    if (userError || !user) {
      console.error("User unauthorized in send-chat-message:", userError);
      return new Response(JSON.stringify({ error: 'Unauthorized' }), {
        status: 401,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const { supplierId, businessId, content, mediaUrl, orderId } = await req.json();
    console.log("Request body (send-chat-message):", { supplierId, businessId, content, mediaUrl, orderId });

    const { error: teamError } = await userSupabaseClient
      .from('team_members')
      .select('id', { count: 'exact', head: true })
      .eq('user_id', user.id)
      .eq('business_id', businessId);

    if (teamError) {
       console.error("User not a team member:", teamError);
       return new Response(JSON.stringify({ error: 'User does not belong to this business' }), {
        status: 403,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const adminSupabaseClient = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!
    );

    const { data: preference, error: prefError } = await adminSupabaseClient
      .from("external_supplier_preferences")
      .select("whatsapp_phone")
      .eq("supplier_id", supplierId)
      .single();

    if (prefError || !preference) {
      console.error("Supplier preferences not found:", prefError);
      throw new Error(`Supplier preferences not found for supplier ${supplierId}`);
    }

    const toPhoneNumber = preference.whatsapp_phone;
    const fromPhoneNumber = TWILIO_WHATSAPP_FROM; // Now this is a clean number
    
    const twilioApiUrl = `https://api.twilio.com/2010-04-01/Accounts/${TWILIO_ACCOUNT_SID}/Messages.json`;
    const basicAuth = btoa(`${TWILIO_ACCOUNT_SID}:${TWILIO_AUTH_TOKEN}`);

    const requestBody = new URLSearchParams();
    requestBody.append('To', `whatsapp:${toPhoneNumber}`);
    requestBody.append('From', `whatsapp:${fromPhoneNumber}`);
    
    if (content) {
      requestBody.append('Body', content);
    }
    if (mediaUrl) {
      requestBody.append('MediaUrl', mediaUrl);
    }

    console.log("Sending message via Twilio HTTP API directly. Payload:", requestBody.toString());

    const twilioApiResponse = await fetch(twilioApiUrl, {
      method: 'POST',
      headers: {
        'Authorization': `Basic ${basicAuth}`,
        'Content-Type': 'application/x-www-form-urlencoded',
      },
      body: requestBody.toString(),
    });

    if (!twilioApiResponse.ok) {
      const errorData = await twilioApiResponse.json();
      console.error("Twilio API error response:", errorData);
      throw new Error(`Twilio API error: ${twilioApiResponse.status} - ${errorData.message || twilioApiResponse.statusText}`);
    }

    const twilioResponse = await twilioApiResponse.json();
    console.log("Twilio successful response (direct API):", twilioResponse);

    const lastMessageContent = content || 'Media Message';

    console.log("Calling RPC handle_incoming_message for logging...");
    const { error: rpcError } = await adminSupabaseClient.rpc('handle_incoming_message', {
        p_business_id: businessId,
        p_supplier_id: supplierId,
        p_content: content,
        p_media_url: mediaUrl,
        p_message_id: twilioResponse.sid,
        p_last_message: lastMessageContent,
        p_direction: 'outbound',
        p_order_id: orderId
    });

    if (rpcError) {
      console.error("RPC handle_incoming_message failed in send-chat-message:", rpcError);
      throw new Error(`Failed to log message: ${rpcError.message}`);
    }
    console.log("RPC handle_incoming_message succeeded in send-chat-message.");

    return new Response(JSON.stringify({ success: true, messageSid: twilioResponse.sid }), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      status: 200,
    });

  } catch (error: any) {
    console.error("send-chat-message function caught error:", error);
    return new Response(JSON.stringify({ error: error.message || error.toString() }), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      status: 400,
    });
  }
});
