import { supabase } from '../../utils/supabase';
import { createLogger } from '../utils/logger';

const logger = createLogger('ConversationService');

export interface Conversation {
  id: string;
  business_id: string;
  supplier_id: string;
  last_message: string | null;
  last_message_time: string | null;
  unread_count: number | null;
  created_at: string | null;
  updated_at: string | null;
  supplier?: {
    id: string;
    name: string;
    logo: string | null;
    preferred_contact: string | null;
  };
}

export interface Message {
  id: string;
  conversation_id: string;
  sender_id: string;
  sender_type: 'user' | 'team_member' | 'supplier';
  content: string;
  attachment_url: string | null;
  attachment_type: string | null;
  status: 'sent' | 'delivered' | 'read';
  created_at: string | null;
}

export interface ExternalMessage {
  id: string;
  business_id: string;
  supplier_id: string;
  conversation_id: string | null;
  direction: 'inbound' | 'outbound';
  channel: 'whatsapp' | 'email' | 'sms';
  content: string;
  message_id: string | null;
  status: 'sent' | 'delivered' | 'read' | 'failed';
  metadata: any | null;
  created_at: string | null;
}

export class ConversationService {
  /**
   * Get all conversations for a business
   */
  static async getBusinessConversations(businessId: string) {
    try {
      const { data, error } = await supabase
        .from('conversations')
        .select(`
          *,
          suppliers (
            id,
            name,
            logo,
            preferred_contact
          )
        `)
        .eq('business_id', businessId)
        .order('last_message_time', { ascending: false });

      if (error) throw error;
      return data || [];
    } catch (error) {
      logger.error('Error fetching business conversations:', error as Error);
      throw error;
    }
  }

  /**
   * Get a single conversation
   */
  static async getConversation(conversationId: string) {
    try {
      const { data, error } = await supabase
        .from('conversations')
        .select(`
          *,
          suppliers (
            id,
            name,
            logo,
            preferred_contact
          )
        `)
        .eq('id', conversationId)
        .single();

      if (error) throw error;
      return data;
    } catch (error) {
      logger.error('Error fetching conversation:', error as Error);
      throw error;
    }
  }

  /**
   * Get or create a conversation between a business and a supplier
   */
  static async getOrCreateConversation(businessId: string, supplierId: string) {
    try {
      // Check if conversation exists
      const { data: existingConversation, error: checkError } = await supabase
        .from('conversations')
        .select('*')
        .eq('business_id', businessId)
        .eq('supplier_id', supplierId)
        .maybeSingle();

      if (checkError) throw checkError;

      if (existingConversation) {
        return existingConversation;
      }

      // Create new conversation
      const { data: newConversation, error: createError } = await supabase
        .from('conversations')
        .insert({
          business_id: businessId,
          supplier_id: supplierId,
          last_message_time: new Date().toISOString()
        })
        .select()
        .single();

      if (createError) throw createError;
      return newConversation;
    } catch (error) {
      logger.error('Error getting or creating conversation:', error as Error);
      throw error;
    }
  }

  /**
   * Get messages for a conversation
   */
  static async getConversationMessages(conversationId: string, limit: number = 50) {
    try {
      const { data, error } = await supabase
        .from('messages')
        .select('*')
        .eq('conversation_id', conversationId)
        .order('created_at', { ascending: true })
        .limit(limit);

      if (error) throw error;
      return data || [];
    } catch (error) {
      logger.error('Error fetching conversation messages:', error as Error);
      throw error;
    }
  }

