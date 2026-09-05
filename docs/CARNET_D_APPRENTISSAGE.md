# Mira — Carnet d'apprentissage

Ce document explique **comment un modele de langage est reellement appele**, en prenant
Mira comme cas d'ecole. Il est ecrit pour quelqu'un qui n'a jamais integre de modele et
qui veut comprendre ce que son code fait vraiment — pas pour justifier une decision
d'architecture, ce role revient a `ARCHITECTURE.md`.

Chaque notion est rattachee a un fichier et une ligne du depot. Ouvre-les en lisant :
c'est la seule facon de ne pas retenir une image approximative.

**Ce carnet ne dirige rien.** Il decrit le code tel qu'il est, il ne demande aucun
changement. Si le produit evolue et que ce document devient faux, c'est le document qui a
tort — il se corrige, il ne freine pas.

---

## Sommaire

1. Le malentendu de depart : le modele n'a pas de memoire
2. Anatomie d'un appel : les quatre entrees
3. Ce que le modele rend : du texte, ou une demande
4. **L'aller-retour** — la notion centrale
5. Le compte exact des appels dans un tour de Mira
6. Pourquoi la boucle est bornee
7. L'outil terminal
8. Le streaming : ce qui coule vraiment
9. Les jetons, et le bug qui les a rendus visibles
10. Ce que Gemini fait autrement, et pourquoi il y a un adaptateur
11. Prompt systeme contre historique : la distinction qui evite un bug lent
12. Ce que ca coute
13. Glossaire
14. Les six idees a retenir

---

## 1. Le malentendu de depart : le modele n'a pas de memoire

C'est le point qui change tout le reste, et celui qu'on comprend le plus tard.

**Un modele de langage ne se souvient de rien entre deux appels.** Il n'y a pas de session
ouverte du cote de Google ou d'Anthropic, pas d'objet « conversation » qui vit sur leur
serveur. Chaque appel est une requete HTTP complete et independante, qui contient
*l'integralite* de ce que le modele doit savoir pour repondre.

La consequence est brutale et libere une fois admise : **la conversation est une illusion
que ton serveur reconstruit a chaque tour**. Quand quelqu'un ecrit son cinquieme message a
Mira, le code relit les cinq messages en base et les renvoie tous, du premier au dernier,
dans la meme requete.

C'est exactement ce que fait `src/app/api/chat/route.ts:48-54` :

```ts
db.from("messages").select("role, contenu")
  .eq("conversation_id", conversationId).order("cree_le", { ascending: true }),
```

On relit tout, a chaque fois, dans l'ordre. Puis `route.ts:57-61` transforme ces lignes de
base en une liste de tours que le modele comprend.

Deux choses en decoulent immediatement :

- **La base de donnees n'est pas un journal, c'est la memoire elle-meme.** Si une ligne
  n'est pas ecrite dans `messages`, elle n'a jamais existe pour le modele. C'est pour ca
  que `route.ts:46` ecrit le message utilisateur *avant* d'appeler le modele.
- **Une conversation coute de plus en plus cher a mesure qu'elle s'allonge**, puisqu'on
  renvoie tout depuis le debut a chaque tour. Ce n'est pas un probleme sur une
  demonstration de dix messages ; c'en est un a l'echelle, et c'est la que naissent les
  techniques de resume d'historique dont on n'a pas besoin ici.

---

## 2. Anatomie d'un appel : les quatre entrees

Un appel a un modele, chez n'importe quel fournisseur, se ramene a quatre entrees. Elles
sont visibles telles quelles dans l'interface `Fournisseur` de `src/lib/modele.ts:47-60` :

```ts
repondre(
  params: {
    systeme: string;        // 1. les instructions permanentes
    historique: Tour[];     // 2. la conversation, du debut a maintenant
    outils?: OutilDeclare[];// 3. ce que le modele a le droit de demander
    maxJetons?: number;     // 4. le plafond de la reponse
  },
  surTexte: (fragment: string) => void,
): Promise<ReponseModele>;
```

**1. Le prompt systeme** — des instructions qui ne sont pas de la conversation. Le modele
les traite comme un cadre, pas comme quelque chose qu'on lui a dit. C'est
`src/config/prompt-systeme.ts` en entier : la personnalite de Mira, les cinq interdits,
quand appeler quel outil. C'est le fichier le plus important du depot, et c'est le seul
qu'on modifie pour changer le comportement du produit sans toucher a une ligne de logique.

