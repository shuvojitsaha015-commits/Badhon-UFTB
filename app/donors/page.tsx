'use client'

import { Suspense } from 'react'
import { useSearchParams } from 'next/navigation'
import Navbar from '@/components/layout/Navbar'
import Footer from '@/components/layout/Footer'
import DonorCard from '@/components/donor/DonorCard'
import SearchFilterBar from '@/components/shared/SearchFilterBar'
import { useApp } from '@/lib/context'
import { t, tr } from '@/lib/i18n'
import { isDonorAvailable } from '@/lib/utils'
import { Users, Droplets } from 'lucide-react'
import type { Donor } from '@/types'
import Loader from '@/components/shared/Loader'
import { useInfiniteScroll, ScrollSentinel } from '@/hooks/useInfiniteScroll'
import { useSupabaseSWR } from '@/hooks/useSupabaseSWR'

function DonorsContent() {
  const { lang } = useApp()
  const searchParams = useSearchParams()
  const nameFilter = searchParams.get('name') || ''
  const bloodFilter = (searchParams.get('blood') || '').replace(' ', '+')
  const filters: { column: string; value: string }[] = [{ column: 'status', value: 'active' }]
  if (bloodFilter) filters.push({ column: 'blood_type', value: bloodFilter })

  const { data: donors, isLoading: loading } = useSupabaseSWR<Donor[]>('donors', {
    filters,
    order: { column: 'created_at', ascending: false },
  })

  const filtered = donors.filter(d =>
    !nameFilter || d.name.toLowerCase().includes(nameFilter.toLowerCase())
  )

  const { items: visibleDonors, hasMore, sentinelRef } = useInfiniteScroll(filtered, { pageSize: 12 })

  return (
    <>
      <Navbar />
      <main className="pt-24 pb-16">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="mb-8">
            <div className="flex items-center gap-2 mb-2">
              <Users size={16} style={{ color: 'var(--red)' }} />
              <span className="text-xs font-mono uppercase tracking-wider" style={{ color: 'var(--text-muted)' }}>
                {tr(t.donors.directory, lang)}
              </span>
            </div>
            <h1
              className="font-display mb-1"
              style={{
                fontFamily: "'Bebas Neue', serif",
                fontSize: 'clamp(2.8rem, 5vw, 4.5rem)',
                letterSpacing: '0.06em',
                lineHeight: 1,
                color: 'var(--text-primary)',
              }}>
              {tr(t.donors.allDonors, lang)}
            </h1>
            <p className="text-sm" style={{ color: 'var(--text-muted)' }}>
              {filtered.length} {tr(t.donors.donorCount, lang)}
              {bloodFilter && <span style={{ color: 'var(--red)' }}> · {bloodFilter}</span>}
            </p>
          </div>

          <div className="mb-8">
            <SearchFilterBar lang={lang} />
          </div>

          {loading ? (
            <div className="flex items-center justify-center py-24">
              <Loader />
            </div>
          ) : filtered.length === 0 ? (
            <div className="clay-card-static p-16 text-center">
              <Droplets size={40} className="mx-auto mb-4 opacity-30" style={{ color: 'var(--red)' }} />
              <p className="text-lg mb-1" style={{ color: 'var(--text-primary)' }}>{tr(t.general.noResults, lang)}</p>
              <p className="text-sm" style={{ color: 'var(--text-muted)' }}>{tr(t.donors.noDonors, lang)}</p>
            </div>
          ) : (
            <>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
              {visibleDonors.map(donor => (
                <DonorCard key={donor.id} donor={donor} showAvailabilityBadge lang={lang} />
              ))}
            </div>
            <ScrollSentinel sentinelRef={sentinelRef} hasMore={hasMore} />
            </>
          )}
        </div>
      </main>
      <Footer lang={lang} />
    </>
  )
}

export default function DonorsPage() {
  return <Suspense><DonorsContent /></Suspense>
}
