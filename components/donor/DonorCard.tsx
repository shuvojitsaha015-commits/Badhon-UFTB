'use client'

import Image from 'next/image'
import Link from 'next/link'
import { Share2, Phone, Droplets, Calendar, MapPin, Star, Mail } from 'lucide-react'
import { cn, isDonorAvailable, formatDate, SHARE_LINKS } from '@/lib/utils'
import { t, tr, type Lang } from '@/lib/i18n'
import type { Donor } from '@/types'
import toast from 'react-hot-toast'

interface DonorCardProps {
  donor: Donor
  showAvailabilityBadge?: boolean
  lang?: Lang
}

export default function DonorCard({ donor, showAvailabilityBadge = false, lang = 'en' }: DonorCardProps) {
  const available = isDonorAvailable(donor.latest_donation_date) && (donor as any).is_available !== false

  const handleShare = async (platform: 'whatsapp' | 'copy', e: React.MouseEvent) => {
    e.preventDefault()
    e.stopPropagation()
    const url = `${window.location.origin}/donor/${donor.display_id}`
    if (platform === 'copy') {
      await navigator.clipboard.writeText(url)
      toast.success(tr(t.share.copied, lang))
    } else if (platform === 'whatsapp') {
      window.open(SHARE_LINKS.whatsapp(url, donor.name, donor.blood_type), '_blank')
    }
  }

  // Secondary contacts for the hover section
  const secondaryContacts = [(donor as any).contact_2, (donor as any).contact_3].filter(Boolean)
  const personalEmail = (donor as any).contact_email_2 || null

  return (
    <Link href={`/donor/${donor.display_id}`} className="no-underline">
      <div className="donor-card">

        {/* Blood group badge — top-right, red bg */}
        <span className="donor-card-blood">
          {donor.blood_type}
        </span>

        {/* Availability dot — top-left */}
        {showAvailabilityBadge && (
          <span className="donor-card-status"
            style={{ background: available ? '#22c55e' : 'var(--text-muted)' }}
          />
        )}

        {/* Profile picture — fills card, shrinks on hover */}
        <div className="donor-card-pic">
          {donor.picture_url ? (
            <Image src={donor.picture_url} alt={donor.name} width={220} height={220}
              className="w-full h-full object-cover" />
          ) : (
            <div className="donor-card-fallback">
              <span>{donor.name.charAt(0).toUpperCase()}</span>
            </div>
          )}
        </div>

        {/* Bottom panel — slides up on hover */}
        <div className="donor-card-bottom">
          <div className="donor-card-content">
            <span className="donor-card-name">{donor.name}</span>
            <span className="donor-card-id">{donor.display_id}</span>

            {/* Stats / details column (visible when hovered) */}
            <div className="donor-card-stats">
              <span>
                <Droplets size={11} /> {donor.donation_count} {tr(t.donors.donations, lang)}
              </span>
              {(donor as any).total_credits != null && (
                <span>
                  <Star size={11} /> {(donor as any).total_credits} {lang === 'en' ? 'credits' : 'ক্রেডিট'}
                </span>
              )}
              {donor.latest_donation_date && (
                <span>
                  <Calendar size={11} /> {formatDate(donor.latest_donation_date)}
                </span>
              )}
              {(donor as any).area && (
                <span>
                  <MapPin size={11} /> {(donor as any).area}
                </span>
              )}
              {secondaryContacts.length > 0 && (
                <span>
                  <Phone size={11} /> {secondaryContacts.join(' · ')}
                </span>
              )}
              {showAvailabilityBadge && (
                <span style={{ color: available ? '#4ade80' : undefined }}>
                  {available ? tr(t.donors.available, lang) : tr(t.donors.notEligible, lang)}
                </span>
              )}
            </div>
          </div>

          {/* Action bar — primary contact + email + share */}
          <div className="donor-card-actions">
            <span className="donor-card-phone group/phone" title="Click to copy"
              onClick={(e) => { e.preventDefault(); e.stopPropagation(); navigator.clipboard.writeText(donor.contact_1); toast.success('Copied!') }}>
              <Phone size={11} /> {donor.contact_1}
            </span>
            <div className="donor-card-share">
              {personalEmail && (
                <button onClick={(e) => { e.preventDefault(); e.stopPropagation(); window.location.href = `mailto:${personalEmail}` }} title={personalEmail}>
                  <Mail size={14} />
                </button>
              )}
              <button onClick={(e) => handleShare('whatsapp', e)} title="WhatsApp">
                <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor">
                  <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413z"/>
                </svg>
              </button>
              <button onClick={(e) => handleShare('copy', e)} title="Copy link">
                <Share2 size={14} />
              </button>
            </div>
          </div>
        </div>
      </div>
    </Link>
  )
}
