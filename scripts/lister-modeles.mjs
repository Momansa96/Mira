/**
 * Liste les modeles reellement servis par la cle, avec leurs limites.
 *
 * A rejouer avant chaque session de travail : les identifiants Gemini changent,
 * et un nom perime echoue a la premiere requete. gemini-2.5-flash, ecrit en dur
 * dans l'adaptateur le 2 septembre 2026, renvoyait deja 404 le jour meme.
 *
 *   npm run modeles
 */
import { GoogleGenAI } from "@google/genai";

const cle = process.env.GEMINI_API_KEY;
if (!cle) {
  console.error("GEMINI_API_KEY absente. Lancer avec : npm run modeles");
  process.exit(1);
}

const ai = new GoogleGenAI({ apiKey: cle });
const pager = await ai.models.list({ config: { pageSize: 200 } });

const modeles = [];
for await (const m of pager) modeles.push(m);

const conversationnels = modeles
  .filter((m) => (m.supportedActions ?? []).includes("generateContent"))
  .filter((m) => !/embedding|tts|image|audio|transcribe|live|computer-use/.test(m.name));

console.log(`${conversationnels.length} modeles conversationnels sur ${modeles.length} servis\n`);
for (const m of conversationnels) {
  console.log(
    m.name.replace("models/", "").padEnd(34),
    "entree", String(m.inputTokenLimit ?? "?").padStart(9),
    "| sortie", String(m.outputTokenLimit ?? "?").padStart(6),
  );
}
