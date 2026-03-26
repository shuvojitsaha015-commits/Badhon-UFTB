'use client'

import { useState, useRef, useCallback, useEffect } from 'react'
import ReactCrop, { type Crop as CropType, centerCrop, makeAspectCrop } from 'react-image-crop'
import 'react-image-crop/dist/ReactCrop.css'
import { ImagePlus, Crop, X } from 'lucide-react'
import toast from 'react-hot-toast'

const MAX_DIM = 800 // max width or height for output

/* ── Produce a cropped + resized blob from an <img> + pixel-% crop ── */
function getCroppedBlob(image: HTMLImageElement, crop: CropType): Promise<Blob | null> {
  const scaleX = image.naturalWidth / image.width
  const scaleY = image.naturalHeight / image.height
  const px = {
    x: (crop.x ?? 0) * scaleX, y: (crop.y ?? 0) * scaleY,
    width: (crop.width ?? 0) * scaleX, height: (crop.height ?? 0) * scaleY,
  }

  // Resize to max dimension
  let outW = px.width, outH = px.height
  if (outW > MAX_DIM || outH > MAX_DIM) {
    const ratio = Math.min(MAX_DIM / outW, MAX_DIM / outH)
    outW = Math.round(outW * ratio)
    outH = Math.round(outH * ratio)
  }

  const canvas = document.createElement('canvas')
  canvas.width = outW; canvas.height = outH
  const ctx = canvas.getContext('2d')
  if (!ctx) return Promise.resolve(null)
  ctx.imageSmoothingQuality = 'high'
  ctx.drawImage(image, px.x, px.y, px.width, px.height, 0, 0, outW, outH)
  return new Promise(resolve => canvas.toBlob(resolve, 'image/webp', 0.85))
}

/* ── Produce a data-URL preview from the same crop ── */
function getCroppedPreview(image: HTMLImageElement, crop: CropType): string {
  const scaleX = image.naturalWidth / image.width
  const scaleY = image.naturalHeight / image.height
  const px = {
    x: (crop.x ?? 0) * scaleX, y: (crop.y ?? 0) * scaleY,
    width: (crop.width ?? 0) * scaleX, height: (crop.height ?? 0) * scaleY,
  }

  let outW = px.width, outH = px.height
  if (outW > MAX_DIM || outH > MAX_DIM) {
    const ratio = Math.min(MAX_DIM / outW, MAX_DIM / outH)
    outW = Math.round(outW * ratio)
    outH = Math.round(outH * ratio)
  }

  const canvas = document.createElement('canvas')
  canvas.width = outW; canvas.height = outH
  const ctx = canvas.getContext('2d')
  if (!ctx) return ''
  ctx.imageSmoothingQuality = 'high'
  ctx.drawImage(image, px.x, px.y, px.width, px.height, 0, 0, outW, outH)
  return canvas.toDataURL('image/webp', 0.85)
}

