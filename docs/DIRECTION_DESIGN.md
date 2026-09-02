# Mira — Direction de design

Parti pris d'interface, ecrit depuis le contexte reel : une demonstration, un ecran
principal qui est une conversation, des testeurs sur telephone, et un arret dimanche.

Ce document tranche. La ou il laisse un choix ouvert, il le dit en §10 — ailleurs, la valeur
ecrite est la valeur a implementer.

---

## 1. Ce que le design doit resoudre

Un seul probleme, et il est brutal.

**Un chat ressemble a un chat.** Le produit sera juge en soixante secondes par quelqu'un qui
a deja une bulle de conversation avec une IA sur son telephone. Si l'ecran ressemble a
n'importe quelle interface de discussion, la demonstration est finie avant d'avoir commence,
quelle que soit la qualite des conseils.

Trois leviers, et trois seulement :

1. **La carte de tenue.** C'est l'objet qui n'existe nulle part ailleurs. Elle doit etre
   suffisamment dessinee pour qu'on ait envie de la montrer.
2. **Le dressing visible.** Voir des pastilles apparaitre en discutant prouve que quelque
   chose se construit. C'est la seule preuve de memoire qui se voit sans lire.
3. **Le rythme.** Le streaming, l'apparition de la carte, l'arrivee d'une pastille. Une
   interface de conversation se juge sur son tempo autant que sur sa mise en page.

Le reste n'est que du soin normal.

---

## 2. Une seule surface

Contrairement aux versions precedentes du projet, il n'y a plus de dashboard face a une page
publique, plus de marque tierce a menager. **Mira est chez elle**, et peut donc assumer une
identite.

Quatre ecrans, un seul compte vraiment.

| Ecran | Role | Poids |
|---|---|---|
| Accueil | Poser la promesse, faire entrer | Il se voit une fois |
| Profil express | Quatre questions, passables | Il doit se traverser sans y penser |
| **Chat** | **Le produit** | **Tout le budget de conception** |
| Mes looks | Prouver la memoire | Une grille sobre suffit |

---

## 3. Principes

**Le contenu de Mira est la matiere.** Ce qui n'est pas une bulle, une carte ou une pastille
se reduit : bordures fines, pas d'ombres portees decoratives, pas de cartes qui emballent
des cartes. Le chrome existe pour laisser lire, pas pour se faire voir.

**Ne jamais afficher ce qu'on ne sait pas.** Pas de « Mira reflechit… » suivi de trois
secondes de rien : le streaming commence ou il ne commence pas. Pas de piece presentee comme
possedee si elle ne vient pas du dressing.

**La sobriete est le style.** Pas de degrade, pas d'emoji, pas d'illustration decorative.
Sur un produit de mode, le neutre lit comme une revue ; le decoratif lit comme un gabarit
achete.

**Le mouvement sert le sens, jamais l'ornement.** Trois animations dans tout le produit :
l'arrivee du texte en streaming, la materialisation de la carte, l'apparition d'une
pastille. Aucune autre. Une transition de plus et l'ensemble devient bavard.

**L'echec reste presentable.** Un flux coupe et un dressing vide sont des etats normaux de
ce week-end. Ils sont dessines, pas subis.

---

## 4. Systeme visuel

### Couleur

Base achromatique legerement tiedie — un gris parfaitement neutre lit comme un outil, un
gris tres legerement chaud lit comme un magazine. Un seul accent, reserve a la voix de Mira.

| Role | Valeur | Usage |
|---|---|---|
| Encre | `#141310` | Texte principal, action primaire |
| Texte secondaire | `#6E6A61` | Metadonnees, aides de saisie, justification |
| Texte tertiaire | `#A6A196` | Etats desactives, horodatages |
| Bordure | `#E2E0DB` | Separateurs, contours de champs et de cartes |
| Fond doux | `#F3F2EF` | Bulle utilisateur, pastilles, lignes survolees |
| Fond | `#FFFFFF` | Fond general |
| **Accent Mira** | **`#4F5A3F`** | Filet de la carte de tenue, libelle de palette, pastille active |
| Focus | `#1F4BD8` | Anneau de focus et liens, rien d'autre |
| Erreur | `#B42318` | Echecs |

