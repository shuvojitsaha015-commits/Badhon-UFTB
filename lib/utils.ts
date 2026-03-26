import { type ClassValue, clsx } from 'clsx'
import { twMerge } from 'tailwind-merge'
import { differenceInDays, parseISO } from 'date-fns'

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

export const BLOOD_GROUPS = ['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'] as const

export const BLOOD_GROUP_COLORS: Record<string, string> = {
  'A+':  'bg-red-500/20 text-red-light border-red-500/30',
  'A-':  'bg-red-600/20 text-red-light border-red-600/30',
  'B+':  'bg-orange-500/20 text-orange-300 border-orange-500/30',
  'B-':  'bg-orange-600/20 text-orange-300 border-orange-600/30',
  'AB+': 'bg-purple-500/20 text-purple-300 border-purple-500/30',
  'AB-': 'bg-purple-600/20 text-purple-300 border-purple-600/30',
  'O+':  'bg-blue-500/20 text-blue-300 border-blue-500/30',
  'O-':  'bg-blue-600/20 text-blue-300 border-blue-600/30',
}

// ── Donation eligibility ──────────────────────────────────────
// 90-day medical cooldown after each donation.
// This is the single source of truth used everywhere in the app.
export const DONATION_COOLDOWN_DAYS = 90

export function isDonorAvailable(latestDonationDate?: string | null): boolean {
  if (!latestDonationDate) return true
  return differenceInDays(new Date(), parseISO(latestDonationDate)) >= DONATION_COOLDOWN_DAYS
}

export function getDaysSinceDonation(latestDonationDate?: string | null): number | null {
  if (!latestDonationDate) return null
  return differenceInDays(new Date(), parseISO(latestDonationDate))
}

export function getDaysUntilEligible(latestDonationDate?: string | null): number {
  if (!latestDonationDate) return 0
  const daysSince = differenceInDays(new Date(), parseISO(latestDonationDate))
  return Math.max(0, DONATION_COOLDOWN_DAYS - daysSince)
}

export function formatDate(dateString: string): string {
  return new Date(dateString).toLocaleDateString('en-BD', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  })
}

// ── ID generators ─────────────────────────────────────────────
// These generate the human-readable display_id stored in donors.display_id
// and patients.display_id. They are NOT the internal UUID primary key.

/** Generates a donor display badge, e.g. "BDN-25-4821" */
export function generateDonorId(): string {
  const year = new Date().getFullYear().toString().slice(-2)
  const random = Math.floor(Math.random() * 9000 + 1000)
  return `BDN-${year}-${random}`
}

/** Generates a patient display badge, e.g. "PAT-25-1234" */
export function generatePatientId(): string {
  const year = new Date().getFullYear().toString().slice(-2)
  const random = Math.floor(Math.random() * 9000 + 1000)
  return `PAT-${year}-${random}`
}

// ── Share link builders ───────────────────────────────────────
export const SHARE_LINKS = {
  whatsapp: (url: string, name: string, blood: string) =>
    `https://wa.me/?text=${encodeURIComponent(`🩸 Blood Donor Available!\n*${name}* (${blood})\nBADHON UFTB: ${url}`)}`,
  facebook: (url: string) =>
    `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(url)}`,
  copy: (url: string) => url,
}