**2. L'historique** — la suite ordonnee des tours. Attention : un « tour » n'est pas
seulement `utilisateur` ou `assistant`. Il y en a un troisieme, et c'est la que se joue
l'aller-retour (`modele.ts:37-40`) :

```ts
export type Tour =
  | { role: "user"; texte: string }
  | { role: "assistant"; texte: string; appels: AppelOutil[] }
  | { role: "outil"; resultats: ResultatOutil[] };
```

Le role `outil` est un tour a part entiere dans la conversation. Ce n'est pas une
metadonnee : pour le modele, « le resultat de l'outil » est un message de la conversation
au meme titre que ce qu'a ecrit la personne.

**3. Les outils** — une liste de fonctions **decrites**, jamais executees par le modele.
C'est le point le plus contre-intuitif de la partie 3.

**4. Le plafond de jetons** — `maxJetons = 2048` par defaut dans
`src/lib/fournisseur-gemini.ts:104`. Voir la partie 9 : c'est lui qui a produit le bug le
plus deroutant du projet.

---

## 3. Ce que le modele rend : du texte, ou une demande

Un modele ne sait faire qu'une chose : produire une suite de mots. Il ne peut pas ecrire
en base, appeler une API, ni lire un fichier. **Il n'a aucune main sur le monde.**

Alors comment Mira enregistre-t-elle un vetement ?

Elle ne l'enregistre pas. Elle **demande** qu'on l'enregistre.

On lui a decrit quatre fonctions dans `src/lib/outils.ts:19-123`. Une description d'outil,
c'est un nom, une phrase qui dit quand l'utiliser, et la forme de ses arguments :

```ts
{
  nom: "enregistrer_vetement",
  description: "Enregistre une piece que la personne possede. A appeler DES QU'elle
    mentionne un vetement a elle, meme en passant [...]",
  schema: { type: "object", properties: { type: {...}, couleur: {...} }, required: ["type"] },
}
```

Le modele ne voit que ce texte. Il ne voit ni le corps de la fonction, ni Supabase, ni
qu'une ligne sera inseree. Quand la personne ecrit « j'ai un jean bleu », il rend une
reponse qui contient, au lieu de mots, une **demande structuree** :

```
appel : enregistrer_vetement { type: "pantalon", couleur: "bleu", style: "decontracte" }
```

C'est tout. Rien n'est encore ecrit. C'est **notre code** qui recoit cette demande et
decide d'y donner suite — `src/lib/outils.ts:139` :

```ts
export async function executer(appel: AppelOutil, ctx: Contexte): Promise<Effet> {
```

Le `switch` qui suit fait le vrai travail : l'insertion Supabase, avec le `session_id` qui
vient **du cookie et pas du modele**. C'est une garantie de securite gratuite : meme si le
modele demandait d'ecrire chez quelqu'un d'autre, il ne le pourrait pas, il n'a jamais eu
la main sur ce champ.

**Une reponse de modele contient donc du texte, des demandes d'outil, ou les deux.** C'est
exactement la forme de `ReponseModele` (`modele.ts:42-45`) :

```ts
export interface ReponseModele { texte: string; appels: AppelOutil[]; }
```

---

## 4. L'aller-retour — la notion centrale

Voila le concept qui manquait.

Reprenons. Le modele demande `enregistrer_vetement`. Notre code execute l'insertion et
obtient `{ ok: true }`. **Et maintenant ?**

Le modele, lui, ne sait toujours rien. Il a formule une demande et sa reponse s'est
arretee la. Il ignore si l'ecriture a reussi. Il n'a pas encore repondu a la personne.

Il faut donc **le rappeler**, en lui donnant cette fois l'historique augmente de deux
tours : sa propre demande, et le resultat. C'est ca, un aller-retour. Deux appels reseau
au modele, pour un seul message de l'utilisateur.

Dans `route.ts:77-93`, l'aller-retour tient en trois gestes :

```ts
// 1. on remet dans l'historique ce que le modele vient de demander
historique.push({ role: "assistant", texte: reponse.texte, appels: reponse.appels });

// 2. on execute pour de vrai, et on collecte les resultats
const effet = await executer(appel, { sessionId, conversationId });
resultats.push({ id: appel.id, nom: appel.nom, sortie: effet.sortie });

// 3. on ajoute les resultats comme un tour de conversation a part entiere
historique.push({ role: "outil", resultats });
```

Puis la boucle `for` recommence, et rappelle le modele avec cet historique plus long.