export default function CropUpload({
  currentAvatarUrl,
  onCropped,
}: {
  currentAvatarUrl?: string
  onCropped: (blob: Blob | null) => void
}) {
  const [imgSrc, setImgSrc] = useState('')
  const [crop, setCrop] = useState<CropType>()
  const [aspect, setAspect] = useState<number | undefined>(1)
  const [cropping, setCropping] = useState(false)          // crop mode toggle
  const [croppedPreview, setCroppedPreview] = useState('') // after confirm
  const imgRef = useRef<HTMLImageElement>(null)
  const inputRef = useRef<HTMLInputElement>(null)

  const onSelectFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return
    if (file.size > 5 * 1024 * 1024) { toast.error('Max 5 MB'); return }
    const allowed = ['image/jpeg', 'image/png', 'image/webp']
    if (!allowed.includes(file.type)) { toast.error('JPEG, PNG or WebP only'); return }
    const reader = new FileReader()
    reader.onload = () => {
      setImgSrc(reader.result as string)
      setCropping(true)
      setCroppedPreview('')
    }
    reader.readAsDataURL(file)
    e.target.value = ''
  }

  const onImageLoad = useCallback((e: React.SyntheticEvent<HTMLImageElement>) => {
    const { width, height } = e.currentTarget
    const c = centerCrop(
      makeAspectCrop({ unit: '%', width: 80 }, aspect ?? 1, width, height),
      width, height,
    )
    setCrop(c)
  }, [aspect])

  /* ── Re-compute crop when aspect changes ── */
  useEffect(() => {
    if (!imgRef.current || !cropping) return
    const { width, height } = imgRef.current
    if (!width || !height) return
    const c = centerCrop(
      makeAspectCrop({ unit: '%', width: 80 }, aspect ?? 1, width, height),
      width, height,
    )
    setCrop(c)
  }, [aspect, cropping])

  const handleCropConfirm = async () => {
    if (!imgRef.current || !crop) return
    const blob = await getCroppedBlob(imgRef.current, crop)
    const preview = getCroppedPreview(imgRef.current, crop)
    onCropped(blob)
    setCroppedPreview(preview)
    setCropping(false)
    toast.success('Photo cropped!')
  }

  const handleRemove = () => {
    setImgSrc('')
    setCrop(undefined)
    setCroppedPreview('')
    setCropping(false)
    onCropped(null)
  }

  const displayUrl = croppedPreview || currentAvatarUrl

  return (
    <div>
      <label className="text-xs font-mono text-text-muted uppercase tracking-wider block mb-1.5">Photo</label>

      {/* ── No image selected yet ── */}
      {!imgSrc ? (
        <div className="flex items-center gap-3">
          {displayUrl && (
            <div className="w-12 h-12 rounded-full overflow-hidden flex-shrink-0 border"
              style={{ borderColor: 'var(--border)' }}>
              <img src={displayUrl} alt="" className="w-full h-full object-cover" />
            </div>
          )}
          <label className="clay-btn-outline px-3 py-2 text-xs cursor-pointer inline-flex items-center gap-1.5">
            <input ref={inputRef} type="file" accept="image/jpeg,image/png,image/webp" className="sr-only"
              onChange={onSelectFile} />
            <ImagePlus size={14} /> {displayUrl ? 'Change Photo' : 'Select Photo'}
          </label>
          <span className="text-xs" style={{ color: 'var(--text-muted)' }}>JPEG / PNG / WebP · Max 5 MB</span>
        </div>
      ) : !cropping ? (
        /* ── Cropped preview — not in crop mode ── */
        <div className="flex items-center gap-3">
          {croppedPreview && (
            <div className="w-14 h-14 rounded-full overflow-hidden flex-shrink-0 border"
              style={{ borderColor: 'var(--border)' }}>
              <img src={croppedPreview} alt="Cropped" className="w-full h-full object-cover" />
            </div>
          )}
          <button type="button" onClick={() => setCropping(true)}
            className="clay-btn-outline px-3 py-1.5 text-xs flex items-center gap-1">
            <Crop size={12} /> Re-crop
          </button>
          <button type="button" onClick={() => { setImgSrc(''); setCroppedPreview('') }}
            className="clay-btn-outline px-3 py-1.5 text-xs">Pick Different
          </button>
          <button type="button" onClick={handleRemove}
            className="text-xs px-3 py-1.5 rounded-clay transition-colors"
            style={{ color: 'var(--red)', background: 'rgba(230,57,70,0.08)' }}>
            Remove
          </button>
        </div>
      ) : (
        /* ── Active crop mode ── */
        <div className="space-y-3">
          {/* Aspect toggle */}
          <div className="flex items-center gap-2">
            <span className="text-xs" style={{ color: 'var(--text-muted)' }}>Aspect:</span>
            {[
              { label: '1:1', val: 1 as number | undefined },
              { label: 'Free', val: undefined as number | undefined },
            ].map(a => (
              <button type="button" key={a.label}
                onClick={() => setAspect(a.val)}
                className={`text-xs px-2 py-1 rounded-[8px] border transition-all ${
                  aspect === a.val ? 'bg-red/20 text-red-light border-red/30' : 'border-border text-text-muted'
                }`}>
                {a.label}
              </button>
            ))}
          </div>

          {/* Crop area */}
          <div className="rounded-[12px] overflow-hidden border" style={{ borderColor: 'var(--border)', maxWidth: 400 }}>
            <ReactCrop crop={crop} onChange={c => setCrop(c)} aspect={aspect} className="max-h-[300px]">
              <img ref={imgRef} src={imgSrc} alt="Crop preview" onLoad={onImageLoad}
                style={{ maxHeight: 300, width: '100%', objectFit: 'contain' }} />
            </ReactCrop>
          </div>

          <div className="flex gap-2">
            <button type="button" onClick={handleCropConfirm}
              className="clay-btn px-3 py-1.5 text-xs flex items-center gap-1">
              <Crop size={12} /> Confirm Crop
            </button>
            <button type="button" onClick={() => { setImgSrc(''); setCropping(false) }}
              className="clay-btn-outline px-3 py-1.5 text-xs">Pick Different
            </button>
            <button type="button" onClick={handleRemove}
              className="text-xs px-3 py-1.5 rounded-clay transition-colors"
              style={{ color: 'var(--red)', background: 'rgba(230,57,70,0.08)' }}>
              Remove
            </button>
          </div>
        </div>
      )}
    </div>
  )
}
