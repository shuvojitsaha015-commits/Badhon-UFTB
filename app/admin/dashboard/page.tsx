import { createClient } from '@/lib/supabase/server'
import { isDonorAvailable } from '@/lib/utils'
import { Users, Zap, Clock, UserPlus, AlertCircle, Droplets, TrendingUp, Activity, Heart } from 'lucide-react'
import Link from 'next/link'
import AnimatedPieChart from '@/components/admin/AnimatedPieChart'

async function getDashboardData() {
  const supabase = await createClient()

  const [donors, patients, requests] = await Promise.all([
    supabase.from('donors').select('id, status, latest_donation_date, created_at, blood_type'),
    supabase.from('patients').select('id'),
    supabase.from('blood_requests').select('id, status, blood_group'),
  ])

  const allDonors = donors.data || []
  const activeDonors = allDonors.filter(d => d.status === 'active')
  const pendingDonors = allDonors.filter(d => d.status === 'pending')
  const availableDonors = activeDonors.filter(d => isDonorAvailable(d.latest_donation_date))
  const allRequests = requests.data || []
  const openRequests = allRequests.filter(r => r.status === 'pending')

  // Blood group breakdown
  const bloodGroups: Record<string, number> = {}
  activeDonors.forEach(d => {
    if (d.blood_type) bloodGroups[d.blood_type] = (bloodGroups[d.blood_type] || 0) + 1
  })

  // Recent registrations (last 7 days)
  const weekAgo = new Date(); weekAgo.setDate(weekAgo.getDate() - 7)
  const recentRegs = allDonors.filter(d => new Date(d.created_at) > weekAgo).length

  return {
    totalDonors: allDonors.length,
    activeDonors: activeDonors.length,
    pendingApprovals: pendingDonors.length,
    availableDonors: availableDonors.length,
    totalPatients: patients.data?.length || 0,
    openRequests: openRequests.length,
    totalRequests: allRequests.length,
    bloodGroups,
    recentRegs,
  }
}

async function getPendingDonors() {
  const supabase = await createClient()
  const { data } = await supabase
    .from('donors')
    .select('*')
    .eq('status', 'pending')
    .order('created_at', { ascending: true })
    .limit(5)
  return data || []
}