L'etape 1 surprend souvent : **pourquoi remettre dans l'historique une demande que le
modele vient de faire, alors qu'il devrait s'en souvenir ?** Parce qu'il ne s'en souvient
pas (partie 1). Au deuxieme appel, il redecouvre tout. Si on ne lui redonne pas sa propre
demande, le resultat d'outil qu'il recoit ne se rattache a rien — et la plupart des
fournisseurs repondent alors par une erreur.

Vu de haut, un tour de Mira ressemble a ceci :

```
  personne : "je vais a un mariage samedi, j'ai un costume bleu"
      |
      v
  [ecriture en base du message utilisateur]        <- avant l'appel, volontairement
      |
      v
  APPEL 1 --> modele
      |         texte : "Un mariage, d'accord."
      |         demandes : enregistrer_vetement{costume bleu}
      v
  notre code execute --> Supabase : INSERT vetements
      |         resultat : { ok: true }
      v
  APPEL 2 --> modele  (historique + demande + resultat)
      |         demande : proposer_tenue{ titre, pieces, palette, pourquoi }
      v
  notre code execute --> Supabase : INSERT looks
      |         outil TERMINAL --> on s'arrete la
      v
  [ecriture en base de la reponse assistant]
```

Le mot « boucle » du `CLAUDE.md` — « la conversation est une boucle, pas un appel » — ne
dit rien de plus que ca. Et l'erreur qu'il previent est precise : **une route qui rend la
main apres le premier appel affiche « Un mariage, d'accord. » et perd la tenue**, qui
n'avait meme pas encore ete demandee.

---

## 5. Le compte exact des appels dans un tour de Mira

Autant etre precis, parce que ce compte est ce qu'on paie.

`route.ts:16` et `route.ts:68` :

```ts
const ALLERS_RETOURS_MAX = 2;
for (let i = 0; i <= ALLERS_RETOURS_MAX; i++) {
```

`i` va de 0 a 2 inclus, soit **trois appels modele au maximum**, separes par **deux
allers-retours d'outil au maximum**. Un message d'utilisateur coute donc entre 1 et 3
appels reseau au modele.

- **1 appel** : Mira repond du texte, sans outil. Une question de cadrage, par exemple.
- **2 appels** : le cas courant. Un outil, puis la reponse.
- **3 appels** : deux vagues d'outils. Elle enregistre des vetements, prend connaissance
  du resultat, puis propose la tenue.

C'est la colonne « Tours serveur » de la mesure V1 consignee dans `PROCEDURES.md` §5 :
`5446 / 1906 / 1182` ms, trois nombres pour trois appels, dans un tour a deux
allers-retours.

**Ces trois nombres disent le compte, pas la duree.** V1 tournait sur un outil factice et
un prompt minimal, sans profil ni garde-robe injectes. Sur le produit reel, mesure le
3 septembre (`PROCEDURES.md` §11), le premier caractere arrive entre **21 et 31 secondes**
— dix a quinze fois au-dessus. La cause tient a la partie 9 : la reflexion est obligatoire
des qu'il y a des outils, les outils sont toujours declares, donc chaque tour paie la
latence complete de reflexion avant d'emettre quoi que ce soit. Lire V1 comme une mesure
de latence est l'erreur que ce projet a commise.

---

## 6. Pourquoi la boucle est bornee

Rien n'oblige le modele a s'arreter. Il peut demander un outil, recevoir le resultat, en
redemander un autre, indefiniment. Ce n'est pas theorique : un modele qui se trompe
d'outil et reessaie boucle tres bien tout seul.

Trois protections existent, a trois niveaux differents, et il est utile de voir qu'elles
ne se remplacent pas :

| Ou | Quoi | Contre quoi |
|---|---|---|
| `route.ts:16` | 3 appels modele maximum | une boucle d'outils sans fin |
| `fournisseur-gemini.ts:42` | 25 s par tentative | un modele sature qui ne repond jamais |
| `fournisseur-gemini.ts:47` | 45 s pour toute la chaine de repli | six modeles a 25 s = 2,5 minutes |
| `route.ts:11` | `maxDuration = 60` | la limite de la plateforme, qui coupe sans prevenir |

La derniere ligne n'est pas un choix mais un fait : une fonction Vercel est tuee au bout
d'une minute. Les trois autres bornes existent pour que ce couperet ne soit **jamais** ce
qui arrete Mira, parce qu'il arrive au pire moment et sans message.

---

## 7. L'outil terminal

