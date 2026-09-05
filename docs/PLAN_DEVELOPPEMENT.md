# Mira — Plan de developpement

Quatre jours de construction, un apres-midi de test, arret dimanche. Ce document dit dans
quel ordre, ce qui bloque, et **ce qu'on coupe en premier** si le temps manque — decide
maintenant, a froid, plutot que samedi matin.

Calendrier de reference : **J1 mercredi 2 septembre → arret dimanche 6 septembre 2026.**

---

## 0. Ou on en est — au 5 septembre 2026 (J4, jour du test)

**Ce qui suit est le plan tel qu'il a ete arrete a froid le 1er septembre. Il ne se
reecrit pas** : sa valeur tient a ce qu'il a ete decide avant de savoir. Cet encart dit
seulement ce que la realite en a fait, pour qu'on ne le relise pas comme s'il etait encore
a jour. Le detail des mesures est dans `PROCEDURES.md`, les changements d'avis dans
`JOURNAL_DE_BORD.md`.

| Ce que le plan disait | Ce qui s'est passe |
|---|---|
| **H1** : cle Anthropic, facturation a l'usage | **Le produit tourne sur Gemini**, palier gratuit. L'adaptateur Anthropic est ecrit mais pas branche : la bascule est une ligne dans `src/lib/fournisseur.ts`. La contrainte n'est plus le dollar, c'est 20 requetes/jour/modele. |
| **V1** : la boucle tient-elle dans une fonction Vercel ? | **Oui**, avec deux allers-retours (§5 de `PROCEDURES.md`). Premiere branche du tableau §3, le plan s'est deroule tel qu'ecrit. Le banc de mesure et sa route ont ete supprimes. |
| **J1 a J4** : le contenu des journees | Fait, dans l'ordre. Deux ecarts : le **profil express** a quitte le chemin d'entree pour « Mon style », et l'accueil ne montre pas d'extrait de conversation mais le portrait de Mira et quatre amorces. |
| **§8** : « si le premier caractere depasse deux secondes, c'est la que va l'effort » | **21 a 31 secondes** mesurees le 3 septembre. Le seuil est depasse d'un facteur dix a quinze, et la cause est structurelle : la reflexion est obligatoire des qu'il y a des outils. L'effort est donc alle **couvrir** l'attente, pas la reduire. |
| **§9** : ordre de coupe | Rien n'a ete coupe. « Mes looks » existe, le profil express aussi, l'accueil est soigne. |
| **Dimanche** (§7) | **A faire.** Revoquer la cle, mettre le deploiement hors ligne, ecrire les observations le jour meme. C'est la seule etape qui coute de l'argent si on la saute. |

---

## 1. Actions humaines bloquantes

Elles ne sont pas des taches, ce sont des **prerequis**. Chacune bloque un jour precis ; une
seule non faite arrete la journee correspondante.

| # | Action | Bloque | A faire avant |
|---|---|---|---|
| **H1** | Cle API Anthropic sur `console.anthropic.com`, avec un credit prepaye minimal | Tout | J1, premiere heure |
| **H2** | Projet Supabase cree : URL, service key, base accessible | Tout | J1, premiere heure |
| **H3** | Compte Vercel relie au depot GitHub `Momansa96/Mira` | La verification V1 | J1, premiere heure |
| **H4** | Recruter 5 a 10 testeurs et **bloquer un creneau samedi apres-midi** | Le test | Lance des le J1, confirme J3 |
| **H5** | Un iPhone reel disponible pour la passe telephone | La passe mobile | J3 |

**H1, H2 et H3 se font dans le meme quart d'heure**, avant d'ecrire une ligne. Les trois
secrets vont dans les variables d'environnement Vercel et dans un `.env.local` **hors
depot** ; `.env.example` est versionne avec les noms seuls.

**Pas de nom de domaine.** Une URL `*.vercel.app` suffit pour dix testeurs et economise une
demarche, une attente DNS et douze euros. C'est une coupe assumee, pas un oubli.

---

## 2. Contraintes des paliers gratuits

