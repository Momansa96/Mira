/**
 * Interface d'appel modele, independante du fournisseur.
 *
 * Le choix du fournisseur (Anthropic, Gemini, Groq...) doit rester un fichier a
 * echanger et non une reecriture : l'historique de conversation est donc stocke
 * dans une forme neutre, et chaque adaptateur le traduit vers son propre format
 * de blocs ou de parts. Sans cette couche, la forme des appels d'outil
 * d'un fournisseur se repand dans les routes et dans la base.
 */

export interface OutilDeclare {
  nom: string;
  description: string;
  /** JSON Schema de l'entree, forme commune a tous les fournisseurs vises. */
  schema: Record<string, unknown>;
}

export interface AppelOutil {
  id: string;
  nom: string;
  entree: Record<string, unknown>;
  /**
   * Donnee opaque propre au fournisseur, a reemettre telle quelle avec le
   * resultat de l'outil. Gemini 3 y met une `thoughtSignature` sans laquelle il
   * refuse le tour suivant par un 400 ; Anthropic n'en a pas besoin. Le contenu
   * ne se lit jamais ici — c'est ce qui garde l'interface neutre.
   */
  opaque?: unknown;
}

export interface ResultatOutil {
  id: string;
  nom: string;
  sortie: unknown;
}

export type Tour =
  | { role: "user"; texte: string }
  | { role: "assistant"; texte: string; appels: AppelOutil[] }
  | { role: "outil"; resultats: ResultatOutil[] };

export interface ReponseModele {
  texte: string;
  appels: AppelOutil[];
}

export interface Fournisseur {
  /** Nom affiche dans les mesures et les journaux. */
  readonly nom: string;
  /** Un aller-retour. `surTexte` recoit les fragments au fil de l'eau. */
  repondre(
    params: {
      systeme: string;
      historique: Tour[];
      outils?: OutilDeclare[];
      maxJetons?: number;
    },
    surTexte: (fragment: string) => void,
  ): Promise<ReponseModele>;
}
