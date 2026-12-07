import { supabase } from '../../utils/supabase';
import { createLogger } from '../utils/logger';

const logger = createLogger('UnitService');

export interface Unit {
  id: string;
  name: string;
  code: string;
  category?: string;
  conversion_factor?: number;
  base_unit_id?: string;
}

export interface UnitConversion {
  id: string;
  from_unit_id: string;
  to_unit_id: string;
  conversion_factor: number;
}

export class UnitService {
  /**
   * Get all available units
   */
  static async getAllUnits(): Promise<Unit[]> {
    try {
      const { data, error } = await supabase
        .from('units')
        .select('*')
        .order('name');

      if (error) throw error;
      return data || [];
    } catch (error) {
      logger.error('Error fetching all units:', error as Error);
      throw error;
    }
  }

  /**
   * Get units by category
   */
  static async getUnitsByCategory(category: string): Promise<Unit[]> {
    try {
      const { data, error } = await supabase
        .from('units')
        .select('*')
        .eq('category', category)
        .order('name');

      if (error) throw error;
      return data || [];
    } catch (error) {
      logger.error('Error fetching units by category:', error as Error);
      throw error;
    }
  }

  /**
   * Get common units (most frequently used)
   */
  static async getCommonUnits(): Promise<Unit[]> {
    try {
      // This is a simplified implementation
      // In a real app, you might track usage frequency
      const commonCodes = ['kg', 'liter', 'piece', 'case', 'box', 'bottle', 'bag', 'dozen', 'g', 'ml'];
      
      const { data, error } = await supabase
        .from('units')
        .select('*')
        .in('code', commonCodes)
        .order('name');

      if (error) throw error;
      return data || [];
    } catch (error) {
      logger.error('Error fetching common units:', error as Error);
      throw error;
    }
  }

  /**
   * Get unit by code
   */
  static async getUnitByCode(code: string): Promise<Unit | null> {
    try {
      const { data, error } = await supabase
        .from('units')
        .select('*')
        .eq('code', code)
        .maybeSingle();

      if (error) throw error;
      return data;
    } catch (error) {
      logger.error('Error fetching unit by code:', error as Error);
      throw error;
    }
  }

  /**
   * Get unit conversions
   */
  static async getUnitConversions(unitId: string): Promise<UnitConversion[]> {
    try {
      const { data, error } = await supabase
        .from('unit_conversions')
        .select('*')
        .or(`from_unit_id.eq.${unitId},to_unit_id.eq.${unitId}`);

      if (error) throw error;
      return data || [];
    } catch (error) {
      logger.error('Error fetching unit conversions:', error as Error);
      throw error;
    }
  }

  /**
   * Convert between units
   */
  static async convertUnits(
    value: number,
    fromUnitCode: string,
    toUnitCode: string
  ): Promise<number> {
    try {
      // If units are the same, no conversion needed
      if (fromUnitCode === toUnitCode) return value;

      // Get the units
      const [fromUnit, toUnit] = await Promise.all([
        this.getUnitByCode(fromUnitCode),
        this.getUnitByCode(toUnitCode)
      ]);

      if (!fromUnit || !toUnit) {
        throw new Error('Units not found');
      }

      // If units have the same base unit, use conversion factors
      if (
        fromUnit.base_unit_id &&
        toUnit.base_unit_id &&
        fromUnit.base_unit_id === toUnit.base_unit_id &&
        fromUnit.conversion_factor &&
        toUnit.conversion_factor
      ) {
        return (value * fromUnit.conversion_factor) / toUnit.conversion_factor;
      }

      // Check for direct conversion
      const { data: directConversion, error: directError } = await supabase
        .from('unit_conversions')
        .select('conversion_factor')
        .eq('from_unit_id', fromUnit.id)
        .eq('to_unit_id', toUnit.id)
        .maybeSingle();

      if (directError) throw directError;

      if (directConversion) {
        return value * directConversion.conversion_factor;
      }

      // Check for reverse conversion
      const { data: reverseConversion, error: reverseError } = await supabase
        .from('unit_conversions')
        .select('conversion_factor')
        .eq('from_unit_id', toUnit.id)
        .eq('to_unit_id', fromUnit.id)
        .maybeSingle();

      if (reverseError) throw reverseError;

      if (reverseConversion) {
        return value / reverseConversion.conversion_factor;
      }

      // No conversion found
      throw new Error(`No conversion found between ${fromUnitCode} and ${toUnitCode}`);
    } catch (error) {
      logger.error('Error converting units:', error as Error);
      throw error;
    }
  }
}