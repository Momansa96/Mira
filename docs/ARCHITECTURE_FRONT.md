# Mira — Architecture front

Complément de `ARCHITECTURE_BACK.md` : le contrat des routes y est défini, il n'est pas
répété ici. Ce document dit comment l'application Next.js est structurée, où passe la
frontière serveur/client, et comment sont traités les trois moments qui font ce produit —
l'envoi d'une photo, l'attente, la reprise après une interruption.

Les valeurs visuelles viennent de `DIRECTION_DESIGN.md`, les parcours de `CAS_D_USAGE.md`.

---

## 1. Deux applications dans un seul dépôt

Le dépôt sert deux publics qui n'ont rien en commun, selon les deux régimes posés par la
direction de design.

| | `(dashboard)` | `[slug]` |
|---|---|---|
| Public | Le styliste, authentifié | Le client final, anonyme |
| Rendu | Dynamique, jamais mis en cache | Lecture publique, cache court |
| Middleware Clerk | Protège tout | N'intervient pas |
| Support | Écran large | Téléphone |

```
src/app/
  (dashboard)/
    layout.tsx              barre, garde d'authentification
    espace/                 création et réglages du tenant
    catalogue/              liste, ajout, édition d'un modèle
  [slug]/
    page.tsx                vitrine et grille de modèles
    [designId]/page.tsx     choix d'un modèle, consentement, envoi
    g/[generationId]/page.tsx   attente puis résultat
    not-found.tsx
  api/                      contrat défini dans ARCHITECTURE_BACK.md
```

**Le middleware Clerk protège `(dashboard)` et `/api` authentifiées, et laisse `[slug]`
entièrement ouvert.** Une erreur de configuration dans l'autre sens est silencieuse au
développement — le styliste est connecté sur son propre poste — et ne se découvre que le
vendredi, quand un testeur ouvre le lien depuis son téléphone et tombe sur un écran de
connexion. À vérifier au J3 dans une fenêtre privée, pas de mémoire.

**`[slug]` est un segment attrape-tout à la racine.** Toute route réelle ajoutée à
l'application doit entrer le jour même dans la liste des slugs réservés du serveur, sinon
elle devient un nom d'espace attribuable qui casse l'application.

---

## 2. Serveur par défaut, client par exception

Les composants sont serveur sauf nécessité démontrée. `'use client'` est réservé à quatre
cas, et il n'y en a pas d'autre dans ce sprint :

1. le formulaire d'envoi de photo (lecture de fichier, redimensionnement) ;
2. l'écran d'attente (interrogation périodique) ;
3. la feuille de consentement (état de la case) ;
4. les champs contrôlés du dashboard (vérification du slug à la saisie).

La marque est posée **au plus bas** de l'arbre : un `'use client'` sur une page entraîne
toute la grille d'images dans le bundle du navigateur pour une case à cocher.

**Un composant serveur ne fait jamais de `fetch` vers notre propre API.** Il appelle
directement les services de `src/server/` : un aller-retour HTTP vers soi-même coûte une
invocation, oblige à retransporter l'authentification, et double le contrat sans rien
garantir de plus. L'API existe pour le navigateur, pas pour nous.

Répartition en une ligne : **les lectures passent par les composants serveur, les écritures
par les routes.**

---

## 3. Cache et fraîcheur

Le piège le plus coûteux de la semaine, parce qu'il ne ressemble jamais à un problème de
cache.

- **Page publique `[slug]`** : rendue dynamiquement, ou revalidée par étiquette au moment
  où le styliste modifie son catalogue. Décision de sprint : **dynamique**. Le volume est
  d'une dizaine de visiteurs ; un catalogue qui met une minute à refléter un ajout ferait
  douter le styliste de sa propre action pendant la séance de vendredi, ce qui coûte plus
  cher que le rendu économisé.
- **Écran d'attente et route de statut** : `no-store` de bout en bout. Une réponse mise en
  cache fige l'état et le symptôme est indiscernable d'une génération perdue.
- **Images du Storage** : mises en cache agressivement, elles sont immuables. Un
  remplacement de photo écrit une nouvelle clé plutôt qu'il n'écrase l'ancienne.
- **Dashboard** : jamais de cache. `revalidatePath` après chaque mutation réussie, sinon le
  styliste ajoute un modèle et revient sur une liste qui ne le montre pas.

---

## 4. Envoi d'une photo

Le navigateur ne dépose rien dans le Storage : il envoie le fichier à une route serveur.
Cela impose une contrainte que le plan ne mentionne pas.

**Le corps d'une requête vers une fonction Vercel est limité — de l'ordre de 4,5 Mo.** Une
photo prise avec un téléphone récent dépasse régulièrement cette taille. Un envoi direct du
fichier original échoue donc pour une partie des testeurs, avec une erreur réseau brute qui
n'explique rien. À confirmer au J1, avant d'écrire le formulaire.

**Pipeline navigateur, avant tout envoi :**

1. Lecture du fichier et décodage en `ImageBitmap`.
2. Redimensionnement sur canvas au plus grand côté utile pour le moteur (1024 px suffisent).
3. Ré-encodage en JPEG qualité 0,85.
4. Envoi du résultat en `multipart/form-data`.

