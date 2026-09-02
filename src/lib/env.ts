/**
 * Lecture des variables d'environnement. Echoue bruyamment et nomme l'action
 * humaine manquante : un repli silencieux ferait passer une configuration
 * absente pour un bug applicatif, et on chercherait au mauvais endroit.
 */
const ACTIONS: Record<string, string> = {
  GEMINI_API_KEY: "H1 - creer la cle sur aistudio.google.com (palier gratuit)",
  SUPABASE_URL: "H2 - creer le projet Supabase",
  SUPABASE_SERVICE_KEY: "H2 - creer le projet Supabase",
  SUPABASE_DB_URL: "H2 - chaine de connexion Postgres, page Database du projet",
};

export function requis(nom: keyof typeof ACTIONS): string {
  const valeur = process.env[nom];
  if (!valeur) {
    throw new Error(
      `Variable d'environnement absente : ${nom}. Action attendue : ${ACTIONS[nom]}. ` +
        `La renseigner dans .env.local en local, dans les variables Vercel en ligne.`,
    );
  }
  return valeur;
}
