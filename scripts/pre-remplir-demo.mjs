/**
 * Pre-remplit la session de demonstration : la garde-robe et trois looks du
 * testeur principal, saisis a la main.
 *
 * Une demonstration lancee sur un ecran vide ne montre pas la memoire, qui est
 * precisement l'argument du produit. La garde-robe visible des la premiere
 * seconde, et « Mes looks » deja peuple, valent tout le discours.
 *
 *   npm run demo              # liste les sessions recentes, n'ecrit rien
 *   npm run demo -- <uuid>    # remplit cette session
 *
 * Le cookie etant httpOnly, on ne choisit pas la session depuis le navigateur :
 * la personne ouvre l'application (ce qui cree la session), puis on remplit la
 * plus recente. Rejouable : les lignes deja semees sont retirees avant, et
 * elles seules — voir MARQUEURS plus bas.
 */
import { createClient } from "@supabase/supabase-js";

const url = process.env.SUPABASE_URL;
const cle = process.env.SUPABASE_SERVICE_KEY;
if (!url || !cle) {
  console.error("SUPABASE_URL ou SUPABASE_SERVICE_KEY absente. Lancer avec : npm run demo");
  process.exit(1);
}

/**
 * Ce qui distingue une ligne semee d'une ligne produite par une vraie
 * conversation, et rend le script rejouable sans effacer le travail du modele :
 * - un vetement d'origine 'saisie' ne peut venir que d'ici, le modele ecrit
 *   toujours 'conversation' ;
 * - un look sans conversation_id ne peut venir que d'ici, `proposer_tenue`
 *   rattache toujours le sien a la conversation en cours.
 */
const MARQUEURS = "vetements.origine = 'saisie', looks.conversation_id is null";

/** Les pieces portent leur categorie : la carte de look est une fiche rangee
 *  par Haut / Bas / Veste / Chaussures / Accessoire, et un semis sans categorie
 *  sortirait en liste plate — le repli prevu pour les looks anterieurs, pas ce
 *  qu'on veut montrer a un testeur. */
const GARDE_ROBE = [
  { type: "jean", couleur: "bleu brut", style: "decontracte", note: "coupe droite" },
  { type: "jean", couleur: "noir", style: "decontracte", note: null },
  { type: "t-shirt", couleur: "blanc", style: "decontracte", note: "col rond, coupe droite" },
  { type: "t-shirt", couleur: "noir", style: "decontracte", note: null },
  { type: "chemise", couleur: "bleu clair", style: "classique", note: "oxford" },
  { type: "sneakers", couleur: "blanches", style: "decontracte", note: "propres" },
  { type: "bottines", couleur: "marron", style: "classique", note: "cuir" },
  { type: "veste", couleur: "kaki", style: "decontracte", note: "legere, pour le soir" },
  { type: "pull", couleur: "gris", style: "decontracte", note: "col rond, laine fine" },
];