Une subtilite qui a l'air d'un detail et qui vaut un tiers du budget quotidien.

Quand Mira appelle `proposer_tenue`, la carte affichee a l'ecran contient deja tout : le
titre, les pieces, la palette, le pourquoi. **Rappeler le modele pour qu'il commente sa
propre tenue serait un appel de plus pour rien.**

D'ou `outils.ts:17` :

```ts
export const TERMINAUX = new Set(["proposer_tenue"]);
```

et `route.ts:86-92` :

```ts
if (TERMINAUX.has(appel.nom)) terminal = true;
...
if (terminal) break;
```

On sort de la boucle sans faire l'aller-retour final. Un tour qui aurait coute 3 appels en
coute 2. Sur un palier gratuit plafonne a 20 requetes par jour et par modele, c'est un
tiers de tenues en plus dans la journee.

---

## 8. Le streaming : ce qui coule vraiment

Le streaming se comprend en le decoupant en trois tuyaux distincts, qui peuvent chacun
casser separement.

**Tuyau 1 — modele vers notre serveur.** `generateContentStream` au lieu de
`generateContent` (`fournisseur-gemini.ts:133`). La reponse arrive par morceaux, lus dans
`for await (const morceau of flux)`.

**Tuyau 2 — notre serveur vers le navigateur.** C'est `src/lib/flux.ts`. Le format retenu
est du **NDJSON** : un objet JSON par ligne. Pas du texte brut.

```ts
export type Evenement =
  | { type: "texte"; valeur: string }
  | { type: "outil"; nom: string; entree: unknown }
  | { type: "look"; look: unknown }
  | { type: "fin" }
  | { type: "erreur"; message: string };
```

La raison est ecrite dans le fichier et vaut d'etre comprise : si le serveur envoyait du
texte brut, le navigateur devrait **deviner** ou commence une carte de tenue dans la
reponse. Ce qui ramene a parser du markdown — qui casse au premier ecart de format, et qui
casse silencieusement. Avec des evenements types, une carte de tenue est un evenement
`look`, jamais une suite de caracteres a reconnaitre.

**Tuyau 3 — le navigateur.** `Conversation.tsx:137-149` : chaque evenement recu met a jour
l'etat React. Un evenement `texte` s'allonge au texte en cours, un evenement `look` remplit
la carte, un evenement `outil` signale qu'il faut relire la garde-robe, un evenement
`erreur` bascule le tour dans l'etat d'echec.

Deux pieges appris ici :

- **Un intermediaire peut tamponner le flux** et tout relacher a la fin — auquel cas le
  streaming existe cote code et n'existe pas a l'ecran. D'ou les en-tetes de
  `flux.ts:43-46` : `Cache-Control: no-transform` et `X-Accel-Buffering: no`. La
  verification V1 en deploye a montre que Vercel ne tamponne pas.
- **Mesurer le streaming en comptant les fragments ne prouve rien.** Sept fragments qui
  arrivent en 4 ms ne sont pas du streaming, c'est une reponse complete decoupee. Ce sont
  les *horodatages* qu'il faut lire. Cette erreur a ete commise dans ce projet et figure
  au `JOURNAL_DE_BORD.md`.

Et une raison de fond : le streaming ne rend rien plus rapide. La reponse complete arrive
au meme instant. Il change seulement le moment ou la personne voit **quelque chose** — la
difference entre « ca rame » et « ca reflechit ».

---

## 9. Les jetons, et le bug qui les a rendus visibles

Un modele ne lit pas des caracteres mais des **jetons** — des fragments de mots, environ
trois ou quatre caracteres en francais. On en compte de deux sortes, facturees a des prix
differents :

- les jetons **d'entree** : tout ce qu'on envoie. Prompt systeme + historique complet +
  descriptions d'outils. Chez Mira, les descriptions d'outils de `outils.ts` sont
  renvoyees a chaque appel : elles font partie du cout fixe de chaque tour.
- les jetons **de sortie** : ce que le modele produit, plafonne par `maxOutputTokens`.

Les modeles recents en ont une troisieme sorte : les jetons de **reflexion**. Le modele
« pense » avant de repondre, et cette pensee consomme des jetons.

C'est la qu'est ne le bug le plus deroutant du projet : **les reponses arrivaient
tronquees a 14 ou 60 caracteres**. Pas d'erreur, pas de message : juste une phrase coupee.

