# Mira — Perimetre du MVP

Ce document remplace integralement le cadrage precedent (SaaS d'essayage virtuel). Il fait
foi sur ce qui est construit cette semaine et sur ce qui ne l'est pas.

---

## 1. Le produit

**« Je mets quoi ? »**

C'est la question. Mira y repond en discutant : elle demande le contexte, propose une tenue
complete, et explique **pourquoi** cette tenue-la. Au fil de la conversation, elle retient
le style de la personne et ce qu'elle possede deja.

La promesse a d'abord ete formulee comme une accroche — « Ton style. Tes occasions. Ton
Personal Shopper IA. » Elle ne s'affiche plus : le premier ecran fait dire bonjour a Mira
plutot que d'expliquer ce qu'elle est.

> Bonjour, moi c'est Mira.
> Je suis la pour t'aider a trouver ton style.

Une page qui explique ce qu'est un Personal Shopper IA se lit ; une styliste qui dit
bonjour se repond. C'est la seule difference qui compte dans les cinq premieres secondes,
et elle ne coute rien.

---

## 2. La nature du projet, qui gouverne tout le reste

**Ceci est une demonstration.** Un testeur principal, dix au maximum, le systeme s'arrete
dimanche. Ce n'est pas un produit commercial et il ne cherche pas a le devenir.

Trois consequences, a garder en tete a chaque arbitrage :

| Ce qui ne compte pas ici | Pourquoi |
|---|---|
| La defendabilite face a un assistant generaliste | Personne ne demande a une demo pourquoi elle n'est pas ChatGPT. |
| La retention, le retour au jour 2 | Il n'y a pas de jour 2. |
| Le cout a l'echelle | Dix testeurs sur un week-end coutent quelques dollars. |
| La conformite RGPD lourde | Aucune photo de visage, aucune donnee sensible, arret dimanche. |

Ce qui compte, en revanche :

1. **Les soixante premieres secondes.** C'est tout ce qu'un testeur verra.
2. **Le chemin nominal ne casse pas** devant quelqu'un.
3. **Ca ne ressemble pas a un chatbot de plus.**

Le troisieme point est le seul enjeu de conception reel, et il a une reponse.

---

## 3. Ce qui empeche la demo d'etre un chatbot de plus

Un chat qui rend un paragraphe de conseil vestimentaire est indiscernable d'un assistant
generaliste. Deux elements font la difference, et ils ne coutent presque rien.

### La tenue est un objet, pas un paragraphe

Le modele ne redige pas la tenue : il appelle un outil qui la rend **structuree** — titre,
style, ambiance, palette de couleurs, liste de pieces, justification. L'interface l'affiche
en carte, avec les pastilles de couleur de la palette.

Un paragraphe se lit comme une reponse d'IA. Une carte se lit comme une proposition.

### La garde-robe se remplit tout seul

C'est la mecanique centrale de la demo.

L'utilisateur n'a **aucun formulaire de garde-robe a remplir**. Quand il dit « j'ai pas de
beige mais j'ai un pantalon noir », le modele appelle un outil qui l'ecrit. Une pastille
apparait dans le panneau garde-robe. Trois echanges plus tard, il peut demander « fais-moi une
tenue avec ce que j'ai » — et ca marche.

C'est le moment qui se montre. Toutes les applications de garde-robe numerique meurent sur le
demarrage a froid : trente vetements a saisir avant la moindre valeur. Ici l'inventaire est
un **effet de bord de l'usage**, jamais une corvee prealable.

---

## 4. Perimetre du week-end

### Dedans

| Element | Detail |
|---|---|
| Accueil | Le portrait de Mira, son bonjour, un bouton et quatre amorces qui ouvrent la conversation deja ecrite. |
| Profil express | Quatre questions, **passables**. Style, couleurs aimees, couleurs evitees, niveau d'elegance. Deplace hors du chemin d'entree, sous « Mon style ». |
| Chat en streaming | Le coeur. Personnalite affirmee, questions de cadrage avant la proposition. |
| Carte de tenue | Rendue par outil : titre, style, ambiance, palette, pieces, pourquoi. |
| Reponses rapides | « J'aime ce look », « Modifier », « Une autre idee », « Avec ce que j'ai ». Chacune part comme un message ordinaire. |
| Garde-robe | Panneau lateral (bandeau sur mobile), alimente par la conversation. Suppression possible. |
| Mes looks | Les tenues enregistrees, consultables hors conversation, au bas de « Mon style ». |
| Session anonyme | Cookie httpOnly. Pas de compte, pas de mot de passe, pas d'email. |

### Dehors, explicitement

Comptes utilisateurs, generation d'images, mannequin virtuel, essayage virtuel, catalogue de
stylistes, place de marche, paiement, back-office, mode sombre, application native,
notifications, partage social, import de photo de vetement.

L'import photo est le **seul element de rabiot** : si le J3 se termine en avance, une photo
de vetement analysee par le modele pour remplir la garde-robe est la premiere chose a ajouter.
Jamais avant.

---

## 5. La personnalite, qui est une fonctionnalite

Mira tutoie, tranche, et assume un avis. Elle peut dire :

> Honnetement, pour un premier rendez-vous je ne partirais pas sur le costume. Tu vas avoir
> l'air d'aller a un entretien.

C'est ce qui la separe d'un assistant poli. Mais **l'assurance sans perception est du
bluff** : Mira ne voit pas les vetements, elle ne connait que ce qu'on lui a dit. Le prompt
systeme doit donc lui interdire deux choses :

- affirmer qu'une piece precise de la garde-robe va avec une autre **sur des criteres visuels**
  qu'elle ne peut pas verifier (« ce beige-la ira parfaitement avec ce bleu-la ») ;
- proposer comme disponible une piece que l'utilisateur n'a jamais mentionnee.

Elle a le droit d'avoir un avis sur une **combinaison**, jamais sur une **matiere** ou une
**nuance** qu'elle n'a pas vue.

---

## 6. Le cout, chiffre

Ordre de grandeur, a verifier au J1 sur une vraie conversation.

- Une conversation de huit echanges, profil et garde-robe injectes a chaque tour : quelques
  milliers a quelques dizaines de milliers de jetons cumules.
- Dix testeurs, trois conversations chacun : **quelques dollars pour le week-end entier.**

**Ce qui s'est passe : le produit tourne sur Gemini, pas sur Anthropic.** Le palier gratuit
a rendu la question du cout en dollars sans objet, et l'a remplacee par un plafond en
requetes — `GenerateRequestsPerDayPerProjectPerModel-FreeTier` vaut **20 requetes par jour
et par modele**, soit environ 120 par jour a travers la chaine de repli, soit 60 a 80 tours
de conversation tous testeurs confondus (`PROCEDURES.md` §6). C'est ce chiffre-la qui borne
la seance du samedi, pas la facture.

Le levier si ca derape reste ecrit et non arme : Claude Haiku 4.5 pour les tours de
cadrage, un modele plus capable uniquement pour la proposition de tenue. L'adaptateur
Anthropic existe (`src/lib/fournisseur-anthropic.ts`), la bascule est une ligne dans
`src/lib/fournisseur.ts`.

Le plafond de duree, lui, a ete leve : **V1 a repondu oui** avec deux allers-retours
d'outil (`PROCEDURES.md` §5). Ce n'est plus la duree qui menace le tour, c'est la latence
percue — 21 a 31 s avant le premier caractere (`PROCEDURES.md` §11).

---

## 7. Risques

| # | Risque | Parade | Ou il en est |
|---|---|---|---|
| 1 | La boucle d'outils depasse la duree d'une fonction Vercel | Mesure au J1, avant tout le reste. Repli : un seul aller-retour d'outil maximum par tour. | **Ecarte.** V1 repondue oui, deux allers-retours (`PROCEDURES.md` §5). |
| 2 | Le modele propose des tenues generiques et plates | Le prompt systeme est un livrable a part entiere, itere sur de vraies conversations au J2 et J4. | **Ouvert**, et c'est le seul qui le reste. Ne se juge qu'au test de samedi. |
| 3 | Le modele n'appelle jamais l'outil garde-robe | Description d'outil explicite, plus une consigne de prompt. A eprouver au J2 sur cinq formulations differentes. | **Eprouve** : quatre cas sur cinq du premier coup, le cinquieme a revele un outil manquant, corrige (`PROCEDURES.md` §8). |
| 4 | Le streaming se comporte mal derriere le proxy Vercel | Verifie au J1 en meme temps que le risque 1. | **Ecarte cote Vercel** — aucun tamponnage. Mais le fournisseur, lui, ne diffuse pas progressivement (`PROCEDURES.md` §11). |
| 5 | La demo est jolie mais vide devant un testeur | La garde-robe et « mes looks » sont pre-remplis pour la session de demonstration du testeur principal. | **Traite** : `npm run demo` ecrit neuf pieces et trois looks, rejouable (`PROCEDURES.md` §10). |

Le risque 2 est le plus grave et le moins technique : une demo qui marche mais dont les
conseils sont fades ne montre rien. C'est la ou va le temps qui reste.

**Un sixieme risque n'avait pas ete prevu et s'est realise : la latence.** 21 a 31 secondes
avant le premier caractere, contre les deux secondes que `PLAN_DEVELOPPEMENT.md` §8 posait
en seuil. Elle ne se reduit pas d'ici dimanche — la reflexion est obligatoire des qu'il y a
des outils, et il y en a toujours. La parade est de design, pas de code : l'attente est
devenue un moment de personnage.

---

## 8. Ce qu'on regarde a la fin

Pas de metrique de produit — il n'y en a pas a mesurer sur dix personnes en deux jours.
Trois observations, notees a la main :

1. **Est-ce que la personne relance la conversation d'elle-meme** apres la premiere
   proposition, ou est-ce qu'elle s'arrete ?
2. **Est-ce qu'elle corrige Mira** (« non, j'ai pas ca », « plutot en noir ») ? C'est le
   signal que la garde-robe fonctionne comme mecanique.
3. **Qu'est-ce qu'elle dit a voix haute** en voyant la carte de tenue.

La troisieme est la plus utile et ne s'ecrit dans aucun tableau de bord.
