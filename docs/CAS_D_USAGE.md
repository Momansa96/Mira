# Mira — Cas d'usage par persona

Dérivé de `PLAN_MVP.md` et limité à son périmètre. Aucun cas d'usage ici n'ajoute de
fonctionnalité au sprint : ce document décrit ce que le plan engage, sous la forme des
parcours à implémenter et à tester. Ce qui n'y figure pas est en §6 (hors périmètre) ou
§7 (non tranché).

Chaque cas précise **ce qui est réellement écrit en base**. C'est le seul moyen de
vérifier qu'un écran ne se contente pas d'afficher un succès : un parcours qui n'écrit
rien n'est pas livré.

---

## 1. Les deux personas

### Styliste — propriétaire du tenant

| | |
|---|---|
| Compte | Oui, Clerk. Seul acteur authentifié de la V1. |
| Objectif | Monter son espace **seul**, y publier son catalogue, envoyer le lien à ses clients sans être gêné par ce qu'il montre. |
| Contexte | Poste de travail probable, session longue, une seule fois au démarrage puis retours ponctuels. |
| Ce qui le fait abandonner | Une étape où il ne comprend pas quoi faire (le slug), un upload qui échoue sans dire pourquoi, un rendu raté sur ses propres pièces. |
| Volume MVP | Un seul, réel. |

Il est aussi le premier juge de la qualité : il connaît ses vêtements mieux que quiconque
et verra immédiatement ce qui s'effondre sur un motif ou un logo.

### Client final — visiteur de l'espace public

| | |
|---|---|
| Compte | Aucun. Ni inscription, ni email, ni retour sur session. |
| Objectif | Voir à quoi ressemble un modèle sur lui, en quelques secondes, sans engagement. |
| Contexte | Arrive par un lien reçu du styliste, **sur téléphone**. Ne reviendra pas si l'attente n'est pas comprise. |
| Ce qui le fait abandonner | Une roue qui tourne sans fin, une demande de compte, le sentiment que sa photo part n'importe où. |
| Volume MVP | Une dizaine de testeurs, non simultanés. |

Il envoie une photo de son visage à un service tiers. C'est ce qui rend le §7 du plan non
négociable, pas une politesse juridique.

---

## 2. Vue d'ensemble

| Code | Acteur | Cas | Jour du plan |
|---|---|---|---|
| CU-S-01 | Styliste | S'inscrire et créer son espace | J1-J2 |
| CU-S-02 | Styliste | Ajouter un modèle au catalogue | J2 |
| CU-S-03 | Styliste | Gérer son catalogue | J2 |
| CU-S-04 | Styliste | Partager son espace public | J2 |
| CU-C-01 | Client | Découvrir l'espace d'un styliste | J3 |
| CU-C-02 | Client | Consentir et envoyer sa photo | J3-J4 |
| CU-C-03 | Client | Attendre le résultat | J3 |
| CU-C-04 | Client | Voir et conserver le résultat | J3 |
| CU-C-05 | Client | Rencontrer un échec | J4 |

---

## 3. Cas d'usage — Styliste

### CU-S-01 — S'inscrire et créer son espace

**Objectif** — disposer d'une URL publique à son nom.

**Préconditions** — aucune.

**Parcours nominal**

1. Inscription via Clerk.
2. Formulaire d'espace : nom de marque, slug, logo, description.
3. Le slug est vérifié **à la saisie** : format, unicité, et absence de la liste réservée
   (`admin`, `api`, `sign-in`, `sign-up`, `dashboard`, `_next`, `favicon.ico`…).
4. Validation. L'URL publique lui est montrée immédiatement, en toutes lettres.

**Variantes et échecs**

- Slug déjà pris ou réservé : le refus est expliqué et une variante est proposée. Le
  routing étant à la racine, un slug réservé accepté casse l'application entière — le
  contrôle est côté serveur, jamais seulement dans le navigateur.
- Slug saisi avec majuscules, accents ou espaces : normalisé avant contrôle d'unicité,
  sinon deux stylistes obtiennent la même URL par deux saisies différentes.
- Logo absent : l'espace doit rester créable. Un champ facultatif qui bloque est une
  étape où il abandonne.

**Écritures** — une ligne `tenants` (`clerk_user_id`, `nom_marque`, `slug`, `logo_url`,
`description`). Le logo va dans le Storage avant l'insertion.

---

### CU-S-02 — Ajouter un modèle au catalogue

**Objectif** — rendre une pièce essayable.

**Préconditions** — CU-S-01 fait, styliste authentifié.

**Parcours nominal**

