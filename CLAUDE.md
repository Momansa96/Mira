# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Etat du depot

Application Next.js 16 (App Router, TypeScript, `src/`), sans framework CSS : le style
passe par `src/theme/tokens.css` et des modules CSS.

```bash
npm run dev      # developpement local
npm run build    # build de production, inclut le typecheck
npm run lint     # eslint
npx tsc --noEmit # typecheck seul
npm run modeles  # liste les modeles reellement servis par la cle
npm run demo     # sessions recentes ; avec un uuid, pre-remplit la demonstration
```

Trois espaces plus un accueil : `page.tsx` (Mira dit bonjour), `chat/` (le produit),
`garde-robe/`, `style/` (fiche de style + mes looks), et `style/questions/` pour le
questionnaire express, qui n'est plus sur le chemin d'entree. Le banc de mesure du J1 et sa
route `verification-boucle` ont ete retires une fois V1 repondue et consignee dans
`docs/PROCEDURES.md`.

**Mira est un personnage, pas un logo.** Trois portraits fixes dans `public/`, produits une
fois et versionnes comme des icones. **Aucune image de Mira n'est generee a l'execution** —
un visage regenere a chaque ecran serait un personnage different a chaque ecran.

**Pas de tests automatises, et c'est une decision.** La boucle d'outils ne se prouve qu'en
deploye contre un vrai modele — un test qui mocke le fournisseur prouverait l'appel, pas le
declenchement, qui est precisement le risque. Les epreuves sont scriptees et consignees
dans `docs/PROCEDURES.md` (§8 les cinq formulations, §10 le pre-remplissage).

Remote : GitHub (`Momansa96/Mira`), pas GitLab. **Mira est un side project de demonstration,
hors perimetre Sprintalys** : le suivi de tickets GitLab de la convention §1 ne s'applique
pas ici. Le reste des conventions Sprintalys — code, tests, secrets, accord explicite avant
merge — reste en vigueur.

## Le produit en une phrase

Une **conversation avec Mira, sa styliste** : l'utilisateur dit ou il va, elle lui propose
une tenue complete et explique pourquoi, en tenant compte de son style et de ce qu'il
possede deja. Le mot d'ordre du design : **l'IA est le moteur, Mira est l'experience.**

Stack : Next.js sur Vercel, un modele en streaming avec outils (Gemini aujourd'hui,
Anthropic prevu), Supabase Postgres pour la persistance. **Pas de Clerk, pas de compte** :
session anonyme par cookie.

**Vocabulaire du produit** : on dit « garde-robe », jamais « dressing ». Le second survit
dans les documents historiques (`JOURNAL_DE_BORD.md`, `PLAN_DEVELOPPEMENT.md`), qui
racontent ce qui a ete dit a l'epoque et ne se reecrivent pas.

## Ce que ce projet est, et ce qu'il n'est pas

C'est une **demonstration**, pas un produit commercial. Un testeur principal, dix au
maximum, et **arret du systeme le dimanche**. Cette phrase gouverne tous les arbitrages :

- On optimise le **premier contact**, pas la retention ni le cout a l'echelle.
- On soigne le **chemin nominal** ; les chemins d'echec sont dessines mais pas exhaustifs.
- Aucune fonctionnalite n'est construite pour « plus tard ». Il n'y a pas de plus tard.

## Historique : deux approches abandonnees

Le depot a porte deux produits differents avant celui-ci. Leurs documents ont ete
remplaces, mais l'historique git les conserve. **Ne pas les ressusciter** :

1. **SaaS multi-tenant d'essayage virtuel** (commit `ed014f0`) — un styliste publie un
   catalogue, ses clients uploadent une photo pour se voir habilles. Tue par le J0 : voir
   `docs/PROCEDURES.md` si la branche `chore/verification-moteur-j0` a ete versee.
2. **Generateur de visuels marketing pour couturiers** — jamais documente, ecarte au profit
   de l'approche actuelle.

**Vocabulaire desormais interdit dans ce depot** : `tenant`, `tenant_id`, `slug`, slugs
reserves, routing `/[slug]`, Clerk, essayage virtuel, try-on, moteur, Space Hugging Face,
`event_id`, file d'attente en serie, executant hors Vercel, purge de photo client,
consentement versionne. Si l'un d'eux apparait dans du code neuf, c'est une regression.

## Decisions d'architecture figees

Argumentees dans `docs/ARCHITECTURE.md`. Ne pas les rouvrir sans raison neuve.