**L'action primaire est noire, pas coloree.** Un bouton d'encre sur blanc reste juste
partout et ne se dispute avec aucune couleur de vetement affichee dans une palette.

**L'accent est un olive profond, et il ne sert qu'a signer Mira.** Trois emplacements, pas
un de plus : le filet vertical a gauche de la carte de tenue, le libelle « Palette », l'etat
actif d'une pastille de dressing. Un accent utilise partout ne signe plus rien. L'olive est
choisi parce qu'il appartient au vocabulaire du textile et qu'il ne ressemble ni a un bleu
de SaaS ni a un terracotta de gabarit.

Le bleu est reserve au focus et aux liens : c'est un signal d'accessibilite, pas une couleur
de marque.

**Les pastilles de palette d'une tenue portent les vraies couleurs**, rendues par le modele
en hexadecimal. Ce sont les seules couleurs libres de l'interface, et elles sont du contenu,
pas du design.

### Typographie

Deux familles. Le corps reste en pile native : aucun fichier a charger pour le texte qu'on
lit le plus, aucun texte invisible au premier affichage.

```
Corps    : -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif
Display  : "Fraunces", Georgia, serif
```

**Le display ne sert qu'a trois endroits** : la promesse de l'accueil, le titre d'une carte
de tenue, le titre de l'onglet « Mes looks ». Partout ailleurs, la pile native. C'est ce qui
donne au produit un caractere sans le faire payer a chaque ecran — et si le chargement de la
police pose le moindre probleme au J3, on la retire et il ne manque rien de fonctionnel.

Fraunces est retenue pour son contraste et son axe optique : a 32 px elle a de la
personnalite, la ou une grotesque geometrique aurait l'air d'un gabarit. Chargee en
`display: swap`, un seul poids, un seul style.

| Niveau | Taille / interligne | Graisse | Famille | Usage |
|---|---|---|---|---|
| Promesse | 34 / 40 | 400 | Display | Accueil |
| Titre de tenue | 24 / 30 | 400 | Display | Carte de tenue |
| Titre de section | 20 / 26 | 600 | Corps | « Mes looks », « Ton dressing » |
| Corps | 16 / 25 | 400 | Corps | Bulles, texte courant |
| Annexe | 14 / 21 | 400 | Corps | Justification, pieces, aides |
| Mention | 12 / 16 | 500 | Corps | Horodatage, libelle de palette |

Le corps ne descend jamais sous 16 px : en dessous, iOS zoome a la mise au point d'un champ
et casse la mise en page — au pire moment, c'est-a-dire quand le testeur ecrit.

### Espacement, rayons, ombres

- **Echelle d'espacement**, multiples de 4 : `4 · 8 · 12 · 16 · 24 · 32 · 48 · 64`. Aucune
  valeur hors echelle.
- **Rayons** : bulles `16`, carte de tenue `12`, controles `8`, pastilles `999`.
- **Ombres** : aucune, sauf la barre de saisie collante, qui porte un filet superieur plutot
  qu'une ombre. La hierarchie passe par les bordures et l'espace.
- **Largeurs maximales** : colonne de conversation `680px`, dressing `280px`.

### Icones

Jeu en trait, 20 px, une seule bibliotheque (type Lucide), monochrome heritant de la couleur
du texte. **Jamais d'emoji dans l'interface.** Une icone n'apparait jamais seule sur une
action destructrice : elle est doublee d'un libelle.

---

## 5. Les ecrans

### Accueil

Il a un seul travail : faire comprendre en cinq secondes et faire entrer.

- La promesse en display 34, sur trois lignes courtes, alignee a gauche. Pas de titre
  centre sur fond pleine largeur.
- **Un extrait de conversation reelle**, en dessous : une bulle utilisateur, une bulle Mira,
  une carte de tenue miniature. Montrer le produit vaut mieux que le decrire, et c'est
  gratuit.
- Un bouton d'encre pleine largeur sur telephone : « Commencer ».
- Une ligne en mention sous le bouton : « Pas de compte, pas d'email. »

