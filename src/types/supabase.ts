export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "12.2.3 (519615d)"
  }
  public: {
    Tables: {
      business_features: {
        Row: {
          business_id: string
          created_at: string | null
          enabled: boolean
          id: string
          module_name: Database["public"]["Enums"]["business_module"]
          updated_at: string | null
        }
        Insert: {
          business_id: string
          created_at?: string | null
          enabled?: boolean
          id?: string
          module_name: Database["public"]["Enums"]["business_module"]
          updated_at?: string | null
        }
        Update: {
          business_id?: string
          created_at?: string | null
          enabled?: boolean
          id?: string
          module_name?: Database["public"]["Enums"]["business_module"]
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "business_features_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "businesses"
            referencedColumns: ["id"]
          },
        ]
      }
      businesses: {
        Row: {
          address: string
          banner_url: string | null
          city: string | null
          country: string | null
          created_at: string | null
          id: string
          logo_url: string | null
          name: string
          region: string | null
          stock_location: string | null
          supplier_type: string | null
          type: string
          user_id: string | null
          website_url: string | null
        }
        Insert: {
          address: string
          banner_url?: string | null
          city?: string | null
          country?: string | null
          created_at?: string | null
          id?: string
          logo_url?: string | null
          name: string
          region?: string | null
          stock_location?: string | null
          supplier_type?: string | null
          type: string
          user_id?: string | null
          website_url?: string | null
        }
        Update: {
          address?: string
          banner_url?: string | null
          city?: string | null
          country?: string | null
          created_at?: string | null
          id?: string
          logo_url?: string | null
          name?: string
          region?: string | null
          stock_location?: string | null
          supplier_type?: string | null
          type?: string
          user_id?: string | null
          website_url?: string | null
        }
        Relationships: []
      }
      campaign_insights: {
        Row: {
          campaign_id: string | null
          created_at: string
          customer_business_id: string | null
          event_type: Database["public"]["Enums"]["campaign_event_type"]
          id: string
          order_id: string | null
        }
        Insert: {
          campaign_id?: string | null
          created_at?: string
          customer_business_id?: string | null
          event_type: Database["public"]["Enums"]["campaign_event_type"]
          id?: string
          order_id?: string | null
        }
        Update: {
          campaign_id?: string | null
          created_at?: string
          customer_business_id?: string | null
          event_type?: Database["public"]["Enums"]["campaign_event_type"]
          id?: string
          order_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "campaign_insights_campaign_id_fkey"
            columns: ["campaign_id"]
            isOneToOne: false
            referencedRelation: "campaigns"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "campaign_insights_customer_business_id_fkey"
            columns: ["customer_business_id"]
            isOneToOne: false
            referencedRelation: "businesses"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "campaign_insights_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "orders"
            referencedColumns: ["id"]
          },
        ]
      }
      campaign_products: {
        Row: {
          campaign_id: string
          created_at: string
          product_id: string
        }
        Insert: {
          campaign_id: string
          created_at?: string
          product_id: string
        }
        Update: {
          campaign_id?: string
          created_at?: string
          product_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "campaign_products_campaign_id_fkey"
            columns: ["campaign_id"]
            isOneToOne: false
            referencedRelation: "campaigns"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "campaign_products_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "items"
            referencedColumns: ["id"]
          },
        ]
      }
      campaign_targets: {
        Row: {
          campaign_id: string
          created_at: string
          customer_business_id: string
        }
        Insert: {
          campaign_id: string
          created_at?: string
          customer_business_id: string
        }
        Update: {
          campaign_id?: string
          created_at?: string
          customer_business_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "campaign_targets_campaign_id_fkey"
            columns: ["campaign_id"]
            isOneToOne: false
            referencedRelation: "campaigns"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "campaign_targets_customer_business_id_fkey"
            columns: ["customer_business_id"]
            isOneToOne: false
            referencedRelation: "businesses"
            referencedColumns: ["id"]
          },
        ]
      }
      campaigns: {
        Row: {
          business_id: string
          created_at: string
          discount_type: Database["public"]["Enums"]["campaign_discount_type"]
          discount_value: number
          end_date: string
          id: string
          image_url: string | null
          message: string | null
          start_date: string
          status: Database["public"]["Enums"]["campaign_status_type"]
          title: string
          updated_at: string
        }
        Insert: {
          business_id: string
          created_at?: string
          discount_type: Database["public"]["Enums"]["campaign_discount_type"]
          discount_value: number
          end_date: string
          id?: string
          image_url?: string | null
          message?: string | null
          start_date: string
          status?: Database["public"]["Enums"]["campaign_status_type"]
          title: string
          updated_at?: string
        }
        Update: {
          business_id?: string
          created_at?: string
          discount_type?: Database["public"]["Enums"]["campaign_discount_type"]
          discount_value?: number
          end_date?: string
          id?: string
          image_url?: string | null
          message?: string | null
          start_date?: string
          status?: Database["public"]["Enums"]["campaign_status_type"]
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "campaigns_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "businesses"
            referencedColumns: ["id"]
          },
        ]
      }
      conversations: {
        Row: {
          business_id: string
          created_at: string | null
          id: string
          last_message: string | null
          last_message_time: string | null
          supplier_id: string
          unread_count: number | null
          updated_at: string | null
        }
        Insert: {
          business_id: string
          created_at?: string | null
          id?: string
          last_message?: string | null
          last_message_time?: string | null
          supplier_id: string
          unread_count?: number | null
          updated_at?: string | null
        }
        Update: {
          business_id?: string
          created_at?: string | null
          id?: string
          last_message?: string | null
          last_message_time?: string | null
          supplier_id?: string
          unread_count?: number | null
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "conversations_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "businesses"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "conversations_supplier_id_fkey"
            columns: ["supplier_id"]
            isOneToOne: false
            referencedRelation: "suppliers"
            referencedColumns: ["id"]
          },
        ]
      }
      external_message_logs: {
        Row: {
          business_id: string
          channel: string
          content: string
          conversation_id: string | null
          created_at: string | null
          direction: string
          duration_seconds: number | null
          file_name: string | null
          id: string
          media_url: string | null
          message_id: string | null
          message_type: string | null
          metadata: Json | null
          order_id: string | null
          reply_to_id: string | null
          reply_to_twilio_message_sid: string | null
          sender_user_id: string | null
          status: string
          supplier_id: string
          transcription: string | null
        }
        Insert: {
          business_id: string
          channel: string
          content: string
          conversation_id?: string | null
          created_at?: string | null
          direction: string
          duration_seconds?: number | null
          file_name?: string | null
          id?: string
          media_url?: string | null
          message_id?: string | null
          message_type?: string | null
          metadata?: Json | null
          order_id?: string | null
          reply_to_id?: string | null
          reply_to_twilio_message_sid?: string | null
          sender_user_id?: string | null
          status?: string
          supplier_id: string
          transcription?: string | null
        }
        Update: {
          business_id?: string
          channel?: string
          content?: string
          conversation_id?: string | null
          created_at?: string | null
          direction?: string
          duration_seconds?: number | null
          file_name?: string | null
          id?: string
          media_url?: string | null
          message_id?: string | null
          message_type?: string | null
          metadata?: Json | null
          order_id?: string | null
          reply_to_id?: string | null
          reply_to_twilio_message_sid?: string | null
          sender_user_id?: string | null
          status?: string
          supplier_id?: string
          transcription?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "external_message_logs_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "businesses"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "external_message_logs_conversation_id_fkey"
            columns: ["conversation_id"]
            isOneToOne: false
            referencedRelation: "conversations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "external_message_logs_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "orders"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "external_message_logs_reply_to_id_fkey"
            columns: ["reply_to_id"]
            isOneToOne: false
            referencedRelation: "external_message_logs"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "external_message_logs_supplier_id_fkey"
            columns: ["supplier_id"]
            isOneToOne: false
            referencedRelation: "suppliers"
            referencedColumns: ["id"]
          },
        ]
      }
      external_supplier_preferences: {
        Row: {
          auto_send: boolean | null
          business_id: string
          created_at: string | null
          id: string
          order_template: string | null
          preferred_language: string | null
          supplier_id: string
          updated_at: string | null
          use_interactive_buttons: boolean | null
          whatsapp_phone: string
        }
        Insert: {
          auto_send?: boolean | null
          business_id: string
          created_at?: string | null
          id?: string
          order_template?: string | null
          preferred_language?: string | null
          supplier_id: string
          updated_at?: string | null
          use_interactive_buttons?: boolean | null
          whatsapp_phone: string
        }
        Update: {
          auto_send?: boolean | null
          business_id?: string
          created_at?: string | null
          id?: string
          order_template?: string | null
          preferred_language?: string | null
          supplier_id?: string
          updated_at?: string | null
          use_interactive_buttons?: boolean | null
          whatsapp_phone?: string
        }
        Relationships: [
          {
            foreignKeyName: "external_supplier_preferences_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "businesses"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "external_supplier_preferences_supplier_id_fkey"
            columns: ["supplier_id"]
            isOneToOne: false
            referencedRelation: "suppliers"
            referencedColumns: ["id"]
          },
        ]
      }
      inventory_items: {
        Row: {
          barcode: string | null
          brand: string | null
          business_id: string
          category: string
          created_at: string | null
          end_date: string | null
          id: string
          image: string | null
          image_url: string | null
          is_external: boolean | null
          is_favorite: boolean | null
          item_id: string | null
          minimum_order: string | null
          name: string
          notifications_enabled: boolean | null
          par_level: number | null
          pieces_per_packet: number | null
          product_id: string | null
          quantity: number
          status: string | null
          storage_area_id: string | null
          sub_unit: string | null
          supplier_id: string | null
          threshold: number
          unit: string
          updated_at: string | null
          value: number
        }
        Insert: {
          barcode?: string | null
          brand?: string | null
          business_id: string
          category: string
          created_at?: string | null
          end_date?: string | null
          id?: string
          image?: string | null
          image_url?: string | null
          is_external?: boolean | null
          is_favorite?: boolean | null
          item_id?: string | null
          minimum_order?: string | null
          name: string
          notifications_enabled?: boolean | null
          par_level?: number | null
          pieces_per_packet?: number | null
          product_id?: string | null
          quantity?: number
          status?: string | null
          storage_area_id?: string | null
          sub_unit?: string | null
          supplier_id?: string | null
          threshold?: number
          unit: string
          updated_at?: string | null
          value?: number
        }
        Update: {
          barcode?: string | null
          brand?: string | null
          business_id?: string
          category?: string
          created_at?: string | null
          end_date?: string | null
          id?: string
          image?: string | null
          image_url?: string | null
          is_external?: boolean | null
          is_favorite?: boolean | null
          item_id?: string | null
          minimum_order?: string | null
          name?: string
          notifications_enabled?: boolean | null
          par_level?: number | null
          pieces_per_packet?: number | null
          product_id?: string | null
          quantity?: number
          status?: string | null
          storage_area_id?: string | null
          sub_unit?: string | null
          supplier_id?: string | null
          threshold?: number
          unit?: string
          updated_at?: string | null
          value?: number
        }
        Relationships: [
          {
            foreignKeyName: "inventory_items_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "businesses"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "inventory_items_item_id_fkey"
            columns: ["item_id"]
            isOneToOne: false
            referencedRelation: "items"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "inventory_items_storage_area_id_fkey"
            columns: ["storage_area_id"]
            isOneToOne: false
            referencedRelation: "storage_areas"
            referencedColumns: ["id"]
          },
        ]
      }
      inventory_transactions: {
        Row: {
          business_id: string
          created_at: string | null
          created_by: string | null
          id: string
          item_id: string
          notes: string | null
          quantity: number
          reference_id: string | null
          reference_type: string | null
          transaction_type: string
        }
        Insert: {
          business_id: string
          created_at?: string | null
          created_by?: string | null
          id?: string
          item_id: string
          notes?: string | null
          quantity: number
          reference_id?: string | null
          reference_type?: string | null
          transaction_type: string
        }
        Update: {
          business_id?: string
          created_at?: string | null
          created_by?: string | null
          id?: string
          item_id?: string
          notes?: string | null
          quantity?: number
          reference_id?: string | null
          reference_type?: string | null
          transaction_type?: string
        }
        Relationships: [
          {
            foreignKeyName: "inventory_transactions_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "businesses"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "inventory_transactions_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "team_members"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "inventory_transactions_item_id_fkey"
            columns: ["item_id"]
            isOneToOne: false
            referencedRelation: "inventory_items"
            referencedColumns: ["id"]
          },
        ]
      }
      items: {
        Row: {
          barcode: string | null
          brand: string | null
          category: string | null
          created_at: string | null
          description: string | null
          id: string
          image: string | null
          is_external: boolean | null
          is_favorite: boolean
          minimum_order: string | null
          name: string
          pieces_per_packet: number | null
          price: number
          restaurant_id: string | null
          share_in_marketplace: boolean | null
          status: string | null
          stock: number | null
          sub_unit: string | null
          supplier_id: string
          tva: number | null
          unit: string
          updated_at: string | null
        }
        Insert: {
          barcode?: string | null
          brand?: string | null
          category?: string | null
          created_at?: string | null
          description?: string | null
          id?: string
          image?: string | null
          is_external?: boolean | null
          is_favorite?: boolean
          minimum_order?: string | null
          name: string
          pieces_per_packet?: number | null
          price: number
          restaurant_id?: string | null
          share_in_marketplace?: boolean | null
          status?: string | null
          stock?: number | null
          sub_unit?: string | null
          supplier_id: string
          tva?: number | null
          unit: string
          updated_at?: string | null
        }
        Update: {
          barcode?: string | null
          brand?: string | null
          category?: string | null
          created_at?: string | null
          description?: string | null
          id?: string
          image?: string | null
          is_external?: boolean | null
          is_favorite?: boolean
          minimum_order?: string | null
          name?: string
          pieces_per_packet?: number | null
          price?: number
          restaurant_id?: string | null
          share_in_marketplace?: boolean | null
          status?: string | null
          stock?: number | null
          sub_unit?: string | null
          supplier_id?: string
          tva?: number | null
          unit?: string
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "items_restaurant_id_fkey"
            columns: ["restaurant_id"]
            isOneToOne: false
            referencedRelation: "businesses"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "items_supplier_id_fkey"
            columns: ["supplier_id"]
            isOneToOne: false
            referencedRelation: "suppliers"
            referencedColumns: ["id"]
          },
        ]
      }
      kitchen_order_items: {
        Row: {
          id: string
          inventory_item_id: string
          kitchen_order_id: string
          quantity_requested: number
        }
        Insert: {
          id?: string
          inventory_item_id: string
          kitchen_order_id: string
          quantity_requested: number
        }
        Update: {
          id?: string
          inventory_item_id?: string
          kitchen_order_id?: string
          quantity_requested?: number
        }
        Relationships: [
          {
            foreignKeyName: "kitchen_order_items_inventory_item_id_fkey"
            columns: ["inventory_item_id"]
            isOneToOne: false
            referencedRelation: "inventory_items"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "kitchen_order_items_kitchen_order_id_fkey"
            columns: ["kitchen_order_id"]
            isOneToOne: false
            referencedRelation: "kitchen_orders"
            referencedColumns: ["id"]
          },
        ]
      }
      kitchen_orders: {
        Row: {
          approved_by: string | null
          business_id: string
          created_at: string | null
          created_by: string
          id: string
          notes: string | null
          status: string
          updated_at: string | null
        }
        Insert: {
          approved_by?: string | null
          business_id: string
          created_at?: string | null
          created_by: string
          id?: string
          notes?: string | null
          status?: string
          updated_at?: string | null
        }
        Update: {
          approved_by?: string | null
          business_id?: string
          created_at?: string | null
          created_by?: string
          id?: string
          notes?: string | null
          status?: string
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "kitchen_orders_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "businesses"
            referencedColumns: ["id"]
          },
        ]
      }
      message_templates: {
        Row: {
          business_id: string
          created_at: string | null
          id: string
          language: string | null
          name: string
          template: string
          type: string
          updated_at: string | null
        }
        Insert: {
          business_id: string
          created_at?: string | null
          id?: string
          language?: string | null
          name: string
          template: string
          type: string
          updated_at?: string | null
        }
        Update: {
          business_id?: string
          created_at?: string | null
          id?: string
          language?: string | null
          name?: string
          template?: string
          type?: string
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "message_templates_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "businesses"
            referencedColumns: ["id"]
          },
        ]
      }
      messages: {
        Row: {
          attachment_type: string | null
          attachment_url: string | null
          content: string
          conversation_id: string
          created_at: string | null
          duration_seconds: number | null
          file_name: string | null
          id: string
          media_url: string | null
          message_type: string | null
          reply_to_id: string | null
          sender_id: string
          sender_type: string
          status: string
        }
        Insert: {
          attachment_type?: string | null
          attachment_url?: string | null
          content: string
          conversation_id: string
          created_at?: string | null
          duration_seconds?: number | null
          file_name?: string | null
          id?: string
          media_url?: string | null
          message_type?: string | null
          reply_to_id?: string | null
          sender_id: string
          sender_type: string
          status?: string
        }
        Update: {
          attachment_type?: string | null
          attachment_url?: string | null
          content?: string
          conversation_id?: string
          created_at?: string | null
          duration_seconds?: number | null
          file_name?: string | null
          id?: string
          media_url?: string | null
          message_type?: string | null
          reply_to_id?: string | null
          sender_id?: string
          sender_type?: string
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "messages_conversation_id_fkey"
            columns: ["conversation_id"]
            isOneToOne: false
            referencedRelation: "conversations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "messages_reply_to_id_fkey"
            columns: ["reply_to_id"]
            isOneToOne: false
            referencedRelation: "messages"
            referencedColumns: ["id"]
          },
        ]
      }
      notifications: {
        Row: {
          action_url: string | null
          business_id: string
          category: string
          created_at: string | null
          id: string
          item_id: string | null
          message: string | null
          payload: Json | null
          priority: string
          read: boolean
          title: string | null
          type: string
          user_id: string
        }
        Insert: {
          action_url?: string | null
          business_id: string
          category?: string
          created_at?: string | null
          id?: string
          item_id?: string | null
          message?: string | null
          payload?: Json | null
          priority?: string
          read?: boolean
          title?: string | null
          type: string
          user_id: string
        }
        Update: {
          action_url?: string | null
          business_id?: string
          category?: string
          created_at?: string | null
          id?: string
          item_id?: string | null
          message?: string | null
          payload?: Json | null
          priority?: string
          read?: boolean
          title?: string | null
          type?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "notifications_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "businesses"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "notifications_item_id_fkey"
            columns: ["item_id"]
            isOneToOne: false
            referencedRelation: "inventory_items"
            referencedColumns: ["id"]
          },
        ]
      }
      order_activity: {
        Row: {
          actor_type: string
          created_at: string | null
          id: string
          message: string
          order_id: string
        }
        Insert: {
          actor_type: string
          created_at?: string | null
          id?: string
          message: string
          order_id: string
        }
        Update: {
          actor_type?: string
          created_at?: string | null
          id?: string
          message?: string
          order_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "order_activity_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "orders"
            referencedColumns: ["id"]
          },
        ]
      }
      order_items: {
        Row: {
          created_at: string | null
          id: string
          is_in_stock: boolean | null
          order_id: string
          product_id: string
          product_tva: number | null
          quantity: number
          total_price: number
          unit_price: number
        }
        Insert: {
          created_at?: string | null
          id?: string
          is_in_stock?: boolean | null
          order_id: string
          product_id: string
          product_tva?: number | null
          quantity: number
          total_price: number
          unit_price: number
        }
        Update: {
          created_at?: string | null
          id?: string
          is_in_stock?: boolean | null
          order_id?: string
          product_id?: string
          product_tva?: number | null
          quantity?: number
          total_price?: number
          unit_price?: number
        }
        Relationships: [
          {
            foreignKeyName: "order_items_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "orders"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "order_items_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "items"
            referencedColumns: ["id"]
          },
        ]
      }
      order_status_keywords: {
        Row: {
          business_id: string
          created_at: string | null
          id: string
          keyword: string
          language: string | null
          status: string
        }
        Insert: {
          business_id: string
          created_at?: string | null
          id?: string
          keyword: string
          language?: string | null
          status: string
        }
        Update: {
          business_id?: string
          created_at?: string | null
          id?: string
          keyword?: string
          language?: string | null
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "order_status_keywords_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "businesses"
            referencedColumns: ["id"]
          },
        ]
      }
      orders: {
        Row: {
          applied_campaign_id: string | null
          business_id: string
          created_at: string | null
          created_by: string | null
          delivery_date: string
          delivery_time: string
          discount_type:
            | Database["public"]["Enums"]["campaign_discount_type"]
            | null
          discount_value: number | null
          id: string
          inventory_updated: boolean | null
          note: string | null
          status: string
          subtotal: number
          supplier_id: string
          total: number
          total_discount_amount: number | null
          tva_breakdown: Json | null
          vat: number
          whatsapp_cron_processed_at: string | null
        }
        Insert: {
          applied_campaign_id?: string | null
          business_id: string
          created_at?: string | null
          created_by?: string | null
          delivery_date: string
          delivery_time: string
          discount_type?:
            | Database["public"]["Enums"]["campaign_discount_type"]
            | null
          discount_value?: number | null
          id?: string
          inventory_updated?: boolean | null
          note?: string | null
          status?: string
          subtotal?: number
          supplier_id: string
          total?: number
          total_discount_amount?: number | null
          tva_breakdown?: Json | null
          vat?: number
          whatsapp_cron_processed_at?: string | null
        }
        Update: {
          applied_campaign_id?: string | null
          business_id?: string
          created_at?: string | null
          created_by?: string | null
          delivery_date?: string
          delivery_time?: string
          discount_type?:
            | Database["public"]["Enums"]["campaign_discount_type"]
            | null
          discount_value?: number | null
          id?: string
          inventory_updated?: boolean | null
          note?: string | null
          status?: string
          subtotal?: number
          supplier_id?: string
          total?: number
          total_discount_amount?: number | null
          tva_breakdown?: Json | null
          vat?: number
          whatsapp_cron_processed_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "orders_applied_campaign_id_fkey"
            columns: ["applied_campaign_id"]
            isOneToOne: false
            referencedRelation: "campaigns"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "orders_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "businesses"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "orders_created_by_fkey1"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "team_members"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "orders_supplier_id_fkey"
            columns: ["supplier_id"]
            isOneToOne: false
            referencedRelation: "suppliers"
            referencedColumns: ["id"]
          },
        ]
      }
      profiles: {
        Row: {
          business_id: string | null
          full_name: string | null
          id: string
          phone: string | null
          updated_at: string | null
        }
        Insert: {
          business_id?: string | null
          full_name?: string | null
          id: string
          phone?: string | null
          updated_at?: string | null
        }
        Update: {
          business_id?: string | null
          full_name?: string | null
          id?: string
          phone?: string | null
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "fk_business"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "businesses"
            referencedColumns: ["id"]
          },
        ]
      }
      public_images: {
        Row: {
          business_id: string
          category: string | null
          created_at: string | null
          id: string
          is_public: boolean | null
          name: string | null
          owner_id: string
          path: string
        }
        Insert: {
          business_id: string
          category?: string | null
          created_at?: string | null
          id?: string
          is_public?: boolean | null
          name?: string | null
          owner_id: string
          path: string
        }
        Update: {
          business_id?: string
          category?: string | null
          created_at?: string | null
          id?: string
          is_public?: boolean | null
          name?: string | null
          owner_id?: string
          path?: string
        }
        Relationships: [
          {
            foreignKeyName: "public_images_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "businesses"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "public_images_owner_id_fkey"
            columns: ["owner_id"]
            isOneToOne: false
            referencedRelation: "team_members"
            referencedColumns: ["id"]
          },
        ]
      }
      stock_counts: {
        Row: {
          business_id: string
          counted_at: string
          counted_by: string | null
          created_at: string | null
          id: string
          item_id: string
          metadata: Json | null
          quantity: number
          storage_area_id: string
        }
        Insert: {
          business_id: string
          counted_at?: string
          counted_by?: string | null
          created_at?: string | null
          id?: string
          item_id: string
          metadata?: Json | null
          quantity: number
          storage_area_id: string
        }
        Update: {
          business_id?: string
          counted_at?: string
          counted_by?: string | null
          created_at?: string | null
          id?: string
          item_id?: string
          metadata?: Json | null
          quantity?: number
          storage_area_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "stock_counts_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "businesses"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "stock_counts_counted_by_fkey"
            columns: ["counted_by"]
            isOneToOne: false
            referencedRelation: "team_members"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "stock_counts_item_id_fkey"
            columns: ["item_id"]
            isOneToOne: false
            referencedRelation: "inventory_items"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "stock_counts_storage_area_id_fkey"
            columns: ["storage_area_id"]
            isOneToOne: false
            referencedRelation: "storage_areas"
            referencedColumns: ["id"]
          },
        ]
      }
      storage_areas: {
        Row: {
          business_id: string
          created_at: string | null
          description: string | null
          id: string
          image: string | null
          name: string
        }
        Insert: {
          business_id: string
          created_at?: string | null
          description?: string | null
          id?: string
          image?: string | null
          name: string
        }
        Update: {
          business_id?: string
          created_at?: string | null
          description?: string | null
          id?: string
          image?: string | null
          name?: string
        }
        Relationships: [
          {
            foreignKeyName: "storage_areas_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "businesses"
            referencedColumns: ["id"]
          },
        ]
      }
      supplier_customer_relationships: {
        Row: {
          account_number: string | null
          created_at: string
          customer_business_id: string
          description: string | null
          relationship: Database["public"]["Enums"]["supplier_customer_relation"]
          relationship_origin:
            | Database["public"]["Enums"]["relationship_origin_enum"]
            | null
          supplier_business_id: string
          tag: string | null
        }
        Insert: {
          account_number?: string | null
          created_at?: string
          customer_business_id: string
          description?: string | null
          relationship: Database["public"]["Enums"]["supplier_customer_relation"]
          relationship_origin?:
            | Database["public"]["Enums"]["relationship_origin_enum"]
            | null
          supplier_business_id: string
          tag?: string | null
        }
        Update: {
          account_number?: string | null
          created_at?: string
          customer_business_id?: string
          description?: string | null
          relationship?: Database["public"]["Enums"]["supplier_customer_relation"]
          relationship_origin?:
            | Database["public"]["Enums"]["relationship_origin_enum"]
            | null
          supplier_business_id?: string
          tag?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "supplier_customer_relationships_customer_business_id_fkey"
            columns: ["customer_business_id"]
            isOneToOne: false
            referencedRelation: "businesses"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "supplier_customer_relationships_supplier_business_id_fkey"
            columns: ["supplier_business_id"]
            isOneToOne: false
            referencedRelation: "businesses"
            referencedColumns: ["id"]
          },
        ]
      }
      suppliers: {
        Row: {
          banner_url: string | null
          business_id: string | null
          category: string
          city: string | null
          contact_email: string | null
          contact_phone: string | null
          created_at: string | null
          cutoff_time: string | null
          cutoff_time_enabled: boolean | null
          delivery_days: string[] | null
          delivery_days_enabled: boolean | null
          delivery_fee: number | null
          description: string | null
          id: string
          is_internal: boolean | null
          last_active_at: string | null
          last_active_restaurant_id: string | null
          logo: string | null
          min_order_amount: number | null
          name: string
          preferred_contact: string | null
          sales_rep_name: string | null
          status: string | null
          webhook_enabled: boolean | null
          webhook_secret: string | null
          webhook_url: string | null
          website_url: string | null
        }
        Insert: {
          banner_url?: string | null
          business_id?: string | null
          category: string
          city?: string | null
          contact_email?: string | null
          contact_phone?: string | null
          created_at?: string | null
          cutoff_time?: string | null
          cutoff_time_enabled?: boolean | null
          delivery_days?: string[] | null
          delivery_days_enabled?: boolean | null
          delivery_fee?: number | null
          description?: string | null
          id?: string
          is_internal?: boolean | null
          last_active_at?: string | null
          last_active_restaurant_id?: string | null
          logo?: string | null
          min_order_amount?: number | null
          name: string
          preferred_contact?: string | null
          sales_rep_name?: string | null
          status?: string | null
          webhook_enabled?: boolean | null
          webhook_secret?: string | null
          webhook_url?: string | null
          website_url?: string | null
        }
        Update: {
          banner_url?: string | null
          business_id?: string | null
          category?: string
          city?: string | null
          contact_email?: string | null
          contact_phone?: string | null
          created_at?: string | null
          cutoff_time?: string | null
          cutoff_time_enabled?: boolean | null
          delivery_days?: string[] | null
          delivery_days_enabled?: boolean | null
          delivery_fee?: number | null
          description?: string | null
          id?: string
          is_internal?: boolean | null
          last_active_at?: string | null
          last_active_restaurant_id?: string | null
          logo?: string | null
          min_order_amount?: number | null
          name?: string
          preferred_contact?: string | null
          sales_rep_name?: string | null
          status?: string | null
          webhook_enabled?: boolean | null
          webhook_secret?: string | null
          webhook_url?: string | null
          website_url?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "suppliers_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "businesses"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "suppliers_last_active_restaurant_id_fkey"
            columns: ["last_active_restaurant_id"]
            isOneToOne: false
            referencedRelation: "businesses"
            referencedColumns: ["id"]
          },
        ]
      }
      team_members: {
        Row: {
          business_id: string
          created_at: string | null
          email: string | null
          id: string
          invite_code: string | null
          name: string
          phone: string
          role: Database["public"]["Enums"]["app_role"]
          status: string
          uid: string | null
          user_id: string | null
        }
        Insert: {
          business_id: string
          created_at?: string | null
          email?: string | null
          id?: string
          invite_code?: string | null
          name: string
          phone: string
          role?: Database["public"]["Enums"]["app_role"]
          status?: string
          uid?: string | null
          user_id?: string | null
        }
        Update: {
          business_id?: string
          created_at?: string | null
          email?: string | null
          id?: string
          invite_code?: string | null
          name?: string
          phone?: string
          role?: Database["public"]["Enums"]["app_role"]
          status?: string
          uid?: string | null
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "team_members_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "businesses"
            referencedColumns: ["id"]
          },
        ]
      }
      trigger_logs: {
        Row: {
          action: string
          created_at: string | null
          details: Json | null
          id: number
          record_id: string
          table_name: string
          trigger_name: string
        }
        Insert: {
          action: string
          created_at?: string | null
          details?: Json | null
          id?: number
          record_id: string
          table_name: string
          trigger_name: string
        }
        Update: {
          action?: string
          created_at?: string | null
          details?: Json | null
          id?: number
          record_id?: string
          table_name?: string
          trigger_name?: string
        }
        Relationships: []
      }
      tva_categories: {
        Row: {
          business_id: string
          id: string
          name: string
          rate: number
        }
        Insert: {
          business_id: string
          id?: string
          name: string
          rate: number
        }
        Update: {
          business_id?: string
          id?: string
          name?: string
          rate?: number
        }
        Relationships: [
          {
            foreignKeyName: "tva_categories_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "businesses"
            referencedColumns: ["id"]
          },
        ]
      }
      twilio_message_sid_mappings: {
        Row: {
          conversation_id: string
          is_clarification_request: boolean | null
          outbound_message_log_id: string | null
          restaurant_id: string
          sent_at: string | null
          supplier_id: string
          twilio_message_sid: string
        }
        Insert: {
          conversation_id: string
          is_clarification_request?: boolean | null
          outbound_message_log_id?: string | null
          restaurant_id: string
          sent_at?: string | null
          supplier_id: string
          twilio_message_sid: string
        }
        Update: {
          conversation_id?: string
          is_clarification_request?: boolean | null
          outbound_message_log_id?: string | null
          restaurant_id?: string
          sent_at?: string | null
          supplier_id?: string
          twilio_message_sid?: string
        }
        Relationships: [
          {
            foreignKeyName: "twilio_message_sid_mappings_conversation_id_fkey"
            columns: ["conversation_id"]
            isOneToOne: false
            referencedRelation: "conversations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "twilio_message_sid_mappings_outbound_message_log_id_fkey"
            columns: ["outbound_message_log_id"]
            isOneToOne: false
            referencedRelation: "external_message_logs"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "twilio_message_sid_mappings_restaurant_id_fkey"
            columns: ["restaurant_id"]
            isOneToOne: false
            referencedRelation: "businesses"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "twilio_message_sid_mappings_supplier_id_fkey"
            columns: ["supplier_id"]
            isOneToOne: false
            referencedRelation: "suppliers"
            referencedColumns: ["id"]
          },
        ]
      }
      unit_conversions: {
        Row: {
          conversion_factor: number
          created_at: string | null
          from_unit_id: string
          id: string
          to_unit_id: string
        }
        Insert: {
          conversion_factor: number
          created_at?: string | null
          from_unit_id: string
          id?: string
          to_unit_id: string
        }
        Update: {
          conversion_factor?: number
          created_at?: string | null
          from_unit_id?: string
          id?: string
          to_unit_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "unit_conversions_from_unit_id_fkey"
            columns: ["from_unit_id"]
            isOneToOne: false
            referencedRelation: "units"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "unit_conversions_to_unit_id_fkey"
            columns: ["to_unit_id"]
            isOneToOne: false
            referencedRelation: "units"
            referencedColumns: ["id"]
          },
        ]
      }
      units: {
        Row: {
          base_unit_id: string | null
          category: string | null
          code: string
          conversion_factor: number | null
          created_at: string | null
          id: string
          name: string
        }
        Insert: {
          base_unit_id?: string | null
          category?: string | null
          code: string
          conversion_factor?: number | null
          created_at?: string | null
          id?: string
          name: string
        }
        Update: {
          base_unit_id?: string | null
          category?: string | null
          code?: string
          conversion_factor?: number | null
          created_at?: string | null
          id?: string
          name?: string
        }
        Relationships: [
          {
            foreignKeyName: "units_base_unit_id_fkey"
            columns: ["base_unit_id"]
            isOneToOne: false
            referencedRelation: "units"
            referencedColumns: ["id"]
          },
        ]
      }
      waste_logs: {
        Row: {
          business_id: string
          created_at: string | null
          date: string | null
          id: string
          item_id: string
          quantity: number
          type: string
          value: number
        }
        Insert: {
          business_id: string
          created_at?: string | null
          date?: string | null
          id?: string
          item_id: string
          quantity: number
          type: string
          value: number
        }
        Update: {
          business_id?: string
          created_at?: string | null
          date?: string | null
          id?: string
          item_id?: string
          quantity?: number
          type?: string
          value?: number
        }
        Relationships: [
          {
            foreignKeyName: "waste_logs_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "businesses"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "waste_logs_item_id_fkey"
            columns: ["item_id"]
            isOneToOne: false
            referencedRelation: "inventory_items"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      approve_internal_order: {
        Args: { p_order_id: string }
        Returns: undefined
      }
      approve_kitchen_order: {
        Args: { p_kitchen_order_id: string }
        Returns: undefined
      }
      business_has_role: {
        Args: {
          p_business_id: string
          p_role_name: Database["public"]["Enums"]["app_role"]
        }
        Returns: boolean
      }
      cancel_order: { Args: { order_id_param: string }; Returns: undefined }
      create_inventory_alert: {
        Args: {
          p_alert_type: string
          p_business_id: string
          p_item_id: string
          p_metadata: Json
        }
        Returns: undefined
      }
      create_order: {
        Args: {
          p_business_id: string
          p_delivery_date: string
          p_delivery_time: string
          p_items: Json
          p_note: string
          p_subtotal: number
          p_supplier_id: string
          p_total: number
          p_vat: number
        }
        Returns: Json
      }
      create_order_with_items:
        | { Args: { items_data: Json; order_data: Json }; Returns: string }
        | {
            Args: {
              p_business_id: string
              p_delivery_date: string
              p_delivery_time: string
              p_notes: string
              p_order_items: Json
              p_placed_by: string
              p_status: string
              p_subtotal: number
              p_supplier_id: string
              p_total: number
              p_vat: number
            }
            Returns: {
              applied_campaign_id: string | null
              business_id: string
              created_at: string | null
              created_by: string | null
              delivery_date: string
              delivery_time: string
              discount_type:
                | Database["public"]["Enums"]["campaign_discount_type"]
                | null
              discount_value: number | null
              id: string
              inventory_updated: boolean | null
              note: string | null
              status: string
              subtotal: number
              supplier_id: string
              total: number
              total_discount_amount: number | null
              tva_breakdown: Json | null
              vat: number
              whatsapp_cron_processed_at: string | null
            }
            SetofOptions: {
              from: "*"
              to: "orders"
              isOneToOne: true
              isSetofReturn: false
            }
          }
      create_product:
        | {
            Args: {
              p_brand: string
              p_category: string
              p_description: string
              p_image: string
              p_is_external: boolean
              p_minimum_order: string
              p_name: string
              p_price: number
              p_restaurant_id: string
              p_supplier_id: string
              p_unit: string
            }
            Returns: Json
          }
        | {
            Args: {
              p_brand: string
              p_category: string
              p_description: string
              p_image: string
              p_is_external: boolean
              p_minimum_order: string
              p_name: string
              p_price: number
              p_restaurant_id: string
              p_supplier_id: string
              p_tva: number
              p_unit: string
            }
            Returns: Json
          }
        | {
            Args: {
              p_brand?: string
              p_category?: string
              p_description?: string
              p_image?: string
              p_is_external?: boolean
              p_minimum_order?: string
              p_name: string
              p_pieces_per_packet?: number
              p_price: number
              p_restaurant_id: string
              p_sub_unit?: string
              p_supplier_id: string
              p_tva?: number
              p_unit: string
            }
            Returns: {
              barcode: string | null
              brand: string | null
              category: string | null
              created_at: string | null
              description: string | null
              id: string
              image: string | null
              is_external: boolean | null
              is_favorite: boolean
              minimum_order: string | null
              name: string
              pieces_per_packet: number | null
              price: number
              restaurant_id: string | null
              share_in_marketplace: boolean | null
              status: string | null
              stock: number | null
              sub_unit: string | null
              supplier_id: string
              tva: number | null
              unit: string
              updated_at: string | null
            }
            SetofOptions: {
              from: "*"
              to: "items"
              isOneToOne: true
              isSetofReturn: false
            }
          }
      get_campaign_analytics: { Args: { p_campaign_id: string }; Returns: Json }
      get_campaign_product_performance: {
        Args: { p_campaign_id: string }
        Returns: {
          product_id: string
          product_name: string
          total_orders: number
          total_sales: number
        }[]
      }
      get_campaigns_with_stats: {
        Args: { p_business_id: string }
        Returns: {
          business_id: string
          clicked: number
          clickedPercentage: number
          created_at: string
          discount_type: Database["public"]["Enums"]["campaign_discount_type"]
          discount_value: number
          end_date: string
          id: string
          image_url: string
          message: string
          placedOrder: number
          placedOrderPercentage: number
          promotedProducts: number
          recipients: number
          revenue: number
          start_date: string
          status: Database["public"]["Enums"]["campaign_status_type"]
          title: string
          updated_at: string
          viewed: number
          viewedPercentage: number
        }[]
      }
      handle_chat_message_log: {
        Args: {
          p_content?: string
          p_direction: string
          p_media_url?: string
          p_reply_to_twilio_message_sid?: string
          p_restaurant_id: string
          p_sender_id?: string
          p_supplier_id: string
          p_transcription?: string
          p_twilio_message_sid?: string
        }
        Returns: Json
      }
      handle_incoming_message:
        | {
            Args: {
              p_business_id: string
              p_content?: string
              p_direction?: string
              p_last_message?: string
              p_media_url?: string
              p_message_id?: string
              p_order_id?: string
              p_supplier_id: string
            }
            Returns: undefined
          }
        | {
            Args: {
              p_business_id: string
              p_content: string
              p_last_message: string
              p_media_url: string
              p_message_id: string
              p_supplier_id: string
            }
            Returns: undefined
          }
        | {
            Args: {
              p_business_id: string
              p_content: string
              p_direction?: string
              p_last_message: string
              p_media_url: string
              p_message_id: string
              p_supplier_id: string
            }
            Returns: undefined
          }
      has_access_to_business: {
        Args: {
          p_allowed_roles: Database["public"]["Enums"]["app_role"][]
          p_business_id: string
        }
        Returns: boolean
      }
      is_accepted_member: { Args: { p_business_id: string }; Returns: boolean }
      is_business_owner: { Args: { p_business_id: string }; Returns: boolean }
      is_module_enabled: {
        Args: {
          p_business_id: string
          p_module_name: Database["public"]["Enums"]["business_module"]
        }
        Returns: boolean
      }
      is_owner: { Args: { p_business_id: string }; Returns: boolean }
      is_restaurant_business: {
        Args: { p_business_id: string }
        Returns: boolean
      }
      is_valid_uuid: { Args: { str: string }; Returns: boolean }
      log_waste: {
        Args: { p_item_id: string; p_quantity: number; p_reason: string }
        Returns: undefined
      }
      process_pending_orders_cron: { Args: never; Returns: undefined }
      set_item_favorite_status: {
        Args: {
          p_business_id: string
          p_is_favorite: boolean
          p_item_id: string
        }
        Returns: undefined
      }
      update_order_with_items: {
        Args: { p_items_data: Json; p_order_data: Json; p_order_id: string }
        Returns: undefined
      }
    }
    Enums: {
      app_role: "owner" | "admin" | "staff" | "chef" | "contributor"
      business_module:
        | "authentication"
        | "team_management"
        | "supplier_orders"
        | "inventory_control"
        | "marketplace"
        | "communication"
      campaign_discount_type: "percentage" | "saving"
      campaign_event_type: "view" | "click" | "order"
      campaign_status_type:
        | "draft"
        | "scheduled"
        | "active"
        | "completed"
        | "cancelled"
      relationship_origin_enum: "supplier_invited" | "restaurant_ordered"
      supplier_customer_relation: "transactional" | "invited"
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] &
        DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] &
        DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R
      }
      ? R
      : never
    : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I
      }
      ? I
      : never
    : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U
      }
      ? U
      : never
    : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  public: {
    Enums: {
      app_role: ["owner", "admin", "staff", "chef", "contributor"],
      business_module: [
        "authentication",
        "team_management",
        "supplier_orders",
        "inventory_control",
        "marketplace",
        "communication",
      ],
      campaign_discount_type: ["percentage", "saving"],
      campaign_event_type: ["view", "click", "order"],
      campaign_status_type: [
        "draft",
        "scheduled",
        "active",
        "completed",
        "cancelled",
      ],
      relationship_origin_enum: ["supplier_invited", "restaurant_ordered"],
      supplier_customer_relation: ["transactional", "invited"],
    },
  },
} as const
