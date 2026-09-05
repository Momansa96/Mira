# Mira — Procedures eprouvees

Ce qui a **reussi**, consigne au moment ou ca a marche : commandes exactes,
identifiants non secrets, pieges rencontres et leur parade. Aucune valeur de secret
ne figure ici, jamais — seulement des noms de variables et des chemins.

---

## 1. Appliquer une migration sur Supabase depuis le poste

**Prerequis** : `psql` installe (verifie avec `psql 18.4`), et `SUPABASE_DB_URL`
renseignee dans `.env.local`. La chaine se trouve dans le projet Supabase, page
**Database → Connection string → URI**.

Le DSN **ne passe pas en argument de ligne de commande** : un argument est lisible
dans la liste des processus par tout compte de la machine. On le decompose en
variables `PG*`, que libpq lit tout seul.

```bash
eval "$(node -e '
const fs=require("fs");
const t=fs.readFileSync(".env.local","utf8");
const lire=(n)=>{for(const l of t.split("\n")){const m=l.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)$/);if(m&&m[1]===n)return m[2].trim();}return null;};
const u=new URL(lire("SUPABASE_DB_URL"));
const esc=(s)=>"\x27"+String(s).replace(/\x27/g,"\x27\\\x27\x27")+"\x27";
console.log(`export PGHOST=${esc(u.hostname)} PGPORT=${esc(u.port||5432)} PGUSER=${esc(decodeURIComponent(u.username))} PGPASSWORD=${esc(decodeURIComponent(u.password))} PGDATABASE=${esc(u.pathname.slice(1)||"postgres")} PGSSLMODE=require`);
')"

psql -v ON_ERROR_STOP=1 -f supabase/migrations/0001_schema_initial.sql
```

`ON_ERROR_STOP=1` n'est pas decoratif : sans lui, `psql` continue apres une
instruction en echec et rend un code de sortie 0. La migration paraitrait appliquee
alors qu'elle est a moitie posee.

### Verifier, en deux temps

`psql` prouve l'etat de la base, **pas** celui du chemin applicatif. PostgREST tient
son propre cache de schema : une table fraiche peut exister en base sans etre encore
servie par l'API que le produit utilise.

```bash
# 1. La base
psql -At -c "select table_name from information_schema.tables where table_schema='public' order by 1;"
psql -At -c "select indexname from pg_indexes where schemaname='public' order by 1;"

# 2. Le chemin reel du produit : routes serveur -> PostgREST -> base
node --env-file=.env.local -e '
const { createClient } = require("@supabase/supabase-js");
const db = createClient(process.env.SUPABASE_URL, process.env.SUPABASE_SERVICE_KEY,
  { auth: { persistSession: false, autoRefreshToken: false } });
(async () => {
  for (const t of ["sessions","profils","conversations","messages","vetements","looks"]) {
    const { count, error } = await db.from(t).select("*", { count: "exact", head: true });
    console.log(t, error ? "ECHEC " + error.message : `ok, ${count} ligne(s)`);
  }
})();'
```

**Resultat obtenu le 2 septembre 2026** : six tables, trois index applicatifs plus
les cles primaires, les six lisibles via l'API dans la foulee — aucun rechargement
de cache n'a ete necessaire.

---

## 2. Verifier qu'une cle Supabase est bien la `service_role`

La cle `anon` et la cle `service_role` sont deux JWT de longueur voisine : les
confondre ne se voit pas a l'oeil, et se manifeste plus tard par des lignes
absentes plutot que par une erreur franche. La charge d'un JWT n'est pas chiffree,
elle se lit sans rien divulguer.

```bash
node --env-file=.env.local -e '
const c = JSON.parse(Buffer.from(process.env.SUPABASE_SERVICE_KEY.split(".")[1], "base64").toString());
console.log("role =", c.role, "| ref =", c.ref ? "presente" : "absente");'
```

Attendu : `role = service_role`. La reference de projet lue dans la meme charge
donne l'URL HTTP du projet : `https://<ref>.supabase.co`.

---

## 3. Pieges rencontres, et leur parade

### `SUPABASE_URL` attend une URL HTTP, pas un DSN Postgres

La page Supabase propose les deux cote a cote. Coller la chaine de connexion sous
`SUPABASE_URL` fait echouer le client, et surtout **fait entrer le mot de passe de
la base dans une variable qu'on manipule sans y penser**. C'est ce qui s'est produit
le 2 septembre : la valeur s'est retrouvee dans `.env.example`, fichier **suivi par
git**. Detectee avant tout commit, donc jamais partie sur le distant.

