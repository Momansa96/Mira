# Mira — Direction de design

Parti pris d'interface, ecrit depuis le contexte reel : une demonstration, un ecran
principal qui est une conversation, des testeurs sur telephone, et un arret dimanche.

Ce document tranche. La ou il laisse un choix ouvert, il le dit en §11 — ailleurs, la
valeur ecrite est la valeur a implementer.

**Refondu le 3 septembre 2026.** La version precedente reposait sur une hypothese que la
mesure a tuee : que le streaming commence vite. Il commence entre 21 et 31 secondes apres
l'envoi (`PROCEDURES.md` §11). Ce chiffre a change la direction, pas seulement la palette
— voir §3.

---

## 1. Ce que le design doit resoudre

Un seul probleme, et il est brutal.

**Un chat ressemble a un chat.** Le produit sera juge en soixante secondes par quelqu'un
qui a deja une bulle de conversation avec une IA sur son telephone. Si l'ecran ressemble a
n'importe quelle interface de discussion, la demonstration est finie avant d'avoir
commence, quelle que soit la qualite des conseils.

La reponse n'est pas de decorer un chat. Elle est de faire que l'utilisateur ne parle pas
a une application, mais **a quelqu'un**. Trois leviers, et trois seulement :

1. **Mira, le personnage.** Un visage, toujours le meme, qui accueille, qui reflechit, qui
   sourit quand elle a trouve. C'est ce qui transforme une attente en presence.
2. **La carte de look.** L'objet qui n'existe nulle part ailleurs : une fiche de styliste,
   rangee par categorie, qu'on a envie de montrer.
3. **La garde-robe visible.** Voir des pieces apparaitre en discutant prouve que quelque
   chose se construit. C'est la seule preuve de memoire qui se voit sans lire.

Le reste n'est que du soin normal.

---

## 2. Mira

Mira est une jeune styliste. Elle est le produit ; Gemini, Supabase et Vercel sont
invisibles.

**Son apparence est un asset fixe, jamais generee a l'execution.** Trois expressions,
produites une fois, versionnees comme des icones : `public/mira-neutre.jpeg`,
`mira-reflechit.jpeg`, `mira-sourire.jpeg`. Un visage regenere a chaque ecran serait un
personnage different a chaque ecran, et le produit perdrait la seule chose qui le
distingue d'un chat. Aucune autre expression ne s'ajoute sans etre produite dans le meme
style et versionnee de la meme facon.

| Expression | Ou |
|---|---|
| `sourire` | Accueil, et signature d'une reponse qui porte un look |
| `neutre` | Signature d'une reponse ordinaire, ouverture du questionnaire |
| `reflechit` | L'attente, pendant que le modele travaille |

Les fichiers sont des JPEG carres **sans transparence** : le cercle est dessine a
l'interieur, les coins sont blancs. Le recadrage circulaire en CSS n'est donc pas un effet,
il est ce qui rend l'asset utilisable sur le fond ivoire.

Mira **tutoie**. Phrases courtes, un avis assume, aucune exclamation, aucun emoji, aucun
superlatif. Elle a le droit de dire qu'une idee est mauvaise, jamais de flatter. Elle ne
dit jamais « en tant qu'IA ». Les messages systeme, eux, restent neutres et factuels : ils
ne sont pas Mira.

---

## 3. Principes

**L'attente est un moment de personnage, pas un chargement.** C'est le principe qui a
change. Le modele met vingt a trente secondes avant le premier caractere, et rien ne le
raccourcira d'ici dimanche. Une barre de progression fait attendre un systeme ; le portrait
de Mira qui reflechit fait attendre quelqu'un. La version precedente de ce document
interdisait « Mira reflechit… » — elle le faisait en supposant un streaming rapide, ce qui
etait faux.

**Le contenu de Mira est la matiere.** Ce qui n'est pas une parole, une carte ou une piece
se reduit : bordures fines, pas d'ombres portees, pas de cartes qui emballent des cartes.
Le chrome existe pour laisser lire.

**Ne jamais afficher ce qu'on ne sait pas.** Pas de piece presentee comme possedee si elle
ne vient pas de la garde-robe. Pas de « j'aime » qui n'enregistre rien.

**La sobriete est le style.** Pas de degrade, pas d'emoji, pas d'illustration decorative
autre que Mira elle-meme. Sur un produit de mode, le neutre lit comme une revue ; le
decoratif lit comme un gabarit achete.