La cause : *les jetons de reflexion se prelevent sur `maxOutputTokens`*. Le modele
depensait son budget entier a reflechir, et il ne restait plus rien pour repondre.

Le correctif est `fournisseur-gemini.ts:123-124`, et sa forme est plus interessante que le
correctif lui-meme :

```ts
const aDesOutils = Boolean(outils?.length);
for (const reflexion of aDesOutils ? [true] : [false, true]) {
```

On ne coupe la reflexion **que sur un tour sans outil**. Parce que — voir la partie
suivante — c'est la reflexion qui produit la signature sans laquelle l'aller-retour est
refuse. Couper la reflexion partout aurait repare la troncature et casse la boucle
d'outils : le genre de correctif evident qui casse un cas qu'on n'avait pas vu.

---

## 10. Ce que Gemini fait autrement, et pourquoi il y a un adaptateur

Tous les fournisseurs font la meme chose. Aucun ne la fait pareil.

| | Anthropic | Gemini |
|---|---|---|
| Le tour du modele | `role: "assistant"` | `role: "model"` |
| Un resultat d'outil | un bloc `tool_result` | un tour de role `user` |
| Appariement demande / resultat | par **identifiant** | par **nom de fonction** |
| Schema d'outil | `input_schema` | `parametersJsonSchema` |
| Signature de reflexion | aucune | **obligatoire** |

D'ou le choix de `src/lib/modele.ts` : un historique dans une forme neutre, `Tour[]`, que
chaque adaptateur traduit vers son format. `fournisseur-gemini.ts:55` fait cette
traduction dans `versContents`. Changer de fournisseur, c'est changer une ligne dans
`src/lib/fournisseur.ts` — et rien d'autre. Sans cette couche, la forme d'appel d'outil de
Gemini se serait repandue dans les routes et jusqu'en base.

Deux pieges concrets, tous deux vecus :

**La `thoughtSignature`.** Gemini 3 renvoie, accrochee a chaque demande d'outil, une
donnee opaque. Au tour suivant, il faut la lui **renvoyer telle quelle**, sinon il repond
`400 Function call is missing a thought_signature` et l'aller-retour ne se fait jamais.
Elle voyage dans le champ `opaque` de `AppelOutil` (`modele.ts:28`), volontairement typee
`unknown` : le code neutre ne la lit jamais, il la transporte. C'est ce qui garde
l'interface independante du fournisseur.

Piege dans le piege : le SDK offre un raccourci `morceau.functionCalls` qui **perd la
signature**. Il faut lire les parts brutes (`fournisseur-gemini.ts:158`) :

```ts
for (const part of morceau.candidates?.[0]?.content?.parts ?? []) {
```

**Le repli entre modeles.** `fournisseur-gemini.ts:25` liste six modeles essayes dans
l'ordre. Mais avec une regle qui n'a rien d'evident (`fournisseur-gemini.ts:114 et 172`) :

```ts
let diffuse = false;
...
if (diffuse) throw e;
```

**Des qu'un fragment de texte est parti vers le navigateur, on n'a plus le droit de
basculer sur un autre modele** — la personne verrait le debut de deux reponses
differentes. Le repli n'est possible que tant que rien n'a ete montre. Une regle
qu'aucune documentation ne donne, et qui se decouvre en pensant a l'ecran plutot qu'au
code.

---

## 11. Prompt systeme contre historique : la distinction qui evite un bug lent

Ou mettre la garde-robe de la personne ? Deux endroits possibles, et un seul juste.

Le reflexe serait de la pousser dans l'historique, comme un message. Ca marche — puis ca
pourrit. L'historique est **cumulatif** : la garde-robe envoyee au tour 1 y reste au
tour 10, avec les trois pieces qu'elle contenait alors. Dix messages plus tard, Mira
raisonne sur un etat perime, et rien ne signale l'erreur.

Le prompt systeme, lui, est **reconstruit a chaque appel**. D'ou `prompt-systeme.ts:116` :

