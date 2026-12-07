import React, { createContext, useContext, useState, useEffect, ReactNode } from 'react';
import { useSelectedCurrency } from '../../hooks/useSelectedCurrency';
import { formatPrice } from '../../utils/currency';


interface Product {
  id: string;
  name: string;
  supplier: string; // Assuming 'supplier' property holds the supplier's ID
  price: number;
  unit: string;
  image?: string;
  category?: string;
}

export interface CartItem {
  product: Product;
  quantity: number;
}

interface CartContextType {
  items: CartItem[];
  addItem: (product: Product, quantity: number) => void;
  removeItem: (productId: string) => void;
  updateQuantity: (productId: string, quantity: number) => void;
  clearCart: () => void;
  totalItems: number;
  totalPrice: number;
  formattedTotalPrice: string;
  currentSupplierInCart: string | null; // New: To track the supplier of items in cart
  saveToLocalStorage: () => void;
  loadFromLocalStorage: () => void;
}

// Generate a unique ID for the CartContext instance for debugging
const CART_CONTEXT_ID = Math.random().toString(36).substring(7);
console.log(`CartContext initialized with ID: ${CART_CONTEXT_ID}`);

const CartContext = createContext<CartContextType | undefined>(undefined);

export const CartProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
  console.log(`CartProvider rendering for context ID: ${CART_CONTEXT_ID}`);
  const [items, setItems] = useState<CartItem[]>([]);
  const [currentSupplierInCart, setCurrentSupplierInCart] = useState<string | null>(null);
  const { currency } = useSelectedCurrency();

  // Calculate totals
  const totalItems = items.reduce((sum, item) => sum + item.quantity, 0);
  const totalPrice = items.reduce((sum, item) => sum + (item.product.price * item.quantity), 0);
  const formattedTotalPrice = formatPrice(totalPrice, currency);

  // Load cart from local storage on initial mount
  useEffect(() => {
    const savedItems = localStorage.getItem('cartItems');
    if (savedItems) {
      const parsedItems: CartItem[] = JSON.parse(savedItems);
      setItems(parsedItems);
      if (parsedItems.length > 0) {
        setCurrentSupplierInCart(parsedItems[0].product.supplier);
      }
    }
  }, []);

  // Save cart to local storage whenever items or currentSupplierInCart changes
  useEffect(() => {
    localStorage.setItem('cartItems', JSON.stringify(items));
  }, [items]);

  const addItem = (product: Product, quantity: number) => {
    setItems(prevItems => {
      // If trying to add a product from a different supplier, clear cart first
      if (currentSupplierInCart && currentSupplierInCart !== product.supplier) {
        // Clear the cart and then add the new item
        setCurrentSupplierInCart(product.supplier);
        return [{ product, quantity }];
      }

      // If cart is empty, set the supplier
      if (!currentSupplierInCart && prevItems.length === 0) {
        setCurrentSupplierInCart(product.supplier);
      }

      const existingItem = prevItems.find(item => item.product.id === product.id);
      
      if (existingItem) {
        return prevItems.map(item => 
          item.product.id === product.id 
            ? { ...item, quantity: item.quantity + quantity } 
            : item
        );
      } else {
        return [...prevItems, { product, quantity }];
      }
    });
  };

  const removeItem = (productId: string) => {
    setItems(prevItems => {
      const updatedItems = prevItems.filter(item => item.product.id !== productId);
      // If cart becomes empty, reset currentSupplierInCart
      if (updatedItems.length === 0) {
        setCurrentSupplierInCart(null);
      }
      return updatedItems;
    });
  };

  const updateQuantity = (productId: string, quantity: number) => {
    setItems(prevItems => {
      if (quantity <= 0) {
        const updatedItems = prevItems.filter(item => item.product.id !== productId);
        // If cart becomes empty, reset currentSupplierInCart
        if (updatedItems.length === 0) {
          setCurrentSupplierInCart(null);
        }
        return updatedItems;
      }
      
      const updatedItems = prevItems.map(item => 
        item.product.id === productId 
          ? { ...item, quantity } 
          : item
      );
      return updatedItems;
    });
  };

  const clearCart = () => {
    setItems([]);
    setCurrentSupplierInCart(null);
    localStorage.removeItem('cartItems');
  };

  const saveToLocalStorage = () => {
    localStorage.setItem('cartItems', JSON.stringify(items));
  };

  const loadFromLocalStorage = () => {
    const savedItems = localStorage.getItem('cartItems');
    if (savedItems) {
      const parsedItems: CartItem[] = JSON.parse(savedItems);
      setItems(parsedItems);
      if (parsedItems.length > 0) {
        setCurrentSupplierInCart(parsedItems[0].product.supplier);
      }
    } else {
      setItems([]);
      setCurrentSupplierInCart(null);
    }
  };

  return (
    <CartContext.Provider 
      value={{ 
        items, 
        addItem, 
        removeItem, 
        updateQuantity, 
        clearCart,
        totalItems,
        totalPrice,
        formattedTotalPrice,
        currentSupplierInCart, // New: Expose currentSupplierInCart
        saveToLocalStorage,
        loadFromLocalStorage
      }}
    >
      {children}
    </CartContext.Provider>
  );
};

export const useCart = (): CartContextType => {
  console.log(`useCart hook called for context ID: ${CART_CONTEXT_ID}`);
  const context = useContext(CartContext);
  if (context === undefined) {
    throw new Error('useCart must be used within a CartProvider');
  }
  return context;
};