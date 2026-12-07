import { OrderStatus, UnitType, Unit } from './enums';

export interface Order {
  id: string;
  orderNumber: string;
  supplier: {
    name: string;
    logo: string;
  };
  status: OrderStatus;
  date: string;
  time: string;
  itemCount: number;
  total: number;
}

export interface UserCredentials {
  email: string;
  password: string;
  fullName: string;
  phone: string;
}

export interface InventoryItem {
  id: string;
  name: string;
  currentStock: number;
  unit: Unit;
  subUnit?: Unit;
  unitType: UnitType;
  piecesPerPacket?: number;
  // Other relevant inventory item fields
}

export interface Product {
  id: string;
  name: string;
  description: string;
  unit: Unit;
  subUnit?: Unit;
  unitType: UnitType;
  piecesPerPacket?: number;
  // Other relevant product fields
}
