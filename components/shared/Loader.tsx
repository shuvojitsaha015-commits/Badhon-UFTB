'use client'

/**
 * Blood-drop themed loader for BADHON UFTB.
 * Pure CSS animation — no external dependencies.
 *
 *   <Loader />             → default size
 *   <Loader size="sm" />   → smaller (inline / button)
 *   <Loader size="lg" />   → full-page centered
 */
export default function Loader({ size = 'md' }: { size?: 'sm' | 'md' | 'lg' }) {
  const dim = size === 'sm' ? 20 : size === 'lg' ? 48 : 32

  return (
    <div className={`badhon-loader ${size === 'lg' ? 'badhon-loader-page' : ''}`}>
      <svg width={dim} height={dim} viewBox="0 0 40 48" fill="none" className="badhon-loader-drop">
        <path
          d="M20 4C20 4 6 20 6 30C6 37.732 12.268 44 20 44C27.732 44 34 37.732 34 30C34 20 20 4 20 4Z"
          fill="var(--red)"
          opacity="0.85"
        />
        <ellipse cx="15" cy="28" rx="3" ry="4" fill="rgba(255,255,255,0.18)" />
      </svg>
      {size !== 'sm' && (
        <div className="badhon-loader-ripple" style={{ width: dim * 1.6, height: dim * 1.6 }} />
      )}
    </div>
  )
}
