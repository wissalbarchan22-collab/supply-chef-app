import { Unit, UnitType } from '../../enums';

interface ConversionRate {
  [key: string]: { value: number; type: UnitType };
}

// Define conversion rates relative to a base unit for each type
// For example, for Weight, 'g' is the base unit.
const conversionRates: { [key in UnitType]: ConversionRate } = {
  [UnitType.Weight]: {
    [Unit.Milligram]: { value: 0.001, type: UnitType.Weight }, // 1 mg = 0.001 g
    [Unit.Gram]: { value: 1, type: UnitType.Weight },
    [Unit.Kilogram]: { value: 1000, type: UnitType.Weight }, // 1 kg = 1000 g
    [Unit.Ounce]: { value: 28.3495, type: UnitType.Weight }, // 1 oz = 28.3495 g
    [Unit.Pound]: { value: 453.592, type: UnitType.Weight }, // 1 lb = 453.592 g
  },
  [UnitType.Volume]: {
    [Unit.Milliliter]: { value: 1, type: UnitType.Volume },
    [Unit.Liter]: { value: 1000, type: UnitType.Volume }, // 1 L = 1000 ml
    [Unit.FluidOunce]: { value: 29.5735, type: UnitType.Volume }, // 1 fl_oz = 29.5735 ml
    [Unit.Pint]: { value: 473.176, type: UnitType.Volume }, // 1 pint = 473.176 ml
    [Unit.Quart]: { value: 946.353, type: UnitType.Volume }, // 1 quart = 946.353 ml
    [Unit.Gallon]: { value: 3785.41, type: UnitType.Volume }, // 1 gallon = 3785.41 ml
  },
  [UnitType.Length]: {
    [Unit.Millimeter]: { value: 1, type: UnitType.Length },
    [Unit.Centimeter]: { value: 10, type: UnitType.Length }, // 1 cm = 10 mm
    [Unit.Meter]: { value: 1000, type: UnitType.Length }, // 1 m = 1000 mm
    [Unit.Inch]: { value: 25.4, type: UnitType.Length }, // 1 in = 25.4 mm
    [Unit.Foot]: { value: 304.8, type: UnitType.Length }, // 1 ft = 304.8 mm
    [Unit.Yard]: { value: 914.4, type: UnitType.Length }, // 1 yd = 914.4 mm
  },
  [UnitType.Count]: {
    [Unit.Piece]: { value: 1, type: UnitType.Count },
    [Unit.Packet]: { value: 1, type: UnitType.Count }, // Base for packet conversions
    [Unit.Box]: { value: 1, type: UnitType.Count },   // Base for box conversions
    [Unit.Case]: { value: 1, type: UnitType.Count },  // Base for case conversions
    [Unit.Dozen]: { value: 12, type: UnitType.Count }, // 1 dozen = 12 pieces
  },
};

export const convertUnits = (
  quantity: number,
  fromUnit: Unit,
  toUnit: Unit,
  piecesPerPacket?: number, // Used for Count type conversions between packet/box/case to piece
): number | null => {
  const fromUnitType = Object.values(UnitType).find(type =>
    Object.keys(conversionRates[type]).includes(fromUnit)
  );
  const toUnitType = Object.values(UnitType).find(type =>
    Object.keys(conversionRates[type]).includes(toUnit)
  );

  if (!fromUnitType || !toUnitType) {
    console.error(`Invalid unit provided: ${fromUnit} or ${toUnit}`);
    return null;
  }

  if (fromUnitType !== toUnitType) {
    console.error('Cannot convert between different unit types.');
    return null;
  }

  // Handle Count type conversions with piecesPerPacket
  if (fromUnitType === UnitType.Count) {
    if (fromUnit === Unit.Piece && toUnit === Unit.Packet) {
      return piecesPerPacket && piecesPerPacket > 0 ? quantity / piecesPerPacket : null;
    } else if (fromUnit === Unit.Packet && toUnit === Unit.Piece) {
      return piecesPerPacket && piecesPerPacket > 0 ? quantity * piecesPerPacket : null;
    } else if (fromUnit === Unit.Piece && toUnit === Unit.Box) {
      // Assuming 'piecesPerPacket' could also represent pieces per box or case if context allows
      // For now, only handling direct packet-piece conversion. More complex hierarchy needed for box/case.
      console.warn('Complex Count unit conversion (Piece to Box) not fully implemented yet without explicit conversion factors.');
      return null;
    } else if (fromUnit === Unit.Box && toUnit === Unit.Piece) {
        console.warn('Complex Count unit conversion (Box to Piece) not fully implemented yet without explicit conversion factors.');
        return null;
    } else if (fromUnit === Unit.Dozen && toUnit === Unit.Piece) {
      return quantity * 12;
    } else if (fromUnit === Unit.Piece && toUnit === Unit.Dozen) {
      return quantity / 12;
    }
  }

  // General conversion for other unit types (Weight, Volume, Length) and Count (if not covered above)
  const fromRate = conversionRates[fromUnitType][fromUnit];
  const toRate = conversionRates[toUnitType][toUnit];

  if (!fromRate || !toRate) {
    console.error(`Missing conversion rate for ${fromUnit} or ${toUnit}`);
    return null;
  }

  // Convert to base unit first, then to target unit
  const quantityInBaseUnit = quantity * fromRate.value;
  return quantityInBaseUnit / toRate.value;
};
