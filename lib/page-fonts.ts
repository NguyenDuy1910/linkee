import {
  Archivo_Black,
  Be_Vietnam_Pro,
  Bricolage_Grotesque,
  Caveat,
  Cormorant_Garamond,
  DM_Sans,
  DM_Serif_Display,
  Dancing_Script,
  Fraunces,
  Instrument_Serif,
  Inter,
  JetBrains_Mono,
  Lora,
  Manrope,
  Montserrat,
  Nunito,
  Pacifico,
  Playfair_Display,
  Plus_Jakarta_Sans,
  Space_Grotesk,
  Space_Mono,
  Syne,
  Unbounded,
  Work_Sans,
} from "next/font/google";

/**
 * Creator page fonts (Design → Font), self-hosted by next/font. Ids, labels and stacks are lib/bio.ts
 * FONTS; each font here defines its `--font-page-<id>` variable. Only the bio renderer and the font
 * picker import this module, so the @font-face rules ship with creator pages only. Nothing is
 * preloaded: a browser fetches a font file only when text uses it, so a public page downloads just
 * its own font and the font picker all of them. `vietnamese` wherever the family has it; the rest
 * (DM Sans, DM Serif Display, Instrument Serif, Syne, Archivo Black, Caveat) render "Ái Nhi" from latin.
 */
const inter = Inter({ variable: "--font-page-inter", subsets: ["latin", "vietnamese"], display: "swap", preload: false });
const dmSans = DM_Sans({ variable: "--font-page-dm-sans", subsets: ["latin", "latin-ext"], display: "swap", preload: false });
const plusJakartaSans = Plus_Jakarta_Sans({ variable: "--font-page-plus-jakarta-sans", subsets: ["latin", "vietnamese"], display: "swap", preload: false });
const fraunces = Fraunces({ variable: "--font-page-fraunces", subsets: ["latin", "vietnamese"], display: "swap", preload: false });
const playfairDisplay = Playfair_Display({ variable: "--font-page-playfair-display", subsets: ["latin", "vietnamese"], display: "swap", preload: false });
const spaceGrotesk = Space_Grotesk({ variable: "--font-page-space-grotesk", subsets: ["latin", "vietnamese"], display: "swap", preload: false });
const syne = Syne({ variable: "--font-page-syne", subsets: ["latin", "latin-ext"], display: "swap", preload: false });
const caveat = Caveat({ variable: "--font-page-caveat", subsets: ["latin", "latin-ext"], display: "swap", preload: false });
const manrope = Manrope({ variable: "--font-page-manrope", subsets: ["latin", "vietnamese"], display: "swap", preload: false });
const beVietnamPro = Be_Vietnam_Pro({ variable: "--font-page-be-vietnam-pro", subsets: ["latin", "vietnamese"], weight: ["400", "500", "600", "700"], display: "swap", preload: false });
const montserrat = Montserrat({ variable: "--font-page-montserrat", subsets: ["latin", "vietnamese"], display: "swap", preload: false });
const workSans = Work_Sans({ variable: "--font-page-work-sans", subsets: ["latin", "vietnamese"], display: "swap", preload: false });
const bricolageGrotesque = Bricolage_Grotesque({ variable: "--font-page-bricolage-grotesque", subsets: ["latin", "vietnamese"], display: "swap", preload: false });
const nunito = Nunito({ variable: "--font-page-nunito", subsets: ["latin", "vietnamese"], display: "swap", preload: false });
const dmSerifDisplay = DM_Serif_Display({ variable: "--font-page-dm-serif-display", subsets: ["latin", "latin-ext"], weight: "400", display: "swap", preload: false });
const lora = Lora({ variable: "--font-page-lora", subsets: ["latin", "vietnamese"], display: "swap", preload: false });
const instrumentSerif = Instrument_Serif({ variable: "--font-page-instrument-serif", subsets: ["latin", "latin-ext"], weight: "400", display: "swap", preload: false });
const cormorantGaramond = Cormorant_Garamond({ variable: "--font-page-cormorant-garamond", subsets: ["latin", "vietnamese"], display: "swap", preload: false });
const archivoBlack = Archivo_Black({ variable: "--font-page-archivo-black", subsets: ["latin", "latin-ext"], weight: "400", display: "swap", preload: false });
const unbounded = Unbounded({ variable: "--font-page-unbounded", subsets: ["latin", "vietnamese"], display: "swap", preload: false });
const spaceMono = Space_Mono({ variable: "--font-page-space-mono", subsets: ["latin", "vietnamese"], weight: ["400", "700"], display: "swap", preload: false });
const jetBrainsMono = JetBrains_Mono({ variable: "--font-page-jetbrains-mono", subsets: ["latin", "vietnamese"], display: "swap", preload: false });
const dancingScript = Dancing_Script({ variable: "--font-page-dancing-script", subsets: ["latin", "vietnamese"], display: "swap", preload: false });
const pacifico = Pacifico({ variable: "--font-page-pacifico", subsets: ["latin", "vietnamese"], weight: "400", display: "swap", preload: false });

/** Classes defining every `--font-page-<id>` variable: on the bio page root and the font picker. */
export const pageFontsClass = [
  inter,
  dmSans,
  plusJakartaSans,
  fraunces,
  playfairDisplay,
  spaceGrotesk,
  syne,
  caveat,
  manrope,
  beVietnamPro,
  montserrat,
  workSans,
  bricolageGrotesque,
  nunito,
  dmSerifDisplay,
  lora,
  instrumentSerif,
  cormorantGaramond,
  archivoBlack,
  unbounded,
  spaceMono,
  jetBrainsMono,
  dancingScript,
  pacifico,
]
  .map((f) => f.variable)
  .join(" ");
