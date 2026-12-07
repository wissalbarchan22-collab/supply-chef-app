import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { getOrderGuide, getSupplierOrderGuideForCustomer, getSupplierCustomers, toggleOrderGuideItemVisibility, setOrderGuideItemPrice, upsertOrderGuideItem, resetOrderGuideItem, bulkUpdateOrderGuide, resetFullOrderGuide } from '../api/orderGuide.api'
import type { BulkOrderGuideItem, UpsertOrderGuideItemPayload } from '../types/orderGuide.types'

export const orderGuideKeys = {
  all: ['order-guide'] as const,
  customerGuide: (s: string, c: string) => [...orderGuideKeys.all, 'customer', s, c] as const,
  supplierEdit: (s: string, c: string) => [...orderGuideKeys.all, 'supplier-edit', s, c] as const,
  customers: (s: string) => [...orderGuideKeys.all, 'customers', s] as const,
}

export function useOrderGuide(supplierBusinessId: string, customerBusinessId: string) {
  return useQuery({ queryKey: orderGuideKeys.customerGuide(supplierBusinessId, customerBusinessId), queryFn: () => getOrderGuide(supplierBusinessId, customerBusinessId), enabled: !!supplierBusinessId && !!customerBusinessId, staleTime: 1000 * 60 * 5 })
}

export function useSupplierOrderGuideForCustomer(supplierBusinessId: string, customerBusinessId: string) {
  return useQuery({ queryKey: orderGuideKeys.supplierEdit(supplierBusinessId, customerBusinessId), queryFn: () => getSupplierOrderGuideForCustomer(supplierBusinessId, customerBusinessId), enabled: !!supplierBusinessId && !!customerBusinessId })
}

export function useSupplierCustomers(supplierBusinessId: string) {
  return useQuery({ queryKey: orderGuideKeys.customers(supplierBusinessId), queryFn: () => getSupplierCustomers(supplierBusinessId), enabled: !!supplierBusinessId })
}

export function useToggleOrderGuideVisibility(supplierBusinessId: string, customerBusinessId: string) {
  const queryClient = useQueryClient()
  const key = orderGuideKeys.supplierEdit(supplierBusinessId, customerBusinessId)
  return useMutation({
    mutationFn: ({ itemId, isVisible }: { itemId: string; isVisible: boolean }) => toggleOrderGuideItemVisibility(supplierBusinessId, customerBusinessId, itemId, isVisible),
    onMutate: async ({ itemId, isVisible }) => { await queryClient.cancelQueries({ queryKey: key }); const previous = queryClient.getQueryData(key); queryClient.setQueryData(key, (old: any[]) => old?.map((item) => item.item_id === itemId ? { ...item, is_visible: isVisible } : item)); return { previous } },
    onError: (_err: any, _vars: any, context: any) => { if (context?.previous) queryClient.setQueryData(key, context.previous) },
    onSettled: () => { queryClient.invalidateQueries({ queryKey: key }) },
  })
}

export function useUpsertOrderGuideItem(supplierBusinessId: string, customerBusinessId: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (payload: UpsertOrderGuideItemPayload) => upsertOrderGuideItem(payload),
    onSettled: () => { queryClient.invalidateQueries({ queryKey: orderGuideKeys.supplierEdit(supplierBusinessId, customerBusinessId) }) },
  })
}

export function useSetOrderGuidePrice(supplierBusinessId: string, customerBusinessId: string) {
  const queryClient = useQueryClient()
  const key = orderGuideKeys.supplierEdit(supplierBusinessId, customerBusinessId)
  return useMutation({
    mutationFn: ({ itemId, customPrice }: { itemId: string; customPrice: number | null }) => setOrderGuideItemPrice(supplierBusinessId, customerBusinessId, itemId, customPrice),
    onSettled: () => { queryClient.invalidateQueries({ queryKey: key }) },
  })
}

export function useResetOrderGuideItem(supplierBusinessId: string, customerBusinessId: string) {
  const queryClient = useQueryClient()
  const key = orderGuideKeys.supplierEdit(supplierBusinessId, customerBusinessId)
  return useMutation({
    mutationFn: (itemId: string) => resetOrderGuideItem(supplierBusinessId, customerBusinessId, itemId),
    onMutate: async (itemId) => { await queryClient.cancelQueries({ queryKey: key }); const previous = queryClient.getQueryData(key); queryClient.setQueryData(key, (old: any[]) => old?.map((item) => item.item_id === itemId ? { ...item, is_visible: true, custom_price: null, custom_min_order: null, is_customized: false } : item)); return { previous } },
    onError: (_err: any, _vars: any, context: any) => { if (context?.previous) queryClient.setQueryData(key, context.previous) },
    onSettled: () => { queryClient.invalidateQueries({ queryKey: key }) },
  })
}

export function useBulkUpdateOrderGuide(supplierBusinessId: string, customerBusinessId: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (items: BulkOrderGuideItem[]) => bulkUpdateOrderGuide(supplierBusinessId, customerBusinessId, items),
    onSuccess: () => { queryClient.invalidateQueries({ queryKey: orderGuideKeys.supplierEdit(supplierBusinessId, customerBusinessId) }); queryClient.invalidateQueries({ queryKey: orderGuideKeys.customerGuide(supplierBusinessId, customerBusinessId) }) },
  })
}

export function useResetFullOrderGuide(supplierBusinessId: string, customerBusinessId: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: () => resetFullOrderGuide(supplierBusinessId, customerBusinessId),
    onSuccess: () => { queryClient.invalidateQueries({ queryKey: orderGuideKeys.supplierEdit(supplierBusinessId, customerBusinessId) }); queryClient.invalidateQueries({ queryKey: orderGuideKeys.customerGuide(supplierBusinessId, customerBusinessId) }) },
  })
}
