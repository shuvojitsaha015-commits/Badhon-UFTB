'use client'

import { useState } from 'react'
import Link from 'next/link'
import { usePathname, useRouter } from 'next/navigation'
import { createClient } from '@/lib/supabase/client'
import { cn } from '@/lib/utils'
import {
  Droplets, LayoutDashboard, Users, UserPlus, AlertCircle, TrendingUp,
  Star, LogOut, Menu, ChevronRight,
} from 'lucide-react'
import AdminNotificationBell from '@/components/admin/NotificationBell'

const navItems = [
  { href: '/admin/dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { href: '/admin/donors', label: 'Manage Donors', icon: Users },
  { href: '/admin/patients', label: 'Patients', icon: UserPlus },
  { href: '/admin/requests', label: 'Blood Requests', icon: AlertCircle },
  { href: '/admin/credits', label: 'Credits', icon: Star },
  { href: '/admin/reports', label: 'Monthly Report', icon: TrendingUp },
]

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  const pathname = usePathname()
  const router = useRouter()
  const supabase = createClient()
  const [mobileOpen, setMobileOpen] = useState(false)

  const handleLogout = async () => {
    await supabase.auth.signOut()
    router.push('/')
  }

  /* ── Sidebar content (shared mobile + desktop) ── */
  const SidebarContent = ({ isMobile = false }: { isMobile?: boolean }) => (
    <div className="h-full flex flex-col">
      {/* Logo */}
      <div className={cn('border-b border-border flex items-center', isMobile ? 'p-5' : 'justify-center p-3 sidebar-logo')}>
        <Link href="/" className="flex items-center gap-2" title="BADHON UFTB">
          <div className="w-8 h-8 rounded-clay bg-red flex items-center justify-center shadow-clay-sm flex-shrink-0">
            <Droplets size={16} className="text-white" />
          </div>
          {isMobile ? (
            <div>
              <p className="font-display text-base tracking-widest leading-none">BADHON <span className="text-red">UFTB</span></p>
              <p className="text-text-muted text-xs font-mono">Admin Panel</p>
            </div>
          ) : (
            <div className="sidebar-label-wrap">
              <p className="font-display text-base tracking-widest leading-none">BADHON <span className="text-red">UFTB</span></p>
              <p className="text-text-muted text-xs font-mono">Admin Panel</p>
            </div>
          )}
        </Link>
      </div>

      {/* Nav */}
      <nav className={cn('flex-1 overflow-y-auto space-y-1', isMobile ? 'p-3' : 'p-2 sidebar-nav')}>
        {navItems.map((item) => {
          const Icon = item.icon
          const active = pathname === item.href
          return (
            <Link
              key={item.href}
              href={item.href}
              onClick={() => isMobile && setMobileOpen(false)}
              title={item.label}
              className={cn(
                'flex items-center rounded-clay text-sm font-medium transition-all duration-150 group whitespace-nowrap',
                isMobile ? 'gap-3 px-3 py-2.5' : 'justify-center py-2.5 sidebar-nav-item',
                active
                  ? 'bg-red/20 text-red-light border border-red/20 shadow-clay-sm'
                  : 'text-text-secondary hover:text-text-primary hover:bg-card'
              )}
            >
              <Icon size={16} className={cn('flex-shrink-0', active ? 'text-red' : 'text-text-muted group-hover:text-text-secondary')} />
              {isMobile ? (
                <>
                  <span className="truncate">{item.label}</span>
                  {active && <ChevronRight size={12} className="ml-auto text-red flex-shrink-0" />}
                </>
              ) : (
                <>
                  <span className="sidebar-label truncate">{item.label}</span>
                  {active && <ChevronRight size={12} className="sidebar-label ml-auto text-red flex-shrink-0" />}
                </>
              )}
            </Link>
          )
        })}
      </nav>

      {/* Logout */}
      <div className={cn('border-t border-border', isMobile ? 'p-3' : 'p-2')}>
        <button
          onClick={handleLogout}
          className={cn(
            'flex items-center rounded-clay text-sm font-medium text-text-muted hover:text-red-light hover:bg-red/10 transition-all w-full whitespace-nowrap',
            isMobile ? 'gap-3 px-3 py-2.5' : 'justify-center py-2.5 sidebar-nav-item',
          )}
          title="Sign Out"
        >
          <LogOut size={16} className="flex-shrink-0" />
          {isMobile ? (
            <span>Sign Out</span>
          ) : (
            <span className="sidebar-label">Sign Out</span>
          )}
        </button>
      </div>
    </div>
  )

  return (
    <div className="min-h-screen flex bg-background">
      {/* Desktop Sidebar — auto-collapse, expand on hover */}
      <aside className="admin-sidebar hidden md:flex flex-col bg-surface border-r border-border flex-shrink-0">
        <SidebarContent />
      </aside>

      {/* Mobile Sidebar */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 md:hidden">
          <div className="absolute inset-0 bg-black/60" onClick={() => setMobileOpen(false)} />
          <aside className="absolute left-0 top-0 bottom-0 w-56 bg-surface border-r border-border animate-slide-up">
            <SidebarContent isMobile />
          </aside>
        </div>
      )}

      {/* Main */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Top Header */}
        <div className="flex items-center gap-3 px-4 py-3 bg-surface border-b border-border">
          <button onClick={() => setMobileOpen(true)}
            className="md:hidden p-1.5 rounded-clay text-text-muted hover:text-text-primary hover:bg-card">
            <Menu size={18} />
          </button>
          <span className="font-display text-base tracking-wide md:hidden">
            {navItems.find(n => n.href === pathname)?.label || 'Admin'}
          </span>
          <div className="hidden md:block flex-1" />
          <div className="ml-auto">
            <AdminNotificationBell />
          </div>
        </div>

        <main className="flex-1 p-4 md:p-6 lg:p-8 overflow-auto">
          {children}
        </main>
      </div>
    </div>
  )
}
