/**
 * Type du schema Supabase, ecrit a la main d'apres
 * supabase/migrations/0001_schema_initial.sql.
 *
 * Il n'est pas decoratif : sans lui, le client Supabase type toutes les lignes
 * en `never` et chaque requete passe le typecheck sans rien verifier. Toute
 * migration future se repercute ici dans le meme commit.
 */
type Horodate = string;

export interface Database {
  __InternalSupabase: { PostgrestVersion: "12" };
  public: {
    Tables: {
      sessions: {
        Row: { id: string; cree_le: Horodate; dernier_acces_le: Horodate };
        Insert: { id?: string; cree_le?: Horodate; dernier_acces_le?: Horodate };
        Update: { dernier_acces_le?: Horodate };
        Relationships: [];
      };
      profils: {
        Row: {
          session_id: string;
          styles: string[];
          couleurs_aimees: string[];
          couleurs_evitees: string[];
          niveau_elegance: string | null;
          jamais_porter: string[];
          maj_le: Horodate;
        };
        Insert: {
          session_id: string;
          styles?: string[];
          couleurs_aimees?: string[];
          couleurs_evitees?: string[];
          niveau_elegance?: string | null;
          jamais_porter?: string[];
          maj_le?: Horodate;
        };
        Update: Partial<Database["public"]["Tables"]["profils"]["Insert"]>;
        Relationships: [];
      };
      conversations: {
        Row: { id: string; session_id: string; titre: string | null; cree_le: Horodate };
        Insert: { id?: string; session_id: string; titre?: string | null };
        Update: { titre?: string | null };
        Relationships: [];
      };
      messages: {
        Row: {
          id: string;
          conversation_id: string;
          role: "user" | "assistant";
          contenu: string;
          cree_le: Horodate;
        };
        Insert: {
          id?: string;
          conversation_id: string;
          role: "user" | "assistant";
          contenu: string;
        };
        Update: { contenu?: string };
        Relationships: [];
      };
      vetements: {
        Row: {
          id: string;
          session_id: string;
          type: string;
          couleur: string | null;
          style: string | null;
          note: string | null;
          origine: "conversation" | "saisie" | "photo";
          cree_le: Horodate;
        };
        Insert: {
          id?: string;
          session_id: string;
          type: string;
          couleur?: string | null;
          style?: string | null;
          note?: string | null;
          origine: "conversation" | "saisie" | "photo";
        };
        Update: { note?: string | null };
        Relationships: [];
      };
      looks: {
        Row: {
          id: string;
          session_id: string;
          conversation_id: string | null;
          titre: string;
          style: string | null;
          ambiance: string | null;
          palette: string[];
          pieces: PieceDeTenue[];
          pourquoi: string | null;
          cree_le: Horodate;
        };
        Insert: {
          id?: string;
          session_id: string;
          conversation_id?: string | null;
          titre: string;
          style?: string | null;
          ambiance?: string | null;
          palette?: string[];
          pieces: PieceDeTenue[];
          pourquoi?: string | null;
        };
        Update: { titre?: string };
        Relationships: [];
      };
    };
    Views: { [_ in never]: never };
    Functions: { [_ in never]: never };
    Enums: { [_ in never]: never };
    CompositeTypes: { [_ in never]: never };
  };
}

/**
 * Les categories d'une fiche de styliste. L'ordre de ce tableau est l'ordre
 * d'affichage de la carte : on s'habille du haut vers le bas, l'accessoire
 * ferme la fiche.
 *
 * `veste` existe en plus des quatre categories evidentes parce qu'une piece de
 * dessus n'est pas un haut : « une veste legere pour la fin de soiree » rangee
 * sous Haut ferait lire deux hauts a porter ensemble.
 */
export const CATEGORIES = ["haut", "bas", "veste", "chaussures", "accessoire"] as const;

export type Categorie = (typeof CATEGORIES)[number];

export const LIBELLES_CATEGORIE: Record<Categorie, string> = {
  haut: "Haut",
  bas: "Bas",
  veste: "Veste",
  chaussures: "Chaussures",
  accessoire: "Accessoire",
};

/**
 * `possede` distingue une piece de la garde-robe d'une piece suggeree a l'achat.
 * Sans ce champ, Mira presente comme disponible ce qui ne l'est pas — le seul
 * mensonge qui coute la confiance en une phrase.
 *
 * `categorie` est optionnelle et le restera : les looks ecrits avant son
 * introduction n'en portent pas, et ils doivent continuer a s'afficher. La
 * carte range ce qui est range et laisse le reste en liste, plutot que de
 * deviner une categorie a partir du type — une deduction sur du texte libre
 * passe le premier essai et se trompe en silence ensuite.
 */
export interface PieceDeTenue {
  type: string;
  couleur?: string;
  detail?: string;
  possede: boolean;
  categorie?: Categorie;
}
