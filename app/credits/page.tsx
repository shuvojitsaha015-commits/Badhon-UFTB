'use client'

import { useEffect, useState, useRef, useCallback } from 'react'
import Navbar from '@/components/layout/Navbar'
import Footer from '@/components/layout/Footer'
import { createClient } from '@/lib/supabase/client'
import { useApp } from '@/lib/context'
import { t, tr } from '@/lib/i18n'
import { Heart, Trophy, ExternalLink, BookOpen, Calendar, X, ChevronRight, ChevronLeft, Pin, ArrowUpRight } from 'lucide-react'
import { BLOOD_GROUP_COLORS, cn } from '@/lib/utils'
import type { CreditMember } from '@/types'
import Link from 'next/link'


/* ── Inline SVG icons (bare, no background) ─────────────── */
const GithubIcon = ({ size = 14 }: { size?: number }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor">
    <path d="M12 0C5.37 0 0 5.37 0 12c0 5.31 3.435 9.795 8.205 11.385.6.105.825-.255.825-.57 0-.285-.015-1.23-.015-2.235-3.015.555-3.795-.735-4.035-1.41-.135-.345-.72-1.41-1.23-1.695-.42-.225-1.02-.78-.015-.795.945-.015 1.62.87 1.845 1.23 1.08 1.815 2.805 1.305 3.495.99.105-.78.42-1.305.765-1.605-2.67-.3-5.46-1.335-5.46-5.925 0-1.305.465-2.385 1.23-3.225-.12-.3-.54-1.53.12-3.18 0 0 1.005-.315 3.3 1.23.96-.27 1.98-.405 3-.405s2.04.135 3 .405c2.295-1.56 3.3-1.23 3.3-1.23.66 1.65.24 2.88.12 3.18.765.84 1.23 1.905 1.23 3.225 0 4.605-2.805 5.625-5.475 5.925.435.375.81 1.095.81 2.22 0 1.605-.015 2.895-.015 3.3 0 .315.225.69.825.57A12.02 12.02 0 0024 12c0-6.63-5.37-12-12-12z"/>
  </svg>
)

const FacebookIcon = ({ size = 14 }: { size?: number }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor">
    <path d="M24 12.073c0-6.627-5.373-12-12-12s-12 5.373-12 12c0 5.99 4.388 10.954 10.125 11.854v-8.385H7.078v-3.47h3.047V9.43c0-3.007 1.792-4.669 4.533-4.669 1.312 0 2.686.235 2.686.235v2.953H15.83c-1.491 0-1.956.925-1.956 1.874v2.25h3.328l-.532 3.47h-2.796v8.385C19.612 23.027 24 18.062 24 12.073z"/>
  </svg>
)

const LinkedInIcon = ({ size = 14 }: { size?: number }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor">
    <path d="M20.447 20.452h-3.554v-5.569c0-1.328-.027-3.037-1.852-3.037-1.853 0-2.136 1.445-2.136 2.939v5.667H9.351V9h3.414v1.561h.046c.477-.9 1.637-1.85 3.37-1.85 3.601 0 4.267 2.37 4.267 5.455v6.286zM5.337 7.433a2.062 2.062 0 01-2.063-2.065 2.064 2.064 0 112.063 2.065zm1.782 13.019H3.555V9h3.564v11.452zM22.225 0H1.771C.792 0 0 .774 0 1.729v20.542C0 23.227.792 24 1.771 24h20.451C23.2 24 24 23.227 24 22.271V1.729C24 .774 23.2 0 22.222 0h.003z"/>
  </svg>
)

/* ── Helper: check if member has any social link ─────────── */
function hasSocials(m: CreditMember) {
  return !!(m.github_url || m.facebook_url || m.linkedin_url)
}

/* ── Social icons row (reusable) ─────────────────────────── */
function SocialIcons({ m, size = 14 }: { m: CreditMember; size?: number }) {
  if (!hasSocials(m)) return null
  return (
    <>
      {m.github_url && (
        <a href={m.github_url} target="_blank" rel="noopener noreferrer" onClick={e => e.stopPropagation()}>
          <GithubIcon size={size} />
        </a>
      )}
      {m.facebook_url && (
        <a href={m.facebook_url} target="_blank" rel="noopener noreferrer" onClick={e => e.stopPropagation()}>
          <FacebookIcon size={size} />
        </a>
      )}
      {m.linkedin_url && (
        <a href={m.linkedin_url} target="_blank" rel="noopener noreferrer" onClick={e => e.stopPropagation()}>
          <LinkedInIcon size={size} />
        </a>
      )}
    </>
  )
}

