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

## 4. A completer

- **V1** — mesure de la boucle d'outils en streaming sur Vercel : en attente de H1
  (cle Gemini) et H3 (deploiement). C'est la premiere chose a consigner ici ensuite.
- Deploiement Vercel : commandes et variables d'environnement.
- Epreuve des cinq formulations de `enregistrer_vetement` (J2).