### Profil express

Une question par ecran, jamais un formulaire defilant. Un formulaire se reporte ; une
question se repond.

- La question en titre de section, les choix en pastilles cliquables, un champ libre en
  dessous.
- **« Passer » visible sur chaque ecran**, en lien secondaire, jamais grise ni cache.
- Un indicateur de progression discret, `1 / 4`, en mention. Pas de barre.
- Le dernier ecran enchaine directement sur le chat, avec une premiere phrase de Mira deja
  presente.

### Chat — l'ecran du produit

**Telephone** : la conversation occupe tout. Le dressing est un bandeau horizontal escamote
sous l'en-tete, deroulable d'un geste, qui affiche le compte (« Ton dressing · 4 pieces »).

**Desktop** : deux colonnes, conversation `680px` centree, dressing `280px` a droite,
colle en haut.

- **Bulle utilisateur** : fond doux, rayon 16, alignee a droite, largeur maximale 80 %.
- **Bulle Mira** : pas de fond, pas de bulle. Du texte, aligne a gauche, sur le fond de la
  page. C'est ce qui la fait lire comme quelqu'un qui parle plutot que comme un systeme qui
  repond — et ca evite l'echiquier de bulles opposees qui date immediatement une interface.
- **Barre de saisie collante en bas**, filet superieur, champ de 44 px minimum, bouton
  d'envoi en encre. Elle ne se cache jamais.
- **Streaming** : le texte s'ecrit. Un curseur bloc clignotant en fin de ligne pendant
  l'ecriture, rien d'autre. Pas de trois points animes avant le premier caractere : si rien
  n'arrive, c'est que quelque chose ne va pas, et il faut le dire.

### La carte de tenue

L'objet central. Elle apparait **apres** le texte de Mira, dans le fil, pas dans une
surcouche.

```
│  UN VERRE, PAS UN ENTRETIEN          <- display 24, filet accent a gauche
│  Smart casual · Decontracte, net
│
│  PALETTE   ● ● ●                     <- libelle accent 12, pastilles 20px
│
│  T-shirt blanc, coupe droite
│  Pantalon noir                 (tu l'as)
│  Sneakers blanches propres
│  Une veste legere pour la fin de soiree
│
│  Pourquoi
│  Tu es habille sans en faire trop. Le noir
│  et le blanc ne se discutent pas, la veste
│  rattrape la fraicheur du soir.
```

- **Filet vertical accent** de 2 px sur toute la hauteur, a gauche. C'est la seule signature
  visuelle, et elle suffit.
- **`(tu l'as)`** en mention accent sur les pieces qui viennent du dressing. C'est le detail
  qui fait comprendre le produit sans un mot d'explication.
- La justification est en annexe 14, texte secondaire, sous un libelle « Pourquoi ». Elle
  n'est jamais tronquee ni repliee : c'est ce qui distingue un conseil d'un ordre.
- **Materialisation** : opacite et translation de 8 px, 200 ms, une seule fois. Pas de
  rebond.

### Reponses rapides

Sous la carte, quatre pastilles bordees, texte annexe : « Une autre proposition », « Plus
elegant », « Plus decontracte », « Avec ce que j'ai ».

Elles defilent horizontalement sur telephone plutot que de passer a la ligne : deux lignes
de pastilles mangent l'ecran au moment ou l'utilisateur veut lire la tenue.

**Elles ne remplacent pas le champ de saisie.** Une interface a boutons seuls est redevenue
un formulaire.

### Dressing

- Pastilles rayon plein, bordure fine, libelle « couleur + type » : « pantalon noir ».
- Les pieces d'origine `conversation` portent la mention « note par Mira » au survol ou en
  detail. On ne presente pas une deduction comme un fait.
- Suppression a un geste, avec un libelle, jamais une icone seule.
- **Apparition d'une pastille** : elle glisse en place en 200 ms. Pas de notification, pas
  de compteur qui s'incremente en grand. Une mecanique elegante ne se celebre pas.
- Etat vide : « Ton dressing se remplit tout seul pendant que tu discutes. » Une phrase, pas
  un ecran d'onboarding.

