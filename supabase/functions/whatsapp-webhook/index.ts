
import { serve } from "https://deno.land/std@0.177.0/http/server.ts";
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';
import { createHmac } from "https://deno.land/std@0.177.0/node/crypto.ts";
import { corsHeaders } from '../_shared/cors.ts';

// --- Environment Variables ---
const SUPABASE_URL = Deno.env.get('SUPABASE_URL')!;
const SUPABASE_SERVICE_ROLE_KEY = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
const TWILIO_AUTH_TOKEN = Deno.env.get('TWILIO_AUTH_TOKEN');
const TWILIO_ACCOUNT_SID = Deno.env.get('TWILIO_ACCOUNT_SID');
const TWILIO_WHATSAPP_NUMBER = Deno.env.get('TWILIO_WHATSAPP_NUMBER');

// --- Helper: Verify Twilio Signature (from your original code) ---
function verifyTwilioSignature(params, signature, authToken) {
    const correctPublicUrl = `https://wqsuwcussybeajopkcjz.supabase.co/functions/v1/whatsapp-webhook`;
    const data = Object.keys(params).sort().reduce((acc, key) => acc + key + params[key], correctPublicUrl);
    const hmac = createHmac('sha1', authToken);
    hmac.update(data);
    const expectedSignature = hmac.digest('base64');
    
    if (signature.length !== expectedSignature.length) return false;
    
    let result = 0;
    for (let i = 0; i < signature.length; i++) {
        result |= signature.charCodeAt(i) ^ expectedSignature.charCodeAt(i);
    }
    return result === 0;
}

// --- Helper: Send a Reply Message ---
async function sendConfirmationMessage(to, body) {
    if (!TWILIO_ACCOUNT_SID || !TWILIO_WHATSAPP_NUMBER || !TWILIO_AUTH_TOKEN) {
        console.error("Twilio credentials not configured. Cannot send confirmation.");
        return;
    }
    const requestBody = new URLSearchParams({ To: to, From: `whatsapp:${TWILIO_WHATSAPP_NUMBER}`, Body: body });
    const twilioApiUrl = `https://api.twilio.com/2010-04-01/Accounts/${TWILIO_ACCOUNT_SID}/Messages.json`;
    const basicAuth = btoa(`${TWILIO_ACCOUNT_SID}:${TWILIO_AUTH_TOKEN}`);

    try {
        await fetch(twilioApiUrl, {
            method: 'POST',
            headers: { 'Authorization': `Basic ${basicAuth}`, 'Content-Type': 'application/x-www-form-urlencoded' },
            body: requestBody.toString()
        });
    } catch (error) {
        console.error("Failed to send confirmation message:", error);
    }
}

// --- Main Webhook Server ---
serve(async (req) => {
    // Handle CORS preflight requests
    if (req.method === 'OPTIONS') {
        return new Response('ok', { headers: corsHeaders });
    }

    try {
        // 1. Security First: Validate request is from Twilio
        const signature = req.headers.get('x-twilio-signature');
        const formData = await req.formData();
        const params = Object.fromEntries(formData.entries());
        
        if (!TWILIO_AUTH_TOKEN || !signature || !verifyTwilioSignature(params, signature, TWILIO_AUTH_TOKEN)) {
            console.warn("Twilio signature verification failed.");
            return new Response("Invalid Signature", { status: 403 });
        }

        const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY);
        const { ButtonPayload, OriginalRepliedMessageSid, From, MessageSid, Body, MediaUrl0 } = params;

        // --- ROUTER: Check if it's an Order Action or a Chat Message ---
        if (ButtonPayload && OriginalRepliedMessageSid) {
            // --- A: HANDLE ORDER BUTTON CLICK (Your Original Logic) ---
            const { data: logData, error: logError } = await supabase.from('external_message_logs')
                .select('order_id, supplier_id, business_id').eq('message_id', OriginalRepliedMessageSid).single();

            if (logError || !logData?.order_id) throw new Error(`Original message log not found for SID: ${OriginalRepliedMessageSid}`);

            const { order_id, supplier_id, business_id } = logData;
            const newStatus = ButtonPayload === 'accept_order' ? 'confirmed' : 'canceled';

            const { data: updatedOrder } = await supabase.from('orders')
                .update({ status: newStatus }).eq('id', order_id)
                .neq('status', newStatus).select('id').single();
            
            if (updatedOrder) {
                  // First, define the short ID so it can be used everywhere
                  const shortOrderId = order_id.substring(0, 8);
  
                  // Log the message that will appear IN THE APP for the restaurant user
                  await supabase.from('external_message_logs').insert({
                      order_id,
                      supplier_id,
                      business_id,
                      direction: 'inbound',
                      channel: 'whatsapp',
                      content: `Order #${shortOrderId} has been ${newStatus}.`,
                      message_id: MessageSid,
                      status: 'received_command',
                      metadata: { from: From, parsed_action: newStatus }
                  });
  
                  // Send the separate confirmation message that will appear ON WHATSAPP for the supplier
                  const confirmationMessage = newStatus === 'confirmed' ? `Commande #${shortOrderId} confirmée, merci !` : `Commande #${shortOrderId} annulée.`;
                  await sendConfirmationMessage(From, confirmationMessage);
            }
  
        } else {
            // --- B: HANDLE REGULAR CHAT MESSAGE (New Logic) ---
            const { data: preference, error: prefError } = await supabase.from('external_supplier_preferences')
                .select('supplier_id, business_id').eq('whatsapp_phone', From.replace('whatsapp:', '')).single();

            if (prefError || !preference) throw new Error(`Participant with phone ${From} not found.`);

            await supabase.rpc('handle_incoming_message', {
                p_business_id: preference.business_id,
                p_supplier_id: preference.supplier_id,
                p_content: Body,
                p_media_url: MediaUrl0,
                p_message_id: MessageSid,
                p_last_message: Body || 'Media Message'
            });
        }
        
        // Acknowledge the webhook successfully
        return new Response(null, { status: 204 });

    } catch (error) {
        console.error("Webhook Error:", error.message);
        return new Response(JSON.stringify({ error: error.message }), {
            headers: { ...corsHeaders, 'Content-Type': 'application/json' },
            status: 400
        });
    }
});
