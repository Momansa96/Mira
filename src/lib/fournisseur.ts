import type { Fournisseur } from "./modele";
import { gemini } from "./fournisseur-gemini";

/**
 * Point de bascule unique du fournisseur de modele. Ajouter un fournisseur =
 * un fichier `fournisseur-<nom>.ts` implementant `Fournisseur`, plus une ligne
 * ici. Rien d'autre dans le produit ne connait le fournisseur.
 *
 * Gemini est retenu pour son palier gratuit reel. Le critere de bascule est
 * l'epreuve des cinq formulations du J2 (PLAN_DEVELOPPEMENT.md §4) : si le
 * modele ne declenche pas `enregistrer_vetement` spontanement, l'adaptateur
 * Anthropic est deja ecrit et l'echange est cette ligne.
 */
export function fournisseur(): Fournisseur {
  return gemini;
}
