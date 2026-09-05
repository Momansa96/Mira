# Mira — Architecture

Un seul document pour les donnees, les routes, l'appel modele et le front. Il n'y a **pas de
backend separe** : les routes serveur de Next.js sont le backend. Un decoupage
`ARCHITECTURE_BACK` / `ARCHITECTURE_FRONT` serait de la ceremonie sur un projet de cette
taille, et la partie interessante — la boucle d'outils — est precisement a la charniere.

La convention Sprintalys §5 decrit une arborescence NestJS. **Elle ne s'applique pas ici** :
il n'y a pas de NestJS, donc pas de `modules/<domaine>/<domaine>.controller.ts`.

---

## 1. La regle qui tient tout

**Le navigateur ne parle jamais a Supabase.**

Aucune cle Supabase cote client, aucun client `@supabase/supabase-js` dans un composant.
Toutes les lectures et ecritures passent par une route serveur Next.js qui :

1. lit le `session_id` depuis le cookie httpOnly ;
2. utilise la **service key** ;
3. filtre systematiquement sur ce `session_id`.

C'est ce qui rend l'absence de RLS tenable. **Un `session_id` envoye par le client dans un
corps de requete n'est jamais utilise** — il vient du cookie, sinon n'importe qui lit la
session de n'importe qui en changeant une valeur.

---

## 2. Session anonyme

Pas de compte. L'identite est un UUID opaque.

- Cookie `mira_session`, `httpOnly`, `secure`, `sameSite=lax`, duree 30 jours.
- Cree a la premiere requete qui en a besoin, dans une route serveur — **jamais dans le
  middleware** : un `Set-Cookie` pose sur une reponse mise en cache serait partage entre
  visiteurs.
- Un helper serveur unique, `sessionCourante()`, resout ou cree la session. Toutes les
  routes passent par lui ; aucune ne lit le cookie a la main.

Perdre le cookie perd les donnees. C'est assume et dit a l'ecran une fois, sobrement, au
moment de la creation : « Tes reponses restent sur cet appareil. » Pas de banniere
permanente.

---

## 3. Donnees

### Schema

```sql
create table sessions (
  id                uuid primary key default gen_random_uuid(),
  cree_le           timestamptz not null default now(),
  dernier_acces_le  timestamptz not null default now()
);

create table profils (
  session_id        uuid primary key references sessions(id) on delete cascade,
  styles            text[] not null default '{}',
  couleurs_aimees   text[] not null default '{}',
  couleurs_evitees  text[] not null default '{}',
  niveau_elegance   text,
  jamais_porter     text[] not null default '{}',
  maj_le            timestamptz not null default now()
);

create table conversations (
  id                uuid primary key default gen_random_uuid(),
  session_id        uuid not null references sessions(id) on delete cascade,
  titre             text,
  cree_le           timestamptz not null default now()
);

create table messages (
  id                uuid primary key default gen_random_uuid(),
  conversation_id   uuid not null references conversations(id) on delete cascade,
  role              text not null check (role in ('user', 'assistant')),
  contenu           text not null,
  cree_le           timestamptz not null default now()
);

create table vetements (
  id                uuid primary key default gen_random_uuid(),
  session_id        uuid not null references sessions(id) on delete cascade,
  type              text not null,
  couleur           text,
  style             text,
  note              text,
  origine           text not null check (origine in ('conversation', 'saisie', 'photo')),
  cree_le           timestamptz not null default now()
);

create table looks (
  id                uuid primary key default gen_random_uuid(),
  session_id        uuid not null references sessions(id) on delete cascade,
  conversation_id   uuid references conversations(id) on delete set null,
  titre             text not null,
  style             text,
  ambiance          text,
  palette           text[] not null default '{}',
  pieces            jsonb not null,
  pourquoi          text,
  cree_le           timestamptz not null default now()
);

create index on messages (conversation_id, cree_le);
create index on vetements (session_id, cree_le desc);
create index on looks (session_id, cree_le desc);
```

### Invariants

- **`vetements.origine` n'est pas decoratif.** Une piece `conversation` a ete deduite par le
  modele ; elle peut etre fausse. L'interface a le droit de le dire (« Mira a note : pantalon
  noir »), et la suppression doit etre immediate a un geste. Une piece `saisie` est un fait.
