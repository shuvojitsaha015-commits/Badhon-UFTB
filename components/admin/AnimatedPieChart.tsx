'use client'

import { useEffect, useState } from 'react'
import { cn } from '@/lib/utils'

interface ChartData {
  label: string
  value: number
  color: string
}

interface AnimatedPieChartProps {
  data: ChartData[]
  size?: number
  strokeWidth?: number // unused in blob layout, kept for compatibility
  className?: string
}

export default function AnimatedPieChart({
  data,
  size = 200,
  className
}: AnimatedPieChartProps) {
  const [mounted, setMounted] = useState(false)
  useEffect(() => setMounted(true), [])

  const total = data.reduce((sum, d) => sum + d.value, 0)
  
  // Calculate true percentages (not scaled against max, but absolute percentage of total)
  // For the individual blood group fills, scaling against the MAX value looks much better visually, 
  // otherwise 8 groups mean even the biggest is only like 30% full.
  const maxVal = Math.max(...data.map(d => d.value), 1)

  return (
    <div className={cn("flex flex-col sm:flex-row items-center justify-evenly w-full gap-8 lg:gap-12", className)}>
      
      {/* LEFT: Central Hero Blob Stats */}
      <div 
        className="relative flex items-center justify-center flex-shrink-0 group"
        style={{ width: size, height: size }}
      >
        {/* Blob Layers (Spinning & Layered with Hollow Centers) */}
        <div className="absolute inset-0 z-0 pointer-events-none opacity-90 group-hover:opacity-100 transition-opacity duration-700">
          {/* Base Magenta Blob (from image) - High Transparency */}
          <div 
            className="absolute -inset-4 opacity-30 blur-[1px] animate-pulse-glow"
            style={{ 
              background: 'linear-gradient(135deg, rgba(235,20,110,0.5), rgba(120,10,100,0.3))',
              borderRadius: '60% 40% 30% 70% / 60% 30% 70% 40%',
              animation: 'req-wave-spin 15s infinite linear',
              WebkitMaskImage: 'radial-gradient(circle at center, transparent 40%, black 41%)',
              maskImage: 'radial-gradient(circle at center, transparent 40%, black 41%)'
            }} 
          />
          {/* Accent Deep Purple/Indigo Blob - High Transparency */}
          <div 
            className="absolute -inset-2 opacity-40"
            style={{ 
              background: 'linear-gradient(135deg, rgba(90,20,200,0.4), rgba(50,0,100,0.6))',
              borderRadius: '40% 60% 70% 30% / 50% 60% 30% 60%',
              animation: 'req-wave-spin 20s infinite linear reverse',
              WebkitMaskImage: 'radial-gradient(circle at center, transparent 44%, black 45%)',
              maskImage: 'radial-gradient(circle at center, transparent 44%, black 45%)'
            }} 
          />
          {/* Third Vibrant Red/Pink Blob - Highly Transparent Solid Fill */}
          <div 
            className="absolute inset-0 opacity-20 mix-blend-screen"
            style={{ 
              background: 'linear-gradient(135deg, rgba(255, 20, 90, 0.4), rgba(150, 0, 80, 0.2))',
              borderRadius: '50% 50% 30% 70% / 50% 40% 60% 50%',
              animation: 'req-wave-spin 12s infinite linear'
            }} 
          />
        </div>

        {/* Central Stats Container (No background fill and NO boundary border) */}
        <div className="relative z-10 w-[84%] h-[84%] rounded-full bg-transparent border-none flex flex-col items-center justify-center">
           <span className="text-5xl font-display text-text-primary mt-1 mb-0.5" style={{ textShadow: '0 2px 10px rgba(235,20,110,0.6)' }}>
             {total}
           </span>
           <span className="text-[10px] text-text-muted font-bold tracking-widest uppercase leading-tight text-center">
             TOTAL<br/>DONORS
           </span>
        </div>
      </div>

      {/* RIGHT: Individual Liquid Fill Circles */}
      <div className="grid grid-cols-4 sm:grid-cols-2 md:grid-cols-4 gap-x-5 gap-y-6 w-full max-w-[320px]">
        {data.map((bg, i) => {
          // Fill level based on highest value segment so visual differences are clear.
          // e.g. If highest is 100, and this is 50, it fills 50% of the circle.
          // We cap the fill between 10% (so it's not invisible) and 95% (so it doesn't overflow the circle completely)
          const fillRatio = maxVal === 0 ? 0 : bg.value / maxVal;
          const pct = Math.min(Math.max((fillRatio * 100), !!bg.value ? 10 : 0), 92);
          
          return (
            <div key={bg.label} className="flex flex-col items-center gap-2 group">
              {/* The Liquid Container */}
              <div className="relative w-12 h-12 rounded-full overflow-hidden border-2 border-border shadow-sm bg-surface/50 group-hover:border-red-light/50 transition-colors">
                
                {/* The fluid wave */}
                <div 
                  className="absolute left-1/2 -ml-[100px] w-[200px] h-[200px] opacity-70 transition-all duration-1000 ease-in-out"
                  style={{ 
                    top: mounted ? `${100 - pct}%` : '100%', 
                    background: `linear-gradient(180deg, ${bg.color}, transparent 80%)`,
                    borderRadius: '40%',
                    animation: `req-wave-spin ${7 + (i % 3)*3}s infinite linear ${i % 2 === 0 ? 'reverse' : ''}`
                  }} 
                />
                <div 
                  className="absolute left-1/2 -ml-[100px] w-[200px] h-[200px] opacity-40 transition-all duration-1000 ease-in-out delay-100"
                  style={{ 
                    top: mounted ? `${100 - pct + 5}%` : '100%', 
                    background: bg.color,
                    borderRadius: '43%',
                    animation: `req-wave-spin ${9 + (i % 3)*2}s infinite linear`
                  }} 
                />

                {/* Optional overlay value inside the bubble if we want:
                <div className="absolute inset-0 flex items-center justify-center z-10 mix-blend-difference text-white">
                  <span className="text-[10px] font-bold">{bg.value}</span>
                </div>
                */}
              </div>

              {/* Data Labels */}
              <div className="text-center w-full">
                <span className="block font-display text-lg leading-none" style={{ color: bg.color }}>{bg.label}</span>
                <span className="block text-xs font-mono font-medium text-text-primary mt-1">{bg.value}</span>
              </div>
            </div>
          )
        })}
      </div>
      
    </div>
  )
}
