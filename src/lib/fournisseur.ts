import type { Fournisseur } from "./modele";
import { anthropique } from "./fournisseur-anthropic";

/**
 * Point de bascule unique du fournisseur de modele. Ajouter un fournisseur =
 * un fichier `fournisseur-<nom>.ts` implementant `Fournisseur`, plus une ligne
 * ici. Rien d'autre dans le produit ne connait le fournisseur.
 */
export function fournisseur(): Fournisseur {
  return anthropique;
}