const LOOKS = [
  {
    titre: "Un verre, pas un entretien",
    style: "smart casual",
    ambiance: "decontracte, net",
    palette: ["#F2F0EB", "#141310", "#6B7257"],
    pieces: [
      { categorie: "haut", type: "t-shirt", couleur: "blanc", detail: "coupe droite", possede: true },
      { categorie: "bas", type: "jean", couleur: "noir", possede: true },
      { categorie: "chaussures", type: "sneakers", couleur: "blanches", detail: "propres", possede: true },
      { categorie: "veste", type: "veste", couleur: "kaki", detail: "pour la fin de soiree", possede: true },
    ],
    pourquoi:
      "Tu es habille sans en faire trop. Le noir et le blanc ne se discutent pas, " +
      "et la veste rattrape la fraicheur du soir.",
  },
  {
    titre: "Anniversaire chez des amis",
    style: "decontracte",
    ambiance: "chaleureux, simple",
    palette: ["#8C8C8C", "#2E4057", "#6B4F3A"],
    pieces: [
      { categorie: "haut", type: "pull", couleur: "gris", detail: "col rond", possede: true },
      { categorie: "bas", type: "jean", couleur: "bleu brut", detail: "coupe droite", possede: true },
      { categorie: "chaussures", type: "bottines", couleur: "marron", detail: "cuir", possede: true },
    ],
    pourquoi:
      "Une soiree chez des amis ne demande pas d'effort visible. Le pull gris et le " +
      "jean brut se portent toute la soiree, les bottines evitent le trop nonchalant.",
  },
  {
    titre: "Dejeuner avec sa mere",
    style: "classique",
    ambiance: "soigne, sobre",
    palette: ["#A8C0D8", "#141310", "#6B4F3A"],
    pieces: [
      { categorie: "haut", type: "chemise", couleur: "bleu clair", detail: "oxford, manches retroussees", possede: true },
      { categorie: "bas", type: "jean", couleur: "noir", possede: true },
      { categorie: "chaussures", type: "bottines", couleur: "marron", detail: "cuir", possede: true },
      { categorie: "accessoire", type: "ceinture", couleur: "marron", detail: "assortie aux bottines", possede: false },
    ],
    pourquoi:
      "L'oxford bleu clair fait l'effort qu'on attend d'un dejeuner, sans costume. " +
      "La ceinture marron manque a ton dressing : c'est le detail qui tient l'ensemble.",
  },
];

const db = createClient(url, cle, { auth: { persistSession: false, autoRefreshToken: false } });

const sessionId = process.argv[2];

if (!sessionId) {
  const { data, error } = await db
    .from("sessions")
    .select("id, cree_le, dernier_acces_le")
    .order("dernier_acces_le", { ascending: false })
    .limit(5);
  if (error) {
    console.error("Lecture des sessions impossible :", error.message);
    process.exit(1);
  }
  console.log("Sessions les plus recentes :\n");
  for (const s of data) {
    console.log(`  ${s.id}   dernier acces ${s.dernier_acces_le}`);
  }
  console.log(
    "\nAucune ecriture. Pour remplir la premiere de la liste :\n" +
      `  npm run demo -- ${data[0]?.id ?? "<uuid>"}`,
  );
  process.exit(0);
}

const { data: session } = await db.from("sessions").select("id").eq("id", sessionId).maybeSingle();
if (!session) {
  console.error(
    `Session ${sessionId} introuvable. Ouvrir l'application une fois pour la creer, ` +
      "puis relancer `npm run demo` sans argument pour la retrouver.",
  );
  process.exit(1);
}

// Retrait des semis precedents avant reecriture. Le filtre porte sur les
// marqueurs, jamais sur toute la session : une piece notee par Mira et un look
// issu d'une vraie conversation survivent a chaque passage.
const { data: retiresV } = await db
  .from("vetements").delete()
  .eq("session_id", sessionId).eq("origine", "saisie").select("id");
const { data: retiresL } = await db
  .from("looks").delete()
  .eq("session_id", sessionId).is("conversation_id", null).select("id");

const { error: erreurV } = await db
  .from("vetements")
  .insert(GARDE_ROBE.map((v) => ({ ...v, session_id: sessionId, origine: "saisie" })));
if (erreurV) {
  console.error("Ecriture de la garde-robe impossible :", erreurV.message);
  process.exit(1);
}

// Les looks sont inseres un par un, du plus ancien au plus recent : « Mes
// looks » trie sur cree_le, et un insert groupe leur donnerait le meme
// horodatage a la milliseconde pres, donc un ordre arbitraire.
for (const look of LOOKS.slice().reverse()) {
  const { error } = await db.from("looks").insert({ ...look, session_id: sessionId });
  if (error) {
    console.error("Ecriture d'un look impossible :", error.message);
    process.exit(1);
  }
}

console.log(
  `Session ${sessionId} remplie : ${GARDE_ROBE.length} pieces, ${LOOKS.length} looks.\n` +
    `Retires avant reecriture : ${retiresV?.length ?? 0} pieces, ${retiresL?.length ?? 0} looks ` +
    `(${MARQUEURS}).`,
);
