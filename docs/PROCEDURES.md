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

## 5. V1 — la boucle d'outils, mesuree en local

Route de mesure : `POST /api/verification-boucle` (a supprimer une fois la mesure
en deploye consignee).

```bash
npm run dev
curl -s -X POST http://localhost:3000/api/verification-boucle
```

**Resultats du 2 septembre 2026, en local**, trois tirs apres un tir de chauffe :

| Tir | Total | Tour 1 / 2 / 3 | Allers-retours |
|---|---|---|---|
| 1 | 17 973 ms | 3 028 / 4 717 / 10 227 | 2 |
| 2 | 11 982 ms | 8 143 / 2 045 / 1 794 | 2 |
| 3 | 10 822 ms | 6 833 / 2 186 / 1 803 | 2 |

**Trois tirs sur trois reussis, deux allers-retours d'outil a chaque fois.**
De 10,8 a 18,0 s — largement sous la minute d'une fonction Vercel.

**Ce que cette mesure ne prouve pas.** Elle est locale : ni la duree maximale de
fonction, ni le tamponnage du proxy Vercel n'y sont eprouves. La reponse a V1
n'est acquise qu'une fois la meme mesure faite en deploye. Elle rend simplement
l'issue favorable probable, la ou les premieres mesures de la journee la
rendaient improbable.

---

## 6. Point ouvert : le streaming n'a pas paru progressif

Mesure du 2 septembre, pendant une periode manifestement congestionnee : sur un
tour sans outil, sept fragments sont arrives **dans un intervalle de 4 ms**, a
12,65 s. Le decoupage existe, la progressivite non.

Le test qui aurait separe « le fournisseur regroupe » de « le SDK regroupe » —
un appel brut sur `?alt=sse` — a lui-meme pris un 503 apres 39 s.

C'est le levier n°2 de `DIRECTION_DESIGN.md` §1 et la priorite n°2 de
`PLAN_DEVELOPPEMENT.md` §8. **A remesurer hors congestion avant d'en conclure quoi
que ce soit**, et a comparer avec Anthropic quand la cle sera chargee.

---

## 7. A completer

- **V1 en deploye** — en attente de H3. C'est la mesure qui fait foi.
- Deploiement Vercel : commandes et variables d'environnement.
- Epreuve des cinq formulations de `enregistrer_vetement` (J2). Premier signal
  encourageant : sur `j'ai pas de beige, j'ai que du noir comme pantalon`, les
  trois modeles testes ont appele l'outil avec
  `{"type":"pantalon","couleur":"noir"}`.
