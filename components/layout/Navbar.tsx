'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { usePathname, useRouter } from 'next/navigation'
import { createClient } from '@/lib/supabase/client'
import { useApp } from '@/lib/context'
import { t, tr } from '@/lib/i18n'
import { cn } from '@/lib/utils'
import { Droplets, Menu, X, LogOut, User } from 'lucide-react'

export default function Navbar() {
  const pathname = usePathname()
  const router = useRouter()
  const { lang, toggleLang } = useApp()
  const supabase = createClient()
  const [menuOpen, setMenuOpen] = useState(false)
  const [user, setUser] = useState<any>(null)
  const [isAdmin, setIsAdmin] = useState(false)
  const [donorId, setDonorId] = useState<string | null>(null)
  const [scrolled, setScrolled] = useState(false)

  // Transparent at top, solid background once scrolled
  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 10)
    window.addEventListener('scroll', onScroll, { passive: true })
    onScroll()
    return () => window.removeEventListener('scroll', onScroll)
  }, [])

  useEffect(() => {
    const init = async () => {
      const { data: { user } } = await supabase.auth.getUser()
      if (!user) return
      setUser(user)
      // Use RPC to avoid RLS search_path issues
      const { data: isAdminResult } = await supabase.rpc('is_admin')
      if (isAdminResult) setIsAdmin(true)
      // Always fetch donor display_id — admin can also be a donor
      const { data: donor } = await supabase.from('donors').select('display_id').eq('user_id', user.id).single()
      if (donor) setDonorId(donor.display_id)
    }
    init()
  }, [])

  const handleLogout = async () => {
    await supabase.auth.signOut()
    setUser(null)
    setDonorId(null)
    router.push('/')
  }

  const navLinks = [
    { href: '/donors', label: tr(t.nav.allDonors, lang) },
    { href: '/available', label: tr(t.nav.available, lang) },
    { href: '/requests', label: lang === 'en' ? 'Requests' : 'অনুরোধ' },
    { href: '/credits', label: tr(t.nav.credits, lang) },
  ]

  return (
    <nav
      className="fixed top-0 left-0 right-0 z-40 h-16 transition-all duration-300"
      style={{
        background: scrolled ? 'var(--surface)' : 'transparent',
        borderBottom: scrolled ? '1px solid var(--border)' : '1px solid transparent',
        backdropFilter: scrolled ? 'blur(12px)' : 'none',
        WebkitBackdropFilter: scrolled ? 'blur(12px)' : 'none',
      }}
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-full flex items-center justify-between gap-4">

        {/* Logo */}
        <Link href="/" className="flex items-center gap-2.5 flex-shrink-0">
          <div className="w-8 h-8 rounded-clay bg-red flex items-center justify-center shadow-clay-sm">
            <Droplets size={16} className="text-white" />
          </div>
          <span className="font-display text-lg tracking-widest hidden sm:block" style={{ color: 'var(--text-primary)' }}>
            BADHON <span className="text-red">UFTB</span>
          </span>
        </Link>

        {/* Desktop nav links */}
        <div className="hidden md:flex items-center gap-1">
          {navLinks.map(link => (
            <Link key={link.href} href={link.href}
              className={cn(
                'px-3 py-1.5 rounded-clay text-sm font-medium transition-all duration-150',
                pathname === link.href
                  ? 'bg-red/15 text-red-light'
                  : 'text-text-secondary hover:text-text-primary hover:bg-white/5'
              )}>
              {link.label}
            </Link>
          ))}
        </div>

        {/* Right side */}
        <div className="flex items-center gap-2">

          {/* Lang toggle — same size & style as Login */}
          <button
            onClick={toggleLang}
            className="clay-btn-outline px-3 py-1.5 text-xs font-mono">
            {tr(t.general.switchToBangla, lang)}
          </button>

          {/* Auth buttons */}
          {user ? (
            <div className="hidden md:flex items-center gap-2">
              {isAdmin ? (
                <Link href="/admin/dashboard"
                  className="clay-btn px-3 py-1.5 text-xs flex items-center gap-1.5">
                  Admin
                </Link>
              ) : donorId ? (
                <Link href={`/donor/${donorId}`}
                  className="clay-btn-outline px-3 py-1.5 text-xs flex items-center gap-1.5">
                  <User size={13} /> {tr(t.nav.myProfile, lang)}
                </Link>
              ) : null}
              <button onClick={handleLogout}
                className="p-1.5 rounded-clay text-text-muted hover:text-red transition-colors"
                title={tr(t.nav.logout, lang)}>
                <LogOut size={16} />
              </button>
            </div>
          ) : (
            <div className="hidden md:flex items-center gap-2">
              <Link href="/auth/login" className="clay-btn-outline px-3 py-1.5 text-xs">
                {tr(t.nav.login, lang)}
              </Link>
              <Link href="/auth/register" className="clay-btn px-3 py-1.5 text-xs">
                {tr(t.nav.register, lang)}
              </Link>
            </div>
          )}

          {/* Mobile menu toggle */}
          <button onClick={() => setMenuOpen(!menuOpen)}
            className="md:hidden p-1.5 rounded-clay text-text-muted hover:text-text-primary hover:bg-card">
            {menuOpen ? <X size={20} /> : <Menu size={20} />}
          </button>
        </div>
      </div>

      {/* Mobile menu — always solid */}
      {menuOpen && (
        <div className="md:hidden absolute top-16 left-0 right-0 border-b border-border py-3 px-4 space-y-1 animate-slide-up"
          style={{ background: 'var(--surface)' }}>
          {navLinks.map(link => (
            <Link key={link.href} href={link.href}
              onClick={() => setMenuOpen(false)}
              className={cn(
                'flex items-center px-3 py-2.5 rounded-clay text-sm font-medium transition-all',
                pathname === link.href ? 'bg-red/15 text-red-light' : 'text-text-secondary hover:text-text-primary hover:bg-card'
              )}>
              {link.label}
            </Link>
          ))}
          <div className="pt-2 border-t border-border space-y-1">
            {user ? (
              <>
                {donorId && (
                  <Link href={`/donor/${donorId}`} onClick={() => setMenuOpen(false)}
                    className="flex items-center gap-2 px-3 py-2.5 rounded-clay text-sm text-text-secondary hover:bg-card">
                    <User size={15} /> {tr(t.nav.myProfile, lang)}
                  </Link>
                )}
                {isAdmin && (
                  <Link href="/admin/dashboard" onClick={() => setMenuOpen(false)}
                    className="flex items-center gap-2 px-3 py-2.5 rounded-clay text-sm text-text-secondary hover:bg-card">
                    Admin Dashboard
                  </Link>
                )}
                <button onClick={() => { handleLogout(); setMenuOpen(false) }}
                  className="flex items-center gap-2 px-3 py-2.5 rounded-clay text-sm text-text-muted hover:text-red w-full">
                  <LogOut size={15} /> {tr(t.nav.logout, lang)}
                </button>
              </>
            ) : (
              <>
                <Link href="/auth/login" onClick={() => setMenuOpen(false)}
                  className="block px-3 py-2.5 rounded-clay text-sm text-text-secondary hover:bg-card">
                  {tr(t.nav.login, lang)}
                </Link>
                <Link href="/auth/register" onClick={() => setMenuOpen(false)}
                  className="block px-3 py-2.5 rounded-clay text-sm clay-btn text-center mt-1">
                  {tr(t.nav.register, lang)}
                </Link>
              </>
            )}
          </div>
        </div>
      )}
    </nav>
  )
}
