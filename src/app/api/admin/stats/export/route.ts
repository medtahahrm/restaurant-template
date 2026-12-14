import { requireAdmin } from '@/lib/auth'
import { loadOrders, luxDay, resolveRange } from '@/lib/stats'
import { TIME_ZONE } from '@/data/site'

const STATUS: Record<string, string> = {
  pending: 'En attente',
  accepted: 'Acceptée',
  ready: 'Prête',
  completed: 'Récupérée',
  refused: 'Refusée',
  cancelled: 'Annulée',
}

// Quotes the cell and blocks spreadsheet formulas ("=...", "+...")
function cell(v: string | number) {
  let s = String(v)
  if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`
  return /[";\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s
}
const eur = (cents: number) => (cents / 100).toFixed(2).replace('.', ',')

export async function GET(req: Request) {
  if (!(await requireAdmin())) return new Response('unauthorized', { status: 401 })

  const u = new URL(req.url)
  const r = resolveRange(u.searchParams.get('range') ?? 'custom', u.searchParams.get('from'), u.searchParams.get('to'))

  try {
    const orders = await loadOrders(r.from, r.to)
    const head = ['N°', 'Date de retrait', 'Heure', 'Statut', 'Paiement', 'Articles', 'Total TTC (EUR)', 'TVA (EUR)', 'Total HT (EUR)']
    const rows = orders.map((o) => {
      const time = new Date(o.pickup_at).toLocaleTimeString('fr-FR', {
        timeZone: TIME_ZONE,
        hour: '2-digit',
        minute: '2-digit',
      })
      const lines = o.items
        .map((i) => `${i.qty}x ${i.name}${i.extras.length ? ` (+ ${i.extras.join(', ')})` : ''}`)
        .join(' | ')
      return [
        o.number,
        luxDay(o.pickup_at),
        time,
        STATUS[o.status] ?? o.status,
        o.payment === 'cash' ? 'Espèces' : o.payment === 'online' ? 'En ligne' : 'Carte',
        lines,
        eur(o.total_cents),
        eur(o.vat_cents),
        eur(o.total_cents - o.vat_cents),
      ]
    })

    const csv = '\uFEFF' + [head, ...rows].map((l) => l.map(cell).join(';')).join('\r\n')
    return new Response(csv, {
      headers: {
        'Content-Type': 'text/csv; charset=utf-8',
        'Content-Disposition': `attachment; filename="commandes-${r.from}_${r.to}.csv"`,
        'Cache-Control': 'no-store',
      },
    })
  } catch (e) {
    console.error('Export error:', e)
    return new Response('Erreur', { status: 500 })
  }
}