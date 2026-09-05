# Mira — Persona et cas d'usage

Un seul type d'utilisateur. C'est une simplification majeure par rapport aux versions
precedentes du projet, et elle decoule directement du perimetre : pas de compte, pas de
styliste, pas de back-office.

Chaque cas nomme **ce qui est reellement ecrit en base**. Un parcours qui n'ecrit rien n'est
pas un cas d'usage, c'est une maquette.

---

## 1. La persona

**Ines, 24 ans, jeune active.**

Elle a des vetements. Elle a meme trop de vetements. Ce qu'elle n'a pas, c'est une reponse
rapide a « je mets quoi ce soir », et elle finit par remettre la meme tenue qu'elle sait
sure.

- **Elle est sur son telephone.** Toujours. Le desktop est un cas secondaire.
- **Elle n'a pas dix minutes.** Un formulaire d'inscription la perd. Une question de trop
  aussi.
- **Elle ne connait pas le vocabulaire.** Elle ne dira jamais « smart casual » ; elle dira
  « bien habillee mais pas trop ».
- **Elle veut une raison.** Une tenue sans justification est un ordre ; avec, c'est un
  conseil qu'elle peut adapter.

Ce qu'elle attend en une phrase : *quelqu'un qui connait ma garde-robe et qui tranche a ma
place, sans me faire un cours de mode.*

---

## 2. Les cas d'usage

### CU-01 — Arriver et commencer

Ines ouvre le lien. Ce n'est pas une page qui explique le produit : c'est Mira qui dit
bonjour. Un portrait, « Bonjour, moi c'est Mira », et deux chemins — « Parler a Mira », ou
l'une des quatre amorces (« Un date », « Une soiree », « Un evenement », « Je ne sais pas
quoi porter ») qui ouvre la conversation avec le premier message deja ecrit.

- **Ecrit** : rien. L'accueil est statique et ne pose pas de cookie — poser un `Set-Cookie`
  sur une page mise en cache le partagerait entre visiteurs. La ligne `sessions` et le
  cookie httpOnly naissent au premier appel de route, donc au premier message.
- **Point critique** : aucun compte, aucun email, aucune permission demandee. Le delai entre
  l'ouverture du lien et le premier champ de saisie decide de tout le reste. Les amorces
  existent pour ca : elles suppriment le moment ou l'on ne sait pas quoi taper, qui est le
  vrai point d'abandon.

### CU-02 — Repondre au profil express (ou le passer)

**Ce parcours n'est plus sur le chemin d'entree.** Il vit a `/style/questions`, atteint
depuis « Mon style ». L'accueil menait autrefois droit dessus ; quatre ecrans de questions
entre le lien et la premiere phrase de Mira retardaient exactement ce qu'on veut montrer.
Mira apprend maintenant la meme chose en discutant, via `mettre_a_jour_profil`.

Quatre questions, une par ecran, chacune avec des choix proposes et la possibilite d'ecrire
librement. Un lien « Passer » visible sur chaque ecran.

1. Ton style, plutot ? (decontracte, streetwear, classique, elegant, minimaliste, sportif,
   creatif — plusieurs choix possibles)
2. Les couleurs que tu portes le plus ?
3. Celles que tu evites ?
4. Tu preferes passer inapercu ou qu'on te remarque ?

- **Ecrit** : une ligne `profils` liee a la session.
- **Point critique** : le profil est **facultatif**. S'il est passe, la ligne `profils`
  n'est pas creee et Mira demarre sans rien savoir — elle doit rester utilisable dans cet
  etat, en posant les questions dans la conversation.
- **Piege** : ne pas transformer ces quatre questions en formulaire unique defilant. Une
  question par ecran se repond en marchant ; un formulaire se reporte a plus tard.

### CU-03 — Demander une tenue

Ines ecrit : « j'ai un anniversaire samedi soir et je sais pas quoi mettre ».

Mira ne propose pas immediatement. Elle pose une a deux questions de cadrage — quel genre de
soiree, interieur ou exterieur, ce qu'Ines ne veut surtout pas porter — puis propose.

- **Ecrit** : `conversations` a la premiere question, puis une ligne `messages` par tour.
- **Point critique** : le nombre de questions avant la proposition. Une seule, la
  recommandation est generique. Quatre, la personne abandonne. **Deux au maximum**, et le
  prompt systeme doit le dire explicitement.
- **Piege** : si Ines donne deja tout le contexte dans son premier message, Mira ne doit
  poser aucune question. Poser une question dont la reponse vient d'etre donnee detruit
  instantanement l'illusion d'ecoute.

### CU-04 — Recevoir la tenue

La proposition arrive en carte : titre, style, ambiance, pastilles de palette, liste des
pieces, puis « Pourquoi ce choix ». Sous la carte, quatre reponses rapides.

- **Ecrit** : une ligne `looks`, plus le message assistant dans `messages`.
- **Point critique** : la carte apparait **pendant** le streaming, pas apres. Le texte de
  Mira s'ecrit, puis la carte se materialise — c'est la sequence qui donne l'impression
  qu'elle reflechit puis conclut.
