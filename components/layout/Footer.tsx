'use client'

import Link from 'next/link'
import { Droplets, Heart } from 'lucide-react'
import { t, tr, type Lang } from '@/lib/i18n'

export default function Footer({ lang = 'en' }: { lang?: Lang }) {
  return (
    <footer className="mt-24 border-t" style={{ background: 'var(--surface)', borderColor: 'var(--border)' }}>
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
          {/* Brand */}
          <div>
            <Link href="/" className="flex items-center gap-2 mb-3">
              <div className="w-8 h-8 rounded-[16px] flex items-center justify-center shadow-sm" style={{ background: 'var(--red)' }}>
                <Droplets size={16} className="text-white" />
              </div>
              <span className="font-display text-xl tracking-widest" style={{ color: 'var(--text-primary)' }}>
                BADHON <span style={{ color: 'var(--red)' }}>UFTB</span>
              </span>
            </Link>
            <p className="text-sm leading-relaxed" style={{ color: 'var(--text-muted)' }}>
              {tr(t.footer.tagline, lang)}
            </p>
            <a
              href="https://www.facebook.com/badhan.uftb"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 mt-3 px-4 py-2 rounded-full text-xs font-medium transition-all hover:scale-105"
              style={{
                background: 'rgba(24,119,242,0.1)',
                color: '#1877F2',
                border: '1px solid rgba(24,119,242,0.25)',
              }}
            >
              <svg width={14} height={14} viewBox="0 0 24 24" fill="currentColor">
                <path d="M24 12.073c0-6.627-5.373-12-12-12s-12 5.373-12 12c0 5.99 4.388 10.954 10.125 11.854v-8.385H7.078v-3.47h3.047V9.43c0-3.007 1.792-4.669 4.533-4.669 1.312 0 2.686.235 2.686.235v2.953H15.83c-1.491 0-1.956.925-1.956 1.874v2.25h3.328l-.532 3.47h-2.796v8.385C19.612 23.027 24 18.062 24 12.073z"/>
              </svg>
              {lang === 'en' ? 'Follow Us on Facebook' : 'আমাদের ফেসবুকে অনুসরণ করুন'}
            </a>
          </div>

          {/* Links */}
          <div>
            <h4 className="font-display text-lg tracking-wide mb-3" style={{ color: 'var(--text-secondary)' }}>
              {tr(t.footer.navigate, lang)}
            </h4>
            <div className="space-y-2">
              {[
                { href: '/donors', label: tr(t.nav.allDonors, lang) },
                { href: '/available', label: tr(t.nav.available, lang) },
                { href: '/credits', label: tr(t.nav.credits, lang) },
                { href: '/auth/register', label: tr(t.footer.becomeDonor, lang) },
              ].map((link) => (
                <Link key={link.href} href={link.href}
                  className="block text-sm transition-colors hover:underline"
                  style={{ color: 'var(--text-muted)' }}>
                  {link.label}
                </Link>
              ))}
            </div>
          </div>

          {/* Blood Groups */}
          <div>
            <h4 className="font-display text-lg tracking-wide mb-3" style={{ color: 'var(--text-secondary)' }}>
              {tr(t.footer.bloodGroups, lang)}
            </h4>
            <div className="flex flex-wrap gap-2">
              {['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'].map((bg) => (
                <Link key={bg} href={`/donors?blood=${bg}`}
                  className="blood-badge text-xs transition-all hover:border-[var(--red)] hover:text-[var(--red)]"
                  style={{ background: 'var(--card)', borderColor: 'var(--border)', color: 'var(--text-secondary)' }}>
                  {bg}
                </Link>
              ))}
            </div>
          </div>
        </div>

        <div className="mt-8 pt-6 flex flex-col sm:flex-row items-center justify-between gap-4"
          style={{ borderTop: '1px solid var(--border)' }}>
          <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
            © {new Date().getFullYear()} BADHON UFTB. {tr(t.footer.madeWith, lang)}{' '}
            <Heart size={10} className="inline" fill="currentColor" style={{ color: 'var(--red)' }} />{' '}
            {tr(t.footer.forLives, lang)}
          </p>
          <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
            {tr(t.footer.university, lang)}
          </p>
        </div>
      </div>
    </footer>
  )
}