**Le mouvement sert le sens, jamais l'ornement.** Quatre animations dans tout le produit :
l'arrivee du texte en streaming, la materialisation de la carte, l'apparition d'une piece,
et le souffle tres lent du portrait pendant l'attente. Aucune autre. Pas de particule, pas
d'effet lumineux, pas de transition entre ecrans.

**L'echec reste presentable.** Un flux coupe et un modele sature sont des etats normaux de
ce week-end — environ un tour sur quatre. Ils sont dessines, pas subis.

---

## 4. Systeme visuel

### Couleur

La palette fuit les codes des applications d'IA : violet electrique, bleu neon, degrade
futuriste, interface sombre. Mira est une application de mode — le vocabulaire est celui du
textile, du papier et des magazines.

| Role | Valeur | Usage |
|---|---|---|
| Ivoire | `#FBF8F3` | Fond general |
| Beige | `#F1EBE1` | Bulle utilisateur, surfaces secondaires, fiche de style |
| Encre | `#1A1714` | Texte principal |
| Texte secondaire | `#5F594E` | Justification, aides, metadonnees |
| Texte tertiaire | `#767065` | Categories, horodatages, etats desactives |
| Bordure | `#E4DDD1` | Separateurs, contours de champs et de pastilles |
| **Accent** | **`#6E2231`** | Bordeaux profond : action primaire, filet de la carte, libelles de categorie, etat actif |
| Accent doux | `#F3E9E9` | Fond de la mention « tu l'as », pastille active |
| Focus | `#1F4BD8` | Anneau de focus, rien d'autre |
| Erreur | `#93231C` | Echecs de formulaire |

**Contrastes verifies contre le fond ivoire** : encre 16,9:1, secondaire 6,6:1, tertiaire
4,6:1, accent 10,2:1, ivoire sur accent 10,2:1. Le minimum de 4,5:1 est tenu partout ou du
texte se lit — y compris sur les libelles de categorie en 12 px, ce qui n'etait pas le cas
de la palette precedente.

**L'action primaire est bordeaux.** C'est le seul endroit ou l'accent occupe une surface
pleine ; ailleurs il est un trait, un libelle ou un fond tres pale.

**Le bleu reste reserve au focus.** C'est un signal d'accessibilite, pas une couleur de
marque : le confondre avec l'accent rendrait le focus illisible la ou l'accent est deja
pose.

**Les pastilles de palette d'un look portent les vraies couleurs**, rendues par le modele
en hexadecimal. Ce sont les seules couleurs libres de l'interface : elles sont du contenu,
pas du design, et une valeur invalide est ecartee plutot que peinte en transparent.

### Typographie

Deux familles, et le contraste entre elles fait l'identite de magazine.

```
Corps    : -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif
Display  : "Fraunces", Georgia, serif
```

**Le corps reste en pile native.** C'est le texte qu'on lit le plus : il ne doit couter
aucun fichier ni aucun saut de mise en page, et SF comme Roboto sont exactement la
sans-serif moderne et lisible attendue. Charger une seconde famille pour du texte courant
paierait a chaque ecran ce qu'on gagne sur les titres.

**Le display porte tout ce qui est la parole de Mira ou un titre** : la promesse de
l'accueil, le titre d'un look, la justification, les questions du profil, le nom dans le
logo, les titres de section. C'est ce qui donne au produit un caractere editorial.

| Niveau | Taille / interligne | Graisse | Famille | Usage |
|---|---|---|---|---|
| Promesse | 34 / 40 | 400 | Display | Accueil |
| Titre de look | 24 / 30 | 400 | Display | Carte de look, question du profil |
| Titre de section | 20 / 26 | 400 | Display | « Mon style », « Ma garde-robe », nom du logo |
| Corps | 16 / 25 | 400 | Corps | Paroles, texte courant, justification |
| Annexe | 14 / 21 | 400 | Corps | Pieces, aides, pastilles |
| Mention | 12 / 16 | 500 | Corps | Categories, horodatages, libelles de palette |

Le corps ne descend jamais sous 16 px : en dessous, iOS zoome a la mise au point d'un champ
et casse la mise en page au moment ou le testeur ecrit.

### Espacement, rayons, ombres

- **Echelle d'espacement**, multiples de 4 : `4 · 8 · 12 · 16 · 24 · 32 · 48 · 64`. Aucune
  valeur hors echelle.