- **Piege** : les reponses rapides ne remplacent pas le champ de saisie, elles le
  completent. Une interface a boutons seuls redevient un formulaire.

### CU-05 — Corriger Mira, et remplir la garde-robe sans le savoir

Ines repond : « j'ai pas de pantalon beige, j'ai que du noir ».

Mira enregistre le pantalon noir, note l'absence de beige, et repropose immediatement une
tenue ajustee. Une pastille « pantalon noir » apparait dans la garde-robe.

- **Ecrit** : une ligne `vetements` avec `origine = 'conversation'`, eventuellement une mise
  a jour de `profils`, puis un nouveau `looks`.
- **Point critique** : **c'est le cas d'usage central de la demonstration.** Si le modele
  n'appelle pas l'outil ici, la demo perd ce qui la distingue. A eprouver au J2 sur
  plusieurs formulations : « j'ai que du noir », « je porte jamais de blanc », « mes
  sneakers sont blanches ».
- **Piege** : l'apparition de la pastille doit etre visible mais discrete. Une notification
  plein ecran « vetement ajoute ! » transforme une mecanique elegante en gamification.

### CU-06 — Demander une tenue avec ce qu'elle possede

Quelques echanges plus tard : « fais-moi un look avec ce que j'ai deja ».

Mira compose uniquement a partir des lignes `vetements` de la session. Si la garde-robe est
trop maigre, elle le dit franchement et propose de completer avec une piece a acheter,
clairement identifiee comme telle.

- **Ecrit** : une ligne `looks` dont les pieces referencent des `vetements` existants.
- **Point critique** : ne **jamais** inventer une piece absente de la garde-robe en la presentant
  comme possedee. C'est la seule facon de perdre la confiance en une phrase.
- **Piege** : la garde-robe est injectee dans le prompt systeme a chaque tour, pas dans
  l'historique. Sinon Mira raisonne sur la garde-robe telle qu'elle etait dix messages plus
  tot.

### CU-07 — Retrouver ses looks

Les looks ne sont pas un onglet a eux seuls : ils occupent le bas de **« Mon style »**
(`/style`), sous la fiche de profil, la plus recente en premier et datee. La navigation
compte trois espaces — Mira, Ma garde-robe, Mon style — et une quatrieme entree aurait
eloigne du seul ecran qui compte.

- **Ecrit** : rien. Lecture seule, par un composant serveur qui interroge Supabase
  directement — pas de route `/api/looks` que personne n'appellerait.
- **Point critique** : c'est l'ecran qui prouve que la session a une memoire. Il doit etre
  atteignable en un geste depuis le chat, et il l'est : « Mon style » est dans l'en-tete.

### CU-08 — Revenir plus tard

Ines rouvre le lien le lendemain. Le cookie la retrouve : son profil, sa garde-robe et ses
looks sont la.

- **Ecrit** : `sessions.dernier_acces_le`.
- **Point critique** : si le cookie a disparu (navigation privee, autre appareil, cookies
  effaces), tout est perdu et **c'est un etat normal qui doit etre dit**. Un ecran d'accueil
  neuf, sans message d'erreur, avec une ligne honnete au moment de la creation de session :
  « Tes reponses restent sur cet appareil. »

---

## 3. Cycle de vie d'une conversation

| Etape | Ce qui existe en base | Ce que voit Ines |
|---|---|---|
| Accueil ouvert | rien | Mira dit bonjour, quatre amorces, un bouton |
| Premier appel de route | `sessions` | Rien de visible : le cookie se pose en silence |
| Premier message | `conversations`, `messages` | Sa bulle, puis la reponse en streaming |
| Cadrage | `messages` | Une ou deux questions de Mira |
| Proposition | `looks`, `messages` | La carte de tenue et les reponses rapides |
| Correction | `vetements`, parfois `profils`, `looks` | La pastille dans la garde-robe, la tenue ajustee |
| Retour | `sessions.dernier_acces_le` | Tout est encore la |

---

## 4. Ce qui n'est pas un cas d'usage

Se connecter, s'inscrire, payer, partager un look, importer une photo de soi, essayer un
vetement virtuellement, parcourir un catalogue, contacter un vendeur. Aucun de ces parcours
n'existe, et aucun bouton ne doit les suggerer.

---

## 5. Points ouverts

- **Le nombre de reponses rapides sous la carte.** Quatre est la valeur retenue ; a
  reevaluer au J3 sur un vrai telephone, ou elles peuvent occuper la moitie de l'ecran.
- ~~**Le titre des conversations.**~~ **Tranche** : derive du premier message, ses soixante
  premiers caracteres (`api/chat/route.ts:37`). Gratuit, et suffisant tant qu'il n'y a
  qu'une poignee de conversations.
- ~~**La suppression d'un vetement mal deduit.**~~ **Tranche** : la disparition est
  silencieuse. `DELETE /api/vetements` retire la ligne, l'interface l'enleve de facon
  optimiste et la remet si le serveur refuse. Mira n'en est pas informee dans le tour
  suivant — elle n'en a pas besoin, la garde-robe lui est reinjectee entiere a chaque tour
  (CU-06), donc la piece a simplement cesse d'exister pour elle.
