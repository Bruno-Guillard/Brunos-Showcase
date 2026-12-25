# Bruno’s Showcase

Vitrine publique en lecture seule reliée à Folio.

## Sélection (1.6)
- uniquement les objets du dossier `En vente`;
- au maximum les cinq ventes les plus récentes du dossier `Vendus`;
- titre public de l’annonce, prix demandé et description;
- uniquement les photos de vente (`photo_kind = 'sale'`) des montres sélectionnées.

Les exclusions individuelles déjà configurées restent actives. Aucun prix d'achat, prix de vente réel, frais, bénéfice, trésorerie, nom interne ou carnet d'atelier n'est exposé par les RPC de la vitrine. Les autorisations sont contrôlées dans Supabase, y compris pour le téléchargement des photos.

Les anciennes ventes sont ordonnées suivant l’ordre historique dans Folio, faute d'une véritable date de vente enregistrée. Les nouvelles entrées dans le dossier Vendus sont horodatées par le serveur, indépendamment des modifications ultérieures des fiches. Le client conserve cet ordre.

## Mise à jour
Le site interroge Supabase au lancement, au retour sur la page et toutes les 20 secondes. La migration Supabase `strict_showcase_listed_last_five_sale_photos` est appliquée au projet lié. Ne pas réexécuter les scripts SQL historiques des premières versions sur ce projet, car ils définissaient une sélection plus large.

Les fichiers statiques sont déployés depuis GitHub Pages (main, racine). Le cache PWA est versionné.

La page contient `noindex,nofollow`, ce qui ne constitue pas un contrôle d’accès : toute personne possédant l’URL peut ouvrir la vitrine.
