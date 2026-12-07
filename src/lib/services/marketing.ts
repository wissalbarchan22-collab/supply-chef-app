import { supabase } from '../supabase/client';
import { Campaign } from '../types';
// ✅ NEW: import NotificationService
import { NotificationService } from './notifications';

// ─────────────────────────────────────────────────────────
//  LOCALLY DEFINED TYPES (previously broken imports)
// ─────────────────────────────────────────────────────────

interface CampaignProduct {
  id:          string;
  campaign_id: string;
  product_id:  string;
  [key: string]: unknown;
}

interface CampaignTarget {
  id:                   string;
  campaign_id:          string;
  customer_business_id: string;
  [key: string]: unknown;
}

interface SupplierCustomerRelationship {
  id:                   string;
  supplier_business_id: string;
  customer_business_id: string;
  relationship_origin?: string;
  [key: string]: unknown;
}

// ─────────────────────────────────────────────────────────
//  TYPES
// ─────────────────────────────────────────────────────────

interface KPI {
  recipients: number;
  impressions: number;
  clicks: number;
  orders: number;
  revenue: number;
}

interface CustomerInsight {
  customer_id: string;
  customer_name: string;
  total_orders: number;
  total_spend: number;
}

interface CampaignInsightsData {
  kpis: KPI;
  customers: CustomerInsight[];
}

interface CustomerAggregates {
  [key: string]: CustomerInsight;
}

interface ProductInsight {
  product_id: string;
  product_name: string;
  total_orders: number;
  total_revenue: number;
}

// ─────────────────────────────────────────────────────────
//  NOTIFICATION HELPERS
// ─────────────────────────────────────────────────────────

async function notifyTargetsOnCampaignLive(campaignId: string, campaignName: string): Promise<void> {
  try {
    const { data: targets, error } = await supabase
      .from('campaign_targets')
      .select('customer_business_id')
      .eq('campaign_id', campaignId);

    if (error || !targets?.length) return;

    for (const target of targets) {
      try {
        const { data: biz } = await supabase
          .from('businesses')
          .select('user_id')
          .eq('id', target.customer_business_id)
          .single();

        if (!biz?.user_id) continue;

        const { count } = await supabase
          .from('notifications')
          .select('id', { count: 'exact' })
          .eq('business_id', target.customer_business_id)
          .eq('type', 'promo_available')
          .eq('read', false)
          .contains('payload', { campaignId });

        if (count && count > 0) continue;

        await NotificationService.notifyMarketing(
          { business_id: target.customer_business_id, user_id: biz.user_id },
          'promo_available',
          { promoName: campaignName },
          `/campaigns/${campaignId}`,
        );
      } catch (e) {
        console.error(`notifyTargetsOnCampaignLive: failed for business ${target.customer_business_id}`, e);
      }
    }
  } catch (e) {
    console.error('notifyTargetsOnCampaignLive failed (non-blocking):', e);
  }
}

async function notifyExpiringCampaignTargets(campaignId: string, campaignName: string): Promise<void> {
  try {
    const { data: targets, error } = await supabase
      .from('campaign_targets')
      .select('customer_business_id')
      .eq('campaign_id', campaignId);

    if (error || !targets?.length) return;

    for (const target of targets) {
      try {
        const { data: biz } = await supabase
          .from('businesses')
          .select('user_id')
          .eq('id', target.customer_business_id)
          .single();

        if (!biz?.user_id) continue;

        const todayStart = new Date();
        todayStart.setHours(0, 0, 0, 0);

        const { count } = await supabase
          .from('notifications')
          .select('id', { count: 'exact' })
          .eq('business_id', target.customer_business_id)
          .eq('type', 'campaign_ending')
          .gte('created_at', todayStart.toISOString())
          .contains('payload', { campaignId });

        if (count && count > 0) continue;

        await NotificationService.notifyMarketing(
          { business_id: target.customer_business_id, user_id: biz.user_id },
          'campaign_ending',
          { promoName: campaignName },
          `/campaigns/${campaignId}`,
        );
      } catch (e) {
        console.error(`notifyExpiringCampaignTargets: failed for business ${target.customer_business_id}`, e);
      }
    }
  } catch (e) {
    console.error('notifyExpiringCampaignTargets failed (non-blocking):', e);
  }
}

// ─────────────────────────────────────────────────────────
//  SERVICE
// ─────────────────────────────────────────────────────────

