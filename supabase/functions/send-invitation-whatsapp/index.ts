/**
 * supabase/functions/send-invitation-whatsapp/index.ts
 *
 * Uses your two approved Twilio templates:
 *
 * supplier_invite_by_restaurant       → HX26e62a4ea85fb900cfa95a3a20caadb3
 *   Direction: restaurant_invites_supplier
 *   {{1}} = restaurant name  (the inviter)
 *   {{2}} = registration link
 *
 * copy_restaurant_invite_by_supplier  → HXcdb4df60b5703fe9bcfa9658eea31ddb
 *   Direction: supplier_invites_restaurant
 *   {{1}} = supplier name  (the inviter)
 *   {{2}} = registration link
 *
 * Deploy:
 *   supabase functions deploy send-invitation-whatsapp
 *
 * Required env vars — set in Supabase → Settings → Edge Functions:
 *   TWILIO_ACCOUNT_SID
 *   TWILIO_AUTH_TOKEN
 *   TWILIO_WHATSAPP_FROM    e.g.  whatsapp:+14155238886
 */

import { serve } from 'https://deno.land/std@0.168.0/http/server.ts';

// ── Approved template SIDs ────────────────────────────────────────
const TEMPLATE = {
  restaurant_invites_supplier: 'HX26e62a4ea85fb900cfa95a3a20caadb3',
  supplier_invites_restaurant: 'HXcdb4df60b5703fe9bcfa9658eea31ddb',
} as const;

interface Body {
  direction:  'restaurant_invites_supplier' | 'supplier_invites_restaurant';
  toPhone:    string;
  inviteUrl:  string;
  variables:  Record<string, string>;
}

const CORS = {
  'Access-Control-Allow-Origin':  '*',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

serve(async (req: Request) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: CORS });
  }

  try {
    const { direction, toPhone, inviteUrl, variables }: Body = await req.json();

    const accountSid = Deno.env.get('TWILIO_ACCOUNT_SID');
    const authToken  = Deno.env.get('TWILIO_AUTH_TOKEN');
    const from       = Deno.env.get('TWILIO_WHATSAPP_FROM');

    if (!accountSid || !authToken || !from) {
      return res({ success: false, error: 'Twilio credentials missing' }, 500);
    }

    const to = toPhone.startsWith('whatsapp:') ? toPhone : `whatsapp:${toPhone}`;

    // ── Map variables to template positions ───────────────────────
    //
    // restaurant_invites_supplier  (template: supplier_invite_by_restaurant)
    //   "Le restaurant *{{1}}* vous a ajouté sur SupplyChef."
    //   {{1}} = restaurantName   {{2}} = inviteUrl
    //
    // supplier_invites_restaurant  (template: copy_restaurant_invite_by_supplier)
    //   "*{{1}}* vous invite à rejoindre SupplyChef."
    //   {{1}} = supplierName   {{2}} = inviteUrl

    const cv =
      direction === 'restaurant_invites_supplier'
        ? { '1': variables.restaurantName ?? '', '2': inviteUrl }
        : { '1': variables.supplierName   ?? '', '2': inviteUrl };

    const form = new URLSearchParams({
      From:             from,
      To:               to,
      ContentSid:       TEMPLATE[direction],
      ContentVariables: JSON.stringify(cv),
    });

    const r = await fetch(
      `https://api.twilio.com/2010-04-01/Accounts/${accountSid}/Messages.json`,
      {
        method:  'POST',
        headers: {
          'Content-Type':  'application/x-www-form-urlencoded',
          'Authorization': `Basic ${btoa(`${accountSid}:${authToken}`)}`,
        },
        body: form.toString(),
      }
    );

    const data = await r.json();

    if (!r.ok) {
      console.error('Twilio error:', JSON.stringify(data));
      return res({ success: false, error: data.message ?? 'Twilio error' }, 400);
    }

    console.log(`Sent [${direction}] to ${toPhone} SID=${data.sid}`);
    return res({ success: true, messageSid: data.sid });

  } catch (err) {
    console.error('Function error:', err);
    return res({ success: false, error: (err as Error).message }, 500);
  }
});

function res(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...CORS, 'Content-Type': 'application/json' },
  });
}