```ts
return [ PERSONNALITE, CADRAGE, INTERDITS, OUTILS,
  `Ce que tu sais d'elle...`,
  `Sa garde-robe, telle qu'elle est A CET INSTANT :\n${d}`,
].join("\n\n");
```

La regle generale, qui vaut au-dela de Mira :

- **Dans l'historique** : ce qui s'est passe, et qui ne changera plus. Les messages.
- **Dans le prompt systeme** : l'etat courant, celui qui doit toujours etre a jour. Le
  profil, la garde-robe, la date.

Et le complement, `prompt-systeme.ts:128` : quand `proposer_tenue` produit une carte, une
trace texte `[tenue proposee : ...]` est ajoutee a l'historique. Sans elle, au tour
suivant, Mira ne saurait pas ce qu'elle vient de proposer — puisque la carte n'est pas du
texte, et que seul du texte entre dans l'historique.

---

## 12. Ce que ca coute

Trois plafonds differents, souvent confondus.

**Le quota du palier gratuit Gemini.** `GenerateRequestsPerDayPerProjectPerModel-FreeTier`
= **20 requetes par jour et par modele**. C'est un compte de *requetes*, pas de jetons.
Comme un tour de conversation coute 1 a 3 requetes, un modele seul porte 7 a 20 tours par
jour. D'ou la longueur de la liste `MODELES` : elle n'est pas de la prudence, c'est de
l'arithmetique — six modeles font 120 requetes quotidiennes.

**Le plafond de la reponse.** `maxOutputTokens = 2048`. Sans effet sur la facture au-dela
de ce qui est produit ; effet direct sur la troncature (partie 9).

**Le temps.** 60 secondes de fonction Vercel. Independant des deux autres.

Et la ligne de conduite du `CLAUDE.md` : « Le serveur est reserve a ce qu'il est seul a
pouvoir faire. » La page d'accueil (`src/app/page.tsx`) est **entierement statique** : le
portrait de Mira, une phrase d'accueil et quatre amorces de conversation ecrites en dur.
Elle n'appelle pas le modele, donc elle ne coute pas une requete. Faire generer une tenue
de demonstration a chaque visite aurait vide le quota avant la premiere vraie
conversation.

---

## 13. Glossaire

| Terme | Ce que c'est ici |
|---|---|
| **Jeton** (token) | Fragment de mot, unite de comptage. ~3-4 caracteres en francais. |
| **Prompt systeme** | Instructions permanentes, hors conversation. Renvoyees a chaque appel. `prompt-systeme.ts` |
| **Historique** | La suite des tours, relue en base et renvoyee entiere a chaque appel. |
| **Tour** | Un element de l'historique : `user`, `assistant` ou `outil`. `modele.ts:37` |
| **Outil** (function calling) | Une fonction **decrite** au modele. Il la demande, il ne l'execute jamais. `outils.ts` |
| **Appel d'outil** | La demande rendue par le modele : un nom et des arguments. |
| **Aller-retour** | Executer un outil, remettre demande + resultat dans l'historique, rappeler le modele. |
| **Outil terminal** | Outil apres lequel on n'appelle pas le modele une fois de plus. `outils.ts:17` |
| **Streaming** | Recevoir la reponse par morceaux au lieu d'attendre la fin. |
| **NDJSON** | Un objet JSON par ligne. Le protocole serveur -> navigateur. `flux.ts` |
| **Reflexion** (thinking) | Jetons que le modele depense a raisonner avant de repondre. |
| **thoughtSignature** | Donnee opaque de Gemini 3, a renvoyer telle quelle sous peine de 400. |
| **Adaptateur** | Couche qui traduit la forme neutre vers un fournisseur. `fournisseur-*.ts` |
| **Sans etat** (stateless) | Le fait qu'aucun appel ne se souvienne du precedent. La partie 1. |

---

## 14. Les six idees a retenir

1. **Le modele n'a pas de memoire.** Chaque appel renvoie tout depuis le debut. La
   conversation est une illusion que le serveur reconstruit.
2. **Le modele n'a aucune main sur le monde.** Il demande, il n'execute pas. C'est notre
   code qui ecrit en base — et qui garde donc le controle sur `session_id`.
3. **Un aller-retour, c'est deux appels.** Executer l'outil, remettre la demande *et* le
   resultat dans l'historique, rappeler. Un tour de Mira coute 1 a 3 appels.
4. **Toute boucle doit etre bornee**, a plusieurs niveaux, pour que la limite de la
   plateforme ne soit jamais celle qui se declenche.
5. **Etat courant dans le prompt systeme, evenements dans l'historique.** Confondre les
   deux produit un bug qui n'apparait qu'au dixieme message.
6. **Ce qui a ete montre a l'ecran ne se rejoue pas.** Repli, reessai, correction : toute
   strategie de secours s'arrete au premier fragment diffuse.

---

*Ecrit le 2 septembre 2026, relu contre le code le 5 septembre 2026. Si le code a change
et que ce document dit autre chose, c'est le document qui a tort.*
