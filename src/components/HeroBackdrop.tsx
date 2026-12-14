// Drawn background for the homepage title while no photo is set (site.heroImage).
// Warm glows in the theme colors, a fine grain and soft rings, so the page looks finished
// without any picture. It follows the colors in globals.css automatically.
const grain =
  "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='160' height='160'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='.9' numOctaves='2' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23n)' opacity='.55'/%3E%3C/svg%3E\")"

export default function HeroBackdrop() {
  return (
    <div className="absolute inset-0 overflow-hidden bg-char" aria-hidden>
      <div className="absolute -left-1/4 -top-1/4 h-[80vmax] w-[80vmax] rounded-full bg-tomato/35 blur-[120px]" />
      <div className="absolute -bottom-1/3 -right-1/4 h-[70vmax] w-[70vmax] rounded-full bg-gold/30 blur-[120px]" />
      <div className="absolute left-1/2 top-1/2 h-[40vmax] w-[40vmax] -translate-x-1/2 -translate-y-1/2 rounded-full bg-gold/10 blur-[80px]" />
      {/* Soft rings */}
      <svg className="absolute left-1/2 top-1/2 h-[140vmax] w-[140vmax] -translate-x-1/2 -translate-y-1/2 text-white/[0.05]" viewBox="0 0 100 100">
        {[12, 20, 28, 36, 44].map((r) => (
          <circle key={r} cx="50" cy="50" r={r} fill="none" stroke="currentColor" strokeWidth="0.15" />
        ))}
      </svg>
      <div className="absolute inset-0 opacity-[0.18] mix-blend-overlay" style={{ backgroundImage: grain }} />
    </div>
  )
}
