# Mira — Journal de bord

Ce que le depot ne raconte pas : les impasses, les hypotheses fausses, les defauts
trouves et ce qui les a resolus. L'historique git dit **ce qui a change** ; ce document
dit **pourquoi on a change d'avis**, et ce qu'il a fallu se prouver avant.

Il est ecrit pour qu'on puisse s'y remettre dans trois semaines sans rien reconstruire —
et pour ne pas refaire deux fois les memes erreurs. Les procedures qui marchent vivent a
cote, dans `PROCEDURES.md`.

Periode couverte : **du 1er au 3 septembre 2026**, section 7 relue le 5 septembre.

---

## 1. Trois produits en deux jours

Le depot a porte trois definitions differentes avant celle qui tient. Aucune n'est morte
d'hesitation : chacune a ete tuee par une mesure ou par un raisonnement nomme.

| # | Produit | Ce qui l'a tue | La preuve |
|---|---|---|---|
| 1 | **SaaS multi-tenant d'essayage virtuel.** Un styliste publie son catalogue, ses clients uploadent une photo pour se voir habilles. | Le J0. Un job de generation **ne survit pas a une coupure de connexion**, donc il faut un executant hebergé hors Vercel. Et le quota GPU gratuit s'epuisait en moins de dix generations. | Banc de mesure, deux protocoles Gradio testes, verdicts consignes |
| 2 | **Generateur de visuels marketing pour couturiers.** La photo d'un vetement devient un visuel professionnel. | Jamais implemente. Le raisonnement l'a ecarte : la barre de qualite **monte** au lieu de baisser, puisque le rendu est publie sous la marque du couturier. Et « juste le tissu » etait hors de portee — une photo de tissu plie ne contient pas la coupe du vetement. | Analyse, pas mesure |
| 3 | **Personal Shopper IA conversationnel.** C'est le produit actuel. | — | — |

**Le troisieme pivot a change la nature du projet, pas seulement ses fonctionnalites** :
side project de demonstration, un testeur principal, dix au maximum, arret le dimanche.
Cette phrase a supprime d'un coup le multi-tenant, Clerk, la retention, le cout a
l'echelle et la conformite lourde. C'est le cadrage le plus utile de tout le projet.

### Un desaccord assume, et son issue

Sur le pivot n°3, mon avis initial etait que la V1 telle que decrite — profil + chat +
recommandation — etait **un wrapper** : quelqu'un avec un assistant generaliste sur son
telephone obtient la meme conversation, gratuitement. Ma conclusion : la garde-robe n'est
pas la V2, elle **est** le MVP, parce qu'elle est la seule chose qu'un assistant
generaliste ne peut pas avoir.

Le cadrage « demonstration » a rendu la moitie de cette critique caduque — personne ne
demande a une demo pourquoi elle n'est pas ChatGPT. Mais la conclusion, elle, a survecu
et gouverne le produit : **le dressing est dans le perimetre du week-end**, et il se
remplit par la conversation, jamais par un formulaire.

---

## 2. Le J0 de l'approche abandonnee

Trois questions posees avant d'ecrire du code, sur le produit n°1. Elles l'ont tue, et
c'est exactement ce qu'on leur demandait.

| | Question | Reponse |
|---|---|---|
| V1 | Peut-on heberger un Space GPU gratuit ? | Non cette semaine : il faut un compte de plus de 30 jours. Utiliser des Spaces publics reste gratuit. |
| V2 | Un job survit-il a une coupure de connexion ? | **Non, sur les deux protocoles.** `/call/` + `event_id` rend `404` en 0,8 s ; `/queue/join` + `session_hash` rend `unexpected_error`. |
| V3 | Combien de temps ? | 24,4 s pour CatVTON, 22,8 s pour Leffa. Bien en dessous des 20 a 90 s redoutes. |

**V2 a decide.** Sans reprise possible, il faut un processus qui tient la connexion
ouverte — ce que Vercel ne fournit pas. Le contrat de routes, l'automate de statut et la
file en base survivaient ; seule la soumission changeait de maison. C'etait un jour de
travail supplementaire pour un sprint qui en comptait cinq.

