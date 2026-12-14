import LegalPage from '@/components/LegalPage'
import { site } from '@/data/site'

export const metadata = { title: `Politique de confidentialité | ${site.name}`, alternates: { canonical: '/confidentialite', languages: {} } }

export default function Page() {
  const l = site.legal
  return (
    <LegalPage title="Politique de confidentialité">
      <h2>Qui est responsable de vos données ?</h2>
      <p>{l.company} ({site.name}), {site.address}. Téléphone : {site.phone}. Email : {l.email}.</p>

      <h2>Quelles données collectons-nous ?</h2>
      <p>Lorsque vous commandez ou réservez une table : votre nom, votre numéro de téléphone, votre adresse email, le contenu de votre commande (plats, heure de retrait, mode de paiement) ou de votre réservation (date, heure, nombre de personnes), et votre commentaire éventuel.</p>

      <h2>Pourquoi ?</h2>
      <ul>
        <li>Préparer votre commande, vous appeler pour la confirmer ou confirmer votre réservation (exécution du contrat).</li>
        <li>Vous envoyer les emails liés à votre commande ou à votre réservation : confirmation, refus, commande prête (exécution du contrat).</li>
        <li>Vous permettre de suivre votre commande ou votre réservation grâce à un lien personnel envoyé par email.</li>
        <li>Avec votre accord uniquement, vous envoyer un seul email après votre commande pour donner votre avis.</li>
        <li>Respecter nos obligations comptables et légales.</li>
        <li>Protéger le site contre les abus : une empreinte technique non réversible de votre adresse IP est conservée quelques heures pour limiter les envois en masse.</li>
      </ul>
      <p>Nous n’utilisons pas vos données à des fins publicitaires et ne les vendons pas.</p>

      <h2>Combien de temps les conservons-nous ?</h2>
      <p>Au bout de 12 mois, votre nom, votre téléphone, votre email et vos commentaires sont effacés automatiquement : il ne reste que le contenu et le montant de la commande, sans aucun lien avec vous, pour nos statistiques. Les documents comptables sont conservés pendant la durée imposée par la loi.</p>

      <h2>Qui y a accès ?</h2>
      <p>Le personnel du restaurant, et nos prestataires techniques : Supabase (base de données), Vercel (hébergement du site) et Resend (envoi des emails). Certains peuvent traiter des données hors de l’Union européenne, avec les garanties prévues par la loi.</p>

      <h2>Vos droits</h2>
      <p>Vous pouvez demander l’accès, la rectification ou l’effacement de vos données, ainsi que la limitation du traitement, l’opposition et la portabilité. Écrivez-nous à {l.email} ou appelez le {site.phone}. Vous pouvez aussi déposer une plainte auprès de l’autorité de protection des données : {l.authority}.</p>
    </LegalPage>
  )
}