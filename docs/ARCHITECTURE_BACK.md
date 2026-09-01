# Mira — Architecture back

Dérivé de `PLAN_MVP.md` et `CAS_D_USAGE.md`. Décrit le serveur tel qu'il doit être écrit
pendant le sprint : ni plus, ni ailleurs.

**Il n'y a pas de backend séparé.** Le « back » de Mira est l'ensemble des route handlers
Next.js exécutés sur Vercel, plus Supabase et le moteur de try-on. La convention Sprintalys
qui décrit une arborescence NestJS (`modules/`, `entities/`, `*.controller.ts`) ne
s'applique donc pas ici : elle décrit un serveur qui n'existe pas dans ce projet. Tout le
reste des conventions tient.

---

## 1. La règle qui tient tout le reste

**Le navigateur ne parle jamais à Supabase.** Aucun client Supabase côté navigateur, aucune
clé anon exposée, aucun accès direct au Storage en écriture. Tout passe par une route
serveur qui détient la service key et qui filtre elle-même sur le tenant.

C'est ce qui rend l'absence de RLS tenable. Dès qu'un accès client direct apparaît quelque
part, l'isolation multi-tenant n'existe plus — il n'y a aucune seconde ligne de défense.

**Corollaire, jamais négociable : un `tenant_id` envoyé par le client n'est jamais utilisé.**
Il est toujours re-résolu côté serveur, par l'un des deux seuls chemins autorisés :

| Contexte | Résolution | Usage |
|---|---|---|
| Dashboard | Clerk → `clerk_user_id` → `tenants.id` | Toutes les écritures du styliste |
| Page publique | `slug` de l'URL → `tenants.id` | Lectures publiques et création d'une génération |

Une requête qui ne passe par aucun des deux n'a pas de tenant, donc pas de droit d'écrire.

---

## 2. Arborescence

```
src/
  app/
    (dashboard)/            écrans styliste, authentifiés Clerk
    [slug]/                 page publique
    api/
      tenants/route.ts                 POST   création d'espace
      tenants/slug/route.ts            GET    disponibilité d'un slug
      designs/route.ts                 GET POST
      designs/[id]/route.ts            PATCH DELETE
      generations/route.ts             POST   soumission
      generations/[id]/route.ts        GET    statut
  server/                   code serveur exclusivement, jamais importé par un composant client
    services/               tenants · designs · generations · file · consentements · purge
    data/                   client Supabase service, requêtes SQL et RPC
    engines/                interface moteur + adaptateurs + sélection
    config/                 env validé, slugs réservés, version des CGU
  lib/                      utilitaires réellement partagés navigateur/serveur
supabase/
  migrations/               SQL versionné, appliqué par la CLI
```

Chaque fichier de `src/server/` commence par `import 'server-only'`. C'est la garantie
mécanique de la règle du §1 : un import depuis un composant client casse le build au lieu
de fuiter la service key dans le bundle.

Les routes ne contiennent que du HTTP : lecture du corps, validation, résolution du tenant,
appel d'un service, mise en forme de la réponse. Aucune requête Supabase dans un fichier
`route.ts`.

---

## 3. Contrat des routes

| Route | Méthode | Auth | Effet |
|---|---|---|---|
| `/api/tenants` | POST | Clerk | Crée le tenant. Normalise et vérifie le slug (format, réservation, unicité). |
| `/api/tenants/slug` | GET | Clerk | Disponibilité d'un slug, pour la saisie assistée. Ne réserve rien. |
| `/api/designs` | GET · POST | Clerk | Liste et crée les modèles du tenant résolu. |
| `/api/designs/[id]` | PATCH · DELETE | Clerk | Modifie ou supprime, **après vérification que le modèle appartient au tenant résolu**. |
| `/api/generations` | POST | Publique | Crée `generations` + `consentements`, tente une promotion, rend l'identifiant. |
| `/api/generations/[id]` | GET | Publique | Réconcilie la file puis rend l'état de cette génération. |

**Deux pièges Next.js à traiter dès le J1**, sinon ils se paient au J3 :

- La route de statut doit être explicitement dynamique (`export const dynamic = 'force-dynamic'`).
  Une réponse GET mise en cache fige l'état à `en_attente` pour toujours, et le symptôme
  ressemble exactement à une génération perdue.
- La route de soumission doit rester **courte**. Elle écrit, soumet, répond. Elle n'attend
  jamais un résultat : c'est précisément ce que le plan a écarté.