export class MarketingService {

  static async createCampaign(
    campaignData: Omit<Campaign, 'id' | 'created_at' | 'updated_at'>,
  ): Promise<Campaign> {
    const { data, error } = await supabase
      .from('campaigns')
      .insert([campaignData])
      .select()
      .single();

    if (error) { console.error('Error creating campaign:', error); throw error; }
    return data;
  }

  static async updateCampaign(campaignId: string, updates: Partial<Campaign>): Promise<Campaign> {
    const { data, error } = await supabase
      .from('campaigns')
      .update(updates)
      .eq('id', campaignId)
      .select()
      .single();

    if (error) { console.error('Error updating campaign:', error); throw error; }
    return data;
  }

  static async getCampaignById(campaignId: string): Promise<Campaign> {
    const { data, error } = await supabase.from('campaigns').select('*').eq('id', campaignId).single();
    if (error) throw error;
    return data;
  }

  static async getCampaigns(businessId: string): Promise<Campaign[]> {
    const { data, error } = await supabase.rpc('get_campaigns_with_stats', { p_business_id: businessId });
    if (error) { console.error('Error fetching campaigns with stats:', error); throw error; }
    return (data as Campaign[]) || [];
  }

  static async activateCampaign(campaignId: string): Promise<Campaign> {
    const { data: existing, error: fetchError } = await supabase
      .from('campaigns')
      .select('end_date, name')
      .eq('id', campaignId)
      .single();

    if (fetchError) { console.error('Error fetching campaign before activation:', fetchError); throw fetchError; }
    if (existing?.end_date && new Date(existing.end_date) <= new Date()) throw new Error('CAMPAIGN_EXPIRED');

    const { data, error } = await supabase
      .from('campaigns')
      .update({ status: 'active', start_date: new Date().toISOString() })
      .eq('id', campaignId)
      .select()
      .single();

    if (error) { console.error('Error activating campaign:', error); throw error; }

    notifyTargetsOnCampaignLive(campaignId, existing?.name ?? '').catch(() => {});

    return data;
  }

  static async deactivateCampaign(campaignId: string): Promise<Campaign> {
    const { data, error } = await supabase
      .from('campaigns')
      .update({ status: 'draft' })
      .eq('id', campaignId)
      .select()
      .single();

    if (error) { console.error('Error deactivating campaign:', error); throw error; }
    return data;
  }

  static async updateCampaignStatus(
    campaignId: string,
    status: Campaign['status'],
    extraFields?: Partial<Pick<Campaign, 'start_date' | 'end_date'>>,
  ): Promise<Campaign> {
    const { data, error } = await supabase
      .from('campaigns')
      .update({ status, ...extraFields })
      .eq('id', campaignId)
      .select()
      .single();

    if (error) { console.error('Error updating campaign status:', error); throw error; }

    if (status === 'active') {
      notifyTargetsOnCampaignLive(campaignId, data?.name ?? '').catch(() => {});
    }

    return data;
  }

  static async syncScheduledCampaigns(businessId: string): Promise<void> {
    const now = new Date().toISOString();

    const { error } = await supabase
      .from('campaigns')
      .update({ status: 'active' })
      .eq('business_id', businessId)
      .eq('status', 'scheduled')
      .lte('start_date', now)
      .gt('end_date', now);

    if (error) console.warn('syncScheduledCampaigns warning:', error);

    await this.checkExpiringCampaigns(businessId);
  }

  static async checkExpiringCampaigns(businessId: string): Promise<void> {
    try {
      const now = new Date();
      const in24h = new Date(now.getTime() + 24 * 60 * 60 * 1000).toISOString();

      const { data: expiring, error } = await supabase
        .from('campaigns')
        .select('id, name')
        .eq('business_id', businessId)
        .eq('status', 'active')
        .lte('end_date', in24h)
        .gt('end_date', now.toISOString());

      if (error || !expiring?.length) return;

      for (const campaign of expiring) {
        notifyExpiringCampaignTargets(campaign.id, campaign.name).catch(() => {});
      }
    } catch (e) {
      console.warn('checkExpiringCampaigns failed (non-blocking):', e);
    }
  }

  static async getCampaignProducts(campaignId: string): Promise<any[]> {
    const { data, error } = await supabase
      .from('campaign_products')
      .select(`*, product:items (*)`)
      .eq('campaign_id', campaignId);

    if (error) { console.error('Error fetching campaign products:', error); throw error; }
    return (data || []).map((item: any) => item.product);
  }

