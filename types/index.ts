export type BloodGroup = 'A+' | 'A-' | 'B+' | 'B-' | 'AB+' | 'AB-' | 'O+' | 'O-'

export type DonorStatus = 'pending' | 'active' | 'suspended'

export type UserRole = 'donor' | 'admin'

export interface Donor {
  id: string
  donor_id?: string       // legacy; new records use display_id
  display_id: string
  user_id: string
  name: string
  blood_type: BloodGroup
  email: string
  contact_1: string
  contact_2?: string
  contact_3?: string
  contact_email_2?: string
  area?: string
  latest_donation_date?: string
  donation_count: number
  donation_point?: number
  management_point?: number
  is_available?: boolean
  picture_url?: string
  status: DonorStatus
  created_at: string
  updated_at: string
}

export interface Patient {
  id: string
  patient_id: string
  name: string
  blood_group: BloodGroup
  contact_number: string
  hospital_name: string
  created_at: string
  created_by: string // admin user_id
}

export interface BloodRequest {
  id: string
  requester_name: string
  blood_group: BloodGroup
  contact_number: string
  message?: string
  urgency?: 'normal' | 'critical'
  status: 'pending' | 'consulted' | 'blood_managed_pending' | 'resolved' | 'closed'
  admin_notes?: string
  blood_managed?: boolean
  hospital_name?: string
  complication?: string
  patient_name?: string
  patient_contact?: string
  created_at: string
  updated_at: string
}

export interface Profile {
  id: string
  user_id: string
  role: UserRole
  created_at: string
}

export interface CreditMember {
  id: string
  name: string
  role: string
  contribution: string
  avatar_url?: string
  github_url?: string
  linkedin_url?: string
  facebook_url?: string
  team_type?: string
  is_core_team?: boolean
  order_index: number
}

export interface Article {
  id: string
  title: string
  content: string
  published: boolean
  published_at?: string
  is_featured?: boolean
  images?: string[]
  videos?: string[]
  created_at: string
}

// Derived type: available donor = donor eligible for donation
export interface AvailableDonor extends Donor {
  days_since_donation: number
}

export interface DashboardStats {
  total_donors: number
  available_donors: number
  pending_approvals: number
  total_patients: number
  open_requests: number
  donations_this_month: number
}