Le travail de ce J0 est reste sur une branche non fusionnee, `chore/verification-moteur-j0`.
Sa valeur est desormais purement archivistique : il documente **pourquoi l'essayage
virtuel n'est pas une V1**.

### Comparaison des moteurs, et une conclusion que j'ai du corriger

Sur les memes images, meme graine, Leffa gagnait sur la licence (MIT contre CC BY-NC-SA),
la fidelite du vetement et la simplicite d'integration.

**J'ai ecrit que « Leffa gagne sur tous les criteres », et c'etait faux.** Le recadrage
sur les jambes montrait CatVTON pixel-identique a la source sous la ceinture, la ou Leffa
repeignait le pantalon, floutait les chaussures et recadrait l'image. Correction faite
explicitement. Reserve de methode : les nombres de pas par defaut differaient (50 contre
30), la comparaison n'etait donc pas a armes egales.

---

## 3. Les alternatives pesees

Chaque decision figee l'a ete contre une alternative nommee. Les rouvrir demande une
raison neuve.

| Decision | Alternative ecartee | Ce qui a tranche |
|---|---|---|
| Personal Shopper conversationnel | Essayage virtuel, visuels marketing | Le J0, puis la nature « demonstration » du projet |
| Pas de compte, session anonyme par cookie | Clerk | Dix testeurs sur un week-end : la friction d'inscription coute plus que l'authentification ne rapporte |
| Gemini, palier gratuit | Anthropic (~5 $), Groq, Mistral, OpenRouter | Choix de l'utilisateur, cout nul. **Remis en cause depuis** : voir §5.9 |
| CSS a jetons, modules CSS | Tailwind | Le systeme de jetons est deja ecrit et fait autorite ; Tailwind serait une seconde source de verite sur les espacements |
| `ARCHITECTURE.md` unique | `ARCHITECTURE_BACK` + `ARCHITECTURE_FRONT` | Il n'y a pas de backend separe, et la partie interessante — la boucle d'outils — est a la charniere. Les couper separait le seul passage qui merite d'etre lu |
| Alias `gemini-flash-latest` en tete de chaine | Numero de version fige | Un numero fige a renvoye 404 le jour meme ou il a ete ecrit |
| `proposer_tenue` terminal | Renvoyer son resultat au modele | Un tiers du budget d'un tour sur un palier a 20 requetes par jour et par modele |
| Interface `Fournisseur` neutre | Appeler le SDK directement | La question du fournisseur etait ouverte ; sans cette couche, le format d'appel d'outil se repand dans les routes puis dans la base |
| Flux NDJSON d'evenements typés | Flux de texte brut | Il faudrait deviner ou commence une carte de tenue, donc un parseur de markdown — qui casse au premier ecart de format, et silencieusement |

---

## 4. Les defauts rencontres

C'est le corps du document. Chaque ligne a coute du temps, et chacune se relit plus vite
qu'elle ne se retrouve.

### 4.1 Sur l'approche abandonnee (J0)

| Symptome | Cause reelle | Ce qu'on en retient |
|---|---|---|
| CatVTON echoue en 2,6 s, `event: error / data: null` | Le Space lit `person_image["layers"][0]` sans garde : une liste vide leve une `IndexError` | Lire le code du Space vaut mieux que deviner la charge utile |
| Le meme echec persiste avec un jeton valide | **Mon hypothese « appel ZeroGPU anonyme » etait fausse.** La vraie cause : `cannot write mode RGBA as JPEG` | Une hypothese qui « explique » le symptome n'est pas une cause |
| Toutes les generations echouent | **Les entrees etaient en JPEG.** Les composants ne declarent pas de `format`, Gradio reutilise l'extension d'entree, et l'`ImageEditor` composite en RGBA — que le JPEG ne sait pas porter | Convertir en PNG : succes en 24,4 s |
| `/call/` ne remonte aucun message d'erreur | Ce protocole masque les erreurs (`data: null`) la ou `/queue/join` les expose | Batir l'adaptateur sur `/call/` aurait laisse `generations.erreur` vide en permanence |
| Test invalide sur `fn_index: 3` | Valeur devinee. La vraie etait **6**, lisible dans `Client(...).endpoints` | Une valeur devinee produit un test qui ne teste rien |