### Mes looks

Grille de cartes de tenue en version compacte : titre display, palette, trois pieces, date.
Deux colonnes sur telephone impossibles — une seule colonne, cartes pleine largeur.

Etat vide : une phrase et un lien de retour vers le chat.

### Echecs

Un titre en langage courant, une phrase qui dit quoi faire, une action. Jamais de code
technique, jamais « Oups ».

| Cas | Ce qui s'affiche |
|---|---|
| Le flux s'est coupe | Le message reste, action « Relancer ». Aucune bulle d'erreur rouge. |
| Le modele est indisponible | « Mira ne repond pas pour le moment. » Reessayer. |
| Session perdue | Aucun message d'erreur. Un accueil neuf, comme une premiere visite. |

---

## 6. Mobile d'abord

Le telephone n'est pas une adaptation, c'est la cible.

- Zone tactile minimale **44 × 44 px**, hauteur de champ 44 px.
- La barre de saisie reste visible quand le clavier monte. A eprouver sur un iPhone reel au
  J3 : c'est le bug d'interface le plus courant d'un produit de conversation, et il ne se
  voit pas au simulateur.
- La derniere bulle et le debut de la carte doivent etre visibles sans defilement apres
  l'envoi. Le defilement automatique suit le bas du flux pendant le streaming, et **s'arrete
  des que l'utilisateur remonte** — sinon lire une tenue pendant que la suite s'ecrit devient
  impossible.
- Le desktop reprend la meme colonne, centree, avec le dressing en second.

---

## 7. Accessibilite — minimums non negociables

Contraste de 4,5:1 sur le texte courant. Libelles de champs reels, jamais un placeholder
seul. Anneau de focus visible, 2 px `#1F4BD8`, decale de 2 px, sur tout element interactif.
Le flux en streaming est annonce via une region `aria-live="polite"` sur le message en cours,
sans quoi un lecteur d'ecran ne dit rien pendant que la reponse arrive. Les pastilles de
palette portent le nom de la couleur en texte alternatif — une pastille de couleur seule
n'existe pas pour qui ne la voit pas.

---

## 8. Ton

**Mira tutoie.** C'est la seule surface du projet a le faire, et c'est delibere : le
vouvoiement d'un conseiller de mode pour une personne de 24 ans sonne comme un vendeur.

Phrases courtes. Un avis assume. Aucune exclamation, aucun emoji, aucun superlatif. Elle a
le droit de dire qu'une idee est mauvaise, jamais de flatter. Les messages systeme, eux,
restent neutres et factuels : ils ne sont pas Mira.

---

## 9. Ce qu'on ne fait pas

Mode sombre, bibliotheque de composants exhaustive, animations de transition entre ecrans,
avatars, indicateur de frappe anime, sons, partage, illustration de marque, page de
reglages. Aucun ne fait avancer les soixante premieres secondes.

---

## 10. Ordre d'implementation

Le design n'est pas une passe finale : une passe finale se fait couper.

- **J1** — jetons (`theme/tokens.css`), primitives : bouton, champ, pastille, bulle. Une
  heure, et tout le reste s'y raccroche.
- **J2** — ecran de chat, bulles, barre de saisie, streaming. **La carte de tenue le meme
  jour** : c'est de la conception, pas de l'habillage.
- **J3** — dressing, reponses rapides, accueil, profil express, passe telephone reelle.
- **J4** — « Mes looks », etats vides, etats d'echec, relecture.

---

## 11. Points ouverts

- **Fraunces ou pile native seule.** Tranche au J3 sur un telephone reel : si la police
  coute un saut de mise en page visible, elle saute. Le produit doit rester juste sans elle.
- **Dressing en bandeau ou en feuille** sur telephone. Le bandeau est retenu ; la feuille
  qui monte depuis le bas est le repli si le bandeau vole trop de hauteur.
- **Les couleurs de palette rendues par le modele** peuvent tomber sur des valeurs illisibles
  ou trop claires. Prevoir une bordure fine sur chaque pastille plutot qu'une correction
  automatique, qui mentirait sur la couleur annoncee.
