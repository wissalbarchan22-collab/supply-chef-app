import { supabase } from '../supabase';
import { differenceInDays } from 'date-fns';

// Interface for the data needed from an inventory item to calculate alerts
interface InventoryItemForAlerts {
  id: string;
  name: string;
  quantity: number;
  unit: string;
  threshold: number | null; // Minimum level
  par_level: number | null;
  end_date: string | null; // Expiry date
  notifications_enabled: boolean;
  business_id: string; // Add business_id here
}

// Interface for an alert notification object to be stored
interface AlertNotification {
  type: 'critical_low_stock' | 'low_stock' | 'overstock' | 'expiring_soon';
  payload: { [key: string]: any }; // JSONB payload for dynamic data
}

// Helper function to calculate days until expiry
const calculateDaysUntilExpiry = (expiryDateString: string | null): number | null => {
  if (!expiryDateString) return null;
  try {
    const expiryDate = new Date(expiryDateString);
    const today = new Date();
     // Set time to midnight for accurate day difference
    expiryDate.setHours(0, 0, 0, 0);
    today.setHours(0, 0, 0, 0);

     // Ensure date is valid before calculating difference
    if (isNaN(expiryDate.getTime())) {
        console.error('Invalid expiry date string:', expiryDateString);
        return null;
    }

    const daysDiff = differenceInDays(expiryDate, today);
    return daysDiff;

  } catch (e) {
    console.error('Error calculating days until expiry for date string:', expiryDateString, e);
    return null;
  }
};


// Helper function to determine which alerts should be generated for an item
const calculateInventoryAlerts = (item: InventoryItemForAlerts): AlertNotification[] => {
  const alerts: AlertNotification[] = [];
  const quantity = item.quantity ?? 0; // Use 0 if quantity is null/undefined
  const threshold = item.threshold ?? null;
  const parLevel = item.par_level ?? null;
  const expiryDate = item.end_date ?? null;

  // 🔴 Critical Low Stock Alert: quantity < minimum_level
  if (threshold !== null && quantity < threshold) {
    alerts.push({
      type: 'critical_low_stock',
      payload: {
        itemName: item.name,
        currentStock: quantity,
        unit: item.unit || '',
        minimumLevel: threshold,
      }
    });
  }
  // 🟠 Low Stock Alert: quantity >= minimum_level && quantity < par_level
  // Only check if not already critically low, and par_level is defined
  // Also handle case where only par level is set, treat below par as Low Stock if no threshold
  if (parLevel !== null && quantity < parLevel && (threshold === null || quantity >= threshold)) {
       alerts.push({
           type: 'low_stock',
           payload: {
             itemName: item.name,
             currentStock: quantity,
             unit: item.unit || '',
             parLevel: parLevel,
           }
       });
   }


  // 🟢 Overstock Alert: quantity > par_level * 1.5
  // Only check if par_level is defined and quantity is significantly above it
  if (parLevel !== null && quantity > parLevel * 1.5) {
    alerts.push({
      type: 'overstock',
      payload: {
        itemName: item.name,
        currentStock: quantity,
        unit: item.unit || '',
        parLevel: parLevel,
      }
    });
  }

  // ⏳ Expiry Soon Alert: if expiry_date is within 3 days (and not already expired)
  const daysLeft = calculateDaysUntilExpiry(expiryDate);
  if (daysLeft !== null && daysLeft >= 0 && daysLeft <= 3) { // Check if daysLeft is valid and within 0-3 days
     alerts.push({
        type: 'expiring_soon',
        payload: {
          itemName: item.name,
          daysUntilExpiry: daysLeft,
        }
     });
  }


  return alerts;
};

// Function to check if an unread alert with the exact type and item_id already exists
const existingUnreadAlertWithTypeExists = async (
  itemId: string,
  alertType: string // Check for specific type
): Promise<boolean> => {
  // Query for unread alerts of type 'alert' linked to this item with the exact type
  const { count, error } = await supabase
    .from('notifications')
    .select('id', { count: 'exact' })
    .eq('type', alertType) // Use type instead of title
    .eq('read', false) // Ensure it's unread
    .eq('item_id', itemId); // Link to the specific item

  if (error) {
    console.error(`Error checking for existing unread alert (Type: "${alertType}", Item ID: ${itemId}):`, error);
    // In case of an error, err on the side of caution
    return true;
  }

  return count !== null && count > 0;
};


// Function to create and insert a new notification
const createNotification = async (notification: {
    type: AlertNotification['type']; // Use the specific types defined in AlertNotification
    payload: AlertNotification['payload']; // Use the payload type
    read: boolean;
    item_id: string; // Ensure item_id is required here
    business_id: string; // Add business_id parameter
    user_id: string; // Add user_id parameter
}) => {
  const { data, error } = await supabase
    .from('notifications')
    .insert([{
      ...notification,
      title: null, // Explicitly set title to null
      message: null, // Explicitly set message to null
      created_at: new Date().toISOString(), // Ensure timestamp is ISO string
    }]).select(); // Select the inserted data to potentially return it

  if (error) {
    console.error('Error inserting notification:', error);
     // Return null or throw error to indicate failure
    return null;
  } else {
    console.log('Notification created:', data?.[0]);
     // Return the first (and likely only) inserted row
    return data?.[0] || null;
  }
};