Parade : deux variables aux noms distincts, `SUPABASE_URL` (HTTP, pour le produit)
et `SUPABASE_DB_URL` (DSN, pour les migrations seulement), toutes deux presentes
dans `.env.example` avec un commentaire qui dit laquelle porte un mot de passe.

### Le type `Database` de Supabase exige `Relationships`

`GenericTable` de postgrest-js impose `Row`, `Insert`, `Update` **et**
`Relationships`. Si `Relationships` manque, la contrainte de generique echoue en
silence : toutes les lignes sont typees `never`, chaque requete passe le typecheck,
et plus rien n'est verifie. Le symptome est trompeur — des erreurs
`not assignable to type 'never'` sur les `insert`, qui font croire a un probleme
de donnees.

Parade : `Relationships: [];` sur chaque table de `src/lib/base-de-donnees.ts`, plus
`__InternalSupabase: { PostgrestVersion: "12" }` a la racine du type.

---

## 4. Gemini — les trois pieges qui ont coute la journee du 2 septembre 2026

### Un identifiant de modele fige finit par renvoyer 404

`gemini-2.5-flash`, ecrit en dur dans l'adaptateur, renvoyait **404** le jour meme
ou il a ete ecrit : le modele n'est plus servi. Le produit aurait echoue a la
premiere requete, en production, sans que rien ne l'annonce.

Parade : `gemini-flash-latest`, un alias qui suit le flash courant, en tete d'une
chaine de repli. Et `npm run modeles` avant chaque session pour voir ce que la cle
sert reellement.

### Gemini 3 exige une `thoughtSignature` sur les appels d'outil

Quand le modele rend un `functionCall`, la **part** qui le porte contient une
`thoughtSignature`. Elle doit revenir **a l'identique** dans l'historique du tour
suivant, sinon :

```
400 Function call is missing a thought_signature in functionCall parts.
    This is required for tools to work correctly.
```

Deux consequences non evidentes :

- il faut lire `morceau.candidates[0].content.parts` et **non** le raccourci
  `morceau.functionCalls`, qui perd la signature ;
- l'interface neutre `AppelOutil` porte donc un champ `opaque`, jamais interprete,
  simplement reemis. Anthropic n'en a pas besoin.

### Couper la reflexion tronque les reponses, et casse les outils

`thinkingConfig: { thinkingBudget: 0 }` fait gagner en latence, mais les jetons de
reflexion se prelevent sur `maxOutputTokens` : **par defaut, le modele epuisait son
budget a penser et ne rendait que 14 a 60 caracteres.**

Mais la reflexion est **obligatoire des qu'il y a des outils** — c'est elle qui
produit la `thoughtSignature`. Regle retenue : reflexion coupee sur un tour sans
outil, laissee active des qu'il y en a. Certains modeles refusent en plus le
reglage par un 400 ; on retente alors sans lui.

### Les 503 « high demand » sont frequents et imprevisibles

Trois modeles sur cinq en ont renvoye au moins un en quelques minutes, dont un
apres **39 s d'attente**. Un seul modele en dur, c'est une demonstration qui meurt
devant quelqu'un un samedi apres-midi.

Parade : chaine de repli `gemini-flash-latest` → `gemini-3.8-flash` →
`gemini-3.6-flash`, chaque tentative bornee a 25 s par un `AbortSignal.timeout`.
Trois modeles a 25 s tiennent dans la minute d'une fonction ; un seul modele sans
borne peut la depasser a lui seul.

**Regle de correction** : on ne bascule sur le modele suivant que si **aucun
fragment n'a encore ete diffuse**. Un fragment deja affiche chez la personne
serait duplique par une reprise.

---

## 5. V1 — REPONDUE : la boucle d'outils tient sur Vercel

Route de mesure : `POST /api/verification-boucle`. **Supprimee depuis**, la mesure
etant acquise : un banc qui survit a sa question devient du code que personne ne
relit et que la CI construit quand meme.

**Mesures du 2 septembre 2026 sur `https://mira-five-rosy.vercel.app`**, region
`iad1`, trois tirs consecutifs :

