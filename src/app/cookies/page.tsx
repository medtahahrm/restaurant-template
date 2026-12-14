import LegalPage from '@/components/LegalPage'
import { site } from '@/data/site'

export const metadata = { title: `Politique des cookies | ${site.name}`, alternates: { canonical: '/cookies', languages: {} } }

export default function Page() {
  return (
    <LegalPage title="Politique des cookies">
      <h2>Ce que nous utilisons</h2>
      <p>Ce site utilise uniquement du stockage strictement nécessaire à son fonctionnement :</p>
      <ul>
        <li>Votre panier, enregistré dans votre navigateur pour ne pas le perdre si vous rechargez la page.</li>
        <li>Votre choix concernant la bannière des cookies.</li>
        <li>Votre choix de langue (français, anglais ou allemand), enregistré pendant un an.</li>
        <li>Pour le personnel uniquement : un cookie de connexion à l’espace restaurant.</li>
        <li>Si la vérification anti-robot est activée : un service de Cloudflare (Turnstile) vérifie que vous n’êtes pas un robot au moment d’envoyer un formulaire.</li>
      </ul>

      <h2>Ce que nous n’utilisons pas</h2>
      <p>Aucun cookie publicitaire, aucun suivi entre sites. Si nous ajoutons un jour des statistiques de fréquentation, nous vous demanderons votre accord avant.</p>

      <h2>Contact</h2>
      <p>Une question ? {site.legal.email} ou {site.phone}.</p>
    </LegalPage>
  )
}