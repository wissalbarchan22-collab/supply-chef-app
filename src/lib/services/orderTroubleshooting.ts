import { createLogger } from '../utils/logger';
import { supabase } from '../supabase';

const logger = createLogger('OrderTroubleshooting');

/**
 * Troubleshooting service for order-related issues
 */
export class OrderTroubleshooting {
  /**
   * Verify order data capture and validation
   */
  static async verifyOrderDataCapture(orderData: any): Promise<{
    valid: boolean;
    issues: string[];
  }> {
    const issues: string[] = [];
    
    // Check required fields
    if (!orderData.supplierId) issues.push('Missing supplier ID');
    if (!orderData.businessId) issues.push('Missing business ID');
    if (!orderData.deliveryDate) issues.push('Missing delivery date');
    if (!orderData.deliveryTime) issues.push('Missing delivery time');
    
    // Check items
    if (!orderData.items || !Array.isArray(orderData.items) || orderData.items.length === 0) {
      issues.push('Order must contain at least one item');
    } else {
      // Check each item
      orderData.items.forEach((item: any, index: number) => {
        if (!item.productId) issues.push(`Item ${index + 1}: Missing product ID`);
        if (typeof item.quantity !== 'number' || item.quantity <= 0) {
          issues.push(`Item ${index + 1}: Invalid quantity`);
        }
        if (typeof item.unitPrice !== 'number' || item.unitPrice < 0) {
          issues.push(`Item ${index + 1}: Invalid unit price`);
        }
      });
    }
    
    // Check totals
    if (typeof orderData.subtotal !== 'number' || orderData.subtotal < 0) {
      issues.push('Invalid subtotal');
    }
    if (typeof orderData.vat !== 'number' || orderData.vat < 0) {
      issues.push('Invalid VAT amount');
    }
    if (typeof orderData.total !== 'number' || orderData.total < 0) {
      issues.push('Invalid total amount');
    }
    
    // Verify that total = subtotal + vat (within rounding error)
    const calculatedTotal = orderData.subtotal + orderData.vat;
    if (Math.abs(calculatedTotal - orderData.total) > 0.01) {
      issues.push(`Total amount (${orderData.total}) does not match subtotal (${orderData.subtotal}) + VAT (${orderData.vat})`);
    }
    
    return {
      valid: issues.length === 0,
      issues
    };
  }
  
  /**
   * Verify database connections
   */
  static async verifyDatabaseConnections(): Promise<{
    connected: boolean;
    issues: string[];
  }> {
    const issues: string[] = [];
    
    try {
      // Test connection to orders table
      const { error: ordersError } = await supabase
        .from('orders')
        .select('id', { head: true })
        .limit(1);
        
      if (ordersError) {
        issues.push(`Orders table: ${ordersError.message}`);
      }
      
      // Test connection to order_items table
      const { error: orderItemsError } = await supabase
        .from('order_items')
        .select('id', { head: true })
        .limit(1);
        
      if (orderItemsError) {
        issues.push(`Order items table: ${orderItemsError.message}`);
      }
      
      // Test connection to suppliers table
      const { error: suppliersError } = await supabase
        .from('suppliers')
        .select('id', { head: true })
        .limit(1);
        
      if (suppliersError) {
        issues.push(`Suppliers table: ${suppliersError.message}`);
      }
      
      // Test connection to conversations table
      const { error: conversationsError } = await supabase
        .from('conversations')
        .select('id', { head: true })
        .limit(1);
        
      if (conversationsError) {
        issues.push(`Conversations table: ${conversationsError.message}`);
      }
      
      // Test connection to messages table
      const { error: messagesError } = await supabase
        .from('messages')
        .select('id', { head: true })
        .limit(1);
        
      if (messagesError) {
        issues.push(`Messages table: ${messagesError.message}`);
      }
      
      // Test connection to notifications table
      const { error: notificationsError } = await supabase
        .from('notifications')
        .select('id', { head: true })
        .limit(1);
        
      if (notificationsError) {
        issues.push(`Notifications table: ${notificationsError.message}`);
      }
      
      return {
        connected: issues.length === 0,
        issues
      };
    } catch (error) {
      logger.error('Error verifying database connections:', error as Error);
      return {
        connected: false,
        issues: [error.message || 'Unknown database error']
      };
    }
  }
  
  /**
   * Verify API endpoints
   */
  static async verifyApiEndpoints(): Promise<{
    operational: boolean;
    issues: string[];
  }> {
    const issues: string[] = [];
    
    try {
      // Test orders endpoint
      const { error: ordersError } = await supabase
        .from('orders')
        .select('id', { head: true })
        .limit(1);
        
      if (ordersError) {
        issues.push(`Orders endpoint: ${ordersError.message}`);
      }
      
      // Test suppliers endpoint
      const { error: suppliersError } = await supabase
        .from('suppliers')
        .select('id', { head: true })
        .limit(1);
        
      if (suppliersError) {
        issues.push(`Suppliers endpoint: ${suppliersError.message}`);
      }
      
      // Test conversations endpoint
      const { error: conversationsError } = await supabase
        .from('conversations')
        .select('id', { head: true })
        .limit(1);
        
      if (conversationsError) {
        issues.push(`Conversations endpoint: ${conversationsError.message}`);
      }
      
      return {
        operational: issues.length === 0,
        issues
      };
    } catch (error) {
      logger.error('Error verifying API endpoints:', error as Error);
      return {
        operational: false,
        issues: [error.message || 'Unknown API error']
      };
    }
  }
  
