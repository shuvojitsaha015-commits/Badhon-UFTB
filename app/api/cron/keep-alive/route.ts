import { createClient } from '@supabase/supabase-js'
import { NextResponse } from 'next/server'

/**
 * Supabase keep-alive endpoint.
 * Runs a trivial query to prevent the free-tier project from pausing
 * due to inactivity (Supabase pauses after 7 days of no API calls).
 *
 * Triggered daily by Vercel Cron (see vercel.json).
 * Can also be hit manually: GET /api/cron/keep-alive
 */
export async function GET(request: Request) {
  // Optional: verify the request comes from Vercel Cron
  const authHeader = request.headers.get('authorization')
  if (
    process.env.CRON_SECRET &&
    authHeader !== `Bearer ${process.env.CRON_SECRET}`
  ) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  try {
    const supabase = createClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
    )

    // Lightweight query — just enough to keep the project alive
    const { error } = await supabase.from('donors').select('id').limit(1)

    if (error) {
      console.error('[keep-alive] Supabase query failed:', error.message)
      return NextResponse.json(
        { ok: false, error: error.message },
        { status: 500 }
      )
    }

    console.log(`[keep-alive] Ping successful at ${new Date().toISOString()}`)
    return NextResponse.json({ ok: true, timestamp: new Date().toISOString() })
  } catch (err: any) {
    console.error('[keep-alive] Unexpected error:', err)
    return NextResponse.json(
      { ok: false, error: err.message },
      { status: 500 }
    )
  }
}