| Tir | HTTP | En-tetes | 1er octet | Total client | Tours serveur | Allers-retours |
|---|---|---|---|---|---|---|
| 1 | 200 | 6 305 ms | 6 310 ms | 9 385 ms | 5 446 / 1 906 / 1 182 | 2 |
| 2 | 200 | 2 275 ms | 2 281 ms | 4 910 ms | 1 941 / 1 155 / 1 482 | 2 |
| 3 | 200 | 2 130 ms | 2 139 ms | 5 026 ms | 1 811 / 1 657 / 1 236 | 2 |

**Reponse : OUI, avec deux allers-retours d'outil.** La premiere branche de
`PLAN_DEVELOPPEMENT.md` §3 s'applique, le plan se deroule tel qu'ecrit.

Trois enseignements au passage :

- **Le deploye est deux a trois fois plus rapide que le local** (4,6 a 8,5 s
  cote serveur contre 10,8 a 18,0 s). La region `iad1` est bien plus proche des
  points d'entree de l'API que la connexion du poste. Mesurer en local aurait
  donne une reponse pessimiste et fausse.
- **Vercel ne tamponne pas notre flux NDJSON** : l'ecart entre premier octet et
  fin de flux est de l'ordre de 2,7 s, les evenements arrivent au fil de l'eau.
  Les en-tetes `Cache-Control: no-transform` et `X-Accel-Buffering: no` font
  leur travail.
- **Supabase repond depuis Vercel** : la route `/api/chat` a rendu un en-tete
  `X-Conversation`, donc la session a ete creee et la conversation ecrite avant
  meme l'appel au modele.

---

## 6. Le quota Gemini gratuit : 20 requetes par jour et par modele

C'est le chiffre structurant du projet, et il ne se decouvre qu'en lisant les
details d'un 429 :

```
GenerateRequestsPerDayPerProjectPerModel-FreeTier = 20
```

Pour l'obtenir sans consommer de quota — une requete rejetee ne coute rien :

```bash
node --env-file=.env.local -e '
(async () => {
  const r = await fetch("https://generativelanguage.googleapis.com/v1beta/models/gemini-flash-latest:generateContent", {
    method: "POST",
    headers: { "Content-Type": "application/json", "x-goog-api-key": process.env.GEMINI_API_KEY },
    body: JSON.stringify({ contents: [{ role: "user", parts: [{ text: "ok" }] }], generationConfig: { maxOutputTokens: 5 } }),
  });
  if (r.ok) return console.log("quota disponible");
  const j = await r.json();
  for (const b of j.error?.details ?? [])
    for (const v of b.violations ?? []) console.log(v.quotaId, "=", v.quotaValue);
})();'
```

**Le quota est par modele.** Le budget quotidien reel est donc
`20 x nombre de modeles utilisables`, ce qui justifie la longueur de la chaine
de repli — six modeles, soit environ **120 requetes par jour**.

### L'arithmetique de la seance du samedi

| | |
|---|---|
| Requetes disponibles par jour | ~120 |
| Appels modele par tour de conversation | 1 sans outil, 2 a 3 avec |
| Tours possibles dans la journee, **tous testeurs confondus** | ~60 a 80 |
| Dix testeurs | **6 a 8 tours chacun**, developpement compris |

**Le palier gratuit ne peut pas porter la seance du samedi.** Il porte le
developpement si l'on reste econome. C'est un plafond structurel, pas une
congestion passagere.

Etat des modeles constate le 2 septembre au soir : `gemini-2.5-flash`,
`gemini-2.5-flash-lite` et `gemini-2.5-pro` renvoient **404**, ils ne sont plus
servis. Les modeles 3.x et `gemma-4-31b-it` repondent.

---

## 7. REPONDU : la progressivite du streaming cote modele n'existe pas

**Vercel ne tamponne pas** (§5), c'est acquis. La question restante etait de savoir
qui regroupait les fragments : notre chaine, ou le fournisseur.

La mesure du 2 septembre en local montrait sept fragments dans un intervalle de
4 ms. Celle du 3 septembre **en deploye** (§11) a tranche : deux fragments a 130 ms
d'ecart, apres 31 secondes de silence. **C'est le fournisseur qui regroupe**, et il
le fait en fin de generation. Le streaming existe dans notre code et n'existe pas a
l'ecran.

Reste a comparer avec Anthropic, seul levier connu sur ce chiffre — c'est le
levier n°2 de `DIRECTION_DESIGN.md` §1, et il attend la cle.

---

## 8. J2 — l'epreuve des cinq formulations

