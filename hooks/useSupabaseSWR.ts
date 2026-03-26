'use client'

import useSWR, { type SWRConfiguration } from 'swr'
import { createClient } from '@/lib/supabase/client'

/**
 * Reusable SWR fetcher for Supabase tables.
 * Provides stale-while-revalidate caching for public pages.
 *
 * Usage:
 *   const { data, isLoading, error, mutate } = useSupabaseSWR<Donor[]>('donors', {
 *     select: '*',
 *     filters: [{ column: 'status', value: 'active' }],
 *     order: { column: 'created_at', ascending: false },
 *   })
 */

interface Filter {
  column: string
  value: string | boolean | number
  op?: 'eq' | 'neq' | 'gt' | 'lt' | 'gte' | 'lte' | 'in'
}

interface UseSupabaseSWROptions {
  select?: string
  filters?: Filter[]
  order?: { column: string; ascending?: boolean }
  /** Additional ordering (secondary sort) */
  order2?: { column: string; ascending?: boolean }
  /** SWR configuration overrides */
  swrOptions?: SWRConfiguration
}

export function useSupabaseSWR<T = any>(
  table: string,
  options: UseSupabaseSWROptions = {}
) {
  const { select = '*', filters = [], order, order2, swrOptions } = options

  // Build a stable cache key from table + filters + order
  const key = JSON.stringify({ table, select, filters, order, order2 })

  const { data, error, isLoading, isValidating, mutate } = useSWR<T>(
    key,
    async () => {
      const supabase = createClient()
      let query = supabase.from(table).select(select)

      for (const f of filters) {
        const op = f.op || 'eq'
        if (op === 'in' && Array.isArray(f.value)) {
          query = query.in(f.column, f.value)
        } else {
          query = (query as any)[op](f.column, f.value)
        }
      }

      if (order) query = query.order(order.column, { ascending: order.ascending ?? false })
      if (order2) query = query.order(order2.column, { ascending: order2.ascending ?? false })

      const { data, error } = await query
      if (error) throw error
      return (data || []) as T
    },
    {
      revalidateOnFocus: false,
      revalidateOnReconnect: true,
      dedupingInterval: 30000, // 30s dedup
      ...swrOptions,
    }
  )

  return { data: data ?? ([] as unknown as T), isLoading, isValidating, error, mutate }
}