| Service | Palier | Ce que ca impose |
|---|---|---|
| API Anthropic | **Aucun palier gratuit** | Facturation a l'usage. Quelques dollars pour le week-end. Verifier la consommation reelle apres la premiere conversation du J1. |
| Supabase | Gratuit | Projet mis en pause apres 7 jours d'inactivite — sans effet ici, on s'arrete avant. |
| Vercel | Hobby | **Duree maximale de fonction bornee.** C'est la seule contrainte technique reelle du projet, et elle vise exactement la boucle d'outils. D'ou la verification V1. |

Le cout n'est plus le sujet qu'il etait dans les versions precedentes du projet : dix
testeurs sur deux jours ne menacent rien. **Ce qui menace, c'est la duree de fonction.**

---

## 3. J1 — mercredi : prouver que la chaine tient

L'ordre de cette journee n'est pas negociable. On ne construit rien avant d'avoir la reponse
a V1.

### V1 — verification bloquante, en deploye

**Question** : une boucle « appel modele → outil → rappel modele », en streaming, tient-elle
dans une fonction Vercel Hobby, et le flux arrive-t-il intact au navigateur ?

**Methode** : une route `/api/chat` minimale, un outil factice, deploiement reel sur Vercel.
**Le comportement local ne prouve rien** — le proxy, la duree et le tamponnage different.

**Mesures a relever** : temps jusqu'au premier octet, duree totale du tour avec un
aller-retour d'outil, duree avec deux, et le comportement au-dela de la limite.

| Reponse | Consequence |
|---|---|
| Ca tient avec deux allers-retours | Le plan se deroule tel qu'ecrit. |
| Ca tient avec un seul | On borne a un. Mira propose la tenue ou enregistre un vetement dans un tour, pas les deux. |
| Ca ne tient pas | On rend la reponse en deux temps : le texte d'abord, la carte par une seconde requete. Plus laid, mais ca marche. |

Toute procedure qui reussit ici part immediatement dans `docs/PROCEDURES.md` : commandes
exactes, variables, pieges.

### Le reste du J1

1. `create-next-app`, TypeScript, App Router. Premier deploiement Vercel.
2. `theme/tokens.css` — jetons de `DIRECTION_DESIGN.md` §4. Primitives : bouton, champ,
   pastille, bulle.
3. Schema Supabase applique (`ARCHITECTURE.md` §3), en une migration SQL versionnee.
4. `lib/session.ts` — `sessionCourante()`, cookie httpOnly. `dynamic = 'force-dynamic'` sur
   les routes qui le lisent.
5. `/api/chat` reelle : un appel modele en streaming, sans outil encore, affiche brut.

**Fin de J1** : on tape une phrase dans un champ, la reponse s'ecrit en streaming, en ligne.
Rien d'autre. Si ce point n'est pas atteint, le J2 ne commence pas — on finit le J1.

---

## 4. J2 — jeudi : le coeur

C'est la journee qui fait le produit. Deux livrables, et le second est un fichier de texte.

### La boucle d'outils

Les trois outils de `ARCHITECTURE.md` §5, la boucle bornee selon la reponse V1, le flux
d'evenements typés vers le client (`texte`, `outil`, `look`, `fin`, `erreur`). Ecriture des
messages en base : l'utilisateur avant l'appel, l'assistant en fin de tour.

### Le prompt systeme — un livrable, pas une formalite

`src/config/prompt-systeme.ts`. Il porte la personnalite, la limite de **deux questions de
cadrage**, l'interdiction de reposer une question deja repondue, l'interdiction de presenter
comme possedee une piece absente du dressing, l'interdiction de trancher sur une nuance ou
une matiere non vues.

**Epreuve de l'outil `enregistrer_vetement`** — le risque n°3 du plan. Cinq formulations
reelles, notees dans un fichier :

- « j'ai pas de beige, j'ai que du noir »
- « mes sneakers sont blanches »
- « je porte jamais de chemise »
- « j'ai un jean bleu et un jean noir »
- « le pantalon beige je l'ai plus »

Si le modele ne declenche pas l'outil sur au moins quatre des cinq, on retravaille la
description de l'outil avant d'aller plus loin. **C'est la mecanique centrale de la demo :
elle ne se debugue pas samedi.**