/* ── Top Donor type ──────────────────────────────────────────── */
interface TopDonor {
  id: string; display_id: string; name: string; blood_type: string
  picture_url?: string; donation_count: number
  donation_point: number; management_point: number
}

/* ── Article type ────────────────────────────────────────────── */
interface Article {
  id: string; title: string; content: string
  published: boolean; published_at: string | null
  is_featured?: boolean
  images: string[]; videos: string[]
  created_at: string
}

/* ── 3D Pin Label (inspired by Aceternity 3D pin) ──────── */
function PinLabel({ text }: { text: string }) {
  return (
    <div className="pin-3d flex-shrink-0 mr-2 z-10 relative" style={{ perspective: '800px' }}>
      <div className="px-3 py-1.5 rounded-full text-[10px] font-display uppercase tracking-widest whitespace-nowrap
        shadow-lg transition-transform duration-300"
        style={{
          background: 'linear-gradient(135deg, rgba(230,57,70,0.9), rgba(180,40,50,0.95))',
          color: '#fff',
          boxShadow: '0 4px 15px rgba(230,57,70,0.35), 0 0 0 1px rgba(255,255,255,0.1) inset',
          transformStyle: 'preserve-3d',
        }}>
        <span className="relative z-10">{text}</span>
        {/* Shine line */}
        <div className="absolute inset-0 rounded-full overflow-hidden pointer-events-none">
          <div className="absolute -top-[1px] left-0 right-0 h-[1px]" style={{ background: 'linear-gradient(90deg, transparent 20%, rgba(255,255,255,0.4) 50%, transparent 80%)' }} />
        </div>
      </div>
      {/* Pin needle */}
      <div className="absolute left-1/2 -bottom-1.5 w-px h-2"
        style={{ background: 'linear-gradient(to bottom, rgba(230,57,70,0.6), transparent)', transform: 'translateX(-50%)' }} />
    </div>
  )
}

/* ── Marquee Row Component ────────────────────────────────────── */
function MarqueeRow({ donors, label, speed = 35, reverse = false, offset = 0 }: {
  donors: TopDonor[]; label: string; speed?: number; reverse?: boolean; offset?: number
}) {
  if (donors.length === 0) return null
  const cards = [...donors, ...donors]
  return (
    <div className="flex items-center py-1" style={offset ? { paddingLeft: offset } : undefined}>
      <PinLabel text={label} />
      <div className="marquee-container flex-1">
        <div
          className="marquee-track"
          style={{
            '--marquee-speed': `${speed}s`,
            animationDirection: reverse ? 'reverse' : 'normal',
          } as React.CSSProperties}
        >
          {cards.map((d, i) => (
            <Link key={`${d.id}-${i}`} href={`/donor/${d.display_id}`}
              className="flex-shrink-0 mx-1 w-[130px] sm:w-[145px] rounded-[10px] px-2.5 py-2 border no-underline transition-none"
              style={{ background: 'var(--card)', borderColor: 'var(--border)' }}>
              <div className="flex items-center gap-2 mb-1">
                <div className="w-6 h-6 rounded-full overflow-hidden flex-shrink-0 flex items-center justify-center"
                  style={{ background: 'rgba(230,57,70,0.1)' }}>
                  {d.picture_url
                    ? <img src={d.picture_url} alt={d.name} className="w-full h-full object-cover" />
                    : <span className="font-display text-[10px]" style={{ color: 'var(--red)' }}>{d.name.charAt(0)}</span>
                  }
                </div>
                <p className="text-[11px] font-semibold truncate leading-tight" style={{ color: 'var(--text-primary)' }}>{d.name}</p>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-[9px]" style={{ color: 'var(--text-muted)' }}>
                  {d.donation_count} don.
                </span>
                <span className="font-display text-xs" style={{ color: 'var(--red)' }}>
                  {(d.donation_point || 0) + (d.management_point || 0)} pts
                </span>
              </div>
            </Link>
          ))}
        </div>
      </div>
    </div>
  )
}

