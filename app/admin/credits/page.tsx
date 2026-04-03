'use client'

import { useEffect, useState } from 'react'
import { createClient } from '@/lib/supabase/client'
import { Star, Plus, Trash2, GripVertical, Code2, Shield, BookOpen, Eye, EyeOff, Mail, Send, Users, Pencil, X, Pin } from 'lucide-react'
import toast from 'react-hot-toast'
import type { CreditMember, Article } from '@/types'
import CropUpload from '@/components/shared/CropUpload'


/* ════════════════════════════════════════════════════════════
   MAIN PAGE
   ════════════════════════════════════════════════════════════ */
export default function AdminCreditsPage() {
  const supabase = createClient()
  const [credits, setCredits] = useState<CreditMember[]>([])
  const [articles, setArticles] = useState<Article[]>([])
  const [loading, setLoading] = useState(true)
  const [showForm, setShowForm] = useState(false)
  const [showArticleForm, setShowArticleForm] = useState(false)
  const [activeTab, setActiveTab] = useState<'members' | 'articles' | 'broadcast'>('members')
  const [broadcastForm, setBroadcastForm] = useState({ subject: '', message: '' })
  const [broadcastSending, setBroadcastSending] = useState(false)
  const [broadcastDone, setBroadcastDone] = useState(false)
  const [form, setForm] = useState({
    name: '', role: '', contribution: '', github_url: '', linkedin_url: '', facebook_url: '',
    is_dev: true, is_mgmt: false, is_core_team: false,
  })
  const [createPhotoBlob, setCreatePhotoBlob] = useState<Blob | null>(null)
  const [submitting, setSubmitting] = useState(false)

  /* ── Edit modal state ── */
  const [editingMember, setEditingMember] = useState<CreditMember | null>(null)
  const [editForm, setEditForm] = useState({
    name: '', role: '', contribution: '', github_url: '', linkedin_url: '', facebook_url: '',
    is_dev: true, is_mgmt: false, is_core_team: false,
  })
  const [editPhotoBlob, setEditPhotoBlob] = useState<Blob | null>(null)
  const [editPhotoChanged, setEditPhotoChanged] = useState(false)
  const [editSaving, setEditSaving] = useState(false)

  const [articleForm, setArticleForm] = useState({ title: '', content: '', published: false })
  const [articleImages, setArticleImages] = useState<File[]>([])
  const [articleImagePreviews, setArticleImagePreviews] = useState<string[]>([])
  const [articleVideoUrls, setArticleVideoUrls] = useState<string[]>([''])
  const [articleImageUploading, setArticleImageUploading] = useState(false)

  /* ── Article Edit modal state ── */
  const [editingArticle, setEditingArticle] = useState<Article | null>(null)
  const [editArticleForm, setEditArticleForm] = useState({ title: '', content: '', published: false, is_featured: false })
  const [editArticleImages, setEditArticleImages] = useState<string[]>([])   // existing URLs
  const [editArticleNewImages, setEditArticleNewImages] = useState<File[]>([])
  const [editArticleNewPreviews, setEditArticleNewPreviews] = useState<string[]>([])
  const [editArticleSaving, setEditArticleSaving] = useState(false)

  const fetchCredits = async () => {
    const { data } = await supabase.from('credits').select('*').order('team_type').order('order_index')
    setCredits((data || []) as CreditMember[])
  }

  const fetchArticles = async () => {
    const { data } = await supabase.from('articles').select('*').order('created_at', { ascending: false })
    setArticles((data || []) as Article[])
    setLoading(false)
  }

  useEffect(() => { fetchCredits(); fetchArticles() }, [])

  /* ── Upload a blob to credit-avatars and return the public URL ── */
  const uploadAvatarBlob = async (memberId: string, blob: Blob): Promise<string | null> => {
    const path = `${memberId}/${Date.now()}.webp`
    const { error } = await supabase.storage
      .from('credit-avatars')
      .upload(path, blob, { upsert: true, contentType: 'image/webp' })
    if (error) { toast.error('Upload failed: ' + error.message); return null }
    const { data: urlData } = supabase.storage.from('credit-avatars').getPublicUrl(path)
    return urlData.publicUrl
  }

  /* ── Create member ── */
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setSubmitting(true)

    // 1. Insert the row first
    const team_type = form.is_dev && form.is_mgmt ? 'both' : form.is_mgmt ? 'management' : 'dev'
    const { data: inserted, error } = await supabase.from('credits').insert({
      name: form.name, role: form.role, contribution: form.contribution,
      team_type,
      is_core_team: form.is_core_team,
      order_index: credits.length,
      github_url: form.github_url || null,
      linkedin_url: form.linkedin_url || null,
      facebook_url: form.facebook_url || null,
    }).select('id').single()

    if (error || !inserted) { toast.error('Failed to add member'); setSubmitting(false); return }

    // 2. If a photo was cropped, upload it
    if (createPhotoBlob) {
      const url = await uploadAvatarBlob(inserted.id, createPhotoBlob)
      if (url) {
        await supabase.from('credits').update({ avatar_url: url }).eq('id', inserted.id)
      }
    }

    toast.success('Member added')
    setForm({ name: '', role: '', contribution: '', github_url: '', linkedin_url: '', facebook_url: '', is_dev: true, is_mgmt: false, is_core_team: false })
    setCreatePhotoBlob(null)
    setShowForm(false)
    setSubmitting(false)
    fetchCredits()
  }

  /* ── Open edit modal ── */
  const openEdit = (m: CreditMember) => {
    setEditingMember(m)
    setEditForm({
      name: m.name,
      role: m.role,
      contribution: m.contribution,
      github_url: m.github_url || '',
      linkedin_url: m.linkedin_url || '',
      facebook_url: m.facebook_url || '',
      is_dev: m.team_type === 'dev' || m.team_type === 'both' || !m.team_type,
      is_mgmt: m.team_type === 'management' || m.team_type === 'both',
      is_core_team: m.is_core_team || false,
    })
    setEditPhotoBlob(null)
    setEditPhotoChanged(false)
  }

  /* ── Save edit ── */
  const handleEditSave = async () => {
    if (!editingMember) return
    setEditSaving(true)

    const editTeamType = editForm.is_dev && editForm.is_mgmt ? 'both' : editForm.is_mgmt ? 'management' : 'dev'
    const updates: Record<string, unknown> = {
      name: editForm.name,
      role: editForm.role,
      contribution: editForm.contribution,
      github_url: editForm.github_url || null,
      linkedin_url: editForm.linkedin_url || null,
      facebook_url: editForm.facebook_url || null,
      team_type: editTeamType,
      is_core_team: editForm.is_core_team,
    }

    // Upload new photo if changed
    if (editPhotoChanged) {
      if (editPhotoBlob) {
        const url = await uploadAvatarBlob(editingMember.id, editPhotoBlob)
        if (url) updates.avatar_url = url
      } else {
        updates.avatar_url = null  // removed
      }
    }

    const { error } = await supabase.from('credits').update(updates).eq('id', editingMember.id)
    setEditSaving(false)
    if (error) { toast.error('Failed to update member'); return }
    toast.success('Member updated')
    setEditingMember(null)
    fetchCredits()
  }

  const deleteMember = async (id: string, name: string) => {
    if (!confirm(`Remove "${name}" from credits?`)) return
    await supabase.from('credits').delete().eq('id', id)
    toast.success('Member removed')
    fetchCredits()
  }

  // Convert any YouTube/Vimeo URL to a clean embed URL for storage
  const toEmbedUrl = (raw: string): string | null => {
    const s = raw.trim()
    if (!s) return null
    const ytMatch = s.match(/(?:youtu\.be\/|youtube\.com\/(?:watch\?v=|shorts\/|embed\/))([A-Za-z0-9_-]{11})/)
    if (ytMatch) return `https://www.youtube.com/embed/${ytMatch[1]}`
    const vmMatch = s.match(/vimeo\.com\/(\d+)/)
    if (vmMatch) return `https://player.vimeo.com/video/${vmMatch[1]}`
    if (s.includes('/embed/') || s.includes('player.vimeo')) return s
    return null
  }

  const handleArticleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setArticleImageUploading(true)
    const uploadedImageUrls: string[] = []

    for (const file of articleImages) {
      const path = `articles/${Date.now()}-${file.name.replace(/\s/g, '_')}`
      const { error } = await supabase.storage.from('article-images').upload(path, file, { upsert: false })
      if (error) { toast.error('Image upload failed: ' + error.message); setArticleImageUploading(false); return }
      const { data: urlData } = supabase.storage.from('article-images').getPublicUrl(path)
      uploadedImageUrls.push(urlData.publicUrl)
    }

    const embedUrls = articleVideoUrls
      .map(u => toEmbedUrl(u))
      .filter((u): u is string => u !== null)

    const { error } = await supabase.from('articles').insert({
      ...articleForm,
      images: uploadedImageUrls,
      videos: embedUrls,
      published_at: articleForm.published ? new Date().toISOString() : null,
    })
    setArticleImageUploading(false)
    if (error) { toast.error('Failed to create article'); return }
    toast.success('Article created!')
    setShowArticleForm(false)
    setArticleForm({ title: '', content: '', published: false })
    setArticleImages([])
    setArticleImagePreviews([])
    setArticleVideoUrls([''])
    fetchArticles()
  }

  const toggleArticlePublished = async (article: Article) => {
    const { error } = await supabase.from('articles')
      .update({ published: !article.published, published_at: !article.published ? new Date().toISOString() : null })
      .eq('id', article.id)
    if (error) { toast.error('Failed to update'); return }
    toast.success(!article.published ? 'Article published' : 'Article unpublished')
    fetchArticles()
  }

  const deleteArticle = async (id: string) => {
    if (!confirm('Delete this article?')) return
    await supabase.from('articles').delete().eq('id', id)
    toast.success('Article deleted')
    fetchArticles()
  }

  /* ── Open article edit modal ── */
  const openArticleEdit = (article: Article) => {
    setEditingArticle(article)
    setEditArticleForm({
      title: article.title,
      content: article.content,
      published: article.published,
      is_featured: article.is_featured || false,
    })
    setEditArticleImages(article.images || [])
    setEditArticleNewImages([])
    setEditArticleNewPreviews([])
  }

  /* ── Save article edit ── */
  const handleArticleEditSave = async () => {
    if (!editingArticle) return
    setEditArticleSaving(true)

    // Upload new images
    const uploadedNewUrls: string[] = []
    for (const file of editArticleNewImages) {
      const path = `articles/${Date.now()}-${file.name.replace(/\s/g, '_')}`
      const { error } = await supabase.storage.from('article-images').upload(path, file, { upsert: false })
      if (error) { toast.error('Image upload failed: ' + error.message); setEditArticleSaving(false); return }
      const { data: urlData } = supabase.storage.from('article-images').getPublicUrl(path)
      uploadedNewUrls.push(urlData.publicUrl)
    }

    const allImages = [...editArticleImages, ...uploadedNewUrls]

    const { error } = await supabase.from('articles').update({
      title: editArticleForm.title,
      content: editArticleForm.content,
      published: editArticleForm.published,
      is_featured: editArticleForm.is_featured,
      published_at: editArticleForm.published ? (editingArticle.published_at || new Date().toISOString()) : null,
      images: allImages,
    }).eq('id', editingArticle.id)

    setEditArticleSaving(false)
    if (error) { toast.error('Failed to update article'); return }
    toast.success('Article updated!')
    setEditingArticle(null)
    fetchArticles()
  }

  const devTeam = credits.filter(m => m.team_type === 'dev' || m.team_type === 'both' || !m.team_type)
  const managementTeam = credits.filter(m => m.team_type === 'management' || m.team_type === 'both')

  /* ── Close edit modal on Escape ── */
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') { setEditingMember(null); setEditingArticle(null) }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <h1 className="font-display text-3xl tracking-wide">CREDITS</h1>
          <p className="text-text-muted text-sm">Manage team, contributors & announcements</p>
        </div>
        <div className="flex gap-2">
          {activeTab === 'members' && (
            <button onClick={() => setShowForm(!showForm)} className="clay-btn px-4 py-2.5 text-sm flex items-center gap-1.5">
              <Plus size={15} /> Add Member
            </button>
          )}
          {activeTab === 'articles' && (
            <button onClick={() => setShowArticleForm(!showArticleForm)} className="clay-btn px-4 py-2.5 text-sm flex items-center gap-1.5">
              <Plus size={15} /> New Article
            </button>
          )}
        </div>
      </div>

      {/* Tabs */}
      <div className="flex gap-1 p-1 rounded-[14px] border border-border w-fit" style={{ background: 'var(--surface)' }}>
        {([
          { id: 'members', label: 'Team Members', icon: Star },
          { id: 'articles', label: 'Announcements', icon: BookOpen },
          { id: 'broadcast', label: 'Broadcast', icon: Mail },
        ] as const).map(tab => {
          const Icon = tab.icon
          return (
            <button key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={`flex items-center gap-1.5 px-4 py-2 rounded-[10px] text-sm font-medium transition-all ${
                activeTab === tab.id ? 'bg-red/20 text-red-light' : 'text-text-muted hover:text-text-primary'
              }`}>
              <Icon size={14} /> {tab.label}
            </button>
          )
        })}
      </div>

      {/* ── Members tab ── */}
      {activeTab === 'members' && (
        <>
          {showForm && (
            <div className="clay-card-static p-5 animate-slide-up">
              <h3 className="font-display text-lg mb-4">ADD CREDIT MEMBER</h3>
              <form onSubmit={handleSubmit} className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {[
                  { key: 'name', label: 'Name', required: true, placeholder: 'Full name' },
                  { key: 'role', label: 'Role', required: true, placeholder: 'e.g. Lead Developer' },
                  { key: 'github_url', label: 'GitHub URL', required: false, placeholder: 'https://github.com/...' },
                  { key: 'linkedin_url', label: 'LinkedIn URL', required: false, placeholder: 'https://linkedin.com/in/...' },
                  { key: 'facebook_url', label: 'Facebook URL', required: false, placeholder: 'https://facebook.com/...' },
                ].map(field => (
                  <div key={field.key}>
                    <label className="text-xs font-mono text-text-muted uppercase tracking-wider block mb-1">{field.label}</label>
                    <input type="text" required={field.required}
                      value={(form as any)[field.key]}
                      onChange={e => setForm(f => ({ ...f, [field.key]: e.target.value }))}
                      placeholder={field.placeholder}
                      className="clay-input w-full px-3 py-2.5 text-sm" />
                  </div>
                ))}
                {/* Role toggles — Dev & Mgmt (non-exclusive) */}
                <div>
                  <label className="text-xs font-mono text-text-muted uppercase tracking-wider block mb-1">Roles</label>
                  <div className="flex gap-2 flex-wrap">
                    <button type="button"
                      onClick={() => setForm(f => ({ ...f, is_dev: !f.is_dev }))}
                      className={`flex items-center gap-1.5 px-3 py-2 rounded-clay border text-xs transition-all ${
                        form.is_dev ? 'bg-red/20 text-red-light border-red/30' : 'border-border text-text-muted'
                      }`}>
                      <Code2 size={12} /> Dev
                    </button>
                    <button type="button"
                      onClick={() => setForm(f => ({ ...f, is_mgmt: !f.is_mgmt }))}
                      className={`flex items-center gap-1.5 px-3 py-2 rounded-clay border text-xs transition-all ${
                        form.is_mgmt ? 'bg-blue-500/20 text-blue-400 border-blue-500/30' : 'border-border text-text-muted'
                      }`}>
                      <Shield size={12} /> Management
                    </button>
                  </div>
                </div>
                {/* Core Team toggle */}
                <div>
                  <label className="text-xs font-mono text-text-muted uppercase tracking-wider block mb-1">Core Team</label>
                  <button type="button"
                    onClick={() => setForm(f => ({ ...f, is_core_team: !f.is_core_team }))}
                    className={`flex items-center gap-1.5 px-3 py-2 rounded-clay border text-xs transition-all ${
                      form.is_core_team ? 'bg-yellow-500/20 text-yellow-400 border-yellow-500/30' : 'border-border text-text-muted'
                    }`}>
                    <Star size={12} /> {form.is_core_team ? 'Core Team ✓' : 'Not Core Team'}
                  </button>
                  <p className="text-xs mt-1" style={{ color: 'var(--text-muted)' }}>Core team members appear in the 3D carousel on the Credits page.</p>
                </div>
                <div className="sm:col-span-2">
                  <label className="text-xs font-mono text-text-muted uppercase tracking-wider block mb-1">Contribution *</label>
                  <textarea required value={form.contribution}
                    onChange={e => setForm(f => ({ ...f, contribution: e.target.value }))}
                    placeholder="What did this person contribute?"
                    rows={2} className="clay-input w-full px-3 py-2.5 text-sm resize-none" />
                </div>

                {/* Photo upload with crop — NEW */}
                <div className="sm:col-span-2">
                  <CropUpload onCropped={blob => setCreatePhotoBlob(blob)} />
                </div>

                <div className="sm:col-span-2 flex gap-2">
                  <button type="submit" disabled={submitting}
                    className="clay-btn px-5 py-2.5 text-sm flex items-center gap-2 disabled:opacity-60">
                    {submitting && <div className="w-3.5 h-3.5 border-2 border-white border-t-transparent rounded-full animate-spin" />}
                    {submitting ? 'Adding…' : 'Add Member'}
                  </button>
                  <button type="button" onClick={() => { setShowForm(false); setCreatePhotoBlob(null) }}
                    className="clay-btn-outline px-5 py-2.5 text-sm">Cancel</button>
                </div>
              </form>
            </div>
          )}

          {/* Dev Team */}
          <div>
            <div className="flex items-center gap-2 mb-3">
              <Code2 size={14} className="text-red" />
              <h2 className="font-display text-base tracking-wide">DEV TEAM</h2>
              <span className="text-xs text-text-muted">({devTeam.length})</span>
              <span className="text-xs px-1.5 py-0.5 rounded-full bg-yellow-500/10 text-yellow-400 border border-yellow-500/20 ml-1">⭐ {credits.filter(m => m.is_core_team).length} core</span>
            </div>
            {devTeam.length === 0 ? (
              <p className="text-text-muted text-sm py-4">No dev team members yet.</p>
            ) : (
              <div className="space-y-2">
                {devTeam.map(member => <MemberRow key={member.id} member={member} onDelete={deleteMember} onEdit={openEdit} />)}
              </div>
            )}
          </div>

          {/* Management Team */}
          <div>
            <div className="flex items-center gap-2 mb-3">
              <Shield size={14} className="text-blue-400" />
              <h2 className="font-display text-base tracking-wide">MANAGEMENT TEAM</h2>
              <span className="text-xs text-text-muted">({managementTeam.length})</span>
            </div>
            {managementTeam.length === 0 ? (
              <p className="text-text-muted text-sm py-4">No management team members yet.</p>
            ) : (
              <div className="space-y-2">
                {managementTeam.map(member => <MemberRow key={member.id} member={member} onDelete={deleteMember} onEdit={openEdit} />)}
              </div>
            )}
          </div>
        </>
      )}


      {/* ── Broadcast tab ── */}
      {activeTab === 'broadcast' && (
        <div className="space-y-4">
          {/* Info banner */}
          <div className="flex items-start gap-3 p-4 rounded-[16px] border"
            style={{ background: 'rgba(59,130,246,0.07)', borderColor: 'rgba(59,130,246,0.2)' }}>
            <Users size={16} className="flex-shrink-0 mt-0.5 text-blue-400" />
            <div>
              <p className="text-sm font-medium text-blue-400">Broadcast to All Active Donors</p>
              <p className="text-xs mt-0.5" style={{ color: 'var(--text-muted)' }}>
                Compose an announcement below. Copy the pre-filled WhatsApp broadcast message to send via your WhatsApp group,
                or copy the email template to send via your email client. A record will be saved as an article automatically.
              </p>
            </div>
          </div>

          {broadcastDone ? (
            <div className="clay-card-static p-8 text-center animate-slide-up">
              <div className="w-14 h-14 rounded-[16px] flex items-center justify-center mx-auto mb-4"
                style={{ background: 'rgba(34,197,94,0.1)', border: '2px solid rgba(34,197,94,0.2)' }}>
                <Send size={22} className="text-green-400" />
              </div>
              <h3 className="font-display text-2xl mb-2">BROADCAST READY</h3>
              <p className="text-text-muted text-sm mb-5">Your message has been saved as an article and the templates are ready to send.</p>
              <div className="flex justify-center gap-2">
                <button onClick={() => { setBroadcastDone(false); setBroadcastForm({ subject: '', message: '' }) }}
                  className="clay-btn-outline px-4 py-2 text-sm">New Broadcast</button>
                <button onClick={() => setActiveTab('articles')}
                  className="clay-btn px-4 py-2 text-sm">View Articles</button>
              </div>
            </div>
          ) : (
            <div className="clay-card-static p-5 space-y-4">
              <h3 className="font-display text-lg">COMPOSE BROADCAST</h3>
              <div>
                <label className="text-xs font-mono text-text-muted uppercase tracking-wider block mb-1.5">Subject / Title *</label>
                <input type="text" value={broadcastForm.subject}
                  onChange={e => setBroadcastForm(f => ({ ...f, subject: e.target.value }))}
                  placeholder="e.g. Blood Drive This Saturday!"
                  className="clay-input w-full px-3 py-2.5 text-sm" />
              </div>
              <div>
                <label className="text-xs font-mono text-text-muted uppercase tracking-wider block mb-1.5">Message *</label>
                <textarea value={broadcastForm.message}
                  onChange={e => setBroadcastForm(f => ({ ...f, message: e.target.value }))}
                  placeholder="Write your announcement here..."
                  rows={5} className="clay-input w-full px-3 py-2.5 text-sm resize-none" />
              </div>

              {broadcastForm.subject && broadcastForm.message && (
                <div className="space-y-3 pt-2 animate-slide-up">
                  <p className="text-xs font-mono uppercase tracking-wider" style={{ color: 'var(--text-muted)' }}>
                    Preview &amp; Copy Templates
                  </p>

                  {/* WhatsApp template */}
                  <div className="rounded-[14px] border p-3.5"
                    style={{ background: 'rgba(34,197,94,0.06)', borderColor: 'rgba(34,197,94,0.2)' }}>
                    <div className="flex items-center justify-between mb-2">
                      <span className="text-xs font-medium text-green-400 flex items-center gap-1.5">
                        <svg width="12" height="12" viewBox="0 0 24 24" fill="currentColor">
                          <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413z"/>
                        </svg>
                        WhatsApp Broadcast
                      </span>
                      <button
                        onClick={() => {
                          const msg = `🩸 *BADHON UFTB*\n\n*${broadcastForm.subject}*\n\n${broadcastForm.message}\n\n— BADHON UFTB Admin`
                          navigator.clipboard.writeText(msg)
                          toast.success('WhatsApp message copied!')
                        }}
                        className="text-xs px-2.5 py-1 rounded-full border transition-colors"
                        style={{ background: 'rgba(34,197,94,0.1)', color: '#4ade80', borderColor: 'rgba(34,197,94,0.25)' }}>
                        Copy
                      </button>
                    </div>
                    <pre className="text-xs whitespace-pre-wrap font-sans" style={{ color: 'var(--text-secondary)' }}>
{`🩸 *BADHON UFTB*

*${broadcastForm.subject}*

${broadcastForm.message}

— BADHON UFTB Admin`}
                    </pre>
                  </div>

                  {/* Email template */}
                  <div className="rounded-[14px] border p-3.5"
                    style={{ background: 'rgba(59,130,246,0.06)', borderColor: 'rgba(59,130,246,0.2)' }}>
                    <div className="flex items-center justify-between mb-2">
                      <span className="text-xs font-medium text-blue-400 flex items-center gap-1.5">
                        <Mail size={12} /> Email Template
                      </span>
                      <button
                        onClick={() => {
                          const msg = `Subject: [BADHON UFTB] ${broadcastForm.subject}\n\nDear Donor,\n\n${broadcastForm.message}\n\nThank you for being part of the BADHON UFTB community.\n\nWith gratitude,\nBADHON UFTB Admin Team\nhttps://badhon.uftb.edu.bd`
                          navigator.clipboard.writeText(msg)
                          toast.success('Email template copied!')
                        }}
                        className="text-xs px-2.5 py-1 rounded-full border transition-colors"
                        style={{ background: 'rgba(59,130,246,0.1)', color: '#60a5fa', borderColor: 'rgba(59,130,246,0.25)' }}>
                        Copy
                      </button>
                    </div>
                    <pre className="text-xs whitespace-pre-wrap font-sans" style={{ color: 'var(--text-secondary)' }}>
{`Subject: [BADHON UFTB] ${broadcastForm.subject}

Dear Donor,

${broadcastForm.message}

Thank you for being part of the BADHON UFTB community.

With gratitude,
BADHON UFTB Admin Team`}
                    </pre>
                  </div>
                </div>
              )}

              <div className="flex gap-2 pt-1">
                <button
                  onClick={async () => {
                    if (!broadcastForm.subject || !broadcastForm.message) {
                      toast.error('Subject and message required')
                      return
                    }
                    setBroadcastSending(true)
                    const { error } = await supabase.from('articles').insert({
                      title: broadcastForm.subject,
                      content: broadcastForm.message,
                      published: true,
                      published_at: new Date().toISOString(),
                    })
                    setBroadcastSending(false)
                    if (error) { toast.error('Failed to save broadcast'); return }
                    toast.success('Broadcast saved as announcement!')
                    setBroadcastDone(true)
                    fetchArticles()
                  }}
                  disabled={broadcastSending || !broadcastForm.subject || !broadcastForm.message}
                  className="clay-btn px-5 py-2.5 text-sm flex items-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed">
                  {broadcastSending
                    ? <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                    : <Send size={14} />}
                  {broadcastSending ? 'Saving...' : 'Save & Get Templates'}
                </button>
                <button onClick={() => setBroadcastForm({ subject: '', message: '' })}
                  className="clay-btn-outline px-5 py-2.5 text-sm">Clear</button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* ── Articles tab ── */}
      {activeTab === 'articles' && (
        <>
          {showArticleForm && (
            <div className="clay-card-static p-5 animate-slide-up">
              <h3 className="font-display text-lg mb-4">NEW ARTICLE / ANNOUNCEMENT</h3>
              <form onSubmit={handleArticleSubmit} className="space-y-4">
                <div>
                  <label className="text-xs font-mono text-text-muted uppercase tracking-wider block mb-1">Title *</label>
                  <input type="text" required value={articleForm.title}
                    onChange={e => setArticleForm(f => ({ ...f, title: e.target.value }))}
                    placeholder="Article title"
                    className="clay-input w-full px-3 py-2.5 text-sm" />
                </div>
                <div>
                  <label className="text-xs font-mono text-text-muted uppercase tracking-wider block mb-1">Content *</label>
                  <textarea required value={articleForm.content}
                    onChange={e => setArticleForm(f => ({ ...f, content: e.target.value }))}
                    placeholder="Article content..."
                    rows={5} className="clay-input w-full px-3 py-2.5 text-sm resize-none" />
                </div>

                {/* Image Upload — 1 to 10 images */}
                <div>
                  <div className="flex items-center justify-between mb-2">
                    <label className="text-xs font-mono text-text-muted uppercase tracking-wider">
                      Images ({articleImages.length}/10)
                    </label>
                    {articleImages.length < 10 && (
                      <label className="clay-btn-outline px-3 py-1 text-xs cursor-pointer inline-flex items-center gap-1">
                        <input type="file" accept="image/jpeg,image/png,image/webp" multiple className="sr-only"
                          onChange={e => {
                            const files = Array.from(e.target.files || [])
                            const remaining = 10 - articleImages.length
                            const toAdd = files.slice(0, remaining)
                            const oversized = toAdd.filter(f => f.size > 5 * 1024 * 1024)
                            if (oversized.length) { toast.error('Max 5MB per image'); return }
                            setArticleImages(prev => [...prev, ...toAdd])
                            setArticleImagePreviews(prev => [...prev, ...toAdd.map(f => URL.createObjectURL(f))])
                            e.target.value = ''
                          }} />
                        + Add Images
                      </label>
                    )}
                  </div>
                  {articleImagePreviews.length > 0 && (
                    <div className="grid grid-cols-5 gap-2 mt-2">
                      {articleImagePreviews.map((src, i) => (
                        <div key={i} className="relative aspect-square rounded-[10px] overflow-hidden group"
                          style={{ border: '1px solid var(--border)' }}>
                          <img src={src} alt="" className="w-full h-full object-cover" />
                          <button type="button"
                            onClick={() => {
                              setArticleImages(prev => prev.filter((_, idx) => idx !== i))
                              setArticleImagePreviews(prev => prev.filter((_, idx) => idx !== i))
                            }}
                            className="absolute inset-0 opacity-0 group-hover:opacity-100 flex items-center justify-center text-white text-lg transition-opacity"
                            style={{ background: 'rgba(0,0,0,0.55)' }}>
                            ✕
                          </button>
                          <span className="absolute bottom-1 right-1 text-xs text-white font-mono"
                            style={{ textShadow: '0 0 4px black' }}>{i + 1}</span>
                        </div>
                      ))}
                    </div>
                  )}
                  <p className="text-xs mt-1.5" style={{ color: 'var(--text-muted)' }}>
                    Up to 10 images · JPEG / PNG / WebP · Max 5MB each
                  </p>
                </div>

                {/* Video URLs — YouTube / Vimeo embeds */}
                <div>
                  <div className="flex items-center justify-between mb-2">
                    <label className="text-xs font-mono text-text-muted uppercase tracking-wider">
                      Videos — YouTube / Vimeo ({articleVideoUrls.filter(u => u.trim()).length}/3)
                    </label>
                    {articleVideoUrls.length < 3 && (
                      <button type="button"
                        onClick={() => setArticleVideoUrls(prev => [...prev, ''])}
                        className="clay-btn-outline px-3 py-1 text-xs">
                        + Add URL
                      </button>
                    )}
                  </div>
                  <div className="space-y-2">
                    {articleVideoUrls.map((url, i) => (
                      <div key={i} className="flex items-center gap-2">
                        <input
                          type="url"
                          value={url}
                          onChange={e => setArticleVideoUrls(prev => prev.map((u, idx) => idx === i ? e.target.value : u))}
                          placeholder="https://youtube.com/watch?v=... or vimeo.com/..."
                          className="clay-input flex-1 px-3 py-2 text-sm"
                        />
                        {articleVideoUrls.length > 1 && (
                          <button type="button"
                            onClick={() => setArticleVideoUrls(prev => prev.filter((_, idx) => idx !== i))}
                            className="text-xs flex-shrink-0 p-1.5 rounded-[8px] transition-colors"
                            style={{ color: 'var(--red)', background: 'rgba(230,57,70,0.08)' }}>✕</button>
                        )}
                      </div>
                    ))}
                  </div>
                  <p className="text-xs mt-1.5" style={{ color: 'var(--text-muted)' }}>
                    Paste any YouTube or Vimeo link — it&apos;ll be embedded automatically
                  </p>
                </div>

                <label className="flex items-center gap-2 text-sm cursor-pointer">
                  <input type="checkbox" checked={articleForm.published}
                    onChange={e => setArticleForm(f => ({ ...f, published: e.target.checked }))}
                    className="rounded" />
                  <span className="text-text-secondary">Publish immediately</span>
                </label>
                <div className="flex gap-2">
                  <button type="submit" disabled={articleImageUploading} className="clay-btn px-5 py-2.5 text-sm flex items-center gap-2 disabled:opacity-60">
                    {articleImageUploading && <div className="w-3.5 h-3.5 border-2 border-white border-t-transparent rounded-full animate-spin" />}
                    {articleImageUploading ? 'Uploading…' : 'Save Article'}
                  </button>
                  <button type="button" onClick={() => {
                    setShowArticleForm(false)
                    setArticleImages([])
                    setArticleImagePreviews([])
                    setArticleVideoUrls([''])
                  }} className="clay-btn-outline px-5 py-2.5 text-sm">Cancel</button>
                </div>
              </form>
            </div>
          )}

          {loading ? (
            <div className="flex items-center justify-center py-12">
              <div className="w-6 h-6 border-2 border-red border-t-transparent rounded-full animate-spin" />
            </div>
          ) : articles.length === 0 ? (
            <div className="clay-card-static p-12 text-center">
              <BookOpen size={32} className="text-text-muted mx-auto mb-3 opacity-30" />
              <p className="text-text-muted">No articles yet. Create one to display on the Credits page.</p>
            </div>
          ) : (
            <div className="space-y-3">
              {articles.map(article => (
                <div key={article.id} className="clay-card-static p-4 flex items-start gap-3">
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 mb-1 flex-wrap">
                      <p className="font-medium text-sm text-text-primary">{article.title}</p>
                      <span className={`text-xs px-2 py-0.5 rounded-full border ${
                        article.published
                          ? 'bg-green-500/10 text-green-400 border-green-500/20'
                          : 'bg-text-muted/10 text-text-muted border-border'
                      }`}>
                        {article.published ? '● Published' : '○ Draft'}
                      </span>
                      {article.is_featured && (
                        <span className="text-xs px-2 py-0.5 rounded-full border bg-yellow-500/10 text-yellow-400 border-yellow-500/20 flex items-center gap-1">
                          <Pin size={9} /> Hero
                        </span>
                      )}
                    </div>
                    <p className="text-text-muted text-xs truncate">{article.content}</p>
                    <p className="text-text-muted text-xs mt-1">
                      {new Date(article.created_at).toLocaleDateString()}
                      {article.images && article.images.length > 0 && (
                        <span className="ml-2" style={{ color: 'var(--text-muted)' }}>
                          · 🖼 {article.images.length}
                        </span>
                      )}
                      {article.videos && article.videos.length > 0 && (
                        <span className="ml-1" style={{ color: 'var(--text-muted)' }}>
                          🎬 {article.videos.length}
                        </span>
                      )}
                    </p>
                  </div>
                  <div className="flex items-center gap-1.5 flex-shrink-0">
                    <button onClick={() => openArticleEdit(article)}
                      className="p-2 rounded-clay transition-colors hover:bg-red/10"
                      style={{ background: 'var(--surface)', color: 'var(--text-muted)' }}
                      title="Edit article">
                      <Pencil size={14} />
                    </button>
                    <button
                      onClick={() => toggleArticlePublished(article)}
                      className={`p-2 rounded-clay transition-colors ${
                        article.published
                          ? 'bg-text-muted/10 text-text-muted hover:bg-yellow-500/10 hover:text-yellow-400'
                          : 'bg-green-500/10 text-green-400 hover:bg-green-500/20'
                      }`}
                      title={article.published ? 'Unpublish' : 'Publish'}>
                      {article.published ? <EyeOff size={14} /> : <Eye size={14} />}
                    </button>
                    <button onClick={() => deleteArticle(article.id)}
                      className="p-2 rounded-clay bg-red/10 text-red hover:bg-red/20 transition-colors">
                      <Trash2 size={14} />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </>
      )}

      {/* ── Edit Member Modal ── */}
      {editingMember && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4"
          style={{ background: 'rgba(0,0,0,0.6)', backdropFilter: 'blur(4px)' }}
          onClick={() => setEditingMember(null)}>
          <div className="w-full max-w-lg max-h-[90vh] overflow-y-auto rounded-[18px] p-6 space-y-4"
            style={{ background: 'var(--surface)', border: '1px solid var(--border)' }}
            onClick={e => e.stopPropagation()}>
            <div className="flex items-center justify-between">
              <h3 className="font-display text-lg tracking-wide">EDIT MEMBER</h3>
              <button onClick={() => setEditingMember(null)}
                className="p-1.5 rounded-clay hover:bg-red/10 transition-colors" style={{ color: 'var(--text-muted)' }}>
                <X size={16} />
              </button>
            </div>

            {[
              { key: 'name', label: 'Name', placeholder: 'Full name' },
              { key: 'role', label: 'Role', placeholder: 'e.g. Lead Developer' },
              { key: 'github_url', label: 'GitHub URL', placeholder: 'https://github.com/...' },
              { key: 'linkedin_url', label: 'LinkedIn URL', placeholder: 'https://linkedin.com/in/...' },
              { key: 'facebook_url', label: 'Facebook URL', placeholder: 'https://facebook.com/...' },
            ].map(field => (
              <div key={field.key}>
                <label className="text-xs font-mono text-text-muted uppercase tracking-wider block mb-1">{field.label}</label>
                <input type="text"
                  value={(editForm as any)[field.key]}
                  onChange={e => setEditForm(f => ({ ...f, [field.key]: e.target.value }))}
                  placeholder={field.placeholder}
                  className="clay-input w-full px-3 py-2.5 text-sm" />
              </div>
            ))}

            <div>
              <label className="text-xs font-mono text-text-muted uppercase tracking-wider block mb-1">Roles</label>
              <div className="flex gap-2 flex-wrap">
                <button type="button"
                  onClick={() => setEditForm(f => ({ ...f, is_dev: !f.is_dev }))}
                  className={`flex items-center gap-1.5 px-3 py-2 rounded-clay border text-xs transition-all ${
                    editForm.is_dev ? 'bg-red/20 text-red-light border-red/30' : 'border-border text-text-muted'
                  }`}>
                  <Code2 size={12} /> Dev
                </button>
                <button type="button"
                  onClick={() => setEditForm(f => ({ ...f, is_mgmt: !f.is_mgmt }))}
                  className={`flex items-center gap-1.5 px-3 py-2 rounded-clay border text-xs transition-all ${
                    editForm.is_mgmt ? 'bg-blue-500/20 text-blue-400 border-blue-500/30' : 'border-border text-text-muted'
                  }`}>
                  <Shield size={12} /> Management
                </button>
              </div>
            </div>
            <div>
              <label className="text-xs font-mono text-text-muted uppercase tracking-wider block mb-1">Core Team</label>
              <button type="button"
                onClick={() => setEditForm(f => ({ ...f, is_core_team: !f.is_core_team }))}
                className={`flex items-center gap-1.5 px-3 py-2 rounded-clay border text-xs transition-all ${
                  editForm.is_core_team ? 'bg-yellow-500/20 text-yellow-400 border-yellow-500/30' : 'border-border text-text-muted'
                }`}>
                <Star size={12} /> {editForm.is_core_team ? 'Core Team ✓' : 'Not Core Team'}
              </button>
            </div>

            <div>
              <label className="text-xs font-mono text-text-muted uppercase tracking-wider block mb-1">Contribution</label>
              <textarea value={editForm.contribution}
                onChange={e => setEditForm(f => ({ ...f, contribution: e.target.value }))}
                placeholder="What did this person contribute?"
                rows={2} className="clay-input w-full px-3 py-2.5 text-sm resize-none" />
            </div>

            {/* Photo with crop */}
            <CropUpload
              currentAvatarUrl={editingMember.avatar_url}
              onCropped={blob => { setEditPhotoBlob(blob); setEditPhotoChanged(true) }}
            />

            <div className="flex gap-2 pt-2">
              <button onClick={handleEditSave} disabled={editSaving}
                className="clay-btn px-5 py-2.5 text-sm flex items-center gap-2 disabled:opacity-60">
                {editSaving && <div className="w-3.5 h-3.5 border-2 border-white border-t-transparent rounded-full animate-spin" />}
                {editSaving ? 'Saving…' : 'Save Changes'}
              </button>
              <button onClick={() => setEditingMember(null)}
                className="clay-btn-outline px-5 py-2.5 text-sm">Cancel</button>
            </div>
          </div>
        </div>
      )}

      {/* ── Edit Article Modal ── */}
      {editingArticle && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4"
          style={{ background: 'rgba(0,0,0,0.6)', backdropFilter: 'blur(4px)' }}
          onClick={() => setEditingArticle(null)}>
          <div className="w-full max-w-lg max-h-[90vh] overflow-y-auto rounded-[18px] p-6 space-y-4"
            style={{ background: 'var(--surface)', border: '1px solid var(--border)' }}
            onClick={e => e.stopPropagation()}>
            <div className="flex items-center justify-between">
              <h3 className="font-display text-lg tracking-wide">EDIT ARTICLE</h3>
              <button onClick={() => setEditingArticle(null)}
                className="p-1.5 rounded-clay hover:bg-red/10 transition-colors" style={{ color: 'var(--text-muted)' }}>
                <X size={16} />
              </button>
            </div>

            <div>
              <label className="text-xs font-mono text-text-muted uppercase tracking-wider block mb-1">Title</label>
              <input type="text" value={editArticleForm.title}
                onChange={e => setEditArticleForm(f => ({ ...f, title: e.target.value }))}
                className="clay-input w-full px-3 py-2.5 text-sm" />
            </div>
            <div>
              <label className="text-xs font-mono text-text-muted uppercase tracking-wider block mb-1">Content</label>
              <textarea value={editArticleForm.content}
                onChange={e => setEditArticleForm(f => ({ ...f, content: e.target.value }))}
                rows={5} className="clay-input w-full px-3 py-2.5 text-sm resize-none" />
            </div>

            {/* Existing images with delete */}
            {editArticleImages.length > 0 && (
              <div>
                <label className="text-xs font-mono text-text-muted uppercase tracking-wider block mb-2">Current Images</label>
                <div className="grid grid-cols-5 gap-2">
                  {editArticleImages.map((url, i) => (
                    <div key={i} className="relative aspect-square rounded-[10px] overflow-hidden group"
                      style={{ border: '1px solid var(--border)' }}>
                      <img src={url} alt="" className="w-full h-full object-cover" />
                      <button type="button"
                        onClick={() => setEditArticleImages(prev => prev.filter((_, idx) => idx !== i))}
                        className="absolute inset-0 opacity-0 group-hover:opacity-100 flex items-center justify-center text-white text-lg transition-opacity"
                        style={{ background: 'rgba(230,57,70,0.7)' }}>
                        <Trash2 size={16} />
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Add new images */}
            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="text-xs font-mono text-text-muted uppercase tracking-wider">Add New Images</label>
                <label className="clay-btn-outline px-3 py-1 text-xs cursor-pointer inline-flex items-center gap-1">
                  <input type="file" accept="image/jpeg,image/png,image/webp" multiple className="sr-only"
                    onChange={e => {
                      const files = Array.from(e.target.files || [])
                      const remaining = 10 - editArticleImages.length - editArticleNewImages.length
                      const toAdd = files.slice(0, remaining)
                      const oversized = toAdd.filter(f => f.size > 5 * 1024 * 1024)
                      if (oversized.length) { toast.error('Max 5MB per image'); return }
                      setEditArticleNewImages(prev => [...prev, ...toAdd])
                      setEditArticleNewPreviews(prev => [...prev, ...toAdd.map(f => URL.createObjectURL(f))])
                      e.target.value = ''
                    }} />
                  + Add
                </label>
              </div>
              {editArticleNewPreviews.length > 0 && (
                <div className="grid grid-cols-5 gap-2 mt-2">
                  {editArticleNewPreviews.map((src, i) => (
                    <div key={i} className="relative aspect-square rounded-[10px] overflow-hidden group"
                      style={{ border: '1px solid var(--border)' }}>
                      <img src={src} alt="" className="w-full h-full object-cover" />
                      <button type="button"
                        onClick={() => {
                          setEditArticleNewImages(prev => prev.filter((_, idx) => idx !== i))
                          setEditArticleNewPreviews(prev => prev.filter((_, idx) => idx !== i))
                        }}
                        className="absolute inset-0 opacity-0 group-hover:opacity-100 flex items-center justify-center text-white text-lg transition-opacity"
                        style={{ background: 'rgba(0,0,0,0.55)' }}>
                        ✕
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Toggles row */}
            <div className="flex gap-3 flex-wrap">
              <label className="flex items-center gap-2 text-sm cursor-pointer">
                <input type="checkbox" checked={editArticleForm.published}
                  onChange={e => setEditArticleForm(f => ({ ...f, published: e.target.checked }))}
                  className="rounded" />
                <span className="text-text-secondary">Published</span>
              </label>
              <button type="button"
                onClick={() => setEditArticleForm(f => ({ ...f, is_featured: !f.is_featured }))}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-clay border text-xs transition-all ${
                  editArticleForm.is_featured
                    ? 'bg-yellow-500/20 text-yellow-400 border-yellow-500/30'
                    : 'border-border text-text-muted'
                }`}>
                <Pin size={12} /> {editArticleForm.is_featured ? 'Pinned to Hero ✓' : 'Pin to Hero'}
              </button>
            </div>

            <div className="flex gap-2 pt-2">
              <button onClick={handleArticleEditSave} disabled={editArticleSaving}
                className="clay-btn px-5 py-2.5 text-sm flex items-center gap-2 disabled:opacity-60">
                {editArticleSaving && <div className="w-3.5 h-3.5 border-2 border-white border-t-transparent rounded-full animate-spin" />}
                {editArticleSaving ? 'Saving…' : 'Save Changes'}
              </button>
              <button onClick={() => setEditingArticle(null)}
                className="clay-btn-outline px-5 py-2.5 text-sm">Cancel</button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

/* ── Member Row — now with Edit button instead of Upload ── */
function MemberRow({ member, onDelete, onEdit }: {
  member: CreditMember
  onDelete: (id: string, name: string) => void
  onEdit: (member: CreditMember) => void
}) {
  return (
    <div className="clay-card-static p-4 flex items-center gap-3">
      <GripVertical size={16} className="text-text-muted flex-shrink-0" />

      {/* 32px avatar preview */}
      <div className="w-8 h-8 rounded-full overflow-hidden flex items-center justify-center flex-shrink-0"
        style={{ background: 'rgba(230,57,70,0.1)' }}>
        {member.avatar_url
          ? <img src={member.avatar_url} alt={member.name} className="w-full h-full object-cover" />
          : <span className="font-display text-sm" style={{ color: 'var(--red)' }}>{member.name.charAt(0)}</span>
        }
      </div>

      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-2">
          <p className="font-medium text-sm text-text-primary">{member.name}</p>
          {/* Role badges — dual when team_type is 'both' */}
          {(member.team_type === 'dev' || member.team_type === 'both' || !member.team_type) && (
            <span className="text-xs px-1.5 py-0.5 rounded-full border bg-red/10 text-red border-red/20">Dev</span>
          )}
          {(member.team_type === 'management' || member.team_type === 'both') && (
            <span className="text-xs px-1.5 py-0.5 rounded-full border bg-blue-500/10 text-blue-400 border-blue-500/20">Mgmt</span>
          )}
          {member.is_core_team && (
            <span className="text-xs px-1.5 py-0.5 rounded-full border bg-yellow-500/10 text-yellow-400 border-yellow-500/20">⭐</span>
          )}
        </div>
        <p className="text-red-light text-xs font-mono">{member.role}</p>
        <p className="text-text-muted text-xs mt-0.5 truncate">{member.contribution}</p>
      </div>

      {/* Edit button */}
      <button onClick={() => onEdit(member)}
        className="p-2 rounded-clay transition-colors flex-shrink-0 hover:bg-red/10"
        style={{ background: 'var(--surface)', color: 'var(--text-muted)' }}
        title="Edit member">
        <Pencil size={14} />
      </button>

      <button onClick={() => onDelete(member.id, member.name)}
        className="p-2 rounded-clay bg-red/10 text-red hover:bg-red/20 transition-colors flex-shrink-0">
        <Trash2 size={14} />
      </button>
    </div>
  )
}