// Helper function to clear unread alerts for an item that are NOT in the current list of potential alerts
const clearResolvedAlertsForItem = async (itemId: string, currentAlertTypes: string[]) => {
    console.log(`Clearing resolved alerts for item ID: ${itemId}. Current active types: ${currentAlertTypes.join(', ')}`);

    // Fetch current unread alerts for this item
     const { data: existingAlerts, error: fetchError } = await supabase
         .from('notifications')
         .select('id, type') // Select type instead of title
         .eq('item_id', itemId)
         .eq('read', false);

     if (fetchError) {
         console.error(`Error fetching existing unread alerts for item ${itemId} to clear resolved:`, fetchError);
         return;
     }

     if (!existingAlerts || existingAlerts.length === 0) {
         console.log(`No existing unread alerts to clear for item ${itemId}.`);
         return;
     }

     // Identify alerts that are unread but whose condition is no longer met
     const alertsToClear = existingAlerts.filter(alert => !currentAlertTypes.includes(alert.type));

     if (alertsToClear.length > 0) {
         const alertIdsToClear = alertsToClear.map(alert => alert.id);
         console.log(`Clearing resolved unread alerts for item ${itemId}:`, alertsToClear.map(a => a.type));

         // Mark these resolved alerts as read
         const { error: updateError } = await supabase
             .from('notifications')
             .update({ read: true })
             .in('id', alertIdsToClear); // Update multiple rows by ID

         if (updateError) {
             console.error(`Error marking resolved alerts as read for item ${itemId}:`, updateError);
         } else {
             console.log(`Marked ${alertsToClear.length} resolved alerts as read for item ${itemId}.`);
         }
     } else {
         console.log(`No resolved alerts to clear for item ${itemId}.`);
     }
}


// Main exported function to trigger alert processing for a specific item
export const checkAndProcessInventoryAlertsForItem = async (itemId: string) => {
  console.log(`Checking and processing inventory alerts for item ID: ${itemId}`);
  try {
    // 1. Fetch the specific inventory item data, including business_id
    const { data: item, error: fetchError } = await supabase
      .from('inventory_items')
      .select('id, name, quantity, unit, threshold, par_level, end_date, notifications_enabled, business_id') // Include business_id
      .eq('id', itemId)
      .single(); // Get a single item

    if (fetchError) {
      console.error(`Error fetching inventory item ${itemId} for alerts:`, fetchError);
      return; // Exit if unable to fetch item
    }

    // Check if item exists and notifications are enabled
    if (!item || !item.notifications_enabled) {
      console.log(`Item ${itemId} is not eligible for alerts (exists: ${!!item}, notifications_enabled: ${item?.notifications_enabled}).`);
       // If the item is not eligible, clear any existing unread alerts for this item.
       if(item) { // Only attempt to clear if the item actually exists
           await clearUnreadAlertsForItem(item.id);
       }
      return;
    }

    // 2. Fetch the current authenticated user's ID
    const { data: { user }, error: userError } = await supabase.auth.getUser();

    if (userError || !user) {
        console.error('Error fetching authenticated user:', userError);
        // Cannot create notifications without a user context for RLS
        return;
    }

    const userId = user.id;
    const businessId = item.business_id; // Get business_id from the fetched item


    console.log(`Checking alerts for eligible item: ${item.name} (ID: ${item.id}) for Business ID: ${businessId} and User ID: ${userId}`);


    // 3. Calculate potential alerts based on the item's current state
    const potentialAlerts = calculateInventoryAlerts(item);

    // 4. Process potential alerts: check for duplicates and create new ones
    const currentAlertTypes = potentialAlerts.map(a => a.type);
    for (const alert of potentialAlerts) {
      // Check if an unread alert with the exact same type already exists for this item
      const unreadExists = await existingUnreadAlertWithTypeExists(item.id, alert.type);

      if (!unreadExists) {
        console.log(`Creating "${alert.type}" alert for ${item.name} (Item ID: ${item.id})`);
        // Create new notification object including item_id, business_id, and user_id
        const newNotification = {
          type: alert.type,
          payload: alert.payload,
          read: false,
          item_id: item.id, // Include item_id
          business_id: businessId, // Include business_id
          user_id: userId, // Include user_id
        };

        // Insert into notifications table
        await createNotification(newNotification);
      } else {
         console.log(`Skipping "${alert.type}" alert for ${item.name}: Unread alert with same type and item ID already exists.`);
      }
    }

     // 5. Clear any unread alerts for this item whose conditions are no longer met
     await clearResolvedAlertsForItem(item.id, currentAlertTypes);


    console.log('Inventory alert processing complete for item ID:', itemId);

  } catch (error) {
    console.error(`An unexpected error occurred during alert processing for item ${itemId}:`, error);
  }
};

// Helper function to clear ALL unread alerts for a specific item (used when item becomes ineligible)
const clearUnreadAlertsForItem = async (itemId: string) => {
    console.log(`Clearing all unread alerts for item ID: ${itemId}`);
     const { error } = await supabase
         .from('notifications')
         .update({ read: true }) // Mark as read (or delete them if preferred)
         .eq('item_id', itemId)
         .eq('type', 'alert') // Still targeting 'alert' type notifications
         .eq('read', false);

     if (error) {
         console.error(`Error clearing unread alerts for item ${itemId}:`, error);
     } else {
         console.log(`Cleared unread alerts for item ${itemId}.`);
     }
}