  /**
   * Send a message
   */
  static async sendMessage(
    conversationId: string,
    senderId: string,
    senderType: 'user' | 'team_member' | 'supplier',
    content: string,
    attachmentUrl?: string,
    attachmentType?: string
  ) {
    try {
      // Add message to database
      const { data: message, error: messageError } = await supabase
        .from('messages')
        .insert({
          conversation_id: conversationId,
          sender_id: senderId,
          sender_type: senderType,
          content,
          attachment_url: attachmentUrl,
          attachment_type: attachmentType,
          status: 'sent'
        })
        .select()
        .single();

      if (messageError) throw messageError;

      // Update conversation last message
      const { error: updateError } = await supabase
        .from('conversations')
        .update({
          last_message: content,
          last_message_time: new Date().toISOString()
        })
        .eq('id', conversationId);

      if (updateError) throw updateError;

      return message;
    } catch (error) {
      logger.error('Error sending message:', error as Error);
      throw error;
    }
  }

  /**
   * Mark messages as read
   */
  static async markMessagesAsRead(conversationId: string) {
    try {
      // Update message status
      const { error: messageError } = await supabase
        .from('messages')
        .update({ status: 'read' })
        .eq('conversation_id', conversationId)
        .neq('status', 'read');

      if (messageError) throw messageError;

      // Reset unread count
      const { error: conversationError } = await supabase
        .from('conversations')
        .update({ unread_count: 0 })
        .eq('id', conversationId);

      if (conversationError) throw conversationError;

      return { success: true };
    } catch (error) {
      logger.error('Error marking messages as read:', error as Error);
      throw error;
    }
  }

  /**
   * Get external messages for a supplier
   */
  static async getExternalMessages(businessId: string, supplierId: string, limit: number = 50) {
    try {
      const { data, error } = await supabase
        .from('external_message_logs')
        .select('*')
        .eq('business_id', businessId)
        .eq('supplier_id', supplierId)
        .order('created_at', { ascending: true })
        .limit(limit);

      if (error) throw error;
      return data || [];
    } catch (error) {
      logger.error('Error fetching external messages:', error as Error);
      throw error;
    }
  }

  /**
   * Send external message
   */
  static async sendExternalMessage(
    businessId: string,
    supplierId: string,
    channel: 'whatsapp' | 'email' | 'sms',
    content: string,
    metadata?: any
  ) {
    try {
      // Get or create conversation
      const conversation = await this.getOrCreateConversation(businessId, supplierId);

      // Log the external message
      const { data, error } = await supabase
        .from('external_message_logs')
        .insert({
          business_id: businessId,
          supplier_id: supplierId,
          conversation_id: conversation.id,
          direction: 'outbound',
          channel,
          content,
          status: 'sent',
          metadata
        })
        .select()
        .single();

      if (error) throw error;

      // Update conversation last message
      await supabase
        .from('conversations')
        .update({
          last_message: content,
          last_message_time: new Date().toISOString()
        })
        .eq('id', conversation.id);

      return data;
    } catch (error) {
      logger.error('Error sending external message:', error as Error);
      throw error;
    }
  }

  /**
   * Subscribe to conversation updates
   */
  static subscribeToConversations(businessId: string, onUpdate: (payload: any) => void) {
    const subscription = supabase
      .channel('business_conversations')
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'conversations',
          filter: `business_id=eq.${businessId}`
        },
        onUpdate
      )
      .subscribe();
      
    return {
      unsubscribe: () => subscription.unsubscribe(),
    };
  }

  /**
   * Subscribe to message updates for a conversation
   */
  static subscribeToMessages(conversationId: string, onUpdate: (payload: any) => void) {
    const subscription = supabase
      .channel('conversation_messages')
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'messages',
          filter: `conversation_id=eq.${conversationId}`
        },
        onUpdate
      )
      .subscribe();

    return {
      unsubscribe: () => subscription.unsubscribe(),
    };
  }

  /**
   * Subscribe to external message updates
   */
  static subscribeToExternalMessages(businessId: string, supplierId: string, onUpdate: (payload: any) => void) {
    const subscription = supabase
      .channel('external_messages')
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'external_message_logs',
          filter: `business_id=eq.${businessId},supplier_id=eq.${supplierId}`
        },
        onUpdate
      )
      .subscribe();

    return {
      unsubscribe: () => subscription.unsubscribe(),
    };
  }
}
