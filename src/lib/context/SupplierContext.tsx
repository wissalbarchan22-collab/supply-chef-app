import React, { createContext, useContext, useState, ReactNode } from 'react';
import { isValidUuid } from '../supabase';


interface SupplierContextType {
 currentSupplierId: string | null;
 setCurrentSupplierId: (id: string | null) => void;
 supplierName: string;
 setSupplierName: (name: string) => void;
 validateSupplierId: (id: string | null) => boolean;
 clearSupplier: () => void;
}

const SupplierContext = createContext<SupplierContextType | undefined>(undefined);


export const SupplierProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
 // Try to get supplierId from sessionStorage first
 const initialSupplierId = sessionStorage.getItem('currentSupplierId');
 const initialSupplierName = sessionStorage.getItem('currentSupplierName') || '';


 const [currentSupplierId, setCurrentSupplierIdState] = useState<string | null>(initialSupplierId);
 const [supplierName, setSupplierNameState] = useState<string>(initialSupplierName);


 const setCurrentSupplierId = (id: string | null) => {
   if (id) {
     sessionStorage.setItem('currentSupplierId', id);
   } else {
     sessionStorage.removeItem('currentSupplierId');
   }
   setCurrentSupplierIdState(id);
 };


 const setSupplierName = (name: string) => {
   sessionStorage.setItem('currentSupplierName', name);
   setSupplierNameState(name);
 };


 const validateSupplierId = (id: string | null): boolean => {
   if (!id) return false;
   return isValidUuid(id);
 };


 const clearSupplier = () => {
   sessionStorage.removeItem('currentSupplierId');
   sessionStorage.removeItem('currentSupplierName');
   setCurrentSupplierIdState(null);
   setSupplierNameState('');
 };


 return (
   <SupplierContext.Provider
     value={{
       currentSupplierId,
       setCurrentSupplierId,
       supplierName,
       setSupplierName,
       validateSupplierId,
       clearSupplier
     }}
   >
     {children}
   </SupplierContext.Provider>
 );
};


export const useSupplier = (): SupplierContextType => {
 const context = useContext(SupplierContext);
 if (context === undefined) {
   throw new Error('useSupplier must be used within a SupplierProvider');
 }
 return context;
};