### 4.2 Sur le produit actuel (J1 a J4)

| Symptome | Cause reelle | Correction |
|---|---|---|
| `create-next-app` refuse de demarrer | Le dossier s'appelle `MiraApp` ; npm interdit les majuscules dans un nom de paquet | Echafaudage dans un dossier temporaire minuscule, puis recopie |
| Erreurs `not assignable to type 'never'` sur chaque `insert` Supabase | Le type `Database` doit porter un champ **`Relationships`** par table. Sans lui la contrainte de generique echoue **en silence** : toutes les lignes sont typees `never`, le typecheck passe et ne verifie plus rien | `Relationships: []` partout, plus `__InternalSupabase` |
| Chaque message aurait cree une conversation neuve | La page lisait un en-tete `X-Conversation` que la route ne posait jamais | En-tete ajoute au flux. Trouve par relecture, pas par un test |
| `gemini-2.5-flash` renvoie **404** | Modele plus servi — l'identifiant etait ecrit en dur le jour meme | Alias `gemini-flash-latest` en tete de chaine, plus `npm run modeles` |
| La boucle d'outils echoue au 2e tour, `400` | **Gemini 3 joint une `thoughtSignature` a chaque appel d'outil et exige qu'elle revienne a l'identique.** Le raccourci `morceau.functionCalls` la perd : il faut lire les parts brutes | Champ `opaque` dans l'interface neutre, jamais interprete, simplement reemis |
| Reponses tronquees a 14–60 caracteres | Les jetons de reflexion se prelevent sur `maxOutputTokens` : le modele epuisait son budget a penser | Reflexion coupee — **mais seulement sans outil**, car c'est elle qui produit la signature |
| `503` frequents, un tour a 60,9 s | Chaine de repli sans borne de temps | `AbortSignal.timeout` de 25 s par tentative, echeance globale de 45 s |
| `429` sur tous les modeles | **`GenerateRequestsPerDayPerProjectPerModel-FreeTier` = 20.** Vingt requetes par jour et par modele | Chaine portee a six modeles : le budget est `20 x nombre de modeles` |
| Premier build Vercel : « No Next.js version detected » | Vercel avait clone `4ae6684`, commit **anterieur** a la fusion, ou le depot ne contenait que `docs/` | Rien a corriger : redeployer sur le bon commit |
| Mira repond « c'est note » sans rien enregistrer | Aucun outil ne permettait de **retirer** une piece | Outil `oublier_vetement` rendant le **nombre reel** de lignes supprimees, plus la regle 5 du prompt : ne jamais confirmer sans avoir appele l'outil |
| Le linter refuse un `setState` dans un effet | Il avait raison sur le fond, et l'architecture le disait deja : un composant serveur lit la base directement | Dressing pre-rempli cote serveur, helper `sessionExistante` qui lit sans jamais poser de cookie |

### 4.3 Deux defauts trouves en dessinant les etats d'echec (J4)

Les etats d'echec ne sont pas de l'habillage : les dessiner oblige a se demander **ce qui
casse reellement**, et deux defauts sont sortis de la, tous deux invisibles sur le chemin
nominal.