- **Rayons** : bulles `16`, cartes `12`, controles `8`, pastilles et portraits `999`.
- **Ombres** : aucune. La hierarchie passe par les bordures, le beige et l'espace.
- **Largeurs maximales** : colonne de conversation `680px`, panneau de garde-robe `280px`,
  accueil et questionnaire `420px`.
- **Portrait de Mira** : `40px` en signature, `160px` sur l'accueil. Deux tailles, pas
  trois.

### Logo

Un **M trace comme un ruban de tissu** : un seul trait qui plie quatre fois, plus deux
crans lateraux qui l'empechent de se lire comme un chevron typographique. Dessine en SVG
inline — a cette taille il pese moins que la requete qui irait le chercher, et il herite de
la couleur du texte, ce qui le rend juste sur fond clair comme sur fond bordeaux.

Le symbole seul est l'icone de l'application (`src/app/icon.svg`, bordeaux plein). Le
symbole accompagne du mot **Mira** en display fait l'en-tete.

### Icones

Aucune, en dehors du logo. Les actions portent leur libelle en toutes lettres — a plus
forte raison les actions destructrices, ou une icone seule est proscrite.

---

## 5. Les ecrans

Trois espaces, et un seul compte vraiment.

| Ecran | Role | Poids |
|---|---|---|
| Accueil | Faire rencontrer Mira, faire entrer | Il se voit une fois |
| **Mira** (`/chat`) | **Le produit** | **Tout le budget de conception** |
| Ma garde-robe | Ce que Mira sait de tes vetements | Une grille sobre suffit |
| Mon style | La fiche de style, et les looks passes | Une lecture, pas un formulaire |

Le questionnaire express vit sous `/style/questions`. Il n'est plus sur le chemin d'entree :
un formulaire se reporte, une conversation se repond. Mira construit le profil en discutant,
et le questionnaire n'est qu'un raccourci pour qui veut aller vite.

### Accueil

Il ne presente pas le produit, il presente Mira. Composition centree, colonne de 420 px.

- Le portrait `sourire` en 160 px.
- « Bonjour, moi c'est Mira. Je suis la pour t'aider a trouver ton style. » en display 34.
- Une phrase secondaire : « Dis-moi ou tu vas, ce que tu aimes et l'image que tu veux
  donner. »
- Le bouton bordeaux pleine largeur : **Parler a Mira**.
- Quatre departs discrets — *Un date · Une soiree · Un evenement · Je ne sais pas quoi
  porter* — qui ouvrent la conversation **sur leur propre phrase**. Un premier message deja
  ecrit epargne le moment ou l'on ne sait pas quoi taper, qui est le vrai point d'abandon.
- Une mention sous le tout : « Pas de compte, pas d'email. »

### Mira — l'ecran du produit

**Telephone** : la conversation occupe tout. La garde-robe est un bandeau escamote sous
l'en-tete, deroulable d'un geste, qui affiche le compte.

**Desktop** : deux colonnes, conversation `680px` centree, garde-robe `280px` a droite.

- **Bulle utilisateur** : fond beige, rayon 16, alignee a droite, largeur maximale 80 %.
- **Mira n'a pas de bulle.** Son **portrait de 40 px** signe la reponse, et le texte est
  pose sur le fond de la page. C'est ce qui la fait lire comme quelqu'un qui parle plutot
  que comme un systeme qui repond — et ca evite l'echiquier de bulles opposees qui date
  immediatement une interface.
- **Ouverture** : Mira parle la premiere — « Alors, raconte-moi. Tu dois t'habiller pour
  quelle occasion ? » — suivie de quatre cadrages cliquables : *Elegant · Decontracte ·
  Streetwear · Je ne sais pas*.
- **Barre de saisie collante en bas**, filet superieur, champ de 44 px minimum, bouton
  d'envoi bordeaux. Elle ne se cache jamais.
- **Streaming** : le texte s'ecrit, un curseur bloc clignote en fin de ligne. Quand il
  arrive — voir l'etat d'attente ci-dessous, qui est le cas frequent.

### L'attente

**C'est un ecran a part entiere, pas un detail.** Vingt a trente secondes separent l'envoi
du premier caractere, et un tour qui propose un look n'ecrit parfois aucun texte du tout.

Le portrait `reflechit` accompagne d'une seule phrase : **« Mira prepare ton look… »**. Le
portrait respire — opacite et deux pixels de translation, 2,4 s, en boucle. C'est le seul
mouvement continu autorise dans le produit, et il existe parce qu'un ecran parfaitement
fige pendant vingt secondes se lit comme une panne.

