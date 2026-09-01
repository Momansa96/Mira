# Mira — Direction de design

Parti pris d'interface pour le sprint MVP. Écrit depuis le contexte réel du projet
(`PLAN_MVP.md`, `CAS_D_USAGE.md`) : une semaine de développement, un moteur gratuit lent,
un styliste réel vendredi, des clients finaux sur téléphone qui envoient une photo de leur
visage.

Ce document tranche. Là où il laisse un choix ouvert, il le dit en §11 — ailleurs, la
valeur écrite est la valeur à implémenter.

---

## 1. Ce que le design doit résoudre

Quatre problèmes concrets, tous propres à ce produit. Le reste n'est que du soin normal.

1. **Une marque qui n'est pas la nôtre.** La page publique porte le nom et le logo du
   styliste. Une identité Mira affirmée à cet endroit entre en concurrence avec la sienne
   et lui donne le sentiment de louer la vitrine de quelqu'un d'autre — exactement ce qui
   le retiendra d'envoyer le lien (question n°2 du vendredi).
2. **Une attente de 20 à 90 secondes.** Ce n'est pas un temps de chargement, c'est un
   écran. Le traiter comme un détail technique est la façon la plus sûre de perdre le
   parcours, alors même que la chaîne fonctionne.
3. **Une photo de visage envoyée à un tiers.** La confiance se gagne avant l'envoi, en
   quelques lignes lisibles, ou pas du tout.
4. **Des photos de catalogue hétérogènes.** Risque n°1 du plan. L'interface ne corrigera
   pas une mauvaise photo, mais elle peut l'éviter à la saisie et normaliser l'affichage.

---

## 2. Deux surfaces, deux régimes

C'est la décision structurante dont découle tout le reste.

| | Dashboard styliste | Page publique `/[slug]` |
|---|---|---|
| À qui elle appartient | À Mira | Au styliste |
| Rôle | Outil de travail | Vitrine |
| Densité | Compacte, efficace | Aérée, éditoriale |
| Identité Mira | Assumée : nom, structure, navigation | Réduite à une mention discrète en pied de page |
| Support de référence | Écran large | Téléphone |
| Ce qui domine à l'écran | Le contenu et les actions | Les images des vêtements |

**Conséquence directe** : la page publique est **achromatique**. Aucune couleur de marque
Mira n'y apparaît. Les seules couleurs de l'écran sont celles du logo du styliste et de ses
vêtements. C'est aussi ce qui rend inutile tout système de thème par tenant en V1 : rien à
paramétrer, rien à extraire d'un logo, aucune couleur à faire cohabiter. Un gris neutre
accueille n'importe quelle marque sans négocier.

---

## 3. Principes

**Le vêtement est l'interface.** Sur la page publique, tout ce qui n'est pas une image de
vêtement se réduit : bordures fines, pas d'ombres, pas de cartes décoratives. Le chrome
existe pour rendre les images comparables, pas pour se faire voir.

**Ne jamais afficher ce qu'on ne sait pas.** Pas de barre de progression déterminée sur une
génération dont on ignore l'avancement : une barre bloquée à 90 % détruit plus de confiance
qu'un compteur honnête. Pas de « photo supprimée » avant que la suppression soit confirmée
côté serveur.

**Chaque écran dit l'étape suivante.** Espace créé → l'URL publique et le bouton copier.
Catalogue vide → ajouter un modèle. Résultat affiché → essayer un autre modèle. Le styliste
doit traverser le produit sans aide (question n°1 du vendredi).

**La sobriété est le style.** Pas de dégradé, pas d'émoji, pas d'illustration décorative,
pas d'animation au-delà d'une transition de 150 ms. Sur un produit de mode, le neutre lit
comme une galerie ; le décoratif lit comme un gabarit acheté.

**L'échec reste présentable.** Un rendu raté, un moteur endormi et un catalogue vide sont
des états normaux de cette semaine. Ils sont dessinés, pas subis.

---

## 4. Système visuel

### Couleur

Palette achromatique, plus trois couleurs d'état utilisées avec parcimonie.

| Rôle | Valeur | Usage |
|---|---|---|
| Encre | `#0F0F10` | Texte principal, boutons d'action primaire |
| Texte secondaire | `#6B6B70` | Descriptions, métadonnées, aides de saisie |
| Texte tertiaire | `#A8A8AD` | États désactivés, texte sur fond doux |
| Bordure | `#E4E4E7` | Séparateurs, contours de champs et de cartes |
| Fond doux | `#F4F4F5` | Fond des images, zones de dépôt, lignes survolées |
| Fond | `#FFFFFF` | Fond général des deux surfaces |
| Focus | `#1F4BD8` | Anneau de focus et liens, rien d'autre |
| Erreur | `#B42318` | Messages d'échec, refus de saisie |
| Confirmation | `#1A7F4B` | Suppression de la photo confirmée, uniquement |

**L'action primaire est noire, pas colorée.** Un bouton noir sur blanc ne se dispute avec
aucun logo de styliste et reste juste sur les deux surfaces. Le bleu est réservé au focus
et aux liens : c'est un signal d'accessibilité, pas une couleur de marque.

