# Mira — Plan de développement

Plan d'exécution du sprint, dérivé de `PLAN_MVP.md`, `CAS_D_USAGE.md`,
`DIRECTION_DESIGN.md`, `ARCHITECTURE_BACK.md` et `ARCHITECTURE_FRONT.md`. Il ne rouvre
aucune décision de ces documents : il les ordonne, les chiffre, et nomme ce qui bloque.

Trois contraintes le gouvernent, en plus du périmètre : **tout est en offre gratuite**,
**le téléphone est le support de référence** et **le produit doit être attrayant** — un
styliste ne partage pas un lien qui a l'air d'un prototype.

Base de calcul : une journée = 7 h de travail effectif. Les durées sont des estimations
de développement, hors attente de tiers.

---

## 1. Actions humaines bloquantes

Elles ne sont pas des tâches de développement et ne peuvent pas être contournées par du
code. Chacune bloque des journées entières : le tableau donne ce qu'elle débloque et la
date au plus tard.

| # | Action | Où | Durée | Au plus tard | Bloque |
|---|---|---|---|---|---|
| H1 | Créer les comptes : GitHub, Vercel, Supabase, Clerk, Hugging Face | En ligne | 45 min | J0 matin | Tout le J1 |
| H2 | Dupliquer le Space de try-on **et** le Space de secours, les tester à la main | Hugging Face | 1 h | J0 | Le J1 et tout le J3 |
| H3 | Trancher l'accès GPU si ZeroGPU exige un compte PRO (voir §3) | Décision | 15 min | J0 | La forme du J3 |
| H4 | **Réclamer les photos de catalogue du styliste** | Message | 10 min | **J0**, pas mercredi | Le J4 et le test du J5 |
| H5 | Fournir 4 à 6 photos de personnes libres de droit pour les essais | Recherche | 30 min | J0 | Le chronométrage J0 et le J4 |
| H6 | Produire les 2 images d'exemple « exploitable / à éviter » | Photo | 30 min | J1 soir | Le formulaire du J2 |
| H7 | Écrire le texte des CGU, avec le sous-traitant HF nommé et une version | Rédaction | 1 h | J2 soir | Le consentement du J3 |
| H8 | Décider du nom de domaine (voir §2, arbitrage à ~12 €/an) | Décision | 10 min | J1 | Le lien du J5 |
| H9 | Caler la séance avec le styliste : date, heure, lieu, durée 1 h | Message | 10 min | J1 | Le J5 |
| H10 | Relire et valider le protocole de test du J5 | Lecture | 20 min | J4 soir | Le J5 |

**H4 est la plus importante du tableau.** Le plan initial plaçait la réception des photos
à mercredi ; le risque n°1 du projet est qu'elles soient inexploitables, et la parade
— lui demander de reshooter deux pièces — a besoin de jours, pas d'heures. La demande ne
dépend d'aucun code : elle part au J0.

---

## 2. Ce que le gratuit impose

Chaque limite est une contrainte de conception, pas une découverte à faire en cours de
route.

| Service | Limite de l'offre gratuite | Conséquence | Décision |
|---|---|---|---|
| Vercel Hobby | Corps de requête ~4,5 Mo | Une photo de téléphone non traitée échoue | Redimensionnement navigateur avant tout envoi, pour **toutes** les photos |
| Vercel Hobby | Quota d'optimisation d'images | Une grille de catalogue peut l'épuiser seule | `images.unoptimized = true` : les images sont déjà à la bonne taille à l'envoi |
| Vercel Hobby | Tâches planifiées quasi inexistantes | Aucun ordonnanceur pour la file | La file avance par la route de statut (`ARCHITECTURE_BACK.md` §5) |
| Vercel Hobby | Usage non commercial | Sans effet sur un test, bloquant à la monétisation | Hors sprint, à traiter avec la licence du moteur |
| Supabase Free | **Projet suspendu après 7 jours d'inactivité** | Le lien du styliste casse deux semaines plus tard | Ping hebdomadaire par GitHub Actions (gratuit), monté au J1 |
| Supabase Free | 1 Go de stockage, 500 Mo de base | Suffisant, à condition de purger | Photos sources purgées, résultats nettoyés après le sprint |
| Supabase Free | Transformations d'images payantes | Pas de redimensionnement côté serveur | Tout redimensionnement se fait dans le navigateur |
| Clerk Free | Large pour le volume attendu | Aucune | — |
| Hugging Face | ZeroGPU possiblement réservé au PRO | **Décide la forme du J3** | Arbre de décision §3 |
| Domaine | `*.vercel.app` gratuit | Un lien `mira-x7k2.vercel.app/marie` sur un devis | Voir ci-dessous |