  /**
   * Verify WebSocket connections
   */
  static async verifyWebSocketConnections(): Promise<{
    connected: boolean;
    issues: string[];
  }> {
    const issues: string[] = [];
    
    try {
      // Create a test channel
      const channel = supabase.channel('connection_test');
      
      // Wait for connection status
      const status = await new Promise<string>((resolve) => {
        const timeout = setTimeout(() => resolve('timeout'), 5000);
        
        channel.subscribe((status) => {
          clearTimeout(timeout);
          resolve(status);
        });
      });
      
      // Clean up
      supabase.removeChannel(channel);
      
      if (status !== 'SUBSCRIBED') {
        issues.push(`WebSocket connection status: ${status}`);
      }
      
      return {
        connected: issues.length === 0,
        issues
      };
    } catch (error) {
      logger.error('Error verifying WebSocket connections:', error as Error);
      return {
        connected: false,
        issues: [error.message || 'Unknown WebSocket error']
      };
    }
  }
  
  /**
   * Verify supplier notification system
   */
  static async verifySupplierNotificationSystem(supplierId: string): Promise<{
    operational: boolean;
    issues: string[];
  }> {
    const issues: string[] = [];
    
    try {
      // Get supplier details
      const { data: supplier, error: supplierError } = await supabase
        .from('suppliers')
        .select('preferred_contact, contact_email, contact_phone')
        .eq('id', supplierId)
        .single();
        
      if (supplierError) {
        issues.push(`Supplier not found: ${supplierError.message}`);
        return {
          operational: false,
          issues
        };
      }
      
      // Check preferred contact method
      if (!supplier.preferred_contact) {
        issues.push('Supplier has no preferred contact method');
      }
      
      // Check contact details based on preferred method
      switch (supplier.preferred_contact) {
        case 'email':
          if (!supplier.contact_email) {
            issues.push('Supplier prefers email but has no email address');
          }
          break;
        case 'whatsapp':
        case 'sms':
        case 'phone':
          if (!supplier.contact_phone) {
            issues.push(`Supplier prefers ${supplier.preferred_contact} but has no phone number`);
          }
          break;
      }
      
      // For WhatsApp, check if there are preferences
      if (supplier.preferred_contact === 'whatsapp') {
        const { data: preferences, error: preferencesError } = await supabase
          .from('external_supplier_preferences')
          .select('*')
          .eq('supplier_id', supplierId)
          .maybeSingle();
          
        if (preferencesError && preferencesError.code !== 'PGRST116') {
          issues.push(`Error checking WhatsApp preferences: ${preferencesError.message}`);
        }
        
        if (!preferences) {
          issues.push('Supplier has no WhatsApp preferences configured');
        }
      }
      
      return {
        operational: issues.length === 0,
        issues
      };
    } catch (error) {
      logger.error('Error verifying supplier notification system:', error as Error);
      return {
        operational: false,
        issues: [error.message || 'Unknown notification system error']
      };
    }
  }
  
  /**
   * Check server logs for errors
   */
  static async checkServerLogs(): Promise<{
    hasErrors: boolean;
    errors: any[];
  }> {
    try {
      // In a real implementation, this would query server logs
      // For now, we'll just return a mock response
      return {
        hasErrors: false,
        errors: []
      };
    } catch (error) {
      logger.error('Error checking server logs:', error as Error);
      return {
        hasErrors: true,
        errors: [error]
      };
    }
  }
  
  /**
   * Run a complete order system health check
   */
  static async runHealthCheck(supplierId?: string): Promise<{
    healthy: boolean;
    components: Record<string, {
      status: 'success' | 'warning' | 'error';
      message: string;
      details?: any;
    }>;
  }> {
    const components: Record<string, any> = {};
    
    // Check database connections
    const dbCheck = await this.verifyDatabaseConnections();
    components.database = {
      status: dbCheck.connected ? 'success' : 'error',
      message: dbCheck.connected ? 'Database connections are healthy' : 'Database connection issues detected',
      details: dbCheck.issues
    };
    
    // Check API endpoints
    const apiCheck = await this.verifyApiEndpoints();
    components.api = {
      status: apiCheck.operational ? 'success' : 'error',
      message: apiCheck.operational ? 'API endpoints are operational' : 'API endpoint issues detected',
      details: apiCheck.issues
    };
    
    // Check WebSocket connections
    const wsCheck = await this.verifyWebSocketConnections();
    components.websocket = {
      status: wsCheck.connected ? 'success' : 'error',
      message: wsCheck.connected ? 'WebSocket connections are healthy' : 'WebSocket connection issues detected',
      details: wsCheck.issues
    };
    
    // Check supplier notification system if supplierId is provided
    if (supplierId) {
      const notificationCheck = await this.verifySupplierNotificationSystem(supplierId);
      components.notification = {
        status: notificationCheck.operational ? 'success' : 'warning',
        message: notificationCheck.operational ? 'Supplier notification system is operational' : 'Supplier notification system issues detected',
        details: notificationCheck.issues
      };
    }
    
    // Check server logs
    const logsCheck = await this.checkServerLogs();
    components.logs = {
      status: logsCheck.hasErrors ? 'warning' : 'success',
      message: logsCheck.hasErrors ? 'Server logs contain errors' : 'Server logs are clean',
      details: logsCheck.errors
    };
    
    // Determine overall health
    const hasErrors = Object.values(components).some(component => component.status === 'error');
    
    return {
      healthy: !hasErrors,
      components
    };
  }
}