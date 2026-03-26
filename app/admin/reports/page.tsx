'use client'

import { useEffect, useState } from 'react'
import { createClient } from '@/lib/supabase/client'
import { TrendingUp, Download, FileText, Users, Droplets, AlertCircle, CheckCircle, Heart, Activity } from 'lucide-react'
import toast from 'react-hot-toast'
import Loader from '@/components/shared/Loader'
import AnimatedPieChart from '@/components/admin/AnimatedPieChart'

interface ReportData {
  report_month: string
  new_registrations: number
  approved_donors: number
  total_donations: number
  total_requests: number
  critical_requests: number
  resolved_requests: number
  total_active_donors: number
  donors_by_blood_group: { blood_type: string; count: number }[]
}

interface DonorRow {
  display_id: string; name: string; blood_type: string; email: string
  contact_1: string; donation_count: number; latest_donation_date: string | null
  status: string; created_at: string
}

function exportReportCSV(report: ReportData, donors: DonorRow[], requestsByBlood: { blood_group: string; count: number; critical: number }[]) {
  const month = report.report_month?.trim() || 'Monthly'
  let csv = `BADHON UFTB — Monthly Report\n${month}\n\n`
  csv += `SUMMARY\n`
  csv += `New Registrations,${report.new_registrations}\n`
  csv += `Approved Donors,${report.approved_donors}\n`
  csv += `Total Donations Recorded,${report.total_donations}\n`
  csv += `Total Blood Requests,${report.total_requests}\n`
  csv += `Critical Requests,${report.critical_requests}\n`
  csv += `Resolved Requests,${report.resolved_requests}\n`
  csv += `Total Active Donors,${report.total_active_donors}\n\n`
  csv += `DONORS BY BLOOD GROUP\n`
  if (report.donors_by_blood_group) {
    report.donors_by_blood_group.forEach(bg => { csv += `${bg.blood_type},${bg.count}\n` })
  }
  if (requestsByBlood.length > 0) {
    csv += `\nREQUESTS BY BLOOD GROUP (this month)\n`
    csv += `Blood Group,Requests,Critical\n`
    requestsByBlood.forEach(r => { csv += `${r.blood_group},${r.count},${r.critical}\n` })
  }
  csv += `\nACTIVE DONORS LIST\n`
  csv += `Donor ID,Name,Blood Type,Email,Contact,Donations,Last Donated,Status,Registered\n`
  donors.forEach(d => {
    csv += `"${d.display_id}","${d.name}","${d.blood_type}","${d.email}","${d.contact_1}",${d.donation_count},"${d.latest_donation_date || ''}","${d.status}","${new Date(d.created_at).toLocaleDateString()}"\n`
  })
  const blob = new Blob([csv], { type: 'text/csv' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = `badhon-uftb-report-${new Date().toISOString().split('T')[0]}.csv`
  a.click()
  URL.revokeObjectURL(url)
  toast.success('CSV report downloaded!')
}

function printReport() {
  window.print()
  toast.success('Print dialog opened — save as PDF!')
}

export default function AdminMonthlyReportPage() {
  const supabase = createClient()
  const [report, setReport]               = useState<ReportData | null>(null)
  const [donors, setDonors]               = useState<DonorRow[]>([])
  const [requestsByBlood, setRequestsByBlood] = useState<{ blood_group: string; count: number; critical: number }[]>([])
  const [loading, setLoading]             = useState(true)

  useEffect(() => {
    const fetchReport = async () => {
      const monthStart = new Date(new Date().getFullYear(), new Date().getMonth(), 1).toISOString()
      const [{ data: reportData }, { data: donorData }, { data: reqData }] = await Promise.all([
        supabase.from('monthly_report').select('*').single(),
        supabase.from('donors')
          .select('display_id,name,blood_type,email,contact_1,donation_count,latest_donation_date,status,created_at')
          .eq('status', 'active').order('name'),
        supabase.from('blood_requests')
          .select('blood_group, urgency')
          .gte('created_at', monthStart),
      ])
      setReport(reportData as ReportData)
      setDonors((donorData || []) as DonorRow[])
      const allGroups = ['A+','A-','B+','B-','AB+','AB-','O+','O-']
      const agg = allGroups
        .map(g => ({
          blood_group: g,
          count:    (reqData || []).filter((r: any) => r.blood_group === g).length,
          critical: (reqData || []).filter((r: any) => r.blood_group === g && r.urgency === 'critical').length,
        }))
        .filter(g => g.count > 0)
        .sort((a, b) => b.count - a.count)
      setRequestsByBlood(agg)
      setLoading(false)
    }
    fetchReport()
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  if (loading) return (
    <div className="flex items-center justify-center py-24">
      <Loader />
    </div>
  )

  if (!report) return (
    <div className="bento-tile p-12 text-center">
      <p style={{ color: 'var(--text-muted)' }}>Report data unavailable. Make sure the schema-additions.sql has been run.</p>
    </div>
  )

  const resolutionRate = report.total_requests > 0 ? Math.round((report.resolved_requests / report.total_requests) * 100) : 0

  return (
    <div className="space-y-6 print:space-y-4">
      {/* Header */}
      <div className="flex items-center justify-between flex-wrap gap-3 print:hidden">
        <div>
          <h1 className="font-display text-3xl tracking-wide" style={{ color: 'var(--text-primary)' }}>MONTHLY REPORT</h1>
          <p className="text-sm mt-0.5" style={{ color: 'var(--text-muted)' }}>{report.report_month}</p>
        </div>
        <div className="flex items-center gap-2">
          <button onClick={() => exportReportCSV(report, donors, requestsByBlood)}
            className="clay-btn-outline px-4 py-2.5 text-sm flex items-center gap-1.5">
            <Download size={14} /> Export CSV
          </button>
          <button onClick={printReport}
            className="clay-btn px-4 py-2.5 text-sm flex items-center gap-1.5">
            <FileText size={14} /> Save as PDF
          </button>
        </div>
      </div>

      {/* Print header */}
      <div className="hidden print:block mb-6">
        <h1 className="text-2xl font-bold">BADHON UFTB — Monthly Report</h1>
        <p className="text-gray-500">{report.report_month} · Generated {new Date().toLocaleDateString()}</p>
        <hr className="mt-2" />
      </div>

      {/* ═══ BENTO GRID ═══ */}
      <div className="bento-grid">

        {/* Hero: Donations Recorded */}
        <div className="bento-tile bento-span-2 flex flex-col justify-between">
          <div className="flex items-start justify-between">
            <div className="w-10 h-10 rounded-clay bg-red/10 border border-red/20 flex items-center justify-center">
              <Droplets size={18} className="text-red" />
            </div>
            <span className="text-xs text-text-muted font-mono">{report.report_month}</span>
          </div>
          <div className="mt-4">
            <p className="font-display text-5xl" style={{ color: 'var(--red)' }}>{report.total_donations}</p>
            <p className="text-text-muted text-sm mt-1">Donations Recorded</p>
          </div>
        </div>

        {/* New Registrations */}
        <div className="bento-tile">
          <div className="w-9 h-9 rounded-clay bg-blue-500/10 border border-blue-500/20 flex items-center justify-center mb-3">
            <Users size={16} className="text-blue-400" />
          </div>
          <p className="font-display text-3xl text-blue-400">{report.new_registrations}</p>
          <p className="text-text-muted text-xs mt-1">New Registrations</p>
        </div>

        {/* Approved */}
        <div className="bento-tile">
          <div className="w-9 h-9 rounded-clay bg-green-500/10 border border-green-500/20 flex items-center justify-center mb-3">
            <CheckCircle size={16} className="text-green-400" />
          </div>
          <p className="font-display text-3xl text-green-400">{report.approved_donors}</p>
          <p className="text-text-muted text-xs mt-1">Approved This Month</p>
        </div>

        {/* Blood Requests */}
        <div className="bento-tile">
          <div className="w-9 h-9 rounded-clay bg-orange-500/10 border border-orange-500/20 flex items-center justify-center mb-3">
            <AlertCircle size={16} className="text-orange-400" />
          </div>
          <p className="font-display text-3xl text-orange-400">{report.total_requests}</p>
          <p className="text-text-muted text-xs mt-1">Blood Requests</p>
          {report.critical_requests > 0 && (
            <span className="text-xs px-2 py-0.5 rounded-full bg-red/10 text-red border border-red/20 mt-2 inline-block">
              ⚡ {report.critical_requests} critical
            </span>
          )}
        </div>

        {/* Resolved */}
        <div className="bento-tile">
          <div className="w-9 h-9 rounded-clay bg-green-500/10 border border-green-500/20 flex items-center justify-center mb-3">
            <CheckCircle size={16} className="text-green-400" />
          </div>
          <p className="font-display text-3xl text-green-400">{report.resolved_requests}</p>
          <p className="text-text-muted text-xs mt-1">Resolved</p>
        </div>

        {/* Resolution Rate */}
        <div className="bento-tile">
          <div className="flex items-center gap-2 mb-3">
            <Activity size={14} className="text-green-400" />
            <p className="text-text-muted text-xs font-mono uppercase">Resolution</p>
          </div>
          <p className="font-display text-4xl" style={{ color: resolutionRate >= 70 ? '#4ade80' : resolutionRate >= 40 ? '#fb923c' : 'var(--red)' }}>
            {resolutionRate}%
          </p>
          <p className="text-text-muted text-xs mt-1">Request Resolution Rate</p>
        </div>

        {/* Active Donors */}
        <div className="bento-tile">
          <div className="w-9 h-9 rounded-clay bg-purple-500/10 border border-purple-500/20 flex items-center justify-center mb-3">
            <TrendingUp size={16} className="text-purple-400" />
          </div>
          <p className="font-display text-3xl text-purple-400">{report.total_active_donors}</p>
          <p className="text-text-muted text-xs mt-1">Total Active Donors</p>
        </div>

      </div>

      {/* Blood Group Breakdown */}
      {report.donors_by_blood_group && (
        <div className="bento-tile bento-span-2 p-6 flex flex-col items-center">
          <div className="w-full flex items-center gap-2 mb-6">
            <Heart size={14} className="text-red" /> 
            <h2 className="font-display text-lg tracking-wide uppercase" style={{ color: 'var(--text-primary)' }}>
              DONORS BY BLOOD GROUP
            </h2>
          </div>
          <AnimatedPieChart 
            data={report.donors_by_blood_group.map(bg => ({
              label: bg.blood_type,
              value: bg.count,
              color: {
                'A+': '#e63946', 'A-': '#c1121f', 'B+': '#ff6b6b', 'B-': '#780000',
                'AB+': '#f48c06', 'AB-': '#dc2f02', 'O+': '#ffb703', 'O-': '#fb8500'
              }[bg.blood_type] || '#ffffff'
            }))}
            size={180}
          />
        </div>
      )}

      {/* Requests by Blood Group */}
      {requestsByBlood.length > 0 && (() => {
        const totalReqs = requestsByBlood.reduce((s, g) => s + g.count, 0)
        return (
          <div className="bento-tile p-5">
            <h2 className="font-display text-lg mb-4 flex items-center gap-2" style={{ color: 'var(--text-primary)' }}>
              <AlertCircle size={14} className="text-orange-400" /> REQUESTS BY BLOOD GROUP
            </h2>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              {requestsByBlood.map((bg, i) => {
                const pct = totalReqs > 0 ? Math.round((bg.count / totalReqs) * 100) : 0
                return (
                  <div key={bg.blood_group} className="animate-list-item p-3 rounded-[12px] bg-surface border border-border text-center"
                    style={{ animationDelay: `${i * 50}ms` }}>
                    <p className="font-display text-xl" style={{ color: 'var(--red)' }}>{bg.blood_group}</p>
                    <p className="font-bold text-lg" style={{ color: 'var(--text-primary)' }}>{bg.count}</p>
                    {bg.critical > 0 && (
                      <p className="text-xs font-mono" style={{ color: 'var(--red)' }}>⚡ {bg.critical} critical</p>
                    )}
                    <div className="w-full rounded-full h-1 mt-2" style={{ background: 'var(--border)' }}>
                      <div className="h-1 rounded-full" style={{ width: `${pct}%`, background: '#fb923c' }} />
                    </div>
                  </div>
                )
              })}
            </div>
            <p className="text-xs mt-3" style={{ color: 'var(--text-muted)' }}>
              {totalReqs} request{totalReqs !== 1 ? 's' : ''} this month
            </p>
          </div>
        )
      })()}

      {/* Donors Table */}
      <div className="bento-tile p-5">
        <h2 className="font-display text-lg mb-4" style={{ color: 'var(--text-primary)' }}>
          ACTIVE DONORS ({donors.length})
        </h2>
        <div className="overflow-x-auto">
          <table className="w-full text-sm border-collapse">
            <thead>
              <tr style={{ borderBottom: '1px solid var(--border)' }}>
                {['Donor ID', 'Name', 'Blood', 'Contact', 'Donations', 'Last Donated'].map(h => (
                  <th key={h} className="text-left py-2 pr-4 text-xs font-mono uppercase tracking-wider"
                    style={{ color: 'var(--text-muted)' }}>{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {donors.map((d, i) => (
                <tr key={d.display_id} className="animate-list-item"
                  style={{ borderBottom: '1px solid var(--border)', animationDelay: `${i * 30}ms` }}>
                  <td className="py-2 pr-4 font-mono text-xs" style={{ color: 'var(--text-muted)' }}>{d.display_id}</td>
                  <td className="py-2 pr-4 font-medium" style={{ color: 'var(--text-primary)' }}>{d.name}</td>
                  <td className="py-2 pr-4">
                    <span className="blood-badge text-xs"
                      style={{ background: 'rgba(230,57,70,0.1)', color: 'var(--red)', borderColor: 'rgba(230,57,70,0.2)' }}>
                      {d.blood_type}
                    </span>
                  </td>
                  <td className="py-2 pr-4 font-mono text-xs" style={{ color: 'var(--text-secondary)' }}>{d.contact_1}</td>
                  <td className="py-2 pr-4" style={{ color: 'var(--text-secondary)' }}>{d.donation_count}</td>
                  <td className="py-2 pr-4 text-xs" style={{ color: 'var(--text-muted)' }}>
                    {d.latest_donation_date ? new Date(d.latest_donation_date).toLocaleDateString() : '—'}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  )
}
