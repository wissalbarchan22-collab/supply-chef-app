import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.38.5';
// --- Environment Variables ---
const TWILIO_ACCOUNT_SID = Deno.env.get('TWILIO_ACCOUNT_SID');
const TWILIO_AUTH_TOKEN = Deno.env.get('TWILIO_AUTH_TOKEN');
const TWILIO_WHATSAPP_FROM = Deno.env.get('TWILIO_WHATSAPP_FROM');
const SUPABASE_URL = Deno.env.get('SUPABASE_URL');
const SUPABASE_SERVICE_ROLE_KEY = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
// --- Helper Functions ---
function formatPrice(value, currency) {
 return new Intl.NumberFormat('fr-FR', {
   style: 'currency',
   currency
 }).format(value);
}
function formatDate(date, time) {
 const deliveryDate = new Date(date);
 return `${deliveryDate.toLocaleDateString('fr-FR', {
   weekday: 'long',
   day: 'numeric',
   month: 'long'
 })} à ${time || ''}`.trim();
}
// --- Main Server Logic ---
serve(async (req)=>{
 let requestBody;
 try {
   requestBody = await req.json();
 } catch (e) {
   console.error("Failed to parse request body:", e);
   return new Response(JSON.stringify({
     error: "Invalid request body."
   }), {
     status: 400
   });
 }
 const { order_id, supplier_phone, use_interactive_buttons = false, order_data, currency = 'MAD' } = requestBody;
 if (!TWILIO_ACCOUNT_SID || !TWILIO_AUTH_TOKEN || !TWILIO_WHATSAPP_FROM || !SUPABASE_URL || !SUPABASE_SERVICE_ROLE_KEY) {
   console.error("Server configuration error: One or more environment variables are missing.");
   return new Response(JSON.stringify({
     error: "Server configuration error."
   }), {
     status: 500
   });
 }
 const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY);
 if (!order_id || !supplier_phone || !order_data || !order_data.items) {
   console.error("Missing required data in request body:", {
     order_id,
     supplier_phone,
     order_data_exists: !!order_data
   });
   return new Response(JSON.stringify({
     error: "Missing or incomplete required data."
   }), {
     status: 400
   });
 }
 const formattedSupplierPhone = `whatsapp:${supplier_phone.replace(/[^0-9+]/g, '')}`;
 const formattedTwilioFrom = `whatsapp:${TWILIO_WHATSAPP_FROM.replace(/[^0-9+]/g, '')}`;
 const basicAuth = btoa(`${TWILIO_ACCOUNT_SID}:${TWILIO_AUTH_TOKEN}`);
 const twilioApiUrl = `https://api.twilio.com/2010-04-01/Accounts/${TWILIO_ACCOUNT_SID}/Messages.json`;
 const requestBodyParams = new URLSearchParams();
 requestBodyParams.append('To', formattedSupplierPhone);
 requestBodyParams.append('From', formattedTwilioFrom);
 let messageContentForDb;
 const shortOrderId = order_id.substring(0, 8);
 const itemsList = (order_data.items || []).map((item)=>{
   const priceInfo = typeof item.unit_price === 'number' && typeof item.total_price === 'number' ? ` | ${formatPrice(item.unit_price, currency)} → ${formatPrice(item.total_price, currency)}` : '';
   return `- ${item.quantity || 0} ${item.unit || ''} ${item.product_name || ''}${priceInfo}`;
 }).join('\n');
 if (use_interactive_buttons) {
   console.log(`Constructing TEMPLATED message for order ${order_id}`);
   const contentVariables = JSON.stringify({
     1: order_data.business_name || 'un client',
     2: order_data.supplier_name || 'N/A',
     3: shortOrderId,
     4: itemsList || 'Aucun produit listé.',
     5: formatPrice(order_data.total || 0, currency),
     6: formatDate(order_data.delivery_date, order_data.delivery_time)
   });
   requestBodyParams.append('ContentSid', 'HX1537922800bfee4ef579d3343442bf52');
   requestBodyParams.append('ContentVariables', contentVariables);
   messageContentForDb = `*New Order #${shortOrderId} from ${order_data.business_name}*\n*Delivery:* ${formatDate(order_data.delivery_date, order_data.delivery_time)}\n*Items:*\n${itemsList}\n*Please respond to this order using the buttons below:*`;
 } else {
   console.log(`Constructing PLAIN TEXT message for order ${order_id}`);
   const textBody = `*Nouvelle commande de ${order_data.business_name}*\n\nID: ${shortOrderId}\n\n*Produits:*\n${itemsList}\n\n*Total:* ${formatPrice(order_data.total || 0, currency)}\n*Livraison:* ${formatDate(order_data.delivery_date, order_data.delivery_time)}\n\n*Veuillez répondre "Accept ${shortOrderId}" ou "Reject ${shortOrderId}"*`;
   requestBodyParams.append('Body', textBody);
   messageContentForDb = textBody;
 }
 let twilioResponse = {};
 let sendError = null;
 try {
   const response = await fetch(twilioApiUrl, {
     method: 'POST',
     headers: {
       'Authorization': `Basic ${basicAuth}`,
       'Content-Type': 'application/x-www-form-urlencoded'
     },
     body: requestBodyParams.toString()
   });
   twilioResponse = await response.json();
   if (!response.ok) {
     sendError = `Twilio API Error: ${twilioResponse.message || 'Unknown error'}`;
     console.error(sendError, twilioResponse);
   }
 } catch (error) {
   sendError = "Failed to communicate with Twilio API.";
   console.error(sendError, error);
 }
 const logEntry = {
   order_id,
   business_id: order_data.business_id,
   supplier_id: order_data.supplier_id,
   direction: 'outbound',
   channel: 'whatsapp',
   content: messageContentForDb,
   message_id: twilioResponse.sid || null,
   status: sendError ? 'failed' : twilioResponse.status || 'unknown',
   metadata: {
     error: sendError,
     use_interactive_buttons,
     twilio_response: twilioResponse
   }
 };
 const { error: logError } = await supabase.from('external_message_logs').insert(logEntry);
 if (logError) {
   console.error("Failed to log message to Supabase:", logError);
 }
 if (sendError) {
   return new Response(JSON.stringify({
     error: sendError,
     twilio_response: twilioResponse
   }), {
     status: 500
   });
 }
 return new Response(JSON.stringify({
   success: true,
   ...twilioResponse
 }), {
   status: 200
 });
});