1. Depuis le dashboard, « ajouter un modèle ».
2. Une **photo unique** du vêtement, un nom, une description.
3. Aperçu de la photo telle qu'elle sera envoyée au moteur.
4. Enregistrement, retour à la liste, le modèle y figure.

**Variantes et échecs**

- Photo au mauvais format ou trop lourde : refus explicite avec la contrainte annoncée
  **avant** l'envoi, pas après.
- Photo HEIC depuis un téléphone : cas le plus probable, et les navigateurs ne l'affichent
  pas. À traiter comme un format nominal, pas comme une erreur.
- Une seconde photo (dos, détail) n'est pas proposée : le moteur ne prend qu'une image en
  entrée, et l'interface ne doit pas laisser croire le contraire.

**Écritures** — une ligne `designs` (`tenant_id`, `nom`, `description`, `photo_url`,
`ordre`), photo déposée dans le Storage au préalable.

**Point de vigilance** — c'est ici que se joue le risque n°1 du plan. La qualité du rendu
final dépend presque entièrement de ce que le styliste dépose à cette étape : vêtement à
plat ou porté de face, cadré, fond propre. Le formulaire doit le dire, avec un exemple.

---

### CU-S-03 — Gérer son catalogue

**Objectif** — corriger et ordonner ce qui est montré au public.

**Parcours nominal** — liste des modèles du tenant ; modifier le nom, la description ou la
photo d'un modèle ; le supprimer ; en changer l'ordre d'affichage.

**Variantes et échecs**

- Suppression d'un modèle déjà utilisé par des générations : les lignes `generations`
  référencent `design_id`. Décider entre la suppression logique et la conservation de la
  référence — supprimer physiquement en laissant des générations orphelines rend les
  échecs du vendredi illisibles.
- Remplacement d'une photo : les résultats déjà générés ont été produits avec l'ancienne.
  Ne pas les présenter comme issus de la nouvelle.

**Écritures** — mise à jour ou suppression de `designs`, filtrée sur le `tenant_id` résolu
depuis Clerk, côté serveur. Sans RLS, ce filtre est la seule chose qui empêche un styliste
de toucher au catalogue d'un autre.

---

### CU-S-04 — Partager son espace public

**Objectif** — la question n°2 du test de vendredi : envoie-t-il le lien sans être gêné ?

**Parcours nominal** — l'URL publique est visible et copiable depuis le dashboard ; il
ouvre sa propre page publique pour la voir telle qu'un client la verra.

**Variante** — catalogue vide : la page publique doit rester présentable plutôt que de
montrer une liste vide. C'est l'état dans lequel il enverra le lien s'il se trompe
d'ordre d'étapes.

**Écritures** — aucune.

---

## 4. Cas d'usage — Client final

### CU-C-01 — Découvrir l'espace d'un styliste

**Objectif** — comprendre en quelques secondes où il est et ce qu'on lui propose.

**Préconditions** — un lien `/[slug]`, aucun compte.

**Parcours nominal** — la page affiche la marque, le logo, la description et la liste des
modèles ; il en choisit un ; la proposition d'essayage et la mention « aperçu indicatif »
sont visibles avant tout envoi.

**Variantes et échecs**

- Slug inexistant : page dédiée, pas une erreur brute.
- Consultation sur téléphone : c'est le cas nominal, pas une adaptation.

**Écritures** — aucune.

---

### CU-C-02 — Consentir et envoyer sa photo

**Objectif** — lancer une génération, en ayant compris où va sa photo.

**Parcours nominal**

1. Modèle choisi, il sélectionne ou prend une photo.
2. Le consentement est présenté **avant** l'envoi : ce qui est envoyé, à quel
   sous-traitant nommé, ce qui est conservé et ce qui est supprimé.
3. Il accepte explicitement, puis envoie.
4. La génération est créée et il est immédiatement renvoyé vers l'attente (CU-C-03).

**Variantes et échecs**

- Consentement refusé ou non coché : rien n'est envoyé, rien n'est écrit. Une case cochée
  qui n'écrit pas n'existe pas, et une photo envoyée avant l'acceptation non plus.
- Format invalide ou photo trop lourde : refus avant tout envoi au moteur.
- HEIC : même remarque qu'en CU-S-02, en plus probable encore ici.

**Écritures** — une ligne `generations` en statut `en_attente` (`tenant_id`, `design_id`,
`photo_client_url`, `moteur`) **et** une ligne `consentements` (`generation_id`,
`version_cgu`, `accepte_le`, `origine`). La version des CGU est stockée : sans elle, on ne
sait pas à quoi la personne a consenti.

---

### CU-C-03 — Attendre le résultat