Le vert ne sert qu'à une chose : confirmer que la photo source a été supprimée. Utilisé
partout, il ne dirait plus rien à l'endroit où il compte.

### Typographie

Une seule famille, pile native — aucun fichier de police à charger, aucun texte invisible
au premier affichage sur un téléphone en 4G.

```
-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif
```

Le contraste se fait par la graisse et la taille, jamais par une seconde famille.

| Niveau | Taille / interligne | Graisse | Usage |
|---|---|---|---|
| Titre de page | 32 / 38 | 600 | Nom de marque sur la page publique |
| Titre de section | 24 / 30 | 600 | Titres du dashboard |
| Sous-titre | 20 / 26 | 500 | Nom d'un modèle sur sa fiche |
| Corps | 16 / 24 | 400 | Texte courant, valeurs de champs |
| Annexe | 14 / 20 | 400 | Descriptions, aides, métadonnées |
| Mention | 12 / 16 | 500 | « Aperçu indicatif », pied de page |

Le corps ne descend jamais sous 16 px sur mobile : en dessous, iOS zoome à la mise au point
d'un champ et casse la mise en page.

### Espacement, rayons, ombres

- **Échelle d'espacement**, multiples de 4 : `4 · 8 · 12 · 16 · 24 · 32 · 48 · 64`. Aucune
  valeur hors échelle.
- **Rayons** : contrôles `8`, cartes `12`, images `4`. Les images restent presque carrées —
  un rayon marqué sur une photo de vêtement fait application grand public, pas lookbook.
- **Ombres** : aucune, sauf pour les surfaces flottantes (feuille de consentement, menu) :
  `0 8px 24px rgba(15,15,16,.12)`. La hiérarchie passe par les bordures et l'espace.
- **Largeurs maximales** : dashboard `1120px`, page publique `960px`, colonne de texte
  `640px`.

### Icônes

Jeu d'icônes en trait, à 20 px, une seule bibliothèque (type Lucide), monochrome héritant
de la couleur du texte. Jamais d'émoji dans l'interface. Une icône n'apparaît jamais seule
sur une action destructrice : elle est doublée d'un libellé.

---

## 5. Écrans clés

### Grille de catalogue — page publique et dashboard

C'est l'écran qui absorbe l'hétérogénéité des photos du styliste.

- Rapport de cadre **imposé, 3:4 portrait**, `object-fit: cover`, fond `#F4F4F5` sous
  l'image. Des photos de tailles et d'orientations différentes deviennent comparables.
- Deux colonnes sur téléphone, trois à quatre au-delà. Gouttière 16.
- Nom du modèle sous l'image en corps 16, description en annexe 14 sur une ligne, tronquée.
- Aucune ombre, aucune bordure autour des images : l'espace suffit à les séparer.
- Réservation de la place avant chargement (rapport de cadre fixé côté CSS), sinon la page
  saute pendant que les photos lourdes du styliste arrivent.

### Ajout d'un modèle — là où se joue le risque n°1

Le formulaire fait un travail que le code ne fera pas : obtenir une photo exploitable.

- **Deux exemples visuels côte à côte, « exploitable » et « à éviter »**, affichés en
  permanence à côté de la zone de dépôt. Une paire d'images obtient ce que trois phrases
  n'obtiennent pas.
- Trois règles, pas plus : vêtement à plat ou porté de face · cadré entier · fond propre.
- Contraintes de format et de poids annoncées **avant** le dépôt, et refus explicite en cas
  de dépassement.
- Aperçu de la photo **telle qu'elle sera envoyée au moteur**, dans le cadre 3:4 définitif.
- Aucun second emplacement de photo : le moteur n'en prend qu'une, l'interface ne doit pas
  suggérer le contraire.

### Consentement — avant l'envoi, jamais après

Une feuille qui monte depuis le bas sur téléphone, trois faits en corps 16 :

1. où part la photo, avec le sous-traitant nommé ;
2. ce qui est conservé — le résultat ;
3. ce qui est supprimé — la photo envoyée, après la génération.

Case **non cochée par défaut**, action d'envoi désactivée tant qu'elle ne l'est pas, lien
vers les CGU avec leur version visible. Aucune formulation qui minimise, aucun bouton de
refus grisé ou caché : le refus est un chemin normal qui n'envoie rien et n'écrit rien.

### Attente — l'écran principal du produit

Il occupe l'écran entier, il n'est pas une surcouche sur le catalogue.

- La **photo du vêtement choisi**, en grand : elle rappelle ce qu'on attend et donne à
  l'écran son contenu.
- Une **ligne d'état** en langage courant, une seule à la fois : « En file, 3ᵉ sur 5 » →
  « Génération en cours ».
- Un **temps écoulé** au format `mm:ss` et une durée annoncée en ordre de grandeur
  (« environ 1 minute »). Jamais de barre de progression déterminée.
- Une **ligne de réassurance** discrète rappelant que la photo sera supprimée.
- Animation admise : une pulsation lente sur l'image, 2 s, jamais un spinner seul.
- L'écran doit se **retrouver à la réouverture du lien** : sur téléphone, l'utilisateur
  changera d'application pendant l'attente.

