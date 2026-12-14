import LegalPage from '@/components/LegalPage'
import { site } from '@/data/site'

export const metadata = { title: `Conditions d’utilisation | ${site.name}`, alternates: { canonical: '/conditions', languages: {} } }

export default function Page() {
  const l = site.legal
  return (
    <LegalPage title="Conditions d’utilisation et de vente">
      <h2>Éditeur</h2>
      <p>{l.company}, {l.form}, {site.address}. RCS : {l.rcs}. N° TVA : {l.vat}. Contact : {l.email}, {site.phone}.</p>

      <h2>Commandes à emporter</h2>
      <ul>
        <li>Les commandes se font uniquement à emporter, au restaurant.</li>
        <li>Une commande envoyée depuis le site n’est pas encore acceptée. Elle est confirmée par le restaurant par téléphone, puis par email.</li>
        <li>Le restaurant peut refuser une commande (par exemple en cas de rupture de stock ou de forte affluence). Vous en êtes informé.</li>
        <li>Pour modifier ou annuler une commande, appelez-nous au {site.phone}.</li>
      </ul>

      <h2>Prix et paiement</h2>
      <p>Les prix sont en euros, toutes taxes comprises (TVA incluse). Le paiement se fait sur place, en espèces ou par carte au comptoir.</p>

      <h2>Allergènes</h2>
      <p>Merci de signaler toute allergie ou intolérance dans le commentaire de votre commande et au moment du retrait. Nos plats peuvent contenir des traces d’allergènes.</p>

      <h2>Droit de rétractation</h2>
      <p>Les repas préparés à la demande sont des denrées périssables : le droit de rétractation ne s’applique pas.</p>

      <h2>Données personnelles et droit applicable</h2>
      <p>Voir notre politique de confidentialité. Le droit applicable : {l.law}.</p>
    </LegalPage>
  )
}