Annonce en `aria-live="polite"`, sans quoi un lecteur d'ecran ne dit rien pendant l'attente.

### La carte de look

L'objet central. Elle apparait **apres** le texte de Mira, dans le fil, jamais dans une
surcouche. **Elle ne porte aucune image** : sans photo, l'effet « fiche de styliste » repose
entierement sur la typographie, la structure et l'espace.

```
│  TON LOOK — SMART CASUAL             <- surtitre accent 12, filet accent a gauche
│  Un verre, pas un entretien          <- display 24
│  smart casual · decontracte, net
│
│  PALETTE   ● ● ●                     <- libelle accent 12, pastilles 20px
│
│  HAUT         t-shirt blanc, coupe droite      tu l'as
│  BAS          jean noir                        tu l'as
│  CHAUSSURES   sneakers blanches, propres       tu l'as
│  VESTE        veste kaki, pour la fin de soiree
│
│  ─────────────────────────────────
│  Tu es habille sans en faire trop. Le noir et le
│  blanc ne se discutent pas, la veste rattrape la
│  fraicheur du soir.                  <- display 16, secondaire
```

- **Filet vertical accent** de 2 px sur toute la hauteur, a gauche. Seule signature
  structurelle, et elle suffit.
- **Cinq categories, dans cet ordre** : Haut, Bas, Veste, Chaussures, Accessoire. `veste`
  existe en plus des quatre evidentes parce qu'une piece de dessus n'est pas un haut : une
  veste rangee sous Haut se lit comme deux hauts a porter ensemble.
- **Le nom du vetement precede sa couleur** — « t-shirt blanc », jamais « blanc t-shirt ».
  En francais l'adjectif suit le nom, et l'inverse se lit comme une traduction automatique.
- **`tu l'as`** en mention accent sur fond accent doux, pour les pieces qui viennent de la
  garde-robe. C'est le detail qui fait comprendre le produit sans un mot d'explication.
- **La justification** est en display 16, texte secondaire, separee par un filet. Elle n'est
  jamais tronquee ni repliee : c'est ce qui distingue un conseil d'un ordre.
- **Une piece sans categorie ne se devine pas.** Les looks ecrits avant l'existence du champ
  sortent en fin de fiche, sans libelle. Deduire la categorie depuis le type passerait le
  premier essai et se tromperait ensuite en silence.
- **Materialisation** : opacite et translation de 8 px, 220 ms, une seule fois. Pas de
  rebond.

### Les suites d'un look

Sous la carte, quatre pastilles bordees : **J'aime ce look · Modifier · Une autre idee ·
Avec ce que j'ai**. Elles defilent horizontalement sur telephone plutot que de passer a la
ligne.

**Chacune est envoyee comme un message ordinaire.** « J'aime ce look » n'enregistre rien et
ne pretend rien enregistrer : c'est une reponse dans la conversation, a laquelle Mira
reagit. Un coeur qui n'ecrit nulle part serait un mensonge que l'interface persisterait
ensuite.

Elles ne remplacent pas le champ de saisie. Une interface a boutons seuls est redevenue un
formulaire.

### Ma garde-robe

Deux endroits, un seul contenu : le **panneau** dans la conversation, et l'**ecran** complet.

Le panneau reste dans la conversation meme si la garde-robe a son propre espace : voir une
piece apparaitre pendant qu'on parle est la seule preuve de memoire qui se lit sans lire, et
un onglet separe la retirerait du seul ecran que le testeur regarde.

- Pastilles rayon plein, bordure fine, libelle « type + couleur » : « jean noir ».
- **L'origine se dit toujours.** « Note par Mira » pour une deduction du modele, « Ajoute
  par toi » pour une saisie. On ne presente pas une deduction comme un fait.
- Ajout a la main sur l'ecran complet : deux champs libelles — le vetement, sa couleur — et
  un bouton. La piece affichee apres l'ajout est celle que le serveur a ecrite, pas celle
  qu'on vient de taper.
- Suppression a un geste, avec un libelle, jamais une icone seule. Optimiste, et defaite si
  le serveur refuse.
- **Apparition d'une piece** : elle glisse en place en 200 ms. Pas de notification, pas de
  compteur qui s'incremente en grand. Une mecanique elegante ne se celebre pas.
- Etat vide : « Elle se remplit toute seule pendant que tu discutes. » Une phrase, pas un
  ecran d'accueil.

### Mon style

Une **fiche de style personnelle**, pas un formulaire administratif. Elle se lit, elle ne se
remplit pas : c'est la conversation qui l'ecrit.

