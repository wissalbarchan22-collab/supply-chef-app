
import { supabase } from '../supabase/client'; // FIX: Direct import from the authoritative client
import { createLogger } from '../utils/logger';

const logger = createLogger('WhatsAppService');

// Updated interface to support both text and media messages
export interface WhatsAppMessage {
  supplierId: string;
  businessId: string;
  content?: string; // Optional for media messages
  mediaUrl?: string; // Optional for text messages
  orderId?: string;
  useInteractiveButtons?: boolean;
  currency?: string;
}

export class WhatsAppService {
  /**
   * Send a WhatsApp message to a supplier by invoking a secure Supabase Function.
   * This is the NEW, CORRECTED logic for sending messages.
   */
  static async sendMessage(message: WhatsAppMessage): Promise<{ success: boolean; error?: string }> {
    try {
      if (!message.supplierId || !message.businessId) {
        return { success: false, error: 'Supplier and Business ID are required' };
      }
      if (!message.content && !message.mediaUrl) {
        return { success: false, error: 'Message content or media URL is required' };
      }

      // Invoke the backend function that securely uses the Twilio API
      const { error } = await supabase.functions.invoke('send-chat-message', {
        body: { 
          supplierId: message.supplierId,
          businessId: message.businessId,
          content: message.content,
          mediaUrl: message.mediaUrl,
        },
      });

      if (error) {
        throw new Error(`Function invocation failed: ${error.message}`);
      }

      // For a faster UI, update the conversation's last message on the client
      const lastMessage = message.content || 'Media Message';
      await this.updateConversation(message.businessId, message.supplierId, lastMessage);

      return { success: true };

    } catch (error) {
      logger.error('Error sending WhatsApp message via function:', error as Error);
      return { success: false, error: error.message };
    }
  }

  /**
   * Helper to get or create a conversation and update its last message.
   * Based on the logic from your ORIGINAL file.
   */
  private static async updateConversation(businessId: string, supplierId: string, lastMessage: string) {
    const { data: conversation, error: convError } = await supabase
        .from('conversations')
        .select('id')
        .eq('business_id', businessId)
        .eq('supplier_id', supplierId)
        .maybeSingle();
        
      if (convError && convError.code !== 'PGRST116') throw convError;
      
      let conversationId = conversation?.id;

      if (!conversationId) {
        await supabase.from('conversations').insert({
            business_id: businessId,
            supplier_id: supplierId,
            last_message: lastMessage,
            last_message_time: new Date().toISOString()
          });
      } else {
        await supabase.from('conversations').update({
            last_message: lastMessage,
            last_message_time: new Date().toISOString()
          }).eq('id', conversationId);
      }
  }

  /**
   * Generate an order message from order details.
   * This function is from your ORIGINAL file and is required for SendOrder.tsx.
   */
  static generateOrderMessage(
    orderNumber: string,
    businessName: string,
    items: { name: string; quantity: string; unit: string }[],
    deliveryDate: string,
    deliveryTime: string,
    note?: string
  ): string {
    let message = `*New Order #${orderNumber} from ${businessName}*\n\n`;
    message += `*Delivery:* ${deliveryDate} ${deliveryTime}\n\n`;
    message += `*Items:*\n`;
    items.forEach(item => {
      message += `- ${item.quantity} ${item.unit} ${item.name}\n`;
    });
    
    if (note) {
      message += `\n*Note:* ${note}\n`;
    }
    
    message += `\n*Please respond to this order using the buttons below:*`;
    
    return message;
  }

  /**
   * Get conversation history with a supplier.
   * This function is from your ORIGINAL file.
   */
  static async getConversationHistory(businessId: string, supplierId: string) {
    try {
      const { data, error } = await supabase
        .from('external_message_logs')
        .select('*')
        .eq('business_id', businessId)
        .eq('supplier_id', supplierId)
        .order('created_at', { ascending: true });

      if (error) throw error;
      return data || [];
    } catch (error) {
      logger.error('Error fetching conversation history:', error as Error);
      throw error;
    }
  }
  static async sendSupplierInvitation(params: { supplierId: string; businessId: string; supplierName: string; businessName: string; }): Promise<{ success: boolean; error?: string }> {
    const message = `Hello ${params.supplierName},\n\n*${params.businessName}* has added you as a supplier on SupplyChef. You will now receive orders directly through the platform. 🎉`;
    return this.sendMessage({ supplierId: params.supplierId, businessId: params.businessId, content: message });
  }
  /**
   * Get supplier preferences for WhatsApp communication.
   * This function is from your ORIGINAL file and is required for SendOrder.tsx.
   */
  static async getSupplierPreferences(businessId: string, supplierId: string) {
    try {
      const { data, error } = await supabase
        .from('external_supplier_preferences')
        .select('*')
        .eq('business_id', businessId)
        .eq('supplier_id', supplierId)
        .maybeSingle();

      if (error && error.code !== 'PGRST116') throw error;
      return data;
    } catch (error) {
      logger.error('Error fetching supplier preferences:', error as Error);
      throw error;
    }
  }

  /**
   * Save supplier preferences for WhatsApp communication.
   * This function is from your ORIGINAL file.
   */
  static async saveSupplierPreferences(
    businessId: string,
    supplierId: string,
    preferences: {
      whatsapp_phone: string;
      preferred_language?: string;
      order_template?: string;
      auto_send?: boolean;
      use_interactive_buttons?: boolean;
    }
  ) {
    try {
      const { data: existing } = await supabase
        .from('external_supplier_preferences')
        .select('id')
        .eq('business_id', businessId)
        .eq('supplier_id', supplierId)
        .maybeSingle();

      if (existing) {
        const { data, error } = await supabase
          .from('external_supplier_preferences')
          .update(preferences)
          .eq('id', existing.id)
          .select()
          .single();

        if (error) throw error;
        return data;
      } else {
        const { data, error } = await supabase
          .from('external_supplier_preferences')
          .insert({
            business_id: businessId,
            supplier_id: supplierId,
            ...preferences
          })
          .select()
          .single();

        if (error) throw error;
        return data;
      }
    } catch (error) {
      logger.error('Error saving supplier preferences:', error as Error);
      throw error;
    }
  }
}