  static async addProductsToCampaign(campaignId: string, productIds: string[]): Promise<CampaignProduct[]> {
    const productsToInsert = productIds.map(productId => ({ campaign_id: campaignId, product_id: productId }));
    const { data, error } = await supabase.from('campaign_products').insert(productsToInsert).select();
    if (error) { console.error('Error adding products to campaign:', error); throw error; }
    return (data || []) as CampaignProduct[];
  }

  static async getCustomersForSupplier(supplierId: string): Promise<SupplierCustomerRelationship[]> {
    const { data, error } = await supabase
      .from('supplier_customer_relationships')
      .select(`*, customer:businesses!customer_business_id (*)`)
      .eq('supplier_business_id', supplierId);

    if (error) { console.error('Error fetching customers for supplier:', error); throw error; }
    return (data || []) as SupplierCustomerRelationship[];
  }

  static async targetCustomersForCampaign(campaignId: string, customerIds: string[]): Promise<CampaignTarget[]> {
    const targetsToInsert = customerIds.map(customerId => ({
      campaign_id: campaignId,
      customer_business_id: customerId,
    }));

    const { data, error } = await supabase.from('campaign_targets').insert(targetsToInsert).select();
    if (error) { console.error('Error targeting customers for campaign:', error); throw error; }
    return (data || []) as CampaignTarget[];
  }

  static async logCampaignEvent(eventData: {
    campaign_id: string;
    customer_business_id: string;
    event_type: 'view' | 'click' | 'order';
    order_id?: string;
  }): Promise<void> {
    const { error } = await supabase.from('campaign_insights').insert([eventData]);
    if (error) { console.error('Error logging campaign event:', error); throw error; }
  }

  static async getCampaignInsights(campaignId: string): Promise<CampaignInsightsData> {
    const { data, error } = await supabase.from('campaign_insights').select('*').eq('campaign_id', campaignId);
    if (error) { console.error('Error fetching campaign insights:', error); throw error; }

    if (!data) return { kpis: { recipients: 0, impressions: 0, clicks: 0, orders: 0, revenue: 0 }, customers: [] };

    const typedData = data as Array<{
      customer_business_id: string | null;
      event_type: string;
    }>;

    const kpis: KPI = {
      recipients:  new Set(typedData.map(i => i.customer_business_id).filter(Boolean)).size,
      impressions: typedData.filter(d => d.event_type === 'view').length,
      clicks:      typedData.filter(d => d.event_type === 'click').length,
      orders:      typedData.filter(d => d.event_type === 'order').length,
      revenue: 0,
    };

    const customerAggregates = typedData.reduce((acc: CustomerAggregates, insight) => {
      if (!insight.customer_business_id) return acc;
      const id = insight.customer_business_id;
      if (!acc[id]) acc[id] = { customer_id: id, customer_name: `Customer ${id.substring(0, 5)}...`, total_orders: 0, total_spend: 0 };
      if (insight.event_type === 'order') acc[id].total_orders++;
      return acc;
    }, {} as CustomerAggregates);

    return { kpis, customers: Object.values(customerAggregates) };
  }

  static async getCampaignProductInsights(campaignId: string): Promise<ProductInsight[]> {
    const { data: products, error: productsError } = await supabase
      .from('campaign_products')
      .select(`product:items (id, name)`)
      .eq('campaign_id', campaignId);

    if (productsError) { console.error('Error fetching campaign products:', productsError); throw productsError; }
    if (!products) return [];

    return Promise.all(
      products.map(async (item: any) => {
        const product = item.product as any;
        const { data: orderData, error: orderError } = await supabase
          .from('order_items')
          .select('order_id')
          .eq('item_id', product.id)
          .eq('order.campaign_id', campaignId);

        if (orderError) return { product_id: product.id, product_name: product.name, total_orders: 0, total_revenue: 0 };

        const typedOrderData = (orderData || []) as Array<{ order_id: string }>;
        const uniqueOrderIds = new Set(typedOrderData.map(od => od.order_id));
        const totalRevenue = (orderData as any[]).reduce((sum, oi) => sum + ((oi.price ?? 0) * (oi.quantity ?? 0)), 0);
        return { product_id: product.id, product_name: product.name, total_orders: uniqueOrderIds.size, total_revenue: totalRevenue };
      }),
    );
  }
}