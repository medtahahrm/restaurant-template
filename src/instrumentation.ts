// Any unexpected server error (page or API) emails the owner on the live site,
// at most once per page every 30 min. Nothing happens while developing.
export async function onRequestError(
  err: unknown,
  request: { path: string; method: string },
  context: { routePath: string }
) {
  if (process.env.NODE_ENV !== 'production' || process.env.NEXT_RUNTIME !== 'nodejs') return
  const message = err instanceof Error ? err.message : String(err)
  const { alertOwner } = await import('./lib/alert')
  await alertOwner(`server:${context.routePath}`, `Erreur sur la page ${request.path.split('?')[0]}`, `${request.method} ${context.routePath} — ${message}`)
}
