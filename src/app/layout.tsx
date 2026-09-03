import type { Metadata } from "next";
import { Fraunces } from "next/font/google";
import "./globals.css";

/* Le display ne sert qu'a trois endroits (DIRECTION_DESIGN.md §4) : la promesse
   de l'accueil, le titre d'une carte de tenue, le titre de "Mes looks".
   Charge par next/font : la police est auto-hebergee, donc aucun aller-retour
   vers un tiers et aucun saut de mise en page au premier affichage. */
const fraunces = Fraunces({
  subsets: ["latin"],
  weight: ["400"],
  display: "swap",
  variable: "--police-fraunces",
});

export const metadata: Metadata = {
  title: "Mira",
  description: "Ta styliste personnelle. Dis-lui ou tu vas, elle te trouve ta tenue.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="fr" className={fraunces.variable}>
      <body>{children}</body>
    </html>
  );
}
