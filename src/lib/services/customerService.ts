// lib/services/customerService.ts
// Handles customer invitation logic on the supplier side.
// Mirrors the pattern used in AddExternalSupplier / WhatsAppService.

import { supabase } from '../supabase';

export interface CustomerInvitation {
  supplierBusinessId:    string;
  customerEmail?:        string | null;
  customerPhone?:        string | null;
  customerBusinessName:  string;
  customerContactName?:  string | null;
  customerAccountNumber?: string | null;
  customerDeliveryAddress?: string | null;
  preferredContact?:     string | null;
  sendWhatsApp?:         boolean;
}

export interface CustomerInvitationResult {
  relationshipId: string;
  whatsAppSent:   boolean;
}

// ─── Helpers ──────────────────────────────────────────────────────────────────

function buildWhatsAppInvitationMessage(
  supplierName: string,
  customerName: string,
): string {
  return (
    `Hello ${customerName} 👋\n\n` +
    `*${supplierName}* has added you as a customer on SupplyChef.\n\n` +
    `You will now be able to place orders directly through the platform. 🎉\n\n` +
    `If you have any questions, feel free to reach out.`
  );
}

// ─── Main service ─────────────────────────────────────────────────────────────

const sendInvitation = async (
  invitation: CustomerInvitation,
): Promise<CustomerInvitationResult> => {
  const {
    supplierBusinessId,
    customerEmail,
    customerPhone,
    customerBusinessName,
    customerContactName,
    customerAccountNumber,
    customerDeliveryAddress,
    preferredContact,
    sendWhatsApp = true,
  } = invitation;

  if (!customerPhone && !customerEmail) {
    throw new Error('Either a phone number or email is required.');
  }

  // ── Check for duplicate relationship ─────────────────────────────────────
  const { data: existing } = await supabase
    .from('supplier_customer_relationships')
    .select('id')
    .eq('supplier_business_id', supplierBusinessId)
    .eq('customer_business_name', customerBusinessName.trim())
    .maybeSingle();

  if (existing) {
    throw new Error('A relationship with this customer already exists.');
  }

  // ── Create the relationship ───────────────────────────────────────────────
  const { data: relationship, error: insertError } = await supabase
    .from('supplier_customer_relationships')
    .insert({
      supplier_business_id:       supplierBusinessId,
      customer_business_name:     customerBusinessName.trim(),
      customer_contact_name:      customerContactName   || null,
      customer_phone:             customerPhone         || null,
      customer_email:             customerEmail         || null,
      customer_account_number:    customerAccountNumber || null,
      customer_delivery_address:  customerDeliveryAddress || null,
      preferred_contact:          preferredContact      || null,
      status:                     'invited',
      relationship_origin:        'supplier_manual',
    })
    .select('id')
    .single();

  if (insertError) {
    throw new Error(`Could not create customer relationship: ${insertError.message}`);
  }

  // ── Send WhatsApp invitation ──────────────────────────────────────────────
  let whatsAppSent = false;

  const shouldSendWhatsApp =
    sendWhatsApp &&
    customerPhone &&
    (preferredContact === 'whatsapp' || preferredContact === null);

  if (shouldSendWhatsApp) {
    try {
      // Fetch supplier business name for the message
      const { data: supplierBiz } = await supabase
        .from('businesses')
        .select('name')
        .eq('id', supplierBusinessId)
        .single();

      const supplierName = supplierBiz?.name ?? 'Your supplier';
      const message = buildWhatsAppInvitationMessage(supplierName, customerBusinessName);

      const { error: fnError } = await supabase.functions.invoke('send-chat-message', {
        body: {
          toPhone:    customerPhone,
          content:    message,
          businessId: supplierBusinessId,
        },
      });

      whatsAppSent = !fnError;
    } catch {
      // WhatsApp failure is non-blocking — relationship was already created
      whatsAppSent = false;
    }
  }

  return { relationshipId: relationship.id, whatsAppSent };
};

// ─── Fetch customers for the supplier ────────────────────────────────────────

const getCustomers = async (supplierBusinessId: string) => {
  const { data, error } = await supabase
    .from('supplier_customer_relationships')
    .select('*')
    .eq('supplier_business_id', supplierBusinessId)
    .order('created_at', { ascending: false });

  if (error) throw error;
  return data ?? [];
};

export const customerService = {
  sendInvitation,
  getCustomers,
};