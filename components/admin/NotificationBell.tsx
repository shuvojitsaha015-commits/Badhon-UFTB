'use client'

import { useEffect, useState, useRef } from 'react'
import { createClient } from '@/lib/supabase/client'
import { Bell, Clock, AlertCircle, X, ChevronRight } from 'lucide-react'
import Link from 'next/link'
import { cn } from '@/lib/utils'

interface Notification {
  id: string
  type: 'pending_donor' | 'new_request' | 'critical_request'
  label: string
  sub: string
  href: string
  time: string
}

export default function AdminNotificationBell() {
  const supabase = createClient()
  const [open, setOpen] = useState(false)
  const [notifications, setNotifications] = useState<Notification[]>([])
  const [unread, setUnread] = useState(0)
  const panelRef = useRef<HTMLDivElement>(null)

  const fetchNotifications = async () => {
    const [pendingDonors, newRequests] = await Promise.all([
      supabase
        .from('donors')
        .select('id, name, blood_type, display_id, created_at')
        .eq('status', 'pending')
        .order('created_at', { ascending: false })
        .limit(10),
      supabase
        .from('blood_requests')
        .select('id, requester_name, blood_group, urgency, created_at')
        .eq('status', 'pending')
        .order('created_at', { ascending: false })
        .limit(10),
    ])

    const items: Notification[] = []

    for (const donor of (pendingDonors.data || [])) {
      items.push({
        id: `donor-${donor.id}`,
        type: 'pending_donor',
        label: `New donor: ${donor.name}`,
        sub: `${donor.blood_type} · Awaiting approval`,
        href: `/admin/donors?highlight=${donor.id}`,
        time: donor.created_at,
      })
    }

    for (const req of (newRequests.data || [])) {
      items.push({
        id: `req-${req.id}`,
        type: req.urgency === 'critical' ? 'critical_request' : 'new_request',
        label: req.urgency === 'critical' ? `🚨 Critical: ${req.requester_name}` : `Request: ${req.requester_name}`,
        sub: `${req.blood_group} blood needed`,
        href: `/admin/requests`,
        time: req.created_at,
      })
    }

    // Sort by time desc, critical first
    items.sort((a, b) => {
      if (a.type === 'critical_request' && b.type !== 'critical_request') return -1
      if (b.type === 'critical_request' && a.type !== 'critical_request') return 1
      return new Date(b.time).getTime() - new Date(a.time).getTime()
    })

    setNotifications(items.slice(0, 12))
    setUnread(items.length)
  }

  useEffect(() => {
    fetchNotifications()
    // Refresh every 60 seconds
    const interval = setInterval(fetchNotifications, 60_000)
    return () => clearInterval(interval)
  }, [])

  // Close on outside click
  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (panelRef.current && !panelRef.current.contains(e.target as Node)) {
        setOpen(false)
      }
    }
    if (open) document.addEventListener('mousedown', handler)
    return () => document.removeEventListener('mousedown', handler)
  }, [open])

  const timeAgo = (iso: string) => {
    const diff = Date.now() - new Date(iso).getTime()
    const mins = Math.floor(diff / 60000)
    if (mins < 60) return `${mins}m ago`
    const hrs = Math.floor(mins / 60)
    if (hrs < 24) return `${hrs}h ago`
    return `${Math.floor(hrs / 24)}d ago`
  }

  const typeIcon = (type: Notification['type']) => {
    if (type === 'critical_request') return <AlertCircle size={13} className="text-red" />
    if (type === 'new_request') return <AlertCircle size={13} className="text-yellow-400" />
    return <Clock size={13} className="text-blue-400" />
  }

  return (
    <div className="relative" ref={panelRef}>
      <button
        onClick={() => setOpen(!open)}
        className={cn(
          'relative p-2 rounded-clay border transition-all',
          open ? 'bg-red/10 border-red/20 text-red' : 'border-border text-text-muted hover:text-text-primary hover:bg-card'
        )}>
        <Bell size={18} />
        {unread > 0 && (
          <span className="absolute -top-1 -right-1 w-5 h-5 rounded-full bg-red flex items-center justify-center text-[10px] font-bold text-white">
            {unread > 9 ? '9+' : unread}
          </span>
        )}
      </button>

      {open && (
        <div className="absolute right-0 top-full mt-2 w-80 clay-card-static rounded-[20px] overflow-hidden shadow-clay z-50 animate-slide-up">
          {/* Header */}
          <div className="px-4 py-3 border-b border-border flex items-center justify-between">
            <div>
              <p className="font-display text-base tracking-wide">NOTIFICATIONS</p>
              <p className="text-text-muted text-xs">{unread} pending action{unread !== 1 ? 's' : ''}</p>
            </div>
            <button onClick={() => setOpen(false)} className="text-text-muted hover:text-text-primary p-1">
              <X size={15} />
            </button>
          </div>

          {/* List */}
          <div className="max-h-80 overflow-y-auto">
            {notifications.length === 0 ? (
              <div className="p-6 text-center">
                <Bell size={24} className="mx-auto mb-2 opacity-20" style={{ color: 'var(--text-muted)' }} />
                <p className="text-text-muted text-sm">All clear! No pending actions.</p>
              </div>
            ) : (
              notifications.map(n => (
                <Link key={n.id} href={n.href} onClick={() => setOpen(false)}
                  className={cn(
                    'flex items-start gap-3 px-4 py-3 border-b border-border/50 hover:bg-card transition-colors group',
                    n.type === 'critical_request' ? 'bg-red/5' : ''
                  )}>
                  <div className={cn(
                    'w-7 h-7 rounded-[10px] flex items-center justify-center flex-shrink-0 mt-0.5',
                    n.type === 'critical_request' ? 'bg-red/10' : n.type === 'new_request' ? 'bg-yellow-500/10' : 'bg-blue-500/10'
                  )}>
                    {typeIcon(n.type)}
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium leading-snug" style={{ color: 'var(--text-primary)' }}>{n.label}</p>
                    <p className="text-xs mt-0.5" style={{ color: 'var(--text-muted)' }}>{n.sub}</p>
                    <p className="text-xs mt-0.5" style={{ color: 'var(--text-muted)' }}>{timeAgo(n.time)}</p>
                  </div>
                  <ChevronRight size={13} className="flex-shrink-0 mt-1 opacity-0 group-hover:opacity-100 transition-opacity" style={{ color: 'var(--text-muted)' }} />
                </Link>
              ))
            )}
          </div>

          {/* Footer links */}
          <div className="px-4 py-2.5 border-t border-border grid grid-cols-2 gap-2">
            <Link href="/admin/donors?filter=pending" onClick={() => setOpen(false)}
              className="text-xs text-center py-1.5 rounded-[10px] border border-border hover:border-red/30 hover:text-red transition-colors"
              style={{ color: 'var(--text-muted)' }}>
              Pending Donors
            </Link>
            <Link href="/admin/requests" onClick={() => setOpen(false)}
              className="text-xs text-center py-1.5 rounded-[10px] border border-border hover:border-red/30 hover:text-red transition-colors"
              style={{ color: 'var(--text-muted)' }}>
              All Requests
            </Link>
          </div>
        </div>
      )}
    </div>
  )
}
