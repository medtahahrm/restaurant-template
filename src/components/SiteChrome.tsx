'use client'
import { usePathname } from 'next/navigation'
import Header from '@/components/Header'
import SiteBanner from '@/components/SiteBanner'
import MobileBar from '@/components/MobileBar'
import FloatingCall from '@/components/FloatingCall'
import CookieBanner from '@/components/CookieBanner'
import InstallReminder from '@/components/InstallReminder'

export default function SiteChrome({ children, footer }: { children: React.ReactNode; footer: React.ReactNode }) {
  const pathname = usePathname() ?? ''
  if (pathname.startsWith('/admin')) return <>{children}</>

  return (
    <div className="pb-20 md:pb-0">
      <Header />
      <SiteBanner />
      {children}
      {footer}
      <MobileBar />
      <FloatingCall />
      <CookieBanner />
      <InstallReminder />
    </div>
  )
}