'use client'

import React from 'react'

import { useEffect, useState, Suspense } from 'react'
import Link from 'next/link'
import { createClient } from '@/lib/supabase/client'
import Navbar from '@/components/layout/Navbar'
import Footer from '@/components/layout/Footer'
import DonorCard from '@/components/donor/DonorCard'
import SearchFilterBar from '@/components/shared/SearchFilterBar'
import { useApp } from '@/lib/context'
import { t, tr } from '@/lib/i18n'
import { isDonorAvailable, BLOOD_GROUPS, BLOOD_GROUP_COLORS, cn } from '@/lib/utils'
import { Droplets, Users, Heart, AlertCircle, ArrowRight, Zap, Search } from 'lucide-react'
import type { Donor } from '@/types'

// A- always red; all others white/dark depending on mode
const CIRCLE_COLORS_DARK: Record<string, React.CSSProperties> = {
  'A+':  { background: 'transparent', color: '#ffffff', borderColor: 'rgba(255,255,255,0.55)' },
  'A-':  { background: 'transparent', color: '#ffffff', borderColor: 'rgba(255,255,255,0.55)' },
  'B+':  { background: 'transparent', color: '#ffffff', borderColor: 'rgba(255,255,255,0.55)' },
  'B-':  { background: 'transparent', color: '#ffffff', borderColor: 'rgba(255,255,255,0.55)' },
  'AB+': { background: 'transparent', color: '#ffffff', borderColor: 'rgba(255,255,255,0.55)' },
  'AB-': { background: 'transparent', color: '#ff6b6b', borderColor: 'rgba(230,57,70,0.7)'   },
  'O+':  { background: 'transparent', color: '#ffffff', borderColor: 'rgba(255,255,255,0.55)' },
  'O-':  { background: 'transparent', color: '#ffffff', borderColor: 'rgba(255,255,255,0.55)' },
}
const CIRCLE_COLORS_LIGHT: Record<string, React.CSSProperties> = {
  'A+':  { background: 'transparent', color: '#111111', borderColor: 'rgba(0,0,0,0.45)'       },
  'A-':  { background: 'transparent', color: '#111111', borderColor: 'rgba(0,0,0,0.45)'       },
  'B+':  { background: 'transparent', color: '#111111', borderColor: 'rgba(0,0,0,0.45)'       },
  'B-':  { background: 'transparent', color: '#111111', borderColor: 'rgba(0,0,0,0.45)'       },
  'AB+': { background: 'transparent', color: '#111111', borderColor: 'rgba(0,0,0,0.45)'       },
  'AB-': { background: 'transparent', color: '#ff6b6b', borderColor: 'rgba(230,57,70,0.7)'   },
  'O+':  { background: 'transparent', color: '#111111', borderColor: 'rgba(0,0,0,0.45)'       },
  'O-':  { background: 'transparent', color: '#111111', borderColor: 'rgba(0,0,0,0.45)'       },
}

