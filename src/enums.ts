export enum OrderStatus {
  Confirmed = 'Confirmed',
  Pending = 'Pending',
  Canceled = 'Canceled',
}

export enum UnitType {
  Weight = 'Weight',
  Count = 'Count',
  Volume = 'Volume',
  Length = 'Length',
}

export enum Unit {
  // Weight
  Kilogram = 'kg',
  Gram = 'g',
  Pound = 'lb',
  Ounce = 'oz',
  Milligram = 'mg',

  // Count
  Piece = 'piece',
  Packet = 'packet',
  Box = 'box',
  Case = 'case',
  Dozen = 'dozen',

  // Volume
  Liter = 'L',
  Milliliter = 'ml',
  Gallon = 'gallon',
  Quart = 'quart',
  Pint = 'pint',
  FluidOunce = 'fl_oz',

  // Length
  Meter = 'm',
  Centimeter = 'cm',
  Millimeter = 'mm',
  Inch = 'in',
  Foot = 'ft',
  Yard = 'yd',
}
