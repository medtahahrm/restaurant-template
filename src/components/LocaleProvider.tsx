'use client'
import { createContext, useContext } from 'react'
import { dict, type Dict, type Locale } from '@/lib/i18n'

const Ctx = createContext<Locale>('fr')

export function LocaleProvider({ locale, children }: { locale: Locale; children: React.ReactNode }) {
  return <Ctx.Provider value={locale}>{children}</Ctx.Provider>
}

export const useLocale = () => useContext(Ctx)
export const useT = (): Dict => dict[useContext(Ctx)]