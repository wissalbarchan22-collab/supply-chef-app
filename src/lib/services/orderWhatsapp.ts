import { supabase } from '../supabase/client';
import { createLogger } from '../utils/logger';

const logger = createLogger('OrderWhatsAppService');

export interface OrderWhatsappItem {
  product_name: string;
  quantity:     number;
  unit:         string;
  unit_price?:  number;
  total_price?: number;
}

export interface OrderWhatsappData {
  business_id:    string;
  supplier_id:    string;
  business_name?: string;
  supplier_name?: string;
  items:          OrderWhatsappItem[];
  subtotal?:      number;
  total_vat?:     number;
  total:          number;
  tva_summary?:   string;
  note?:          string;
  delivery_date:  string;
  delivery_time?: string;
}

export interface OrderWhatsappPayload {
  order_id:                string;
  supplier_phone:          string;
  use_interactive_buttons?: boolean;
  currency?:               string;
  template_name?:          'nouvelle_commande' | 'nouvelle_commande_tva';
  order_data:              OrderWhatsappData;
}

export class OrderWhatsAppService {
  static async sendOrderTemplate(
    payload: OrderWhatsappPayload
  ): Promise<{ success: boolean; error?: string }> {
    try {
      const bodyString = JSON.stringify(payload);
      logger.debug('Payload sent to Edge Function:', bodyString);

      // Use raw fetch — supabase.functions.invoke silently drops the body
      // in certain client versions regardless of how it is passed (object,
      // string, or Blob). Raw fetch guarantees delivery.
      const {
        data: { session },
      } = await supabase.auth.getSession();

      const supabaseUrl = (supabase as any).supabaseUrl as string;
      const supabaseKey = (supabase as any).supabaseKey as string;
      const functionUrl = `${supabaseUrl}/functions/v1/send-whatsapp-order`;

      const headers: Record<string, string> = {
        'Content-Type':  'application/json',
        'apikey':        supabaseKey,
        'Authorization': session
          ? `Bearer ${session.access_token}`
          : `Bearer ${supabaseKey}`,
      };

      const res = await fetch(functionUrl, {
        method:  'POST',
        headers,
        body:    bodyString,
      });

      if (!res.ok) {
        const errText = await res.text();
        throw new Error(`Edge Function error ${res.status}: ${errText}`);
      }

      logger.info(`Order ${payload.order_id} template sent via WhatsApp.`);
      return { success: true };

    } catch (error: any) {
      logger.error('Error sending order WhatsApp template:', error as Error);
      return { success: false, error: error.message };
    }
  }
}