export default function HomePage() {
  const { lang, isDark } = useApp()
  const [stats, setStats] = useState({ total: 0, available: 0 })
  const [featuredDonors, setFeaturedDonors] = useState<Donor[]>([])
  const [allDonors, setAllDonors] = useState<Donor[]>([])
  const [searchQuery, setSearchQuery] = useState('')
  const [searchBlood, setSearchBlood] = useState('')
  const supabase = createClient()

  useEffect(() => {
    const fetchData = async () => {
      const [{ data: donors }, { data: featured }] = await Promise.all([
        supabase.from('donors').select('id, latest_donation_date').eq('status', 'active'),
        supabase.from('donors').select('*').eq('status', 'active').order('created_at', { ascending: false }).limit(6),
      ])
      setStats({
        total: donors?.length || 0,
        available: donors?.filter(d => isDonorAvailable(d.latest_donation_date)).length || 0,
      })
      setFeaturedDonors((featured || []) as Donor[])
      setAllDonors((featured || []) as Donor[])
    }
    fetchData()
  }, [])

  // Live search — fetch from DB when query changes
  useEffect(() => {
    if (!searchQuery && !searchBlood) return
    const doSearch = async () => {
      let query = supabase.from('donors').select('*').eq('status', 'active').limit(20)
      if (searchBlood) query = query.eq('blood_type', searchBlood)
      const { data } = await query
      setAllDonors((data || []) as Donor[])
    }
    doSearch()
  }, [searchBlood])

  const searchResults = (searchQuery || searchBlood)
    ? allDonors
        .filter(d => !searchQuery || d.name.toLowerCase().includes(searchQuery.toLowerCase()))
        .slice(0, 3)
    : []

  return (
    <>
      <Navbar />
      <main>

        {/* ── HERO ─────────────────────────────────────────── */}
        <section className="relative min-h-screen flex items-center pt-16 overflow-hidden">

          {/* Animated mesh gradient background */}
          <div className="hero-mesh" aria-hidden="true"><span /></div>

          {/* Subtle grid overlay */}
          <div className="absolute inset-0 opacity-[0.03] pointer-events-none"
            style={{ backgroundImage: 'linear-gradient(var(--red) 1px, transparent 1px), linear-gradient(90deg, var(--red) 1px, transparent 1px)', backgroundSize: '60px 60px' }} />

          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 relative z-10 py-20">
            <div className="max-w-3xl">

              {/* Badge */}
              <div className="inline-flex items-center gap-2 rounded-full px-4 py-1.5 mb-6 border"
                style={{ background: 'rgba(230,57,70,0.08)', borderColor: 'rgba(230,57,70,0.2)' }}>
                <span className="w-2 h-2 rounded-full animate-pulse" style={{ background: 'var(--red)' }} />
                <span className="text-xs font-mono tracking-widest uppercase" style={{ color: 'var(--red)' }}>
                  {tr(t.hero.badge, lang)}
                </span>
              </div>

              
              {/* Headline — same visual scale in both languages, fully responsive */}
              <h1
                className="font-display mb-6"
                style={{
                  fontFamily: "'Bebas Neue', serif",
                  fontSize: 'clamp(3.2rem, 9vw, 7rem)',
                  letterSpacing: lang === 'bn' ? '0.02em' : '0.08em',
                  lineHeight: lang === 'bn' ? 1.08 : 0.95,
                  fontWeight: 400,
                }}
              >
                <span style={{ color: 'var(--text-primary)' }}>{tr(t.hero.line1, lang)}</span><br />
                <span style={{ color: 'var(--red)' }}>{tr(t.hero.line2, lang)}</span><br />
                <span style={{ color: 'var(--text-secondary)' }}>{tr(t.hero.line3, lang)}</span><br />
                <span style={{ color: 'var(--text-primary)' }}>{tr(t.hero.line4, lang)}</span>
              </h1>

              <p className="text-lg md:text-xl max-w-xl mb-8 leading-relaxed"
                style={{ color: 'var(--text-secondary)', fontFamily: "'DM Sans', sans-serif" }}>
                {tr(t.hero.subtitle, lang)}
              </p>

              <div className="flex flex-col sm:flex-row gap-3">
                <Link href="/available" className="clay-btn px-6 py-3.5 text-base flex items-center justify-center gap-2">
                  <Zap size={18} /> {tr(t.hero.findAvailable, lang)}
                </Link>
                <Link href="/donors" className="clay-btn-outline px-6 py-3.5 text-base flex items-center justify-center gap-2">
                  <Users size={18} /> {tr(t.hero.browseAll, lang)}
                </Link>
              </div>

              {/* Stats */}
              <div className="flex items-center gap-6 mt-10">
                <div>
                  <p className="font-display text-3xl" style={{ color: 'var(--red)' }}>{stats.total}</p>
                  <p className="text-xs font-mono tracking-wider" style={{ color: 'var(--text-muted)' }}>{tr(t.hero.totalDonors, lang)}</p>
                </div>
                <div className="w-px h-10" style={{ background: 'var(--border)' }} />
                <div>
                  <p className="font-display text-3xl text-green-500">{stats.available}</p>
                  <p className="text-xs font-mono tracking-wider" style={{ color: 'var(--text-muted)' }}>{tr(t.hero.availableNow, lang)}</p>
                </div>
                <div className="w-px h-10" style={{ background: 'var(--border)' }} />
                <div>
                  <p className="font-display text-3xl" style={{ color: 'var(--text-primary)' }}>8</p>
                  <p className="text-xs font-mono tracking-wider" style={{ color: 'var(--text-muted)' }}>{tr(t.hero.bloodGroups, lang)}</p>
                </div>
              </div>
            </div>
          </div>

          {/* Floating blood group circles — right side, v3 style */}
          <div className="absolute right-8 top-1/2 -translate-y-1/2 hidden lg:flex flex-col gap-3">
            {BLOOD_GROUPS.map((bg, i) => (
              <Link
                key={bg}
                href={`/donors?blood=${encodeURIComponent(bg)}`}
                className="blood-group-circle animate-float"
                style={{
                  animationDelay: `${i * 0.3}s`,
                  ...(isDark ? CIRCLE_COLORS_DARK[bg] : CIRCLE_COLORS_LIGHT[bg]),
                }}
              >
                {bg}
              </Link>
            ))}
          </div>
        </section>

        {/* ── SEARCH ───────────────────────────────────────── */}
        <section className="py-16 border-y" style={{ background: 'var(--surface)', borderColor: 'var(--border)' }}>
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="max-w-2xl mx-auto">
              <h2 className="font-display text-4xl text-center mb-2" style={{ color: 'var(--text-primary)' }}>
                {tr(t.search.title, lang)}
              </h2>
              <p className="text-center text-sm mb-6" style={{ color: 'var(--text-muted)', fontFamily: "'DM Sans', sans-serif" }}>
                {tr(t.search.subtitle, lang)}
              </p>

              {/* Inline search — does NOT navigate away */}
              <div className="space-y-3">
                <div className="flex gap-2">
                  <div className="flex-1 relative">
                    <Search size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2" style={{ color: 'var(--text-muted)' }} />
                    <input
                      type="text" value={searchQuery}
                      onChange={e => setSearchQuery(e.target.value)}
                      placeholder={tr(t.search.placeholder, lang)}
                      className="clay-input w-full pl-10 pr-4 py-3 text-sm"
                    />
                  </div>
                  {(searchQuery || searchBlood) && (
                    <button onClick={() => { setSearchQuery(''); setSearchBlood('') }}
                      className="p-3 rounded-[16px] border-2 transition-all"
                      style={{ borderColor: 'var(--border)', color: 'var(--text-muted)' }}>
                      ✕
                    </button>
                  )}
                </div>

                {/* Blood group filter pills */}
                <div className="flex flex-wrap gap-2">
                  {BLOOD_GROUPS.map(bg => (
                    <button key={bg}
                      onClick={() => setSearchBlood(prev => prev === bg ? '' : bg)}
                      className="blood-badge text-sm font-display transition-all duration-150"
                      style={searchBlood === bg
                        ? { background: 'var(--red)', borderColor: 'var(--red)', color: 'white' }
                        : { background: 'var(--card)', borderColor: 'var(--border)', color: 'var(--text-muted)' }
                      }>
                      {bg}
                    </button>
                  ))}
                </div>

                {/* Inline results — top 3 */}
                {searchResults.length > 0 && (
                  <div className="space-y-2 pt-1">
                    {searchResults.map(donor => (
                      <Link key={donor.id} href={`/donor/${donor.display_id}`}
                        className="flex items-center gap-3 p-3 rounded-[14px] border transition-all hover:border-red/40"
                        style={{ background: 'var(--card)', borderColor: 'var(--border)' }}>
                        <div className="w-10 h-10 rounded-[10px] overflow-hidden flex-shrink-0 flex items-center justify-center"
                          style={{ background: 'rgba(230,57,70,0.1)' }}>
                          {donor.picture_url
                            ? <img src={donor.picture_url} alt={donor.name} className="w-full h-full object-cover" />
                            : <span className="font-display text-lg" style={{ color: 'var(--red)' }}>{donor.name[0]}</span>
                          }
                        </div>
                        <div className="flex-1 min-w-0">
                          <p className="font-medium text-sm truncate" style={{ color: 'var(--text-primary)' }}>{donor.name}</p>
                          <p className="text-xs" style={{ color: 'var(--text-muted)' }}>{donor.display_id}</p>
                        </div>
                        <span className="blood-badge text-xs font-display px-2 py-0.5 flex-shrink-0"
                          style={{ background: 'rgba(230,57,70,0.1)', borderColor: 'rgba(230,57,70,0.3)', color: 'var(--red)' }}>
                          {donor.blood_type}
                        </span>
                        {isDonorAvailable(donor.latest_donation_date) && donor.is_available && (
                          <span className="w-2 h-2 rounded-full bg-green-500 flex-shrink-0" title="Available" />
                        )}
                      </Link>
                    ))}
                    {allDonors.filter(d => !searchQuery || d.name.toLowerCase().includes(searchQuery.toLowerCase())).length > 3 && (
                      <Link href={`/donors?name=${encodeURIComponent(searchQuery)}&blood=${encodeURIComponent(searchBlood)}`}
                        className="text-xs flex items-center justify-center gap-1 pt-1 hover:underline"
                        style={{ color: 'var(--red)' }}>
                        View all results <ArrowRight size={12} />
                      </Link>
                    )}
                  </div>
                )}
                {(searchQuery || searchBlood) && searchResults.length === 0 && (
                  <p className="text-center text-sm py-4" style={{ color: 'var(--text-muted)' }}>No donors found</p>
                )}
              </div>

              <div className="mt-5 text-center">
                <Link href="/donors" className="text-sm flex items-center justify-center gap-1 hover:underline"
                  style={{ color: 'var(--red)', fontFamily: "'DM Sans', sans-serif" }}>
                  {tr(t.search.viewAll, lang)} <ArrowRight size={13} />
                </Link>
              </div>
            </div>
          </div>
        </section>

        {/* ── RECENT DONORS ────────────────────────────────── */}
        <section className="py-20">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="flex items-end justify-between mb-8">
              <div>
                <h2 className="font-display tracking-wide" style={{ fontSize: 'clamp(2rem, 5vw, 3rem)', color: 'var(--text-primary)' }}>
                  {tr(t.donors.recentTitle, lang)} <span style={{ color: 'var(--red)' }}>{tr(t.donors.recentDonors, lang)}</span>
                </h2>
                <p className="text-sm mt-1" style={{ color: 'var(--text-muted)', fontFamily: "'DM Sans', sans-serif" }}>
                  {tr(t.donors.recentSub, lang)}
                </p>
              </div>
              <Link href="/donors" className="clay-btn-outline px-4 py-2 text-sm flex items-center gap-1.5">
                {tr(t.donors.viewAll, lang)} <ArrowRight size={14} />
              </Link>
            </div>

            {featuredDonors.length > 0 ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                {featuredDonors.map(donor => (
                  <DonorCard key={donor.id} donor={donor} showAvailabilityBadge lang={lang} />
                ))}
              </div>
            ) : (
              <div className="clay-card-static p-12 text-center">
                <Droplets size={32} className="mx-auto mb-3 opacity-40" style={{ color: 'var(--red)' }} />
                <p style={{ color: 'var(--text-muted)', fontFamily: "'DM Sans', sans-serif" }}>{tr(t.donors.noDonors, lang)}</p>
                <Link href="/auth/register" className="clay-btn inline-flex items-center gap-2 px-5 py-2.5 mt-4 text-sm">
                  {tr(t.become.btn, lang)}
                </Link>
              </div>
            )}
          </div>
        </section>

        {/* ── BLOOD REQUEST CTA ────────────────────────────── */}
        <section className="py-16">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="clay-card-static p-8 md:p-12 relative overflow-hidden">
              <div className="absolute top-0 right-0 w-64 h-64 rounded-full blur-3xl pointer-events-none"
                style={{ background: 'rgba(230,57,70,0.06)' }} />
              <div className="relative z-10 flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
                <div>
                  <div className="flex items-center gap-2 mb-2">
                    <AlertCircle size={16} style={{ color: 'var(--red)' }} />
                    <span className="text-sm font-mono tracking-wider uppercase" style={{ color: 'var(--red)' }}>
                      {tr(t.request.emergency, lang)}
                    </span>
                  </div>
                  <h3 className="font-display mb-2" style={{ fontSize: 'clamp(1.8rem, 4vw, 2.5rem)', color: 'var(--text-primary)' }}>
                    {tr(t.request.ctaTitle, lang)} <span style={{ color: 'var(--red)' }}>{tr(t.request.ctaRed, lang)}</span>
                  </h3>
                  <p className="max-w-lg" style={{ color: 'var(--text-secondary)', fontFamily: "'DM Sans', sans-serif" }}>
                    {tr(t.request.ctaSub, lang)}
                  </p>
                </div>
                <Link href="/request" className="clay-btn px-6 py-3.5 whitespace-nowrap flex items-center gap-2">
                  <Heart size={16} /> {tr(t.request.submitRequest, lang)}
                </Link>
              </div>
            </div>
          </div>
        </section>

        {/* ── BECOME A DONOR ───────────────────────────────── */}
        <section className="py-16 border-t" style={{ background: 'var(--surface)', borderColor: 'var(--border)' }}>
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 text-center">
            <Droplets size={40} className="mx-auto mb-4 animate-pulse-glow" style={{ color: 'var(--red)' }} />
            <h2 className="font-display tracking-wide mb-3"
              style={{ fontSize: 'clamp(2rem, 5vw, 3rem)', color: 'var(--text-primary)' }}>
              {tr(t.become.title, lang)} <span style={{ color: 'var(--red)' }}>{tr(t.become.titleRed, lang)}</span>
            </h2>
            <p className="max-w-md mx-auto mb-6" style={{ color: 'var(--text-secondary)', fontFamily: "'DM Sans', sans-serif" }}>
              {tr(t.become.sub, lang)}
            </p>
            <Link href="/auth/register" className="clay-btn inline-flex items-center gap-2 px-8 py-4 text-base">
              <Heart size={18} /> {tr(t.become.btn, lang)}
            </Link>
          </div>
        </section>

      </main>
      <Footer lang={lang} />
    </>
  )
}
