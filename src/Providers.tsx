import { ReactNode } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { AuthProvider } from './lib/context/AuthContext';
import { BusinessProvider } from './lib/context/BusinessContext';
import { SupplierProvider } from './lib/context/SupplierContext';
import { CartProvider } from './lib/context/CartContext';
import { FavoritesProvider } from './lib/context/FavoritesContext';
import { NavigationProvider } from './context/NavigationContext';

const queryClient = new QueryClient();

export function Providers({ children }: { children: ReactNode }) {
  return (
    <QueryClientProvider client={queryClient}>
      <NavigationProvider>
        <AuthProvider>
          <BusinessProvider>
            <SupplierProvider>
              <FavoritesProvider>
                <CartProvider>{children}</CartProvider>
              </FavoritesProvider>
            </SupplierProvider>
          </BusinessProvider>
        </AuthProvider>
      </NavigationProvider>
    </QueryClientProvider>
  );
}