**Sur le domaine (H8).** Le gratuit fonctionne techniquement : le routage par slug à la
racine marche à l'identique sur un sous-domaine Vercel. Mais la question n°2 du vendredi
est « envoie-t-il le lien à un client sans être gêné ? », et un sous-domaine à rallonge
pèse précisément là. C'est le seul poste où je recommande de sortir du gratuit : environ
12 €/an. Si le choix est de rester à zéro euro, le sprint tient — il faut juste savoir
qu'on teste le parcours avec un handicap sur la question qu'on veut mesurer.

**Une conséquence transverse, à ne pas perdre de vue** : le navigateur fait tout le travail
d'image. C'est aussi ce qui coûte le moins cher côté serveur et ce qui rend l'envoi
supportable en 4G — l'optimisation gratuite et la bonne architecture vont ici dans le même
sens.

---

## 3. La décision du J0

Trois vérifications, dans cet ordre, avant toute ligne de code.

**V1 — Le hardware GPU est-il accessible sur un Space dupliqué avec un compte gratuit ?**

| Réponse | Voie retenue |
|---|---|
| Oui | Space dupliqué, file privée. Meilleur cas, on continue. |
| Non, PRO exigé | Appel au Space public d'origine via `gradio_client` : gratuit, file partagée, plus lent et plus fragile. La file en série et la position affichée deviennent indispensables, pas optionnelles. |
| Aucun des deux ne tient | Rabattre sur un moteur d'inférence gratuit tiers, ou assumer 9 €/mois de PRO pour un mois. **Décision d'Ednord (H3), pas du développement.** |

**V2 — L'`event_id` Gradio est-il interrogeable plusieurs fois, sans connexion maintenue ?**

C'est la question qui décide de tout le J3. Réponse oui : l'architecture back tient telle
quelle. Réponse non : il faut un exécutant hébergé hors Vercel — le contrat des routes ne
change pas, seul l'exécutant change, et il faut prévoir une demi-journée qui n'existe pas
dans le calendrier. Dans ce cas, la coupe est décidée le jour même (§8).

**V3 — Un aller-retour complet chronométré** sur 2 ou 3 photos libres de droit (H5), pour
fixer `GENERATION_DELAI_MAX` et la durée annoncée à l'écran.

Les réponses, les commandes exactes et les pièges vont dans `docs/PROCEDURES.md` **le jour
même**. Une procédure qui a marché et qu'on ne consigne pas se reconstruit de mémoire le
vendredi.

---

## 4. Jour 0 — Lever les inconnues

**Objectif** : ne pas écrire une ligne de code avant de savoir ce qu'on peut construire.

**Humain d'abord** : H1, H2, H4, H5 (≈ 2 h 30), puis V1, V2, V3.

| Tâche | Durée |
|---|---|
| Comptes et duplication des deux Spaces | 1 h 45 |
| V1 et V2 : accès GPU, interrogation répétée de l'`event_id` | 1 h 30 |
| V3 : trois allers-retours chronométrés | 45 min |
| Rédaction de `docs/PROCEDURES.md` | 30 min |

