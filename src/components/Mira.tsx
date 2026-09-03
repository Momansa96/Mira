import Image from "next/image";
import neutre from "../../public/mira-neutre.jpeg";
import reflechit from "../../public/mira-reflechit.jpeg";
import sourire from "../../public/mira-sourire.jpeg";
import styles from "./Mira.module.css";

/**
 * Le portrait de Mira.
 *
 * Trois expressions, produites une fois et versionnees comme des icones :
 * aucune image de Mira n'est generee a l'execution. C'est ce qui garantit que
 * c'est la meme personne partout — un visage regenere a chaque ecran serait un
 * personnage different a chaque ecran, et le produit perdrait la seule chose
 * qui le distingue d'un chat.
 *
 * Les fichiers sont des JPEG carres sans transparence : le cercle est dessine a
 * l'interieur, les coins sont blancs. Le `border-radius: 50%` recadre
 * exactement dessus, il n'est donc pas decoratif — sans lui, quatre coins
 * blancs se detachent du fond ivoire.
 */
const EXPRESSIONS = {
  neutre: { source: neutre, alt: "Mira, styliste" },
  reflechit: { source: reflechit, alt: "Mira, en train de reflechir" },
  sourire: { source: sourire, alt: "Mira, souriante" },
} as const;

export type Expression = keyof typeof EXPRESSIONS;

export function Mira({
  expression = "neutre",
  grand = false,
  /** En signature d'un message, le portrait est redondant avec le texte qui
   *  l'accompagne : un lecteur d'ecran n'a pas a l'annoncer a chaque reponse. */
  decoratif = false,
}: {
  expression?: Expression;
  grand?: boolean;
  decoratif?: boolean;
}) {
  const { source, alt } = EXPRESSIONS[expression];
  const cote = grand ? 160 : 40;

  return (
    <Image
      className={grand ? `${styles.portrait} ${styles.grand}` : styles.portrait}
      src={source}
      alt={decoratif ? "" : alt}
      aria-hidden={decoratif || undefined}
      width={cote}
      height={cote}
      priority={grand}
    />
  );
}