export default async function AdminDashboard() {
  const [stats, pendingDonors] = await Promise.all([getDashboardData(), getPendingDonors()])

  const BLOOD_GROUPS = ['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-']

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <h1 className="font-display text-3xl tracking-wide">DASHBOARD</h1>
        <p className="text-text-muted text-sm mt-0.5">Overview of BADHON UFTB</p>
      </div>

      {/* ═══ BENTO GRID ═══ */}
      <div className="bento-grid">

        {/* 🟢 Total Donors — large hero tile */}
        <div className="bento-tile bento-span-2 flex flex-col justify-between">
          <div className="flex items-start justify-between">
            <div className="w-10 h-10 rounded-clay bg-blue-500/10 border border-blue-500/20 flex items-center justify-center">
              <Users size={18} className="text-blue-400" />
            </div>
            <span className="text-xs text-text-muted font-mono">TOTAL</span>
          </div>
          <div className="mt-4">
            <p className="font-display text-5xl text-blue-400">{stats.totalDonors}</p>
            <p className="text-text-muted text-sm mt-1">Registered Donors</p>
          </div>
          <div className="flex items-center gap-2 mt-3">
            <span className="text-xs px-2 py-0.5 rounded-full bg-green-500/10 text-green-400 border border-green-500/20">
              +{stats.recentRegs} this week
            </span>
          </div>
        </div>

        {/* Active Donors */}
        <div className="bento-tile">
          <div className="w-9 h-9 rounded-clay bg-green-500/10 border border-green-500/20 flex items-center justify-center mb-3">
            <Droplets size={16} className="text-green-400" />
          </div>
          <p className="font-display text-3xl text-green-400">{stats.activeDonors}</p>
          <p className="text-text-muted text-xs mt-1">Active Donors</p>
        </div>

        {/* Available Now */}
        <div className="bento-tile">
          <div className="w-9 h-9 rounded-clay bg-yellow-500/10 border border-yellow-500/20 flex items-center justify-center mb-3">
            <Zap size={16} className="text-yellow-400" />
          </div>
          <p className="font-display text-3xl text-yellow-400">{stats.availableDonors}</p>
          <p className="text-text-muted text-xs mt-1">Available Now</p>
        </div>

        {/* 🔴 Pending Approval — hero-ish */}
        <div className="bento-tile bento-span-2 bento-row-2">
          <div className="flex items-start justify-between mb-3">
            <div className="flex items-center gap-2">
              <div className="w-9 h-9 rounded-clay bg-red/10 border border-red/20 flex items-center justify-center">
                <Clock size={16} className="text-red" />
              </div>
              <div>
                <p className="font-display text-xl text-red">{stats.pendingApprovals}</p>
                <p className="text-text-muted text-xs">Pending Approval</p>
              </div>
            </div>
            {pendingDonors.length > 0 && (
              <Link href="/admin/donors?filter=pending" className="text-xs text-red-light hover:underline">View all</Link>
            )}
          </div>
          <div className="space-y-2 flex-1 overflow-auto">
            {pendingDonors.length === 0 && (
              <p className="text-text-muted text-sm">No pending approvals</p>
            )}
            {pendingDonors.map((donor: any, i: number) => (
              <div key={donor.id} className="animate-list-item flex items-center justify-between gap-3 p-2.5 rounded-[12px] bg-surface border border-border"
                style={{ animationDelay: `${i * 60}ms` }}>
                <div className="flex items-center gap-2.5">
                  <div className="w-8 h-8 rounded-full bg-red/10 flex items-center justify-center flex-shrink-0">
                    <span className="font-display text-sm text-red">{donor.name?.charAt(0)}</span>
                  </div>
                  <div className="min-w-0">
                    <p className="font-medium text-sm text-text-primary truncate">{donor.name}</p>
                    <p className="text-text-muted text-xs font-mono">{donor.display_id} · {donor.blood_type}</p>
                  </div>
                </div>
                <Link href={`/admin/donors?highlight=${donor.id}`} className="clay-btn px-3 py-1 text-xs flex-shrink-0">
                  Review
                </Link>
              </div>
            ))}
          </div>
        </div>

        {/* Patients */}
        <div className="bento-tile">
          <div className="w-9 h-9 rounded-clay bg-purple-500/10 border border-purple-500/20 flex items-center justify-center mb-3">
            <UserPlus size={16} className="text-purple-400" />
          </div>
          <p className="font-display text-3xl text-purple-400">{stats.totalPatients}</p>
          <p className="text-text-muted text-xs mt-1">Total Patients</p>
        </div>

        {/* Open Requests */}
        <div className="bento-tile">
          <div className="w-9 h-9 rounded-clay bg-orange-500/10 border border-orange-500/20 flex items-center justify-center mb-3">
            <AlertCircle size={16} className="text-orange-400" />
          </div>
          <p className="font-display text-3xl text-orange-400">{stats.openRequests}</p>
          <p className="text-text-muted text-xs mt-1">Open Requests</p>
          <p className="text-text-muted text-[10px] mt-0.5 font-mono">{stats.totalRequests} total</p>
        </div>

        {/* 🩸 Blood Group Breakdown — wide tile */}
        <div className="bento-tile bento-span-2 flex flex-col">
          <div className="flex items-center gap-2 mb-3">
            <Heart size={14} className="text-red" />
            <p className="text-text-muted text-xs font-mono uppercase tracking-wider">Blood Group Breakdown</p>
          </div>
          <div className="flex-1 flex flex-col items-center justify-center mt-2 pb-4">
            <AnimatedPieChart 
              data={BLOOD_GROUPS.map(bg => ({
                label: bg,
                value: stats.bloodGroups[bg] || 0,
                color: {
                  'A+': '#e63946',
                  'A-': '#c1121f',
                  'B+': '#ff6b6b',
                  'B-': '#780000',
                  'AB+': '#f48c06',
                  'AB-': '#dc2f02',
                  'O+': '#ffb703',
                  'O-': '#fb8500'
                }[bg] || '#ffffff'
              }))}
              size={180}
            />
          </div>
        </div>

      </div>

      {/* Quick Actions */}
      <div>
        <h2 className="font-display text-xl tracking-wide mb-3 flex items-center gap-2">
          <Activity size={14} className="text-red" /> QUICK ACTIONS
        </h2>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          {[
            { href: '/admin/donors', label: 'Manage Donors', icon: Users },
            { href: '/admin/patients', label: 'Add Patient', icon: UserPlus },
            { href: '/admin/requests', label: 'View Requests', icon: AlertCircle },
            { href: '/admin/credits', label: 'Edit Credits', icon: TrendingUp },
          ].map((action) => {
            const Icon = action.icon
            return (
              <Link key={action.href} href={action.href} className="bento-tile text-center group cursor-pointer">
                <Icon size={20} className="text-red mx-auto mb-2 group-hover:scale-110 transition-transform" />
                <p className="text-xs text-text-secondary font-medium">{action.label}</p>
              </Link>
            )
          })}
        </div>
      </div>
    </div>
  )
}
