'use client'

import { createContext, useContext, useState, useEffect, ReactNode } from 'react'
import type { Lang } from '@/lib/i18n'

interface AppContextType {
  lang: Lang
  toggleLang: () => void
  isDark: boolean
}

const AppContext = createContext<AppContextType>({
  lang: 'en',
  toggleLang: () => {},
  isDark: true,
})

export function AppProvider({ children }: { children: ReactNode }) {
  const [lang, setLang] = useState<Lang>('en')

  const toggleLang = () => {
    setLang(prev => prev === 'en' ? 'bn' : 'en')
  }

  const isDark = lang === 'en'

  // Apply theme class to html element
  useEffect(() => {
    const html = document.documentElement
    if (isDark) {
      html.classList.remove('light-mode')
      html.classList.add('dark-mode')
    } else {
      html.classList.remove('dark-mode')
      html.classList.add('light-mode')
    }
  }, [isDark])

  return (
    <AppContext.Provider value={{ lang, toggleLang, isDark }}>
      {children}
    </AppContext.Provider>
  )
}

export function useApp() {
  return useContext(AppContext)
}