Menee le 2 septembre 2026 a travers le vrai chemin : vrai prompt systeme, vrais
outils, vraies ecritures en base. Une seule passe scriptee plutot qu'un
tatonnement dans l'interface — chaque essai consomme du quota (§6).

| # | Formulation | Outil appele | Verdict |
|---|---|---|---|
| 1 | j'ai pas de beige, j'ai que du noir comme pantalon | `enregistrer_vetement({couleur:"noir",type:"pantalon"})` | attendu |
| 2 | mes sneakers sont blanches | `enregistrer_vetement({type:"sneakers",couleur:"blanc"})` | attendu |
| 3 | je porte jamais de chemise | `mettre_a_jour_profil({jamais_porter:["chemise"]})` | **attendu — le critere du test etait faux** |
| 4 | j'ai un jean bleu et un jean noir | deux appels, un par piece | attendu |
| 5 | le pantalon beige je l'ai plus | aucun | **defaut reel** |

**Ecritures constatees** : 4 lignes `vetements` en `origine = 'conversation'`,
1 ligne `profils` avec `jamais_porter = ["chemise"]`.

### Le cas 3 n'etait pas un echec

« je porte jamais de chemise » est une preference durable, pas une piece
possedee : `mettre_a_jour_profil` est le bon outil. Le test comptait le
declenchement d'`enregistrer_vetement` et aurait fait corriger un
comportement correct. **Un critere de test mal pose fabrique une regression.**

### Le cas 5 a revele deux manques

Aucun outil ne permettait de **retirer** une piece. Pire : Mira a repondu
« C'est note » alors que rien n'avait ete ecrit — exactement l'interdit de la
convention, ne jamais confirmer ce qui n'est pas ecrit. L'interface aurait
ensuite persiste ce mensonge en affichant une garde-robe inchangee.

Deux corrections, verifiees ensemble :

- outil `oublier_vetement`, qui rend le **nombre reel de lignes supprimees** et
  `ok:false` si rien ne correspondait — sans ce compte, le modele confirmerait
  un retrait qui n'a rien retire ;
- regle 5 du prompt systeme : ne jamais dire « c'est note » sans avoir appele
  l'outil correspondant, ni si celui-ci a rendu `ok:false`.

**Verification apres correction**, deux tours dans une meme session :

```
« jai un pantalon beige et une chemise blanche »
  -> enregistrer_vetement({couleur:"beige",type:"pantalon"})
  -> enregistrer_vetement({couleur:"blanc",type:"chemise"})
« le pantalon beige je lai plus »
  -> oublier_vetement({type:"pantalon",couleur:"beige"})
  Mira : « Il te reste quoi comme bas pour aller avec la chemise blanche ? »
```

Garde-robe finale : la chemise blanche seule. Le pantalon est parti, et Mira
n'affirme plus rien qu'elle n'ait enregistre.

---

## 9. Economie de quota pendant le developpement

`proposer_tenue` est un **outil terminal** : son resultat n'est pas renvoye au
modele pour une reponse de plus. La carte porte deja tout le contenu, et faire
reparler le modele ajouterait un troisieme appel par tour. Sur 20 requetes par
jour et par modele, ce n'est pas une micro-optimisation, c'est un tiers du
budget d'un tour.

Regles suivies pendant le J2 :

- une seule passe scriptee par epreuve, jamais de tatonnement interactif ;
- les tests passent par le serveur local, mais consomment le meme quota que la
  production — il n'y a pas de mode gratuit pour developper ;
- une requete rejetee en 429 ne consomme rien : sonder le quota est gratuit.

---

## 10. Pre-remplir la session de demonstration

Une demonstration lancee sur un ecran vide ne montre pas la memoire, qui est
precisement l'argument du produit. Le script `scripts/pre-remplir-demo.mjs`
ecrit neuf pieces de garde-robe et trois looks sur une session existante.

### Le piege : le cookie est httpOnly

On ne choisit pas la session depuis le navigateur, et on ne la fabrique pas non
plus : le cookie `mira_session` est `httpOnly`, donc invisible et non modifiable
depuis la page. La sequence est donc **l'inverse de l'intuition** — la personne
ouvre l'application d'abord, ce qui cree sa session, et on remplit ensuite.