- **`looks.pieces` est du `jsonb`**, forme libre
  `[{ type, couleur, detail, possede, categorie }]`. `categorie` vaut `haut`, `bas`,
  `veste`, `chaussures` ou `accessoire` et **reste optionnelle** : les looks ecrits avant
  son introduction n'en portent pas, et la carte les affiche en liste plate plutot que de
  deviner. Le
  champ `possede` distingue une piece de la garde-robe d'une piece suggeree a l'achat — sans lui,
  Mira presente comme disponible ce qui ne l'est pas, ce qui est le seul mensonge qui coute
  la confiance en une phrase.
- **`looks.conversation_id` est `on delete set null`**, pas `cascade` : un look survit a sa
  conversation, c'est tout l'interet de l'onglet « Mes looks ».
- **Aucune trace d'appel d'outil en base.** Seuls leurs effets sont persistes. Rejouer une
  conversation depuis `messages` ne rejoue pas les outils, et c'est voulu : l'etat courant de
  la garde-robe fait autorite, pas l'historique.
- **Le message utilisateur s'ecrit avant l'appel au modele.** Si le flux casse, la
  conversation garde un message sans reponse. C'est un etat valide : l'interface propose de
  relancer, elle n'affiche pas d'erreur.

---

## 4. Routes serveur

| Route | Methode | Role |
|---|---|---|
| `/api/session` | `POST` | Cree la session et pose le cookie. Idempotent. |
| `/api/profil` | `GET` `PUT` | Lit et enregistre le profil express. |
| `/api/chat` | `POST` | **Le coeur.** Prend un message, rend un flux. |
| `/api/vetements` | `GET` `POST` `DELETE` | La garde-robe. `POST` ecrit une piece d'origine `saisie`. |

Toutes rendent `403` si la session du cookie ne possede pas la ressource demandee. Aucune
n'accepte un identifiant de session dans son corps.

**Il n'y a pas de route pour ce qu'un composant serveur peut lire lui-meme.** « Mes looks »
et l'etat initial de la garde-robe sont rendus par des composants serveur qui interrogent
Supabase directement — une route `/api/looks` que personne n'appellerait serait du code
mort, et une seconde source de verite a maintenir. La garde-robe garde `/api/vetements`
parce que la conversation, elle, le relit et le modifie depuis le navigateur.

Les routes `/api/conversations` et `/api/conversations/[id]/messages`, prevues dans les
premieres versions de ce document, n'existent pas : une conversation vit le temps d'un
onglet, et personne n'a besoin de la rouvrir avant l'arret de dimanche.

---

## 5. L'appel modele — la partie qui merite d'etre lue

### La conversation est une boucle

Un tour n'est **pas** un appel. Le modele peut repondre par un `tool_use` ; il faut alors
executer l'outil, renvoyer son resultat, et rappeler le modele pour obtenir la suite. Une
route qui rend la main apres la premiere reponse perd la carte de tenue.

```
message utilisateur
  -> appel modele (streaming)
     -> deltas de texte  ........... diffuses au client au fil de l'eau
     -> bloc tool_use terminé  ..... execute en base, resultat empile
  -> rappel modele avec le resultat d'outil
     -> deltas de texte  ........... diffuses
  -> fin de tour : le message assistant est ecrit dans `messages`
```

**Deux allers-retours d'outil au maximum par tour.** Au-dela, on coupe et on rend ce qu'on
a : la duree d'une fonction Vercel n'est pas negociable, et une boucle non bornee est la
facon la plus sure de perdre une demonstration en direct.

### Les outils

| Outil | Quand | Effet |
|---|---|---|
| `proposer_tenue` | Le modele a assez de contexte pour trancher | Ecrit `looks`, la carte s'affiche |
| `enregistrer_vetement` | L'utilisateur mentionne posseder une piece | Ecrit `vetements` (`origine = 'conversation'`) |
| `mettre_a_jour_profil` | Une preference durable se revele | Met a jour `profils` |

`proposer_tenue` porte le schema complet de la carte : `titre`, `style`, `ambiance`,
`palette`, `pieces[]`, `pourquoi`. **La tenue n'est jamais parsee depuis du texte.** Un
parseur de markdown sur une sortie de modele casse au premier ecart de format, et il casse
silencieusement.

