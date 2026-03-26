'use client'

import { useState, useCallback } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import { Search, Filter, X } from 'lucide-react'
import { cn, BLOOD_GROUPS, BLOOD_GROUP_COLORS } from '@/lib/utils'
import { t, tr, type Lang } from '@/lib/i18n'

export default function SearchFilterBar({ lang = 'en' }: { lang?: Lang }) {
  const router = useRouter()
  const searchParams = useSearchParams()
  const [name, setName] = useState(searchParams.get('name') || '')
  const [selectedBlood, setSelectedBlood] = useState((searchParams.get('blood') || '').replace(' ', '+'))
  const [showFilters, setShowFilters] = useState(false)

  const updateSearch = useCallback((newName: string, newBlood: string) => {
    const params = new URLSearchParams()
    if (newName) params.set('name', newName)
    if (newBlood) params.set('blood', newBlood)  // URLSearchParams encodes + correctly
    router.push(`?${params.toString()}`, { scroll: false })
  }, [router])

  const handleNameChange = (val: string) => { setName(val); updateSearch(val, selectedBlood) }
  const handleBloodSelect = (blood: string) => {
    const newBlood = selectedBlood === blood ? '' : blood
    setSelectedBlood(newBlood); updateSearch(name, newBlood)
  }
  const clearAll = () => { setName(''); setSelectedBlood(''); router.push('?', { scroll: false }) }
  const hasFilters = name || selectedBlood

  return (
    <div className="space-y-3">
      <div className="flex gap-2">
        <div className="flex-1 relative">
          <Search size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2" style={{ color: 'var(--text-muted)' }} />
          <input type="text" value={name} onChange={e => handleNameChange(e.target.value)}
            placeholder={tr(t.search.placeholder, lang)}
            className="clay-input w-full pl-10 pr-4 py-3 text-sm" />
        </div>
        <button onClick={() => setShowFilters(!showFilters)}
          className={cn('clay-btn-outline px-4 py-3 flex items-center gap-2 text-sm')}
          style={showFilters ? { borderColor: 'var(--red)', color: 'var(--red)' } : {}}>
          <Filter size={15} />
          <span className="hidden sm:inline">{tr(t.search.filter, lang)}</span>
          {selectedBlood && <span className="w-2 h-2 rounded-full" style={{ background: 'var(--red)' }} />}
        </button>
        {hasFilters && (
          <button onClick={clearAll}
            className="p-3 rounded-[16px] border-2 transition-all"
            style={{ borderColor: 'var(--border)', color: 'var(--text-muted)' }}>
            <X size={15} />
          </button>
        )}
      </div>

      {showFilters && (
        <div className="clay-card-static p-4 animate-slide-up">
          <p className="text-xs font-mono uppercase tracking-wider mb-3" style={{ color: 'var(--text-muted)' }}>
            {tr(t.search.filterBy, lang)}
          </p>
          <div className="flex flex-wrap gap-2">
            {BLOOD_GROUPS.map(bg => (
              <button key={bg} onClick={() => handleBloodSelect(bg)}
                className={cn('blood-badge text-sm font-display transition-all duration-150',
                  selectedBlood === bg ? `${BLOOD_GROUP_COLORS[bg]} scale-105` : ''
                )}
                style={selectedBlood !== bg ? { background: 'var(--card)', borderColor: 'var(--border)', color: 'var(--text-muted)' } : {}}>
                {bg}
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}
