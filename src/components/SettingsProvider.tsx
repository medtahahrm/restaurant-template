'use client'
import { createContext, useContext } from 'react'
import { DEFAULT_SETTINGS, type Settings } from '@/lib/settings-shared'

const Ctx = createContext<Settings>(DEFAULT_SETTINGS)

export function SettingsProvider({ settings, children }: { settings: Settings; children: React.ReactNode }) {
  return <Ctx.Provider value={settings}>{children}</Ctx.Provider>
}

export const useSettings = () => useContext(Ctx)