Forme d'erreur unique : `{ erreur: { code, message } }`, `code` stable et exploitable en
journal, `message` affichable.

---

## 4. Chaîne asynchrone

### Automate

| Statut | Posé par | Condition |
|---|---|---|
| `en_attente` | Route de soumission | À la création, avant tout appel au moteur |
| `en_cours` | Promotion en tête de file | Aucune autre génération `en_cours` |
| `termine` | Relève d'un résultat | Le moteur a rendu une image |
| `echoue` | Relève d'une erreur, ou expiration | Erreur moteur, format refusé, ou `en_cours` trop ancienne |

`termine` et `echoue` sont terminaux et déclenchent la purge (§6).

### Soumission — `POST /api/generations`

1. Résoudre le tenant par le slug, vérifier que le `design_id` lui appartient.
2. Valider la photo (type, poids) **avant** tout dépôt.
3. Déposer la photo client dans le dépôt privé.
4. Insérer `generations` en `en_attente` et `consentements` dans la **même transaction** :
   une génération sans preuve de consentement ne doit pas pouvoir exister.
5. Tenter une promotion (§5). Si la file était libre, la génération part immédiatement.
6. Répondre l'identifiant. Sans attendre le moteur.

### Relève — `GET /api/generations/[id]`

Chaque appel exécute la même passe de réconciliation, quel que soit l'appelant :

1. Expirer les `en_cours` plus anciennes que le délai maximal → `echoue`.
2. Pour la génération en tête de file uniquement, interroger le moteur avec son `event_id`
   et poser l'état terminal s'il y en a un.
3. Promouvoir la suivante si la place est libre.
4. Purger les photos sources des lignes terminales qui en ont encore une.
5. Rendre l'état de la génération demandée, et sa position si elle est en attente.

Le moteur n'est interrogé **que pour la tête de file** : dix clients qui interrogent toutes
les 2 s ne doivent pas produire dix appels au moteur.

---

## 5. La file en série

Le moteur gratuit ne traite qu'un job à la fois. La file n'est pas un confort d'affichage :
c'est ce qui empêche d'envoyer deux jobs à un GPU qui n'en prend qu'un.

**Il n'y a aucun processus permanent sur Vercel.** Rien ne se déclenche « quand un job se
termine » : la file n'avance que lorsqu'une requête arrive. C'est pourquoi la réconciliation
du §4 est portée par la route de statut et non par un travailleur — et pourquoi elle traite
toute la file, pas seulement la ligne de l'appelant. Un client qui ferme son onglet pendant
que son job tourne ne doit pas bloquer ceux qui attendent derrière : ce sont leurs propres
interrogations qui débloquent la file, et l'expiration qui tranche si plus personne n'écoute.

La promotion est **atomique côté base**, dans une fonction Postgres appelée en RPC. Deux
requêtes simultanées ne doivent jamais promouvoir deux générations.

```sql
create or replace function promouvoir_prochaine_generation()
returns generations
language plpgsql
as $$
declare
  suivante generations;
begin
  -- Sérialise les promotions concurrentes : sans ce verrou, deux requêtes
  -- passent le test d'occupation en même temps et saturent le moteur.
  perform pg_advisory_xact_lock(hashtext('mira:file'));

  if exists (select 1 from generations where statut = 'en_cours') then
    return null;
  end if;

  update generations
     set statut = 'en_cours', started_at = now()
   where id = (
     select id from generations
      where statut = 'en_attente'
      order by created_at
      limit 1
   )
  returning * into suivante;

  return suivante;
end;
$$;
```

La soumission au moteur a lieu **après** la promotion, et l'`event_id` rendu est écrit
aussitôt. Si l'écriture de l'`event_id` échoue, la ligne reste `en_cours` sans identifiant :
l'expiration la rattrapera, ce qui est le comportement voulu — bruyant, pas silencieux.

**Position affichée** : nombre de `en_attente` plus anciennes, calculé à la lecture. Aucune
colonne de position, qui serait fausse dès la première suppression.

**Ce mécanisme suppose la réponse favorable du J0** : un `event_id` Gradio interrogeable
plusieurs fois, sans connexion maintenue. Si la réponse est non, aucun aménagement ne sauve
ce schéma sur Vercel — il faut un processus hébergé ailleurs qui tient la connexion, et la
base reste la file. Le contrat des routes ne change pas ; seul l'exécutant change.

### Ajout de schéma nécessaire

Le modèle du plan ne permet pas d'écrire l'expiration : il n'y a aucune date de démarrage.
Ajouter **`generations.started_at`**. Sans elle, une génération bloquée en `en_cours` est
indistinguable d'une génération qui vient de partir, et la file ne se débloque jamais.

