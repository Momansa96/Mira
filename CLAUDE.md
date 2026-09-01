# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Etat du depot

Le depot ne contient encore **aucun code** : uniquement `docs/PLAN_MVP.md`, le cadrage du
sprint. Il n'existe donc ni script de build, ni linter, ni test — ils arriveront avec
l'initialisation Next.js du Jour 1. Mettre cette section a jour au moment ou ces commandes
existent, plutot que de les deviner.

Remote : GitHub (`Momansa96/Mira`), pas GitLab. **Mira est un side project hors perimetre
Sprintalys** (le plan le dit explicitement) : le suivi de tickets GitLab de la convention
§1 ne s'applique pas ici. Le reste des conventions Sprintalys — code, tests,
retrocompatibilite, secrets, donnees personnelles, accord explicite avant merge — reste
en vigueur.

## Le produit en une phrase

SaaS multi-tenant ou un styliste (tenant) publie son catalogue de modeles, et ou ses
clients finaux, **sans compte**, uploadent leur photo pour se visualiser habilles.

Stack : Next.js sur Vercel, Clerk (stylistes uniquement), Supabase (DB + Storage), moteur
de try-on gratuit via un Space Hugging Face (CatVTON ou equivalent).

## Decisions d'architecture figees

Elles sont argumentees dans `docs/PLAN_MVP.md` et dans le message du commit `ed014f0`. Ne
pas les rouvrir sans raison neuve : chacune a ete prise contre une alternative nommee.

- **La generation est asynchrone, jamais synchrone.** Une generation prend 20 a 90 s :
  un `client -> route Next.js -> moteur -> reponse` depasse la duree maximale d'une
  fonction serverless Vercel et coupe au hasard. Le flux est : la route cree une ligne
  `generations` en `en_attente` et rend son id immediatement, soumet le job, stocke
  l'`event_id` du moteur ; le client interroge une route de statut (ou Supabase Realtime)
  jusqu'a `termine` / `echoue`.
- **Le front ne parle jamais a Supabase directement.** Tout passe par des routes serveur
  Next.js utilisant la service key, qui filtrent sur le tenant resolu depuis Clerk.
  **Pas de RLS en V1** — c'est ce qui rend l'absence de policies tenable ; toute
  introduction d'un acces client direct casse l'isolation.
- **Isolation multi-tenant logique** : colonne `tenant_id` sur chaque table concernee, et
  filtrage cote serveur.
- **Routing par slug a la racine** (`/[slug]`), pas de sous-domaine par tenant : evite le
  DNS wildcard et le SSL.
- **File en serie, un seul job a la fois**, avec position affichee a l'utilisateur
  (« 3e sur 5, environ 2 min »). Un GPU gratuit ne traite qu'un job ; des appels
  concurrents degradent tout le monde. C'est ce levier qui sauve le parcours, pas
  l'achat de latence.
- **Deux moteurs configures, bascule par variable d'environnement.** Un Space endormi ou
  sature est le scenario d'incident le plus probable.

## Modele de donnees et invariants

```
tenants       (id, clerk_user_id, nom_marque, slug, logo_url, description, created_at)
designs       (id, tenant_id, nom, description, photo_url, ordre, created_at)
generations   (id, tenant_id, design_id, statut, photo_client_url, resultat_url,
               moteur, event_id, erreur, created_at, finished_at)
consentements (id, generation_id, version_cgu, accepte_le, origine)
```

- `generations.statut` : `en_attente`, `en_cours`, `termine`, `echoue`. Sans lui, une
  generation perdue est indiscernable d'une generation lente.
- `generations.erreur` porte un **message exploitable**, pas un booleen.
- `tenants.slug` est unique **et** valide contre une liste de slugs reserves (`admin`,
  `api`, `sign-in`, `sign-up`, `dashboard`, `_next`, `favicon.ico`...). Le routing est a
  la racine : un styliste qui choisit « api » casse l'application.
- `designs.photo_url` est **unique par modele** : les moteurs de try-on ne prennent qu'une
  image de vetement en entree. Une seconde photo doublerait cout et latence pour rien.
- `photo_client_url` est **purgee apres generation** et la colonne remise a `null`. Le
  resultat peut survivre au sprint ; la photo source du visage, non.
- Un consentement s'ecrit avec son horodatage **et la version des CGU** : sans version, on
  ne sait pas a quoi la personne a consenti. Une case cochee qui n'ecrit rien n'existe pas.

## Hors scope V1

Mensurations, compte client final, modele 3D, paiement, back-office admin (ni ecran, ni
table, ni quota), RLS Supabase, sous-domaines par tenant.

## Documentation

`docs/PLAN_MVP.md` fait foi sur le perimetre et les arbitrages. Les procedures qui ont
reussi (duplication du Space, appel Gradio, deploiement) se consignent au fur et a mesure
dans `docs/PROCEDURES.md` : commandes exactes, identifiants non secrets, pieges et parade.
