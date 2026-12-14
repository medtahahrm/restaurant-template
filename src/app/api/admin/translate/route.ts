import { NextResponse } from 'next/server'
import { z } from 'zod'
import { requireAdmin } from '@/lib/auth'
import { machineLangs, translateTexts, TranslateError } from '@/lib/translate'

// Translates the French texts of one dish / category / extra into every language DeepL offers.
// Used by the "Remplir automatiquement" button of the admin menu forms; nothing is saved here.
const schema = z.object({ texts: z.array(z.string().max(250)).min(1).max(2) })

export async function POST(req: Request) {
  if (!(await requireAdmin())) return NextResponse.json({ error: 'unauthorized' }, { status: 401 })
  const parsed = schema.safeParse(await req.json().catch(() => null))
  if (!parsed.success) return NextResponse.json({ error: 'Requête invalide.' }, { status: 400 })

  try {
    const langs = machineLangs()
    const results = await Promise.all(langs.map((l) => translateTexts(parsed.data.texts, l)))
    return NextResponse.json({ translations: Object.fromEntries(langs.map((l, i) => [l, results[i]])) })
  } catch (e) {
    if (e instanceof TranslateError) return NextResponse.json({ error: e.message }, { status: 503 })
    console.error('Translate error:', e)
    return NextResponse.json({ error: 'Traduction impossible pour le moment.' }, { status: 500 })
  }
}