- **Le navigateur ne parle jamais a Supabase directement.** Tout passe par des routes
  serveur Next.js utilisant la service key, qui filtrent sur la session resolue depuis le
  cookie. **Pas de RLS** — c'est ce qui rend l'absence de policies tenable ; introduire un
  acces client direct casse l'isolation.
- **Pas de compte.** L'identite est un `session_id` opaque dans un cookie httpOnly. Perdre
  le cookie perd les donnees : c'est assume, et dit a l'ecran.
- **La conversation est une boucle, pas un appel.** Le modele peut appeler un outil, dont le
  resultat repart dans un second appel. Une route qui rend la main apres la premiere reponse
  perd la tenue proposee.
- **La tenue est produite par un outil structure, jamais parsee du texte.** C'est ce qui
  permet la carte, la palette de couleurs et l'historique sans relire du markdown.
- **Le profil et la garde-robe sont injectes dans le prompt systeme a chaque tour**, jamais
  dans l'historique des messages : sinon ils vieillissent avec la conversation et le modele
  raisonne sur un etat perime.
- **Streaming obligatoire.** C'est la difference entre « ca rame » et « ca reflechit », et
  c'est le seul levier de qualite percue qui ne coute rien.

## Modele de donnees et invariants

```
sessions       (id, cree_le, dernier_acces_le)
profils        (session_id, styles, couleurs_aimees, couleurs_evitees,
                niveau_elegance, jamais_porter, maj_le)
conversations  (id, session_id, titre, cree_le)
messages       (id, conversation_id, role, contenu, cree_le)
vetements      (id, session_id, type, couleur, style, note, origine, cree_le)
looks          (id, conversation_id, session_id, titre, style, ambiance,
                palette, pieces, pourquoi, cree_le)
```

- `vetements.origine` : `conversation`, `saisie` ou `photo`. Sans elle, on ne distingue plus
  une piece confirmee par l'utilisateur d'une piece **deduite par le modele**, qui peut se
  tromper. C'est la colonne qui autorise a afficher « Mira a note que… » plutot qu'un fait.
- `looks.pieces` est du `jsonb` : la structure est celle que rend l'outil, et un schema
  rigide imposerait une migration a chaque ajustement du prompt.
- `looks` est derive d'un message mais stocke a part. C'est ce qui rend l'historique des
  looks possible sans reparser du texte, et ce qui permet de rouvrir un look hors de sa
  conversation.
- `messages.role` : `user` ou `assistant` uniquement. Les appels d'outil ne sont pas
  persistes — leur effet l'est, dans `vetements` et `looks`.
- Un message utilisateur s'ecrit **avant** l'appel au modele. Si le flux est interrompu, la
  conversation garde un message utilisateur sans reponse : c'est un etat valide, l'interface
  doit proposer de relancer.

## Hors scope

Comptes et authentification, catalogue de stylistes, place de marche, generation d'images,
mannequin virtuel, essayage virtuel, paiement, back-office, RLS, mode sombre, application
native. La feuille de route « V3 a V6 » evoquee dans les echanges est une vision, pas un
perimetre : elle n'a aucune trace dans le code.

## Documentation

- `docs/PLAN_MVP.md` fait foi sur le perimetre et les arbitrages.
- `docs/CAS_D_USAGE.md` — la persona et les parcours, avec ce que chacun ecrit en base.
- `docs/ARCHITECTURE.md` — donnees, routes, appel modele, front. Un seul document : il n'y
  a pas de backend separe, le decoupage back/front serait de la ceremonie.
- `docs/DIRECTION_DESIGN.md` — jetons et ecrans. La valeur ecrite est la valeur a
  implementer.
- `docs/PLAN_DEVELOPPEMENT.md` — le calendrier, les actions humaines bloquantes, l'ordre de
  coupe decide a l'avance.
- `docs/PROCEDURES.md` — les procedures qui ont reussi, consignees au fur et a mesure :
  commandes exactes, identifiants non secrets, pieges et parade.
- `docs/CARNET_D_APPRENTISSAGE.md` — le carnet pedagogique : comment un modele est reellement
  appele, aller-retour d'outils, jetons, streaming. Il decrit le code, il ne le dirige pas.
- `docs/JOURNAL_DE_BORD.md` — les impasses, les hypotheses fausses et les defauts
  resolus. L'historique git dit ce qui a change ; ce document dit pourquoi on a change
  d'avis. A lire avant de rouvrir une decision figee.

<!-- BEGIN:nextjs-agent-rules -->

# This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->