/* ════════════════════════════════════════════════════════════
   MAIN PAGE COMPONENT
   ════════════════════════════════════════════════════════════ */
export default function CreditsPage() {
  const { lang } = useApp()
  const [members, setMembers]     = useState<CreditMember[]>([])
  const [topMonthly, setTopMonthly]   = useState<TopDonor[]>([])
  const [topYearly, setTopYearly]     = useState<TopDonor[]>([])
  const [topAllTime, setTopAllTime]   = useState<TopDonor[]>([])
  const [articles, setArticles]       = useState<Article[]>([])
  const [openArticle, setOpenArticle] = useState<Article | null>(null)
  const [modalMember, setModalMember] = useState<CreditMember | null>(null)
  const [articlePage, setArticlePage] = useState(1)
  const ARTICLES_PER_PAGE = 6
  const supabase = createClient()

  useEffect(() => {
    const fetchData = async () => {
      const donorFields = 'id, display_id, name, blood_type, picture_url, donation_count, donation_point, management_point'
      const [{ data: creditData }, { data: allTimeDonors }, { data: articlesData }] = await Promise.all([
        supabase.from('credits').select('*').order('order_index'),
        supabase
          .from('donors')
          .select(donorFields)
          .eq('status', 'active')
          .order('donation_point', { ascending: false })
          .limit(10),
        supabase
          .from('articles')
          .select('*')
          .eq('published', true)
          .order('is_featured', { ascending: false })
          .order('published_at', { ascending: false }),
      ])
      setMembers((creditData || []) as CreditMember[])
      setArticles((articlesData || []) as Article[])
      const donors = (allTimeDonors || []) as TopDonor[]
      setTopAllTime(donors)
      // For monthly and yearly, shuffle order slightly so rows look different
      // When a donation_history table exists, these can be replaced with date-filtered queries
      const sorted1 = [...donors].sort((a, b) => b.donation_count - a.donation_count)
      const sorted2 = [...donors].sort((a, b) => (b.donation_point + b.management_point) - (a.donation_point + a.management_point))
      setTopMonthly(sorted1)
      setTopYearly(sorted2)
    }
    fetchData()
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const coreMembers = members.filter(m => m.is_core_team)

  /* ── Medal ranks ── */
  const rankMedal = (i: number) => {
    if (i === 0) return { symbol: '🥇', color: '#FFD700' }
    if (i === 1) return { symbol: '🥈', color: '#C0C0C0' }
    if (i === 2) return { symbol: '🥉', color: '#CD7F32' }
    return { symbol: `${i + 1}`, color: 'var(--text-muted)' }
  }

  /* ── Close modal on Escape ── */
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') { setModalMember(null); setOpenArticle(null) } }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  return (
    <>
      <Navbar />
      <main className="pt-24 pb-16">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 space-y-14">

          {/* Page header */}
          <div className="text-center">
            <div className="inline-flex items-center justify-center w-14 h-14 rounded-[16px] mb-5"
              style={{ background: 'rgba(230,57,70,0.1)', border: '2px solid rgba(230,57,70,0.2)' }}>
              <Heart size={22} style={{ color: 'var(--red)' }} />
            </div>
            <h1 className="font-display text-5xl md:text-6xl tracking-wide mb-3" style={{ color: 'var(--text-primary)' }}>
              {tr(t.credits.title, lang)}
            </h1>
            <p className="max-w-xl mx-auto" style={{ color: 'var(--text-secondary)' }}>
              {tr(t.credits.sub, lang)}
            </p>
          </div>

          {/* ── Core Team — 3D Carousel ── */}
          {coreMembers.length > 0 && (
            <section>
              <h2 className="font-display text-2xl tracking-wide text-center mb-2" style={{ color: 'var(--text-primary)' }}>
                {lang === 'en' ? 'CORE TEAM' : 'কোর টিম'}
              </h2>
              <DevCarousel members={coreMembers} />
            </section>
          )}

          {/* ── ALL TEAM Section ── */}
          {members.length > 0 && (
            <section>
              {/* Divider */}
              <div className="flex items-center gap-4 mb-6">
                <div className="flex-1 h-px" style={{ background: 'var(--border)' }} />
                <span className="text-xs font-mono tracking-widest" style={{ color: 'var(--text-muted)' }}>
                  — {lang === 'en' ? 'ALL TEAM' : 'সকল টিম'} —
                </span>
                <div className="flex-1 h-px" style={{ background: 'var(--border)' }} />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                {members.map(m => (
                  <div key={m.id} className="all-team-card" onClick={() => setModalMember(m)}>
                    {/* Avatar */}
                    <div className="at-avatar">
                      {m.avatar_url
                        ? <img src={m.avatar_url} alt={m.name} />
                        : <span className="at-initial">{m.name.charAt(0)}</span>
                      }
                    </div>

                    {/* Info area */}
                    <div className="at-info">
                      <div className="at-text">
                        <p className="text-sm font-semibold truncate" style={{ color: 'var(--text-primary)' }}>{m.name}</p>
                        <p className="text-xs" style={{ color: 'var(--red)' }}>{m.role}</p>
                      </div>
                      <div className="at-socials">
                        {hasSocials(m) ? (
                          <SocialIcons m={m} size={16} />
                        ) : (
                          <span style={{ color: 'var(--text-muted)', fontSize: '0.8rem' }}>—</span>
                        )}
                      </div>
                    </div>

                    {/* Team type chips — dual badges for 'both' */}
                    <div className="flex gap-1" style={{ position: 'absolute', top: '0.5rem', right: '0.5rem' }}>
                      {(m.team_type === 'dev' || m.team_type === 'both' || !m.team_type) && (
                        <span className="at-chip"
                          style={{ background: 'rgba(230,57,70,0.1)', color: 'var(--red)', borderColor: 'rgba(230,57,70,0.2)' }}>
                          Dev
                        </span>
                      )}
                      {(m.team_type === 'management' || m.team_type === 'both') && (
                        <span className="at-chip"
                          style={{ background: 'rgba(59,130,246,0.1)', color: '#60a5fa', borderColor: 'rgba(59,130,246,0.2)' }}>
                          Mgmt
                        </span>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </section>
          )}

          {/* ── Top Donors — Infinite Marquee ── */}
          {topAllTime.length > 0 && (
            <section>
              <div className="flex items-center gap-2 mb-3">
                <Trophy size={18} style={{ color: '#FFD700' }} />
                <h2 className="font-display text-2xl tracking-wide" style={{ color: 'var(--text-primary)' }}>
                  {lang === 'en' ? 'TOP DONORS' : 'শীর্ষ দাতা'}
                </h2>
              </div>
              <MarqueeRow donors={topMonthly}  label="MONTHLY"  speed={38}             />
              <MarqueeRow donors={topYearly}   label="YEARLY"   speed={42} reverse offset={60} />
              <MarqueeRow donors={topAllTime}  label="ALL TIME" speed={35}             />
            </section>
          )}

          {/* ── Articles / Blog ── */}
          {articles.length > 0 && (() => {
            // Separate hero article (first featured, or first article)
            const heroArticle = articles.find(a => a.is_featured) || articles[0]
            const otherArticles = articles.filter(a => a.id !== heroArticle.id)
            const totalPages = Math.max(1, Math.ceil(otherArticles.length / ARTICLES_PER_PAGE))
            const pagedArticles = otherArticles.slice((articlePage - 1) * ARTICLES_PER_PAGE, articlePage * ARTICLES_PER_PAGE)

            return (
              <section>
                <div className="flex items-center gap-2 mb-6">
                  <BookOpen size={18} style={{ color: 'var(--red)' }} />
                  <h2 className="font-display text-2xl tracking-wide" style={{ color: 'var(--text-primary)' }}>
                    {lang === 'en' ? 'ARTICLES' : 'প্রবন্ধ'}
                  </h2>
                </div>

                {/* ── HERO ARTICLE CARD ── */}
                <button
                  onClick={() => setOpenArticle(heroArticle)}
                  className="blog-hero group"
                >
                  {/* Full-bleed image */}
                  {heroArticle.images?.[0] ? (
                    <img
                      src={heroArticle.images[0]}
                      alt={heroArticle.title}
                      className="blog-hero-img"
                    />
                  ) : (
                    <div className="blog-hero-placeholder">
                      <BookOpen size={48} style={{ color: 'rgba(255,255,255,0.15)' }} />
                    </div>
                  )}

                  {/* Blurred bottom overlay */}
                  <div className="blog-hero-overlay">
                    <div className="blog-hero-text">
                      <h3 className="blog-hero-title">{heroArticle.title}</h3>
                      <p className="blog-hero-excerpt">
                        {heroArticle.content.length > 160 ? heroArticle.content.slice(0, 160) + '…' : heroArticle.content}
                      </p>
                      <div className="blog-hero-meta">
                        <span className="blog-hero-pill">
                          BADHON UFTB
                        </span>
                        {heroArticle.published_at && (
                          <span className="blog-hero-pill">
                            <Calendar size={10} />
                            {new Date(heroArticle.published_at).toLocaleDateString(
                              lang === 'en' ? 'en-US' : 'bn-BD',
                              { year: 'numeric', month: 'short', day: 'numeric' }
                            )}
                          </span>
                        )}
                        {heroArticle.is_featured && (
                          <span className="blog-hero-pill" style={{ background: 'rgba(234,179,8,0.25)', color: '#facc15' }}>
                            <Pin size={10} /> {lang === 'en' ? 'Featured' : 'নির্বাচিত'}
                          </span>
                        )}
                      </div>
                    </div>

                    {/* Arrow button */}
                    <div className="blog-hero-arrow">
                      <ArrowUpRight size={20} />
                    </div>
                  </div>
                </button>

                {/* ── REGULAR ARTICLES — 3 per row ── */}
                {pagedArticles.length > 0 && (
                  <>
                    <div className="blog-grid">
                      {pagedArticles.map(a => {
                        const thumb = a.images?.[0]
                        const date = a.published_at
                          ? new Date(a.published_at).toLocaleDateString(lang === 'en' ? 'en-US' : 'bn-BD', { year: 'numeric', month: 'short', day: 'numeric' })
                          : ''
                        const excerpt = a.content.length > 100 ? a.content.slice(0, 100) + '…' : a.content
                        return (
                          <button
                            key={a.id}
                            onClick={() => setOpenArticle(a)}
                            className="blog-card group"
                          >
                            {/* Image */}
                            <div className="blog-card-img-wrap">
                              {thumb ? (
                                <img src={thumb} alt={a.title} className="blog-card-img" />
                              ) : (
                                <div className="blog-card-no-img">
                                  <BookOpen size={28} style={{ color: 'rgba(255,255,255,0.12)' }} />
                                </div>
                              )}
                            </div>
                            {/* Text */}
                            <div className="blog-card-body">
                              {date && (
                                <span className="blog-card-date">
                                  <Calendar size={10} /> {date}
                                </span>
                              )}
                              <h4 className="blog-card-title">{a.title}</h4>
                              <p className="blog-card-excerpt">{excerpt}</p>
                              <span className="blog-card-readmore">
                                {lang === 'en' ? 'Read more' : 'আরও পড়ুন'} <ChevronRight size={12} />
                              </span>
                            </div>
                          </button>
                        )
                      })}
                    </div>

                    {/* Pagination */}
                    {totalPages > 1 && (
                      <div className="blog-pagination">
                        <button
                          onClick={() => setArticlePage(p => Math.max(1, p - 1))}
                          disabled={articlePage === 1}
                          className="blog-page-btn"
                        >
                          <ChevronLeft size={16} />
                        </button>
                        {Array.from({ length: totalPages }, (_, i) => (
                          <button
                            key={i + 1}
                            onClick={() => setArticlePage(i + 1)}
                            className={`blog-page-num ${articlePage === i + 1 ? 'active' : ''}`}
                          >
                            {i + 1}
                          </button>
                        ))}
                        <button
                          onClick={() => setArticlePage(p => Math.min(totalPages, p + 1))}
                          disabled={articlePage === totalPages}
                          className="blog-page-btn"
                        >
                          <ChevronRight size={16} />
                        </button>
                      </div>
                    )}
                  </>
                )}
              </section>
            )
          })()}

          <p className="text-center text-sm" style={{ color: 'var(--text-muted)' }}>
            {tr(t.credits.contribute, lang)}
          </p>

        </div>
      </main>
      <Footer lang={lang} />

      {/* ── Modal ── */}
      {modalMember && (
        <div className="credits-backdrop" onClick={() => setModalMember(null)}>
          <div className="credits-modal" onClick={e => e.stopPropagation()}>
            <div className="modal-avatar">
              {modalMember.avatar_url
                ? <img src={modalMember.avatar_url} alt={modalMember.name} />
                : <span className="modal-initial">{modalMember.name.charAt(0)}</span>
              }
            </div>
            <h3 className="font-display text-2xl tracking-wide" style={{ color: 'var(--text-primary)' }}>
              {modalMember.name}
            </h3>
            <p className="text-sm mt-1" style={{ color: 'var(--red)' }}>{modalMember.role}</p>
            <div className="flex gap-2 mt-2">
              {(modalMember.team_type === 'dev' || modalMember.team_type === 'both' || !modalMember.team_type) && (
                <span className="inline-block text-xs px-2 py-0.5 rounded-full border"
                  style={{ background: 'rgba(230,57,70,0.1)', color: 'var(--red)', borderColor: 'rgba(230,57,70,0.2)' }}>
                  Dev Team
                </span>
              )}
              {(modalMember.team_type === 'management' || modalMember.team_type === 'both') && (
                <span className="inline-block text-xs px-2 py-0.5 rounded-full border"
                  style={{ background: 'rgba(59,130,246,0.1)', color: '#60a5fa', borderColor: 'rgba(59,130,246,0.2)' }}>
                  Management
                </span>
              )}
              {modalMember.is_core_team && (
                <span className="inline-block text-xs px-2 py-0.5 rounded-full border"
                  style={{ background: 'rgba(234,179,8,0.1)', color: '#facc15', borderColor: 'rgba(234,179,8,0.2)' }}>
                  ⭐ Core
                </span>
              )}
            </div>
            <p className="text-sm mt-4" style={{ color: 'var(--text-secondary)' }}>
              {modalMember.contribution}
            </p>
            {hasSocials(modalMember) && (
              <div className="modal-socials">
                {modalMember.github_url && (
                  <a href={modalMember.github_url} target="_blank" rel="noopener noreferrer">
                    <GithubIcon size={14} /> GitHub <ExternalLink size={10} />
                  </a>
                )}
                {modalMember.facebook_url && (
                  <a href={modalMember.facebook_url} target="_blank" rel="noopener noreferrer">
                    <FacebookIcon size={14} /> Facebook <ExternalLink size={10} />
                  </a>
                )}
                {modalMember.linkedin_url && (
                  <a href={modalMember.linkedin_url} target="_blank" rel="noopener noreferrer">
                    <LinkedInIcon size={14} /> LinkedIn <ExternalLink size={10} />
                  </a>
                )}
              </div>
            )}
          </div>
        </div>
      )}

      {/* ── Article Reader Modal ── */}
      {openArticle && (
        <div className="credits-backdrop" onClick={() => setOpenArticle(null)}>
          <div className="article-reader" onClick={e => e.stopPropagation()}>
            <button onClick={() => setOpenArticle(null)} className="article-reader-close">
              <X size={18} />
            </button>

            {openArticle.images?.[0] && (
              <div className="article-reader-hero">
                <img src={openArticle.images[0]} alt={openArticle.title} />
              </div>
            )}

            <div className="article-reader-body">
              {openArticle.published_at && (
                <span className="article-date mb-3 inline-flex">
                  <Calendar size={10} />
                  {new Date(openArticle.published_at).toLocaleDateString(
                    lang === 'en' ? 'en-US' : 'bn-BD',
                    { year: 'numeric', month: 'long', day: 'numeric' }
                  )}
                </span>
              )}
              <h2 className="font-display text-2xl md:text-3xl tracking-wide mb-4" style={{ color: 'var(--text-primary)' }}>
                {openArticle.title}
              </h2>
              <div className="article-content" style={{ color: 'var(--text-secondary)' }}>
                {openArticle.content.split('\n').map((p, i) => (
                  <p key={i}>{p}</p>
                ))}
              </div>

              {/* Additional images */}
              {openArticle.images.length > 1 && (
                <div className="article-gallery">
                  {openArticle.images.slice(1).map((img, i) => (
                    <img key={i} src={img} alt={`${openArticle.title} ${i + 2}`} className="article-gallery-img" />
                  ))}
                </div>
              )}

              {/* Embedded videos */}
              {openArticle.videos?.length > 0 && (
                <div className="article-videos">
                  {openArticle.videos.map((url, i) => (
                    <div key={i} className="article-video-wrap">
                      <iframe src={url} title={`Video ${i + 1}`} allowFullScreen
                        className="w-full aspect-video rounded-xl" />
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </>
  )
}

/* ════════════════════════════════════════════════════════════
   DEV CAROUSEL — 3D rotating ring
   Uses Web Animations API (element.animate()) so it can be
   paused programmatically on mouseenter.
   ════════════════════════════════════════════════════════════ */
function DevCarousel({ members }: { members: CreditMember[] }) {
  const rigRef = useRef<HTMLDivElement>(null)
  const animRef = useRef<Animation | null>(null)

  const count = members.length
  const radius = Math.max(260, count * 55)
  const duration = Math.max(18000, count * 2200)

  // ── Dynamic perspective: scale with radius so front-card magnification stays stable ──
  const perspective = Math.max(1000, radius * 2)
  const TILT_DEG = 16
  const TILT_RAD = TILT_DEG * Math.PI / 180
  const CARD_H = 260

  // 3D projection math: front card (z = +radius) is magnified by perspective/(perspective - radius*cos(tilt))
  const perspFactor = perspective / (perspective - radius * Math.cos(TILT_RAD))
  // Visual extent downward from rig center = (half card + ring tilt offset) × perspective magnification
  const visualExtentDown = (CARD_H / 2 + radius * Math.sin(TILT_RAD)) * perspFactor
  // Visual extent upward is less due to back cards being smaller
  const perspFactorBack = perspective / (perspective + radius * Math.cos(TILT_RAD))
  const visualExtentUp = (CARD_H / 2 + radius * Math.sin(TILT_RAD)) * perspFactorBack
  // Total scene height = both extents + generous padding
  const sceneH = Math.round(visualExtentUp + visualExtentDown + 80)

  const startAnimation = useCallback(() => {
    const el = rigRef.current
    if (!el) return
    if (animRef.current) animRef.current.cancel()
    const anim = el.animate(
      [
        { transform: `perspective(${perspective}px) rotateX(-${TILT_DEG}deg) rotateY(0deg)` },
        { transform: `perspective(${perspective}px) rotateX(-${TILT_DEG}deg) rotateY(360deg)` },
      ],
      { duration, iterations: Infinity, easing: 'linear' }
    )
    animRef.current = anim
  }, [duration, perspective])

  useEffect(() => {
    startAnimation()
    return () => { if (animRef.current) animRef.current.cancel() }
  }, [startAnimation])

  const pause = () => { if (animRef.current) animRef.current.pause() }
  const resume = () => { if (animRef.current) animRef.current.play() }

  return (
    <div
      className="carousel-scene"
      style={{ minHeight: sceneH }}
      onMouseEnter={pause}
      onMouseLeave={resume}
    >
      <div ref={rigRef} className="carousel-rig">
        {members.map((m, i) => {
          const angle = (i / count) * 360
          return (
            <div
              key={m.id}
              className="carousel-card"
              style={{
                transform: `rotateY(${angle}deg) translateZ(${radius}px)`,
              }}
            >
              {m.avatar_url ? (
                <img src={m.avatar_url} alt={m.name} />
              ) : (
                <div className="carousel-fallback">{m.name.charAt(0)}</div>
              )}

              {/* Hover overlay — slides up inside the card */}
              <div className="card-overlay">
                <span className="overlay-name">{m.name}</span>
                <span className="overlay-role">{m.role}</span>
                <span className="overlay-contribution">{m.contribution}</span>
                {hasSocials(m) && (
                  <div className="overlay-socials">
                    <SocialIcons m={m} size={14} />
                  </div>
                )}
              </div>
            </div>
          )
        })}
      </div>
    </div>
  )
}
