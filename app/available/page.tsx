'use client'

import { useMemo } from 'react'
import Navbar from '@/components/layout/Navbar'
import Footer from '@/components/layout/Footer'
import DonorCard from '@/components/donor/DonorCard'
import SearchFilterBar from '@/components/shared/SearchFilterBar'
import { useApp } from '@/lib/context'
import { t, tr } from '@/lib/i18n'
import { isDonorAvailable } from '@/lib/utils'
import { Zap, Info, Droplets } from 'lucide-react'
import { Suspense } from 'react'
import { useSearchParams } from 'next/navigation'
import type { Donor } from '@/types'
import Loader from '@/components/shared/Loader'
import { useInfiniteScroll, ScrollSentinel } from '@/hooks/useInfiniteScroll'
import { useSupabaseSWR } from '@/hooks/useSupabaseSWR'

function AvailableContent() {
  const { lang } = useApp()
  const searchParams = useSearchParams()
  const nameFilter = searchParams.get('name') || ''
  const bloodFilter = (searchParams.get('blood') || '').replace(' ', '+')
  const filters: { column: string; value: string | boolean }[] = [
    { column: 'status', value: 'active' },
    { column: 'is_available', value: true },
  ]
  if (bloodFilter) filters.push({ column: 'blood_type', value: bloodFilter })

  const { data: rawDonors, isLoading: loading } = useSupabaseSWR<Donor[]>('donors', {
    filters,
    order: { column: 'name', ascending: true },
  })

  const donors = useMemo(() =>
    rawDonors.filter((d: any) => isDonorAvailable(d.latest_donation_date)),
    [rawDonors]
  )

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
              <Zap size={16} style={{ color: 'var(--red)' }} />
              <span className="text-xs font-mono uppercase tracking-wider" style={{ color: 'var(--text-muted)' }}>
                {tr(t.donors.readyToDonate, lang)}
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
              {tr(t.available.title, lang)}{' '}
              <span style={{ color: 'var(--red)' }}>{tr(t.available.titleRed, lang)}</span>
            </h1>
            <p className="text-sm" style={{ color: 'var(--text-muted)' }}>
              {filtered.length} {tr(t.available.subtitle, lang)}
            </p>
          </div>

          {/* Info Banner */}
          <div className="flex items-start gap-3 p-4 rounded-[16px] border mb-8"
            style={{ background: 'rgba(34,197,94,0.07)', borderColor: 'rgba(34,197,94,0.25)' }}>
            <Info size={16} className="flex-shrink-0 mt-0.5" style={{ color: '#4ade80' }} />
            <p className="text-sm" style={{ color: 'var(--text-secondary)' }}>
              {tr(t.available.infoBanner, lang)}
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
              <p className="text-lg mb-1" style={{ color: 'var(--text-primary)' }}>{tr(t.available.noDonors, lang)}</p>
              <p className="text-sm" style={{ color: 'var(--text-muted)' }}>{tr(t.available.noDonorsSub, lang)}</p>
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

export default function AvailablePage() {
  return <Suspense><AvailableContent /></Suspense>
}
