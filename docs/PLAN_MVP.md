# Mira — Plateforme multi-tenant de visualisation mode

Document de cadrage du sprint MVP. Side project, hors périmètre Sprintalys.

## 1. Concept

Plateforme SaaS où chaque styliste crée son espace (tenant), y publie son catalogue de
modèles, et où ses clients viennent uploader leur photo pour se visualiser habillés.

## 2. Ce que le sprint doit valider

**Le parcours**, pas la qualité des rendus ni le modèle économique. La question à laquelle
on répond vendredi : un styliste réel arrive-t-il à monter son espace seul, et envoie-t-il
le lien à un client sans être gêné par ce qu'il montre ?

**Réserve assumée** : la distinction parcours / qualité n'existe que de notre côté. Un
testeur qui voit trois rendus ratés conclura que le produit ne marche pas, quelle que soit
la mention « aperçu indicatif ». La qualité des images du catalogue est donc traitée comme
un sujet du sprint (§8), même si ce n'est pas le critère de validation.

**Volume attendu** : un styliste certain, une dizaine de testeurs au maximum, pas
simultanés.

## 3. Acteurs

1. **Styliste (tenant owner)** — s'inscrit, crée son espace, gère son catalogue.
2. **Client final** — accède à l'espace public, upload sa photo, choisit un modèle, voit
   le résultat. Pas de compte en V1.

L'admin plateforme est **hors scope MVP** : ni écran, ni table, ni quota appliqué. Il
n'existera que le jour où il y a des tenants à superviser.

## 4. Architecture

- **Isolation multi-tenant** : logique, colonne `tenant_id` sur chaque table concernée.
- **Pas de RLS Supabase en V1.** Le front ne parle jamais à Supabase directement : tout
  passe par des routes serveur Next.js avec la service key, qui filtrent sur le tenant
  résolu depuis Clerk. Décision de sprint : Clerk + JWT template + policies, c'est une
  demi-journée du J1, pour un bénéfice nul tant qu'il n'y a pas de données à protéger
  d'un tiers. Les policies s'ajoutent avant le deuxième styliste payant, pas après.
- **Routing** : slug à la racine (`mira.app/nom-du-styliste`), pas de sous-domaine
  dynamique — évite la config DNS wildcard et le SSL.
- **Authentification** : Clerk, stylistes uniquement.
- **Base de données / Storage** : Supabase.
- **Génération d'image** : moteur gratuit (Space Hugging Face type CatVTON), appelé de
  façon **asynchrone** — voir §5.

### Génération asynchrone (décision structurante)

Une génération prend 20 à 90 s, davantage en file d'attente. Un appel HTTP synchrone
`client → route Next.js → moteur → réponse` dépasse la durée maximale des fonctions
serverless Vercel et coupe de façon aléatoire, sans que l'utilisateur sache si sa
génération est perdue ou en cours.

Le flux retenu :

1. La route crée une ligne `generations` en statut `en_attente` et rend immédiatement son
   identifiant.
2. Le job est soumis au moteur ; l'identifiant d'événement rendu par le moteur est stocké.
3. La page interroge une route de statut toutes les 2 s (ou écoute Supabase Realtime)
   jusqu'à `termine` ou `echoue`.

**Point à vérifier au J0** : si l'identifiant d'événement Gradio reste interrogeable
plusieurs fois, aucun processus long n'est nécessaire — la route soumet, le polling
client relève le résultat. Sinon il faut un processus qui tient la connexion ouverte, ce
que Vercel ne permet pas, et il faudra un worker hébergé ailleurs. **Cette réponse décide
de la forme de tout le J3.**

### Optimiser un moteur gratuit

Le paysage open source du try-on (CatVTON, IDM-VTON, OOTDiffusion) est intégralement en
CC BY-NC-SA : gratuit et non-commercial vont de pair, ce qui convient à un test et laisse
le sujet licence entier au moment de monétiser.

Un GPU gratuit ne traite qu'un job à la fois. Trois leviers, par ordre de rendement :

1. **File en série, avec position affichée.** Dix appels concurrents dégradent tout le
   monde et certains échouent. Un seul job envoyé à la fois, et un « 3ᵉ sur 5, environ
   2 min » à l'écran : la lenteur subie devient une attente comprise. C'est ce qui sauve
   le parcours.
2. **Deux moteurs configurés, bascule par variable d'environnement.** Un Space qui dort,
   redémarre ou sature un vendredi après-midi est le scénario le plus probable de la
   semaine. Un second Space déjà testé coûte une heure au J1.
3. **Pré-générer les combinaisons prévisibles** (images libres de droit × catalogue de
   démo) pour une première impression immédiate. Ne couvre pas le testeur qui envoie sa
   propre photo, et ne doit jamais être présenté comme une génération en direct.

## 5. Stack technique

| Couche | Techno |
|---|---|
| Frontend | Next.js |
| Auth | Clerk |
| DB / Storage | Supabase |
| Génération image | Space Hugging Face (CatVTON ou équivalent), appel asynchrone |
| Hébergement | Vercel |

## 6. Modèle de données

```
tenants       (id, clerk_user_id, nom_marque, slug, logo_url, description, created_at)
designs       (id, tenant_id, nom, description, photo_url, ordre, created_at)
generations   (id, tenant_id, design_id, statut, photo_client_url, resultat_url,
               moteur, event_id, erreur, created_at, finished_at)
consentements (id, generation_id, version_cgu, accepte_le, origine)
```

Décisions et pièges :

- **`designs.photo_url` est unique.** Les modèles de try-on prennent une seule image de
  vêtement en entrée. Une photo de dos doublerait le coût et la latence sans rien apporter
  au rendu ; si elle sert un jour, ce sera comme illustration catalogue, pas comme entrée
  du moteur.
