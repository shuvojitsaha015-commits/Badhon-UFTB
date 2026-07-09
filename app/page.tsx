import { createClient } from '@/lib/supabase/server'
import { isDonorAvailable } from '@/lib/utils'
import HomeClient from '@/components/home/HomeClient'
import type { Donor } from '@/types'

/**
 * Server Component — fetches stats + featured donors on the server,
 * then passes them to the interactive client component.
 *
 * Benefits:
 *  - Data is fetched at request time on the server (no client waterfall)
 *  - HTML arrives pre-rendered with real data (better FCP & SEO)
 *  - Supabase calls happen server-side (lower latency, no CORS)
 */
export default async function HomePage() {
  const supabase = await createClient()

  const [{ data: donors }, { data: featured }] = await Promise.all([
    supabase
      .from('donors')
      .select('id, latest_donation_date')
      .eq('status', 'active'),
    supabase
      .from('donors')
      .select('*')
      .eq('status', 'active')
      .order('created_at', { ascending: false })
      .limit(6),
  ])

  const initialStats = {
    total: donors?.length || 0,
    available: donors?.filter(d => isDonorAvailable(d.latest_donation_date)).length || 0,
  }

  const initialFeaturedDonors = (featured || []) as Donor[]

  return (
    <HomeClient
      initialStats={initialStats}
      initialFeaturedDonors={initialFeaturedDonors}
    />
  )
}