**Fait quand** : les trois réponses sont écrites dans `PROCEDURES.md`, une image générée à
la main existe, et H3 est tranchée si nécessaire.

---

## 5. Jour 1 — Fondations

**Objectif** : une page en ligne, une base conforme au modèle, et les deux moteurs joignables.

| Tâche | Durée |
|---|---|
| `create-next-app`, dépôt, déploiement Vercel, variables d'environnement validées au démarrage | 45 min |
| Jetons de `DIRECTION_DESIGN.md` en variables CSS + les 8 primitives (bouton, champ, étiquette, erreur, feuille, carte, état vide, en-tête) | 1 h 30 |
| Migration initiale : 4 tables, index, `generations.started_at`, RPC `promouvoir_prochaine_generation` | 1 h 30 |
| Clerk : middleware protégeant `(dashboard)`, laissant `[slug]` ouvert ; écran de connexion sans recolorer Apple ni Google | 1 h |
| Adaptateur moteur : interface, deux implémentations, sélection par variable, **les deux testées** | 1 h 30 |
| Mesure de la limite réelle du corps de requête avec une vraie photo de téléphone | 30 min |
| Ping hebdomadaire Supabase par GitHub Actions | 15 min |

**Fait quand** : l'URL Vercel affiche une page stylée aux jetons du projet ; `select` sur
les 4 tables répond en production ; les deux Spaces ont chacun produit une image depuis le
code ; la limite de corps est chiffrée dans `PROCEDURES.md`.

**Attention** : `create-next-app` écrit son propre `.gitignore`. Vérifier que la ligne
`.idea/` survit.

---

## 6. Jour 2 — Le contenu : espace styliste et vitrine

**Objectif** : le styliste peut créer son espace, remplir son catalogue, et voir sa page
publique — sans génération.

| Tâche | Durée |
|---|---|
| Création du tenant : normalisation du slug, unicité, liste réservée, vérification à la saisie | 1 h 30 |
| Pipeline d'envoi d'image navigateur (décodage, canvas, JPEG), mutualisé catalogue et client | 1 h 15 |
| Catalogue : ajout, édition, suppression, ordre — filtrés sur le tenant résolu côté serveur | 1 h 45 |
| Grille 3:4, états vides des trois écrans, intégration des exemples photo (H6) | 1 h |
| Page publique en lecture, **conçue au téléphone** : en-tête, logo, grille | 1 h 15 |

**Fait quand** : un compte neuf crée un espace, ajoute deux modèles, et l'URL publique
affiche la vitrine sur un vrai téléphone. Un slug `api` est refusé. Une modification
apparaît immédiatement sur la page publique.

---

## 7. Jour 3 — La chaîne

**Objectif** : la journée qui fait le produit. Consentement, soumission, file, attente,
résultat, purge.

| Tâche | Durée |
|---|---|
| Feuille de consentement et route de soumission : insertion `generations` + `consentements` dans la même transaction | 1 h 30 |
| Promotion atomique par RPC et soumission au moteur, écriture de l'`event_id` | 1 h 15 |
| Réconciliation complète dans la route de statut : expiration, relève de la tête de file, promotion, purge | 1 h 30 |
| Page d'attente à son URL, crochet d'interrogation, suspension et reprise en arrière-plan | 1 h 30 |
| Résultat : URL signée, mention « aperçu indicatif », purge de la photo source et confirmation | 1 h 15 |

**Fait quand**, et ces cinq points se vérifient un par un :

1. Une génération aboutit de bout en bout depuis un téléphone.
2. La ligne `consentements` existe, avec sa version de CGU.
3. **L'onglet est fermé pendant l'attente puis le lien rouvert** : l'état est retrouvé.
4. **Un client ferme son onglet pendant que son job tourne** : un autre visiteur qui
   interroge débloque la file. C'est le scénario qui casse tout et il se teste à deux
   appareils.