- **`generations.statut`** : `en_attente`, `en_cours`, `termine`, `echoue`. Indispensable
  avec l'asynchrone : sans lui, une génération perdue est indiscernable d'une génération
  lente.
- **`generations.erreur`** : message exploitable, pas un booléen. C'est ce qui permettra
  de comprendre les échecs de vendredi.
- **`tenants.slug` unique**, plus une **liste de slugs réservés** (`admin`, `api`,
  `sign-in`, `sign-up`, `dashboard`, `_next`, `favicon.ico`…). Le routing est à la racine :
  sans cette liste, un styliste qui choisit « api » casse l'application.
- **`consentements`** : le consentement se prouve, il ne se suppose pas. Une case cochée
  qui n'écrit rien n'existe pas. La version des CGU est stockée, sinon on ne sait pas à
  quoi la personne a consenti.

## 7. Vie privée

Un testeur envoie une photo de son visage à un service tiers. Le minimum non négociable,
même en démo :

- Consentement explicite **enregistré** avec son horodatage et la version des CGU.
- Le sous-traitant (le Space Hugging Face) est nommé dans les CGU.
- **`photo_client_url` est purgée après génération**, et la colonne mise à `null`. Le
  résultat peut être conservé le temps du sprint ; la photo source, non. Le doc initial
  promettait la suppression tout en stockant la photo : les deux ne tenaient pas ensemble.

## 8. Plan de développement

### Jour 0 (dimanche ou lundi matin) — Vérifications qui décident de l'architecture

La meilleure demi-journée du sprint. Trois réponses à obtenir avant d'écrire du code :

- **Le hardware ZeroGPU est-il accessible sur un Space dupliqué avec un compte gratuit**,
  ou faut-il un compte PRO ? Si c'est PRO, arbitrer entre l'abonnement et l'appel au Space
  public d'origine (file partagée, plus fragile).
- **La soumission sans connexion ouverte** : l'identifiant d'événement Gradio est-il
  interrogeable plusieurs fois ? Voir §4.
- **Un aller-retour complet à la main**, chronométré, sur 2-3 images libres de droit :
  latence réelle hors file.

Consigner les réponses dans `docs/PROCEDURES.md` au fur et à mesure — commandes exactes,
identifiants non secrets, pièges rencontrés.

### Jour 1 (lundi) — Fondations

- Dépôt Next.js + déploiement Vercel (page en ligne dès le J1).
- Supabase : tables `tenants`, `designs`, `generations`, `consentements`.
- Clerk : auth et inscription styliste. Pas de RLS.
- Duplication du Space, **et du second Space de secours**, tous deux testés à la main.

### Jour 2 (mardi) — Espace styliste

- Création d'espace (nom de marque, slug avec vérification d'unicité et de réservation,
  logo, description).
- Upload et gestion du catalogue (une photo, nom, description par modèle).
- Dashboard basique : liste des modèles.

### Jour 3 (mercredi) — Page publique et génération

- Page publique `/[slug]` listant les modèles.
- Chaîne asynchrone complète : soumission, file en série, polling, affichage.
- Position dans la file affichée à l'utilisateur.
- **Réception des photos du catalogue du styliste, et test manuel dessus le jour même.**

### Jour 4 (jeudi) — Robustesse

- Erreurs : échec du moteur, timeout, format de photo invalide, Space endormi.
- Bascule vers le moteur de secours.
- Responsive de la page publique — un client final ouvre le lien sur son téléphone.
- CGU minimales et enregistrement du consentement ; purge de la photo source.
- Bout en bout avec de vraies photos.

### Jour 5 (vendredi) — Test avec le styliste

Protocole défini à l'avance, sinon on ressort avec « il a bien aimé », ce qui ne vaut
rien. **Le faire parler avant de lui montrer ce qui était prévu.**

Les trois questions auxquelles la séance doit répondre :

1. Arrive-t-il à créer son espace et charger un modèle **sans aide** ?
2. Envoie-t-il le lien à un client sans être gêné par ce qu'il montre ?
3. Qu'attend-il en premier après avoir vu un résultat ?

Puis correctifs rapides et bilan.

## 9. Risques

- **Photos du catalogue** — risque n°1, et il ne dépend pas du code. Les modèles de
  try-on veulent un vêtement à plat ou porté de face, cadré, sur fond propre. Un catalogue
  fait de photos de défilé ou de tissu en vrac donne des rendus qui s'effondrent. Parade :
  obtenir ses photos au plus tard mercredi et en tester deux ou trois à la main le jour de
  leur réception. Si elles ne passent pas, lui demander de reshooter deux pièces pendant
  qu'il reste du temps.
- **Licence CC BY-NC-SA** — sans effet sur le sprint, bloquante dès la première facture.
  À retrancher avant tout lancement payant, pas avant vendredi.
- **Disponibilité du moteur gratuit** — Space endormi, redémarrage, saturation. Parade :
  moteur de secours configuré au J1.
- **Latence** — parade : file en série et position affichée, pas une simple roue qui
  tourne.
- **Vie privée** — voir §7.
- **Qualité variable des rendus** (artefacts sur logos et motifs fins) — cadrer la
  communication : « aperçu indicatif », jamais un rendu garanti.

## 10. Hors scope V1

Mensurations, compte client final, modèle 3D, paiement et abonnement, back-office admin,
RLS Supabase, sous-domaines par tenant.

## 11. Pistes post-sprint (non engageantes)

- V2 : mensurations, compte client final.
- Modèle économique : abonnement mensuel par styliste selon volume, ou pay-per-use — à
  trancher après retours réels.
- Moteur commercial (fal, Replicate, ou équivalent) dès qu'il y a une facture à émettre :
  règle la licence et la latence d'un coup, pour quelques centimes par image.
