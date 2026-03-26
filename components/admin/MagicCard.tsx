'use client'

import { useRef, useCallback, useEffect, useState } from 'react'

/**
 * MagicCard — wraps any bento tile with mouse-tracking glow + tilt.
 *
 * Effects (desktop only):
 *  • Border glow that follows the cursor
 *  • Inner radial spotlight
 *  • Subtle perspective tilt
 *
 * No external dependencies (GSAP-free).
 */

interface MagicCardProps {
  children: React.ReactNode
  className?: string
  style?: React.CSSProperties
  glowColor?: string          // e.g. '230, 57, 70'
  spotlightRadius?: number    // px, default 300
  enableTilt?: boolean
}

export default function MagicCard({
  children,
  className = '',
  style,
  glowColor = '230, 57, 70',
  spotlightRadius = 300,
  enableTilt = true,
}: MagicCardProps) {
  const cardRef = useRef<HTMLDivElement>(null)
  const [isMobile, setIsMobile] = useState(false)

  useEffect(() => {
    const check = () => setIsMobile(window.innerWidth <= 768)
    check()
    window.addEventListener('resize', check)
    return () => window.removeEventListener('resize', check)
  }, [])

  const handleMouseMove = useCallback(
    (e: React.MouseEvent<HTMLDivElement>) => {
      const el = cardRef.current
      if (!el || isMobile) return

      const rect = el.getBoundingClientRect()
      const x = e.clientX - rect.left
      const y = e.clientY - rect.top
      const relX = (x / rect.width) * 100
      const relY = (y / rect.height) * 100

      // Set CSS custom props for the glow pseudo-element
      el.style.setProperty('--glow-x', `${relX}%`)
      el.style.setProperty('--glow-y', `${relY}%`)
      el.style.setProperty('--glow-opacity', '1')

      // Tilt
      if (enableTilt) {
        const centerX = rect.width / 2
        const centerY = rect.height / 2
        const rotateX = ((y - centerY) / centerY) * -4   // subtle
        const rotateY = ((x - centerX) / centerX) * 4
        el.style.transform = `perspective(800px) rotateX(${rotateX}deg) rotateY(${rotateY}deg) scale(1.01)`
      }
    },
    [isMobile, enableTilt],
  )

  const handleMouseLeave = useCallback(() => {
    const el = cardRef.current
    if (!el) return
    el.style.setProperty('--glow-opacity', '0')
    el.style.transform = ''
  }, [])

  return (
    <div
      ref={cardRef}
      className={`magic-card ${className}`}
      style={
        {
          ...style,
          '--mc-glow-color': glowColor,
          '--mc-radius': `${spotlightRadius}px`,
        } as React.CSSProperties
      }
      onMouseMove={handleMouseMove}
      onMouseLeave={handleMouseLeave}
    >
      {children}
    </div>
  )
}