```bash
# 1. Le testeur ouvre l'application sur son telephone (accueil -> Commencer).
#    La session existe des que le profil express se termine ou se passe.

# 2. Retrouver sa session. N'ecrit rien.
npm run demo
#    Sessions les plus recentes :
#      1d64d256-6379-4215-bc77-8548e6a906c3   dernier acces 2026-09-02T22:27:17Z
#      ...

# 3. La remplir.
npm run demo -- 1d64d256-6379-4215-bc77-8548e6a906c3
#    Session ... remplie : 9 pieces, 3 looks.
#    Retires avant reecriture : 0 pieces, 0 looks (...)
```

### Rejouable, et sans effacer le travail du modele

Le script retire ses propres semis avant de reecrire, jamais toute la session.
Les deux marqueurs qui les distinguent :

| Marqueur | Pourquoi il est sur |
|---|---|
| `vetements.origine = 'saisie'` | Le modele ecrit toujours `'conversation'`, et aucune interface n'ecrit `'saisie'`. |
| `looks.conversation_id is null` | `proposer_tenue` rattache toujours son look a la conversation en cours. |

Verifie le 3 septembre 2026 : second passage sur la meme session, « Retires
avant reecriture : 9 pieces, 3 looks », et le look issu d'une vraie conversation
(« Bord de mer au coucher de soleil ») toujours present dans « Mes looks ».

### Les looks sont inseres un par un

Un `insert` groupe leur donne le meme `cree_le` a la milliseconde pres, et
« Mes looks » trie dessus : l'ordre affiche devient arbitraire. Le script les
insere du plus ancien au plus recent, dans l'ordre inverse de leur declaration.

---

## 11. La latence reelle d'un tour, mesuree le 3 septembre 2026

Chiffre structurant, et il contredit ce que V1 laissait croire.

**Methode** : `curl -sN` sur `https://mira-five-rosy.vercel.app/api/chat`, un
horodatage par ligne NDJSON recue, sur une session neuve.

| Tour | 1er evenement | Contenu | Total |
|---|---|---|---|
| « propose-moi direct une tenue », 2 pieces mentionnees | **21,5 s** | aucun texte : 2 `enregistrer_vetement`, `proposer_tenue`, `look` | 22,5 s |
| « je sors demain soir » | **47 s** | `Aucun modele disponible` — chaine de repli epuisee | 47 s |
| meme message, rejoue | — | 2 fragments de texte, question de cadrage | — |
| « dans un bar a vin avec des amis » | **31,2 s** | 2 fragments de texte a 130 ms d'ecart, puis `proposer_tenue` | 32,6 s |

**Trois conclusions.**

1. **Le premier caractere arrive entre 21 et 31 secondes.** `PLAN_DEVELOPPEMENT.md`
   §8 fixait le seuil a deux secondes. On est dix a quinze fois au-dessus. Les
   mesures V1 du 2 septembre (2,1 a 6,3 s) ne sont pas comparables : outil
   factice, prompt minimal, pas de profil ni de garde-robe injectes.
2. **La progressivite du streaming cote modele n'existe pas** — le point ouvert
   du journal est repondu, negativement. Deux fragments a 130 ms d'ecart ne sont
   pas du streaming, c'est un envoi groupe en fin de generation.
3. **Un tour sur quatre echoue** en epuisant la chaine de repli, et reussit au
   coup suivant.

**Cause** : la reflexion est obligatoire des qu'il y a des outils, puisque c'est
elle qui produit la `thoughtSignature` (§4, et `src/lib/fournisseur-gemini.ts`).
Les outils sont toujours declares. Chaque tour paye donc la latence complete de
reflexion avant d'emettre quoi que ce soit.

**Consequence de design, pas de code** : l'attente ne peut pas etre raccourcie
d'ici dimanche, elle est donc devenue un moment de personnage — le portrait de
Mira qui reflechit, voir `DIRECTION_DESIGN.md` §3 et §5.

**A comparer avec Anthropic** des que la cle est chargee, sur ces deux memes
tours. C'est le seul levier connu sur ce chiffre.

---

## 12. A completer

- Remesurer la progressivite du streaming en deploye sur un tour sans outil (§7).
- Comparer avec Anthropic une fois la cle chargee.
- Deploiement Vercel : la configuration a fonctionne du premier coup une fois le
  bon commit construit. Le premier build avait echoue sur `4ae6684`, commit
  anterieur a la fusion, ou le depot ne contenait que `docs/` — donc pas de
  `package.json`, donc « No Next.js version detected ». Ce n'etait pas un
  probleme de configuration.
