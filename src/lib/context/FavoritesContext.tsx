
import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { ProductService, Product } from '../services/products';
import { useBusiness } from './BusinessContext';

interface FavoritesContextType {
  favoriteProducts: Product[];
  isFavorite: (productId: string) => boolean;
  toggleFavorite: (product: Product) => Promise<void>;
  loading: boolean;
}

const FavoritesContext = createContext<FavoritesContextType | undefined>(undefined);

export const FavoritesProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { activeBusiness } = useBusiness();
  const [favoriteProducts, setFavoriteProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);

  const fetchFavorites = useCallback(async () => {
    if (activeBusiness) {
      setLoading(true);
      const products = await ProductService.getFavoriteProducts(activeBusiness.id);
      setFavoriteProducts(products);
      setLoading(false);
    }
  }, [activeBusiness]);

  useEffect(() => {
    fetchFavorites();
  }, [fetchFavorites]);

  const isFavorite = (productId: string) => {
    return favoriteProducts.some(p => p.id === productId);
  };

  const toggleFavorite = async (product: Product) => {
    if (activeBusiness) {
      const isCurrentlyFavorite = isFavorite(product.id);
      await ProductService.setProductFavorite(activeBusiness.id, product.id, !isCurrentlyFavorite);
      if (isCurrentlyFavorite) {
        setFavoriteProducts(prev => prev.filter(p => p.id !== product.id));
      } else {
        setFavoriteProducts(prev => [...prev, { ...product, is_favorite: true }]);
      }
    }
  };

  return (
    <FavoritesContext.Provider value={{ favoriteProducts, isFavorite, toggleFavorite, loading }}>
      {children}
    </FavoritesContext.Provider>
  );
};

export const useFavorites = () => {
  const context = useContext(FavoritesContext);
  if (context === undefined) {
    throw new Error('useFavorites must be used within a FavoritesProvider');
  }
  return context;
};