**Objectif** — que l'attente soit comprise plutôt que subie. C'est le cas d'usage qui
sauve le parcours, pas un détail d'interface.

**Parcours nominal**

1. L'identifiant de la génération est rendu immédiatement, sans attendre le moteur.
2. La page interroge le statut toutes les 2 s (ou écoute Realtime).
3. Elle affiche l'état et la position dans la file, avec une durée annoncée.
4. Au passage à `termine`, le résultat s'affiche.

**Variantes et échecs**

- Onglet fermé puis lien rouvert : l'identifiant de génération doit permettre de retrouver
  l'état. Une attente perdue au premier changement d'application, sur téléphone, est une
  attente perdue tout court.
- File longue : la position doit avancer visiblement, sinon elle inquiète plus qu'une
  absence d'information.
- Génération jamais terminée : voir CU-C-05 et §7.

**Écritures** — transitions de `generations.statut` et renseignement de `event_id`.

---

### CU-C-04 — Voir et conserver le résultat

**Objectif** — la question n°3 du vendredi : qu'attend-il en premier après avoir vu un
résultat ?

**Parcours nominal** — le résultat s'affiche avec la mention « aperçu indicatif » ; il peut
l'enregistrer ; il peut relancer sur un autre modèle sans tout recommencer.

**Variantes et échecs**

- Le résultat est le visage d'une personne réelle : son accès doit être restreint (URL
  signée, dépôt non public). La protection de la photo source ne sert à rien si le
  résultat est librement listable.
- Rendu manifestement raté : ne pas le masquer. C'est une donnée du vendredi, et le
  styliste doit le voir pour savoir quelles pièces reshooter.

**Écritures** — `resultat_url`, `finished_at`, statut `termine`, puis **purge de la photo
source** : suppression de l'objet dans le Storage d'abord, mise à `null` de
`photo_client_url` ensuite. Dans l'autre ordre, le pointeur est perdu et le fichier reste.

---

### CU-C-05 — Rencontrer un échec

**Objectif** — qu'un échec reste explicable, et qu'il ne laisse pas de photo derrière lui.

**Cas couverts par le plan** — moteur endormi ou saturé, timeout, format invalide, Space
en redémarrage.

**Parcours**

1. La génération passe à `echoue`, `erreur` reçoit un message exploitable — pas un
   booléen : c'est ce qui permettra de comprendre les échecs du vendredi.
2. Le client voit un message clair et la possibilité de réessayer.
3. Si le moteur principal est en cause, la bascule vers le moteur de secours se fait par
   variable d'environnement.

**Écritures** — statut `echoue`, `erreur`, `finished_at`. **La purge de la photo source
s'applique aussi ici** : ce sont précisément les générations ratées qui s'accumuleront, et
les oublier revient à conserver des visages sans base pour le faire.

---

## 5. Cycle de vie d'une génération

| Statut | Posé par | Ce que voit le client | Photo source |
|---|---|---|---|
| `en_attente` | La route de soumission, avant tout appel au moteur | Position dans la file | Présente |
| `en_cours` | La promotion en tête de file | Durée annoncée | Présente |
| `termine` | La relève du résultat | Le rendu | **Purgée** |
| `echoue` | La relève d'une erreur ou l'expiration | Message et réessai | **Purgée** |

Sans ce champ, une génération perdue est indiscernable d'une génération lente — pour
l'utilisateur comme pour nous.

---

## 6. Ce qu'aucun cas d'usage ne couvre

Volontairement absents du MVP, conformément au §10 du plan : mensurations, compte client
final, modèle 3D, paiement et abonnement, back-office administrateur, RLS Supabase,
sous-domaines par tenant.

Absent aussi, et à noter parce que ce n'est pas listé comme hors scope : **le styliste ne
dispose d'aucune vue sur les générations faites depuis son espace**. Le plan ne prévoit
qu'une liste de modèles au dashboard. C'est cohérent avec la purge, mais cela signifie
qu'il ne saura pas si son lien a servi — probablement la première chose qu'il demandera
vendredi.

---

## 7. Points ouverts

Issus de la revue du plan, non tranchés à ce jour. Ils ne sont pas des décisions.

- **Qui fait avancer la file** quand un client ferme son onglet pendant que son job tourne.
  Sans réponse, une génération abandonnée bloque tous ceux qui attendent derrière
  (CU-C-03). Piste : la route de statut réconcilie toute la file, plus une expiration des
  `en_cours` trop anciens.
- **Sort des générations lors de la suppression d'un modèle** (CU-S-03).
- **Reprise d'une attente** après fermeture de l'onglet : capacité assumée ou non
  (CU-C-03).