### La carte de tenue

Composant complet, filet accent, palette, mention `(tu l'as)`, materialisation 200 ms. Elle
se fait ce jour parce que c'est de la conception, pas de l'habillage.

**Fin de J2** : une conversation complete produit une carte de tenue, et dire « j'ai que du
noir » ecrit une ligne dans `vetements`.

---

## 5. J3 — vendredi : le tour du produit

1. **Dressing** — panneau desktop, bandeau telephone, pastilles, suppression, rafraichi par
   l'evenement du flux et non par sondage.
2. **Reponses rapides** sous la carte, defilement horizontal sur telephone.
3. **Profil express** — quatre ecrans, une question chacun, « Passer » visible partout.
4. **Accueil** — la promesse, l'extrait de conversation, le bouton.
5. **Passe telephone reelle sur l'appareil de H5.** Barre de saisie au clavier ouvert,
   defilement automatique qui s'arrete quand on remonte, zones tactiles. Non simulable.

**Fin de J3** : le parcours complet se traverse sur un telephone, du lien a la tenue.

---

## 6. J4 — samedi matin : finir, puis tester

1. **Mes looks** — grille simple, une colonne sur telephone.
2. **Etats vides et etats d'echec** — les trois cas de `DIRECTION_DESIGN.md` §5.
3. **Pre-remplissage de la session de demonstration** : le dressing et deux ou trois looks
   du testeur principal, saisis a la main. Une demo lancee sur un ecran vide ne montre pas
   la memoire, qui est precisement l'argument.
4. **Relecture** : aucun emoji, aucun degrade, aucune cle en `NEXT_PUBLIC_`, aucun appel
   Supabase cote client.

**Samedi apres-midi — le test.** Cinq a dix personnes. On note a la main, pendant, les trois
observations de `PLAN_MVP.md` §8 : est-ce qu'elle relance d'elle-meme, est-ce qu'elle
corrige Mira, qu'est-ce qu'elle dit a voix haute devant la carte.

---

## 7. Dimanche — l'arret, qui est une etape

Elle s'oublie toujours, et c'est la seule qui coute de l'argent si on la saute.

1. **Revoquer la cle API Anthropic.** C'est le seul robinet ouvert du projet.
2. Mettre le deploiement Vercel hors ligne ou en protection.
3. Ecrire les observations du test **le jour meme**, tant qu'elles sont fraiches. Une note
   dans `docs/`, pas dans un fil de conversation.
4. Verser dans `docs/PROCEDURES.md` ce qui a marche : commandes de deploiement, migration
   Supabase, formulations d'outil retenues.

---

## 8. Ou va le budget « attrayant »

Il est limite, il doit donc etre depense la ou il se voit. Par ordre de rendement :

1. **La carte de tenue.** C'est l'objet qu'on montre. Elle merite une heure de plus que ce
   qui semble raisonnable.
2. **Le rythme du streaming.** Le premier octet rapide vaut plus que n'importe quelle
   animation. Si le temps jusqu'au premier caractere depasse deux secondes, c'est la que va
   l'effort, pas dans le CSS.
3. **L'apparition d'une pastille de dressing.** Deux cents millisecondes de glissement
   racontent toute la mecanique du produit.
4. **L'extrait de conversation sur l'accueil.** Gratuit, et il fait comprendre le produit
   avant le premier clic.

Tout le reste est du soin normal.

---

## 9. Ordre de coupe, decide maintenant

Si le temps manque, on coupe **dans cet ordre**, sans rouvrir le debat :

1. Mes looks — l'historique se prouve deja par le dressing.
2. Le profil express — Mira pose les questions dans la conversation, c'est meme plus juste.
3. L'accueil soigne — un titre et un bouton suffisent.
4. Fraunces — la pile native seule, le produit reste juste.
5. Le dressing en colonne sur desktop — le bandeau telephone suffit partout.

**Ne se coupe jamais**, quoi qu'il arrive :

- le streaming ;
- la carte de tenue structurée par outil ;
- l'outil `enregistrer_vetement`.

Ces trois-la **sont** la demonstration. Sans eux il reste un chat, et un chat de plus ne se
montre pas.