---

## 6. Storage et purge

| Dépôt | Accès | Contenu |
|---|---|---|
| `logos` | Public | Logos des tenants |
| `designs` | Public | Photos de vêtements, affichées à tous |
| `photos-clients` | **Privé** | Photos envoyées, éphémères |
| `resultats` | **Privé**, URL signée à durée courte | Rendus |

Les résultats sont des visages de personnes réelles : un dépôt public annulerait la
protection appliquée à la photo source.

**Purge — l'ordre est la règle** : supprimer l'objet dans le Storage **d'abord**, mettre
`photo_client_url` à `null` **ensuite**. Dans l'autre sens, une panne entre les deux
opérations laisse un fichier sans pointeur, invisible et jamais supprimé.

La purge s'applique aux deux états terminaux, `termine` **et** `echoue` : ce sont les
générations ratées qui s'accumuleront. Une suppression qui échoue laisse la colonne non
nulle sur une ligne terminale — c'est le cas que rattrape l'étape 4 de la réconciliation,
et le motif de journal `[mira:purge]` permet de le voir.

---

## 7. Moteurs de try-on

Une interface, deux implémentations, aucune connaissance de Gradio hors de `server/engines/`.

```ts
soumettre(photoClient: Blob, photoVetement: string): Promise<{ eventId: string }>
relever(eventId: string): Promise<
  | { statut: 'en_cours' }
  | { statut: 'termine'; image: Blob }
  | { statut: 'echoue'; erreur: string }
>
```

Le moteur actif est choisi par variable d'environnement, le moteur de secours est configuré
et **testé à la main dès le J1** — un Space endormi un vendredi après-midi est le scénario
le plus probable de la semaine. La colonne `generations.moteur` enregistre lequel a produit
chaque ligne : sans elle, on ne saura pas attribuer les échecs du vendredi.

Un échec du moteur remonte un message exploitable dans `generations.erreur`, jamais un
booléen. Tout échec est journalisé sous un motif stable et greppable, `[mira:moteur]`.

---

## 8. Configuration

Variables lues et **validées au démarrage**, en échouant bruyamment si l'une manque :

```
CLERK_SECRET_KEY
NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY
SUPABASE_URL
SUPABASE_SERVICE_ROLE_KEY
MOTEUR_ACTIF                 identifiant du moteur principal
MOTEUR_SECOURS               identifiant du moteur de repli
HF_TOKEN                     si le Space dupliqué l'exige
GENERATION_DELAI_MAX         secondes avant expiration d'un en_cours
CGU_VERSION                  écrite dans consentements
```

Aucune valeur secrète ne porte le préfixe `NEXT_PUBLIC_`. La service key n'apparaît que
dans `src/server/data/`.

---

## 9. Base de données

Le SQL vit dans `supabase/migrations/`, versionné, appliqué par la CLI — jamais tapé à la
main dans l'interface Supabase, sinon l'environnement du vendredi ne se reproduit pas.

Index utiles dès la création, la file les sollicite à chaque interrogation :
`generations(statut, created_at)`, `generations(tenant_id)`, `designs(tenant_id, ordre)`,
`tenants(slug)` unique, `tenants(clerk_user_id)`.

La liste des slugs réservés vit dans `server/config/`, pas en base : elle grandit avec les
routes de l'application, et une route ajoutée sans mise à jour de la liste est un slug déjà
attribué qui casse l'application.

---

## 10. Ce que le back ne fait pas

Pas de RLS, pas de compte client final, pas de back-office, pas de travailleur, pas de
tâche planifiée, pas de courtier de messages, pas de webhook entrant, pas de quota. La file
est une table, l'ordonnanceur est la requête de statut.

---

## 11. Points ouverts

- **Réponse du J0** sur l'interrogation répétée de l'`event_id` : décide si le §5 tient tel
  quel ou s'il faut un exécutant hébergé hors Vercel.
- **Valeur de `GENERATION_DELAI_MAX`** : à fixer après le chronométrage du J0, une marge
  au-dessus de la pire latence observée.
- **Bascule automatique vers le moteur de secours** en cas d'échec de soumission, ou
  bascule manuelle par variable d'environnement seule, comme prévu au plan.
- **Suppression d'un modèle référencé par des générations** : reprise du point ouvert de
  `CAS_D_USAGE.md`, c'est une contrainte de clé étrangère à trancher avant la migration.
