"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Mira } from "@/components/Mira";
import { Bouton, Champ } from "@/components/primitives";
import styles from "./page.module.css";

/**
 * Profil express. Une question par ecran, jamais un formulaire defilant : un
 * formulaire se reporte a plus tard, une question se repond en marchant.
 */
interface Etape {
  champ: "styles" | "couleurs_aimees" | "couleurs_evitees" | "niveau_elegance";
  question: string;
  aide: string;
  choix: string[];
  multiple: boolean;
}

const ETAPES: Etape[] = [
  {
    champ: "styles",
    question: "Ton style, plutot ?",
    aide: "Plusieurs reponses possibles.",
    choix: ["decontracte", "streetwear", "classique", "elegant", "minimaliste", "sportif", "creatif"],
    multiple: true,
  },
  {
    champ: "couleurs_aimees",
    question: "Les couleurs que tu portes le plus ?",
    aide: "Celles vers lesquelles tu vas naturellement.",
    choix: ["noir", "blanc", "beige", "gris", "bleu", "vert", "marron", "rouge"],
    multiple: true,
  },
  {
    champ: "couleurs_evitees",
    question: "Celles que tu evites ?",
    aide: "Mira ne te les proposera pas.",
    choix: ["jaune", "rose", "orange", "violet", "rouge", "vert vif", "aucune"],
    multiple: true,
  },
  {
    champ: "niveau_elegance",
    question: "Tu preferes passer inapercu ou qu'on te remarque ?",
    aide: "Ca donne le ton de ce que Mira propose.",
    choix: ["passer inapercu", "juste ce qu'il faut", "qu'on me remarque"],
    multiple: false,
  },
];

type Reponses = Partial<Record<Etape["champ"], string[] | string>>;

export default function Profil() {
  const router = useRouter();
  const [i, setI] = useState(0);
  const [reponses, setReponses] = useState<Reponses>({});
  const [libre, setLibre] = useState("");
  const [erreur, setErreur] = useState<string | null>(null);
  const [envoi, setEnvoi] = useState(false);

  const etape = ETAPES[i];
  const courant = reponses[etape.champ];
  const choisies = Array.isArray(courant) ? courant : courant ? [courant] : [];

  function basculer(valeur: string) {
    setReponses((r) => {
      if (!etape.multiple) return { ...r, [etape.champ]: valeur };
      const actuel = (r[etape.champ] as string[] | undefined) ?? [];
      return {
        ...r,
        [etape.champ]: actuel.includes(valeur)
          ? actuel.filter((v) => v !== valeur)
          : [...actuel, valeur],
      };
    });
  }

  async function terminer(reponsesFinales: Reponses) {
    // Un profil entierement passe n'ecrit rien : Mira doit rester utilisable
    // sans, en posant ses questions dans la conversation. On cree tout de meme
    // la session, sinon /chat s'affiche sans cookie et la garde-robe y reste
    // muet jusqu'au premier message.
    if (Object.keys(reponsesFinales).length === 0) {
      await fetch("/api/session", { method: "POST" }).catch(() => {});
      return router.push("/chat");
    }
    setEnvoi(true);
    try {
      const r = await fetch("/api/profil", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(reponsesFinales),
      });
      if (!r.ok) throw new Error("Enregistrement impossible.");
      router.push("/chat");
    } catch (e) {
      setErreur(e instanceof Error ? e.message : String(e));
      setEnvoi(false);
    }
  }

  function suivant() {
    const ajout = libre.trim();
    const misAJour: Reponses = ajout
      ? {
          ...reponses,
          [etape.champ]: etape.multiple ? [...choisies, ajout] : ajout,
        }
      : reponses;
    setReponses(misAJour);
    setLibre("");
    if (i < ETAPES.length - 1) setI(i + 1);
    else void terminer(misAJour);
  }

  return (
    <main className={styles.page}>
      <p className={styles.progression}>{i + 1} / {ETAPES.length}</p>

      <div className={styles.pose}>
        <Mira expression="neutre" decoratif />
        <h1 className={styles.question}>{etape.question}</h1>
      </div>
      <p className={styles.aide}>{etape.aide}</p>

      <div className={styles.choix}>
        {etape.choix.map((c) => (
          <button
            key={c}
            type="button"
            className={`${styles.pastille} ${choisies.includes(c) ? styles.pastilleChoisie : ""}`}
            aria-pressed={choisies.includes(c)}
            onClick={() => basculer(c)}
          >
            {c}
          </button>
        ))}
      </div>

      <Champ
        value={libre}
        onChange={(e) => setLibre(e.target.value)}
        onKeyDown={(e) => e.key === "Enter" && suivant()}
        placeholder="Autre chose ?"
        aria-label="Ta reponse libre"
      />

      <div className={styles.bas}>
        {erreur && <p className={styles.erreur}>{erreur}</p>}
        <div className={styles.actions}>
          <Bouton onClick={suivant} disabled={envoi}>
            {i < ETAPES.length - 1 ? "Suivant" : "Commencer a discuter"}
          </Bouton>
          <button type="button" className={styles.passer} onClick={() => terminer(reponses)}>
            Passer
          </button>
        </div>
      </div>
    </main>
  );
}