`enregistrer_vetement` est le plus fragile des trois : il depend entierement de la capacite
du modele a le declencher spontanement. Sa description est un livrable, pas une formalite,
et elle s'eprouve au J2 sur plusieurs formulations reelles.

### Le prompt systeme

**C'est le fichier le plus important du depot.** Il vit dans `src/config/`, versionne comme
du code, jamais noye dans une route.

Il porte : la personnalite, la contrainte de **deux questions de cadrage maximum**,
l'interdiction de poser une question dont la reponse a deja ete donnee, l'interdiction de
presenter comme possedee une piece absente de la garde-robe, et l'interdiction de trancher sur
une nuance ou une matiere qu'elle n'a pas vue.

**Le profil et la garde-robe sont injectes dans ce prompt a chaque tour**, jamais dans
l'historique des messages. Un garde-robe pousse dans l'historique vieillit avec la
conversation : le modele raisonne alors sur l'etat d'il y a dix messages, et propose une
tenue avec un vetement supprime entre-temps.

### Pieges Next.js et Vercel

- **`export const dynamic = 'force-dynamic'`** sur toute route qui lit le cookie de session.
  Sans lui, Next met en cache et sert la session d'un visiteur a un autre.
- **Streaming** : rendre une `ReadableStream`, sans middleware qui la tamponne. A verifier
  en deploiement reel au J1 — le comportement local n'est pas une preuve.
- **Duree maximale de fonction** : configurable, mais bornee sur le palier gratuit.
  Verification bloquante du J1, avant d'ecrire quoi que ce soit d'autre.

---

## 6. Front

### Arborescence

```
src/
  app/
    page.tsx                  accueil : Mira dit bonjour
    chat/                     Mira — l'ecran du produit
    garde-robe/               ce que Mira sait des vetements
    style/                    fiche de style + mes looks
    style/questions/          le questionnaire express, hors du chemin d'entree
    icon.svg                  le M, icone de l'application
    api/...                   routes serveur
  components/                 primitives et composants partages
  config/prompt-systeme.ts    le prompt
  hooks/lireFlux.ts           lecture du flux NDJSON
  lib/                        supabase serveur, session, fournisseur de modele
  theme/tokens.css            les jetons de DIRECTION_DESIGN.md
```

Un composant utilise par un seul ecran reste pres de cet ecran ; il ne remonte dans
`components/` que le jour ou un deuxieme s'en sert.

### Etat

- **`chat/Conversation.tsx`** est le seul detenteur de l'etat de la conversation :
  messages, message en cours de streaming, look en cours de materialisation, statut. Un
  hook `useChat` avait ete prevu ; il aurait ete un hook a un seul appelant, donc une
  indirection sans gain. Seule la lecture du flux est sortie, dans `hooks/lireFlux.ts`,
  parce qu'elle se teste et se relit independamment de l'ecran.
- La garde-robe est un etat separe, rafraichi **quand le flux annonce un
  `enregistrer_vetement`** — pas par un intervalle de sondage. Le flux sait deja, il suffit
  de l'ecouter.
- Aucun composant serveur ne va chercher nos propres routes API. Un composant serveur qui a
  besoin de donnees les lit directement via le helper Supabase serveur.

### Le flux, cote client

Le client lit un flux d'evenements typés, pas du texte brut : `texte`, `outil`, `look`,
`fin`, `erreur`. Un flux de texte pur obligerait a deviner ou commence la carte, ce qui
ramene au parseur qu'on vient d'ecarter.

### Interruption

Si l'onglet passe en arriere-plan pendant un tour, le flux continue : on ne le suspend pas.
Un tour dure quelques secondes, la complexite d'une reprise ne se justifie pas.

Si le flux casse, le dernier message utilisateur reste affiche avec une action « Relancer ».
Aucun message d'erreur technique.

---

## 7. Secrets

- `ANTHROPIC_API_KEY`, `SUPABASE_URL`, `SUPABASE_SERVICE_KEY` : variables d'environnement
  Vercel, jamais dans le depot, jamais dans une conversation.
- `.env.example` versionne avec les noms seuls, sans valeur.
- **Aucune de ces cles ne doit porter le prefixe `NEXT_PUBLIC_`.** Une service key exposee
  au navigateur donne acces a toute la base, RLS absente.