- Les traits connus en pastilles sur fond beige, sous des libelles accent : ce que tu veux
  degager, ton style, tes couleurs, ce que tu evites, jamais.
- Si rien n'est connu : une phrase qui dit que Mira l'apprendra en discutant, et un lien
  vers les quatre questions. Jamais une invite a remplir un formulaire.
- En dessous, **Mes looks** : les cartes en version compacte — surtitre, titre, palette,
  trois pieces, date. Une seule colonne, y compris sur ecran large : une carte de look a
  besoin de la largeur d'une ligne de texte.

### Echecs

Un titre en langage courant, une phrase qui dit quoi faire, une action. Jamais de code
technique, jamais « Oups ». Le detail part en console sous le prefixe `[mira]` — il ne
s'affiche jamais, mais pendant une demonstration c'est le seul endroit ou le lire.

| Cas | Ce qui s'affiche |
|---|---|
| Le flux s'est coupe apres du texte | « La reponse s'est arretee en chemin. » · *Relancer*. Ce qui est arrive reste affiche. |
| Rien n'est arrive | « Mira ne repond pas pour le moment. » · *Reessayer*. |
| Session perdue | Aucun message d'erreur. Une session neuve, en silence, comme une premiere visite. |

---

## 6. Mobile d'abord

Le telephone n'est pas une adaptation, c'est la cible. L'application doit s'utiliser d'une
seule main.

- Zone tactile minimale **44 × 44 px**, hauteur de champ 44 px.
- La barre de saisie reste visible quand le clavier monte. **A eprouver sur un iPhone
  reel** : c'est le bug d'interface le plus courant d'un produit de conversation, et il ne
  se voit pas au simulateur.
- La derniere parole et le debut de la carte doivent etre visibles sans defilement apres
  l'envoi. Le defilement automatique suit le bas du flux et **s'arrete des que la personne
  remonte** — sinon lire un look pendant que la suite s'ecrit devient impossible.
- Le desktop reprend la meme colonne, centree, avec la garde-robe en second.

---

## 7. Accessibilite — minimums non negociables

Contraste de 4,5:1 sur tout texte qui se lit — verifie, §4. Libelles de champs reels, jamais
un placeholder seul. Anneau de focus visible, 2 px `#1F4BD8`, decale de 2 px, sur tout
element interactif. Le flux en streaming et l'etat d'attente sont annonces en
`aria-live="polite"`. Les pastilles de palette portent le nom de la couleur en texte
alternatif. Le portrait de Mira en signature de message est **decoratif** : un lecteur
d'ecran n'a pas a l'annoncer a chaque reponse.

---

## 8. Le principe UX central

**Mira parle. L'utilisateur repond. Mira affine.**

Pas d'ecran inutile, pas de formulaire avant de pouvoir se servir du produit. Le profil se
construit progressivement a partir des conversations.

---

## 9. Ce qu'on ne fait pas

Mode sombre, generation d'image, photo de tenue, mannequin virtuel, bibliotheque de
composants exhaustive, animations de transition entre ecrans, indicateur de frappe anime,
sons, partage, page de reglages, favoris persistes. Aucun ne fait avancer les soixante
premieres secondes.

---

## 10. L'impression recherchee

A l'ouverture : « cette application est la pour m'aider a m'habiller ». Puis, quelques
secondes plus tard : « je suis en train de discuter avec une styliste ».

C'est la seconde impression qui differencie Mira d'un assistant de plus. Gemini est
invisible. Supabase est invisible. Vercel est invisible. **L'IA est le moteur, Mira est
l'experience.**

---

## 11. Points ouverts

- **Le jaune du metre ruban** des assets est une quatrieme couleur forte face au bordeaux.
  Invisible a 40 px, tres presente en 160 px sur l'accueil. A regarder sur un ecran reel
  avant de decider s'il faut une variante desaturee.
- **La phrase avant la carte.** Le prompt demande a Mira d'ecrire une phrase courte avant
  d'appeler `proposer_tenue`. Elle le fait parfois, pas toujours — quand le message contient
  un ordre explicite (« propose-moi une tenue »), le modele va droit a l'outil. L'etat
  d'attente couvre les deux cas, mais la phrase reste la difference entre une carte qui
  tombe et une carte qu'on annonce.
- **La passe telephone reelle** n'est pas simulable : barre de saisie sous le clavier, arret
  du defilement automatique, hauteur volee par le bandeau de garde-robe, taille reelle du
  portrait.