Ce pipeline règle trois problèmes d'un coup : la limite de corps, le temps d'envoi sur un
réseau mobile, et le HEIC des photos iPhone — le décodage passe par le navigateur, qui sait
le lire là où il est produit, et ce qui sort du canvas est toujours du JPEG.

**Les contrôles de format et de poids sont refaits côté serveur.** Ceux du navigateur
servent le confort et le message d'erreur ; ils ne protègent rien.

---

## 5. L'attente

### Une URL, pas un état de composant

L'attente vit à l'adresse `[slug]/g/[generationId]`, servie par une vraie page. Ce n'est pas
un détail de routage : sur téléphone, l'utilisateur changera d'application pendant les
quatre-vingt-dix secondes, et une attente conservée dans l'état d'un composant est perdue au
premier retour arrière. Avec une URL, l'onglet rouvert retrouve l'état, et le lien reste
partageable.

La page est rendue côté serveur avec l'état courant, puis un composant client prend le
relais de l'interrogation. Le premier affichage ne montre donc jamais un écran vide en
attendant la première réponse.

### Interrogation

Un seul crochet, `useEtatGeneration(id)`, seul endroit de l'application qui interroge la
route de statut.

- Rythme de 2 s, conformément au plan.
- **Arrêt définitif sur `termine` et `echoue`.** Un intervalle qui continue après l'état
  terminal appelle le serveur indéfiniment sur un onglet oublié.
- **Suspension quand l'onglet passe en arrière-plan** (`visibilitychange`), et
  interrogation immédiate au retour. Les navigateurs mobiles brident les minuteurs des
  onglets cachés : sans cette reprise explicite, l'utilisateur revient sur un écran resté
  figé à l'état d'il y a une minute.
- Espacement progressif après trois échecs réseau consécutifs, plutôt qu'un abandon : un
  tunnel n'est pas une génération perdue.
- Nettoyage de l'intervalle au démontage, sans exception.

L'affichage suit `DIRECTION_DESIGN.md` : temps écoulé, état en langage courant, jamais de
barre de progression déterminée.

---

## 6. Images

`next/image` partout, `remotePatterns` limité au domaine Supabase. Rapport 3:4 imposé et
place réservée avant chargement : sans cela la grille saute pendant que les photos lourdes
du styliste arrivent, et le premier modèle change de position sous le doigt.

`priority` sur la première rangée de la page publique et sur la photo de l'écran d'attente,
nulle part ailleurs. Texte alternatif tiré du nom du modèle.

Les résultats sont servis par URL signée à durée courte : la page doit gérer l'expiration
d'un lien sur un onglet resté ouvert longtemps, en redemandant l'état plutôt qu'en affichant
une image cassée.

---

## 7. Style et primitives

Tailwind, avec les jetons de `DIRECTION_DESIGN.md` déclarés une seule fois en variables CSS
et exposés à la configuration. Aucune valeur brute — ni couleur hexadécimale, ni espacement
hors échelle — dans un composant.

**Aucune bibliothèque de composants.** Une dizaine de primitives écrites à la main — bouton,
champ, étiquette, message d'erreur, feuille modale, carte de modèle, état vide — coûtent
moins cher que de plier un kit à une direction de design volontairement sobre, et évitent
d'embarquer un système de thème dont le §2 de la direction de design dit qu'il ne servira
pas. Les écrans Clerk sont ajustés par ses propres options d'apparence, sans toucher aux
boutons Apple et Google.

Aucune police n'est chargée : pile système, décidée au design.

---

## 8. État

Pas de bibliothèque d'état global. Trois sources suffisent, et les nommer évite qu'un
quatrième mécanisme apparaisse au J4 :

| Source | Ce qu'elle porte |
|---|---|
| URL | Le tenant, le modèle choisi, la génération en cours |
| Composants serveur | Toute donnée persistée : tenant, catalogue, état d'une génération |
| État local d'un composant client | Case de consentement, fichier sélectionné, interrogation en cours |

Rien n'est conservé dans le navigateur entre deux visites. Le client final n'a pas de
compte, et stocker l'historique de ses essais serait une donnée personnelle de plus à
justifier.

---

## 9. Erreurs et limites

- `not-found.tsx` sous `[slug]` pour un espace inexistant : une page dédiée, jamais une
  erreur brute.
- `error.tsx` par groupe de routes, avec une action de réessai.
- `loading.tsx` sur les segments qui lisent le catalogue.
- Les erreurs des routes sont affichées depuis le champ `message` du contrat ; le `code`
  n'est jamais montré à l'écran, il part au journal.

---

## 10. Ce qu'on ne fait pas

Pas de bibliothèque d'état, pas de client de requêtes, pas de kit de composants, pas de
Server Actions en doublon du contrat de routes, pas d'internationalisation, pas de mode
sombre, pas de PWA, pas de Realtime au J3 — l'interrogation périodique suffit au volume
attendu et se débogue à vue.

---

## 11. Points ouverts

- **Limite réelle du corps de requête sur Vercel** : à mesurer au J1 avec une photo de
  téléphone non redimensionnée, avant d'écrire le formulaire.
- **Enregistrement du résultat sur iOS** : téléchargement direct ou appui long, à trancher
  sur un appareil réel (point déjà ouvert dans `DIRECTION_DESIGN.md`).
- **Supabase Realtime en remplacement de l'interrogation** : envisageable si le rythme de
  2 s se révèle coûteux, mais l'interrogation reste le choix du sprint.