### Résultat

- Le rendu au centre, en 3:4, sur fond doux.
- La mention **« Aperçu indicatif »** est permanente sous l'image, en mention 12 — pas une
  notification passagère qu'on rate.
- Deux actions : enregistrer l'image, essayer un autre modèle. La seconde est la
  continuation naturelle et doit être la plus visible.
- Confirmation en vert **une fois la suppression effectuée côté serveur** : « Votre photo a
  été supprimée. »

### Échecs

Un titre en langage courant, une phrase qui dit quoi faire, une action de réessai. Jamais
de code technique à l'écran, jamais « Oups ». Trois cas sont distingués parce que la
conduite à tenir diffère : le moteur est indisponible (réessayer plus tard), la photo n'a
pas été acceptée (en envoyer une autre, avec la contrainte rappelée), la génération a
échoué (réessayer maintenant).

### États vides — le premier écran réel du styliste

Ce sont eux que le test de vendredi éprouve, pas les écrans remplis.

| État | Ce qu'il doit produire |
|---|---|
| Dashboard sans espace | Une seule action : créer son espace. Rien d'autre à l'écran. |
| Catalogue vide | L'invitation à ajouter un premier modèle, accompagnée des deux exemples de photo. |
| Page publique sans modèle | Marque et logo affichés, une ligne sobre indiquant que le catalogue arrive. Jamais une grille vide : c'est l'état dans lequel il enverra le lien s'il inverse deux étapes. |

### En-tête de la page publique

Logo à **hauteur maximale 40 px**, sur fond blanc uniquement — on ne connaît pas le fond
des logos fournis, et une bande sombre transformerait un PNG à fond blanc en rectangle.
Nom de marque en titre 32, description sur deux lignes maximum. Mira n'apparaît qu'en pied
de page, en mention 12.

### Connexion

Écrans Clerk, ajustés aux jetons ci-dessus pour la typographie et les rayons. **Les boutons
Apple et Google gardent leur apparence officielle** : les recolorer expose à un refus de
l'App Store le jour où le produit y va.

---

## 6. Mobile

La page publique est conçue pour le téléphone, ce n'est pas une adaptation.

- Zone tactile minimale **44 × 44 px**, hauteur de champ 44 px sur mobile.
- Action principale de l'écran d'attente et de résultat accessible sans défilement.
- Le dashboard n'est pas optimisé pour mobile mais doit rester **utilisable** : le styliste
  ouvrira sa page publique depuis son téléphone pendant la séance de vendredi.

---

## 7. Accessibilité — minimums non négociables

Contraste de 4,5:1 sur le texte courant. Libellés de champs réels, jamais un placeholder
seul. Anneau de focus visible, 2 px `#1F4BD8`, décalé de 2 px, sur tout élément
interactif. Texte alternatif sur les photos de vêtements, tiré du nom du modèle. État de la
génération annoncé aux lecteurs d'écran via une région `aria-live` : sans elle, un
utilisateur non voyant attend 90 secondes sans savoir ce qui se passe.

---

## 8. Ton

Vouvoiement, phrases courtes, aucune exclamation, aucun vocabulaire technique côté client
final (ni « job », ni « file d'attente », ni « moteur »). Le produit ne promet pas un
résultat fidèle : il montre un aperçu. Les messages d'erreur disent ce qui s'est passé puis
ce que la personne peut faire, dans cet ordre.

---

## 9. Ce qu'on ne fait pas dans ce sprint

Thème par tenant et couleurs de marque, mode sombre, jeu d'illustrations, animations de
transition entre écrans, bibliothèque de composants exhaustive, écran de comparaison
avant/après, galerie des résultats passés. Aucun de ces éléments ne fait avancer les trois
questions du vendredi.

---

## 10. Ordre d'implémentation

Aligné sur le calendrier du plan, pour que le design ne devienne pas une passe finale qui
se fait couper.

- **J1** — jetons (couleur, typo, espacement, rayons) et primitives : bouton, champ,
  message d'erreur. Une heure, et tout le reste de la semaine s'y raccroche.
- **J2** — formulaires du styliste, grille de catalogue, états vides du dashboard.
- **J3** — page publique, écran d'attente, écran de résultat. L'écran d'attente est du
  travail de conception, pas d'habillage : il se traite le jour où la chaîne se branche.
- **J4** — écrans d'échec, feuille de consentement, passe responsive.

---

## 11. Points ouverts

- **Enregistrement du résultat sur téléphone** : téléchargement direct ou appui long sur
  l'image. Le premier se comporte mal sur iOS selon le navigateur ; à trancher au J3, en
  testant sur un appareil réel.
- **Position dans la file affichée ou non** au J3 : elle a du sens à plusieurs, elle est
  inutile voire inquiétante pour un utilisateur seul. Décision liée au point ouvert §7 de
  `CAS_D_USAGE.md`.
- **Deux exemples de photo à produire** pour le formulaire d'ajout : ils supposent deux
  images libres de droit ou deux pièces du styliste, à obtenir avant le J2.