**Un cookie peut survivre a sa ligne.** `sessionCourante` rafraichissait la date d'acces
sans regarder si l'ecriture avait touche quelque chose. Un cookie valide pointant vers une
session absente — base reinitialisee avant une demonstration, purge — passait donc sans
bruit, et le tour echouait plus loin, sur la cle etrangere de `conversations`. La personne
aurait vu une erreur technique pour un etat que le design traite explicitement : « Session
perdue → aucun message d'erreur, un accueil neuf. » Corrige en faisant du rafraichissement
la verification elle-meme (`.select("id")` sur l'`update`) : zero ligne, on recree en
silence.

**Un seul message d'echec pour deux situations opposees.** L'interface affichait « Mira
n'a pas pu repondre » qu'il y ait deja la moitie d'un conseil a l'ecran ou rien du tout.
Ce ne sont pas les memes actions : dans un cas on veut la **suite**, dans l'autre on veut
**recommencer**. Deux etats distingues par un simple drapeau « a-t-on recu quelque
chose ». Le detail technique, lui, part en console sous un prefixe stable `[mira]` — il ne
s'affiche jamais, mais pendant une demonstration c'est le seul endroit ou le lire.

### 4.4 Une route prevue qui n'a pas ete construite (J4)

`ARCHITECTURE.md` promettait `/api/looks`. L'ecran « Mes looks » est un composant serveur :
il lit Supabase directement, comme le dressing initial. La route n'aurait eu **aucun
appelant** — du code mort qui donne l'illusion d'une fonctionnalite, et une seconde source
de verite a maintenir. Le document a ete corrige plutot que le code complete. Meme sort
pour `/api/conversations`, et pour le hook `useChat` qui n'aurait eu qu'un seul appelant.

### 4.5 La mesure qui a retourne le design (3 septembre)

Le point fonctionnel de fin de J4 devait etre un resume. Il a produit un chiffre qui a
change la direction du produit.

**Un tour reel met 21 a 31 secondes avant le premier caractere**, et un tour qui propose un
look n'ecrit parfois aucun texte du tout (`PROCEDURES.md` §11). Les mesures V1 du
2 septembre — 2,1 a 6,3 s — n'etaient pas fausses, elles n'etaient pas comparables : outil
factice, prompt minimal, ni profil ni garde-robe injectes. **Une verification bloquante
repond a la question qu'on lui pose, pas a celle qu'on croit lui poser.**

Deux consequences.

La premiere : le point ouvert « progressivite du streaming cote modele » est **repondu, et
negativement**. Deux fragments a 130 ms d'ecart ne sont pas du streaming. Le levier n°2 du
produit ne joue pas, et rien ne le fera jouer d'ici dimanche.

La seconde, plus importante : `DIRECTION_DESIGN.md` interdisait explicitement « Mira
reflechit… suivi de trois secondes de rien ». Cette regle etait juste **sous l'hypothese
d'un streaming rapide**, et cette hypothese est morte. Il ne restait que deux options :
subir vingt-cinq secondes de vide, ou en faire un moment de personnage. C'est ce qui a
rendu la refonte autour de Mira necessaire plutot que decorative — **le portrait n'est pas
un habillage, c'est la seule couverture disponible pour une latence qu'on ne sait pas
reduire.**

### 4.6 Un incident de secret

Une **chaine de connexion Postgres, mot de passe compris**, s'est retrouvee collee dans
`.env.example` — le seul fichier `.env` suivi par git. Deux causes cumulees : la page
Supabase propose l'URL HTTP et le DSN cote a cote, et une seule variable, `SUPABASE_URL`,
recevait les deux.

Detectee avant tout commit par un controle systematique avant envoi. Jamais partie sur le
distant. Parade retenue : **deux variables aux noms distincts**, `SUPABASE_URL` pour le
produit et `SUPABASE_DB_URL` pour les migrations, chacune commentee sur ce qu'elle porte.

Plus tard, une selection dans l'editeur a fait remonter les valeurs reelles de deux cles
dans la conversation. Signale immediatement avec la conduite a tenir ; **arbitrage de
l'utilisateur : pas de rotation, rien n'etait deploye.** Consigne ici parce qu'un incident
tu est un incident qui se reproduit.

---

## 5. Mes propres erreurs

Elles ont coute plus cher que les bugs du code.

1. **Un heredoc enchaine avec `&& \`** a fait executer le corps du message de commit comme
   des commandes. Rattrape par `git reset` avant tout envoi ; depuis, les messages passent
   par `git commit -F`.
2. **J'ai commite sur `main` sans brancher.** Correction de l'utilisateur : *brancher
   systematiquement, meme pour un petit fichier.* Enregistre en memoire, applique depuis.
3. **Mon banc du J0 a rendu un verdict faux** — « V2 : NON » — alors que le job avait
   echoue **avant** la coupure : la phase de reprise ne prouvait rien. Signale comme un
   defaut de mon outil et non comme un resultat, puis corrige par une branche
   `INDETERMINE`.
4. **J'ai conclu « streaming incremental REEL »** sur un test qui comptait les fragments
   au lieu de regarder leurs horodatages. Les sept fragments arrivaient dans un intervalle
   de **4 ms**. Verdict faux, corrige dans la foulee.
5. **J'ai ecrit « Leffa gagne sur tous les criteres »**, ce qui etait faux sous la
   ceinture. Corrige explicitement.
6. **J'ai laisse un commentaire renvoyant a `npm run modeles`**, commande qui n'existait
   pas. Un commentaire faux est pire que pas de commentaire : la commande a ete creee.
7. **J'ai lance `git mv` sur un fichier non versionne.** La commande a echoue, la suivante
   a ecrase le composant de conversation, qu'il a fallu reecrire.
8. **Mon critere de test des cinq formulations etait faux.** Le cas « je porte jamais de
   chemise » comptait comme un echec parce qu'il n'appelait pas `enregistrer_vetement` —
   alors qu'il appelait `mettre_a_jour_profil`, qui est le bon outil. **Un critere mal pose
   fabrique une regression** : le corriger aurait casse un comportement juste.
9. **J'ai presente le palier gratuit comme viable, puis j'ai du le dementir deux fois.**
   D'abord en attribuant les latences a une congestion passagere ; ensuite en decouvrant
   que le plafond est structurel — 20 requetes par jour et par modele. Le tableau que
   j'avais donne pour decider etait incomplet.

---

## 6. Ce que la methode a produit

Quelques regles se sont montrees rentables, mesure a l'appui.

**Mesurer en deploye, jamais en local.** Le local donnait 10,8 a 18,0 s pour la boucle
d'outils ; le deploye donne 4,6 a 8,5 s. La region `iad1` est bien plus proche des points
d'entree de l'API que la connexion du poste. **Une mesure locale aurait fait renoncer a
une architecture qui fonctionne.**

**Poser la question bloquante en premier.** V1 a ete concue pour pouvoir dire non. Elle a
dit oui, et tout le reste s'est deroule sans replanification.

**Ne pas supposer un identifiant.** Le commentaire « a confirmer contre la liste reelle »
a evite un echec en production a la premiere requete.

**Lire les details d'une erreur, pas seulement son code.** Le `429` portait le nom exact
du quota et sa valeur. Sans cette lecture, on aurait attribue le probleme a une charge
passagere — ce que j'avais d'ailleurs commence a faire.

**Une requete rejetee ne consomme rien.** Sonder le quota est gratuit : c'est ce qui a
permis de cartographier six modeles sans depenser une requete utile.

**Un seul passage scripte par epreuve.** Le tatonnement interactif consomme le meme quota
que la production. Il n'existe pas de mode gratuit pour developper.

---

## 7. Ce qui reste ouvert

- ~~**La progressivite du streaming cote modele.**~~ **Referme le 3 septembre**, par la
  negative : deux fragments a 130 ms d'ecart apres 31 secondes de silence (§4.5). Ce n'est
  pas notre chaine, c'est le fournisseur, et il emet en fin de generation. Ce qui reste
  ouvert n'est plus la question mais son seul levier connu : **comparer avec Anthropic**.
- **Le palier gratuit ne peut pas porter la seance du samedi.** Environ 120 requetes par
  jour pour dix testeurs et le developpement reunis. Une cle Anthropic a 5 $ etait prevue
  avant vendredi ; **elle n'a pas ete branchee** — `fournisseur()` rend toujours Gemini.
  C'est le risque le plus concret du test de samedi, et il se leve en une ligne.
- **La passe telephone reelle (H5)** n'est pas simulable : barre de saisie sous le clavier,
  arret du defilement automatique, hauteur volee par le bandeau du dressing.
- **L'arret de dimanche** (`PLAN_DEVELOPPEMENT.md` §7), dont la revocation de la cle. C'est
  la seule etape restante qui coute de l'argent si on l'oublie.
- **La branche `chore/verification-moteur-j0`**, cinq commits jamais fusionnes, valeur
  d'archive uniquement.