5. `photo_client_url` est à `null` et l'objet a disparu du Storage.

**Si le J0 a répondu non à V2** : cette journée devient le montage de l'exécutant externe,
et la position dans la file passe à la trappe.

---

## 8. Jour 4 — Robustesse et attrait

**Objectif** : ce qu'on montre vendredi doit tenir debout et donner envie.

| Tâche | Durée |
|---|---|
| Trois écrans d'échec distincts, bascule vers le moteur de secours, purge sur `echoue` | 1 h 30 |
| **Passe d'attrait** : grille, écran d'attente, écran de résultat (§9) | 2 h |
| Desktop : dashboard confortable en large, page publique en grille étendue | 1 h |
| Bout en bout avec les vraies photos du styliste (H4) et corrections | 2 h |

**Fait quand** : le Space principal coupé, l'application bascule et le dit ; une photo de
15 Mo est refusée avec un message compréhensible ; les trois écrans clés ont été regardés
sur un téléphone réel et sur un écran large.

---

## 9. Où va le budget d'attrait

« Attrayant » n'est pas une passe de vernis, c'est trois écrans qui portent tout le
jugement. Le budget de 2 h du J4 s'y concentre, et nulle part ailleurs.

**La grille de catalogue** — c'est la première impression du client final, et elle est
faite des photos du styliste. Cadre 3:4 imposé, gouttières régulières, aucune ombre,
aucune bordure : les vêtements se tiennent seuls. Chargement progressif avec place réservée,
sinon la page saute et paraît bricolée.

**L'écran d'attente** — 90 secondes de face-à-face avec le produit. La photo du vêtement en
grand, une pulsation lente, un compteur honnête, une phrase qui rassure sur la photo. C'est
là qu'un produit gratuit et lent devient un produit soigné et lent.

**Le résultat** — image plein cadre sur fond doux, mention discrète, deux actions claires
dont « essayer un autre modèle » qui relance le parcours. La confirmation verte de la
suppression de la photo se gagne ici : elle dit qu'on a tenu parole.

Le reste — dashboard, formulaires — doit être propre et lisible, pas remarquable.

---

## 10. Mobile d'abord, concrètement

Ce n'est pas une intention, c'est un ordre de construction et trois contrôles.

- Toute page publique est **écrite d'abord en une colonne** ; la version large est ajoutée
  ensuite par une seule rupture. L'inverse produit une page large rétrécie, qui se voit.
- Contrôle au J2, au J3 et au J4 **sur un téléphone réel**, pas sur un simulateur : le
  simulateur ne reproduit ni la latence 4G, ni le passage en arrière-plan, ni le clavier
  qui recouvre le champ.
- Zones tactiles 44 px, corps de texte 16 px minimum, action principale accessible sans
  défilement sur les écrans d'attente et de résultat.
- Le dashboard reste desktop d'abord, mais doit rester utilisable au téléphone : le
  styliste ouvrira son espace depuis son mobile pendant la séance.

---

## 11. Si un jour déborde

L'ordre des coupes est décidé maintenant, à froid, pour ne pas l'improviser jeudi soir.

1. Position dans la file (déjà un point ouvert) — le compteur suffit.
2. Réordonnancement des modèles au catalogue.
3. Édition d'un modèle : l'ajout et la suppression suffisent à la démonstration.
4. Confort desktop du dashboard.
5. Passe d'attrait réduite au seul écran d'attente.

**Ne se coupent jamais** : le consentement enregistré, la purge de la photo source, la
protection des résultats, le moteur de secours. Les trois premiers sont des obligations,
le quatrième est ce qui sauve le vendredi.

---

## 12. Après vendredi

Sans engagement, mais à ne pas oublier une fois le test passé : ajouter les policies RLS
avant le deuxième styliste, trancher la licence du moteur avant toute facture, acheter le
domaine si le test est concluant, et supprimer les résultats de génération conservés
pendant le sprint.
