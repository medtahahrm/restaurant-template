export default function LegalPage({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    // The legal texts exist in French only: keep them left-to-right whatever the site language
    <main lang="fr" dir="ltr" className="mx-auto min-h-screen max-w-3xl px-5 pb-16 pt-28">
      <h1 className="font-display text-4xl font-bold">{title}</h1>
      <div className="mt-8 space-y-4 leading-relaxed text-char/80 [&_h2]:mt-10 [&_h2]:font-display [&_h2]:text-2xl [&_h2]:font-bold [&_h2]:text-char [&_ul]:list-disc [&_ul]:space-y-1 [&_ul]:pl-6">
        {children}
      </div>
    </main>
  )
}