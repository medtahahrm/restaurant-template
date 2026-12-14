import AdminLogin from '@/components/admin/AdminLogin'
import AdminSecurity from '@/components/admin/AdminSecurity'
import AdminSetupNeeded from '@/components/admin/AdminSetupNeeded'
import AdminShell from '@/components/admin/AdminShell'
import { demoMode } from '@/lib/supabase'
import { getAdmin, isMfaEnabled, needs2fa } from '@/lib/auth'
import { site } from '@/data/site'

export const metadata = {
  title: `Espace restaurant | ${site.name}`,
  robots: { index: false, follow: false },
}

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  if (demoMode()) return <AdminSetupNeeded />
  const admin = await getAdmin()
  if (!admin) return <AdminLogin />

  const mfa = await isMfaEnabled(admin.id)
  // 2FA mandatory but not done yet: the only reachable page is the security setup
  const locked = needs2fa() && admin.aal !== 'aal2'

  return (
    <AdminShell email={admin.email} mfa={mfa} locked={locked}>
      {locked ? <AdminSecurity locked /> : children}
    </AdminShell>
  )
}