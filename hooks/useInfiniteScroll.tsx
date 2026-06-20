'use client'

import { useState, useEffect, useRef, useCallback } from 'react'

interface UseInfiniteScrollOptions {
  /** Items per page */
  pageSize?: number
  /** Root margin for IntersectionObserver */
  rootMargin?: string
  /** Threshold for triggering */
  threshold?: number
}

interface UseInfiniteScrollReturn<T> {
  /** Currently visible items (accumulated) */
  items: T[]
  /** Whether more items are being loaded */
  loading: boolean
  /** Whether there are more items to load */
  hasMore: boolean
  /** Ref to attach to the sentinel element */
  sentinelRef: React.RefObject<HTMLDivElement | null>
  /** Reset and start from page 1 */
  reset: () => void
}

/**
 * Hook for client-side infinite scroll pagination.
 * Accepts a full array and paginates it locally using IntersectionObserver.
 *
 * For server-side pagination (Supabase range queries), use the `fetchPage` overload.
 */
export function useInfiniteScroll<T>(
  allItems: T[],
  options: UseInfiniteScrollOptions = {},
): UseInfiniteScrollReturn<T> {
  const { pageSize = 20, rootMargin = '200px', threshold = 0.1 } = options
  const [page, setPage] = useState(1)
  const sentinelRef = useRef<HTMLDivElement>(null)

  const visibleCount = page * pageSize
  const items = allItems.slice(0, visibleCount)
  const hasMore = visibleCount < allItems.length

  // Reset when the source data changes (e.g. filter applied, new data fetched)
  // Use length as a stable proxy — avoids false resets from .filter() creating
  // new array references on every render.
  const itemCount = allItems.length
  useEffect(() => {
    setPage(1)
  }, [itemCount])

  // Observe sentinel
  useEffect(() => {
    if (!hasMore) return
    const el = sentinelRef.current
    if (!el) return

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting) {
          setPage(p => p + 1)
        }
      },
      { rootMargin, threshold },
    )
    observer.observe(el)
    return () => observer.disconnect()
  }, [hasMore, rootMargin, threshold])

  const reset = useCallback(() => setPage(1), [])

  return { items, loading: false, hasMore, sentinelRef, reset }
}

/**
 * Sentinel component — render this after your list.
 * It becomes the intersection trigger.
 */
export function ScrollSentinel({
  sentinelRef,
  hasMore,
  loading,
}: {
  sentinelRef: React.RefObject<HTMLDivElement | null>
  hasMore: boolean
  loading?: boolean
}) {
  if (!hasMore && !loading) return null
  return (
    <div ref={sentinelRef as React.RefObject<HTMLDivElement>} className="flex items-center justify-center py-6">
      {loading ? (
        <div className="w-5 h-5 border-2 border-[var(--red)] border-t-transparent rounded-full animate-spin" />
      ) : (
        <div className="w-2 h-2 rounded-full bg-red/30 animate-pulse" />
      )}
    </div>
  )
}
