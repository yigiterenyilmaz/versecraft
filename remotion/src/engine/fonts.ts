import { useEffect, useState } from 'react';
import { continueRender, delayRender } from 'remotion';
import { loadFont as anton } from '@remotion/google-fonts/Anton';
import { loadFont as barlowCondensed } from '@remotion/google-fonts/BarlowCondensed';
import { loadFont as instrumentSerif } from '@remotion/google-fonts/InstrumentSerif';
import { loadFont as playfair } from '@remotion/google-fonts/PlayfairDisplay';
import { loadFont as pinyon } from '@remotion/google-fonts/PinyonScript';
import { loadFont as arimo } from '@remotion/google-fonts/Arimo';
import { loadFont as dmSerif } from '@remotion/google-fonts/DMSerifDisplay';
import { loadFont as oswald } from '@remotion/google-fonts/Oswald';
import { loadFont as silkscreen } from '@remotion/google-fonts/Silkscreen';
import { loadFont as spaceMono } from '@remotion/google-fonts/SpaceMono';
import { loadFont as fredoka } from '@remotion/google-fonts/Fredoka';
import { loadFont as fraunces } from '@remotion/google-fonts/Fraunces';
import { loadFont as interTight } from '@remotion/google-fonts/InterTight';
import { loadFont as inter } from '@remotion/google-fonts/Inter';
import { loadFont as patrickHandSC } from '@remotion/google-fonts/PatrickHandSC';
import { loadFont as ebGaramond } from '@remotion/google-fonts/EBGaramond';
import { loadFont as bebas } from '@remotion/google-fonts/BebasNeue';
import { loadFont as shadowsTwo } from '@remotion/google-fonts/ShadowsIntoLightTwo';
import { loadFont as gelasio } from '@remotion/google-fonts/Gelasio';
import { loadFont as poppins } from '@remotion/google-fonts/Poppins';
import { loadFont as cinzel } from '@remotion/google-fonts/Cinzel';
import { loadFont as gloock } from '@remotion/google-fonts/Gloock';
import { loadFont as cormorant } from '@remotion/google-fonts/CormorantGaramond';
import { loadFont as oldStandard } from '@remotion/google-fonts/OldStandardTT';
import { loadFont as nunito } from '@remotion/google-fonts/Nunito';
import { loadFont as pathway } from '@remotion/google-fonts/PathwayGothicOne';
import { loadFont as openSans } from '@remotion/google-fonts/OpenSans';
import { loadFont as tinos } from '@remotion/google-fonts/Tinos';
import { loadFont as courierPrime } from '@remotion/google-fonts/CourierPrime';
import { loadFont as archivoBlack } from '@remotion/google-fonts/ArchivoBlack';
import { loadFont as caveatBrush } from '@remotion/google-fonts/CaveatBrush';
import { loadFont as caveat } from '@remotion/google-fonts/Caveat';
import { loadFont as shrikhand } from '@remotion/google-fonts/Shrikhand';
import { loadFont as monoton } from '@remotion/google-fonts/Monoton';
import { loadFont as bungeeShade } from '@remotion/google-fonts/BungeeShade';
import { loadFont as rubikMonoOne } from '@remotion/google-fonts/RubikMonoOne';
import { loadFont as bodoni } from '@remotion/google-fonts/BodoniModa';
import { loadFont as bungee } from '@remotion/google-fonts/Bungee';
import { loadFont as kalam } from '@remotion/google-fonts/Kalam';
import { loadFont as rakkas } from '@remotion/google-fonts/Rakkas';
import { loadFont as montserrat } from '@remotion/google-fonts/Montserrat';
import { loadFont as robotoCondensed } from '@remotion/google-fonts/RobotoCondensed';
import { loadFont as caslonCondensed } from '@remotion/google-fonts/LibreCaslonCondensed';
import { loadFont as imbue } from '@remotion/google-fonts/Imbue';
import { loadFont as lobster } from '@remotion/google-fonts/Lobster';
import { loadFont as plexMono } from '@remotion/google-fonts/IBMPlexMono';
import { loadFont as italianno } from '@remotion/google-fonts/Italianno';
import { loadFont as quicksand } from '@remotion/google-fonts/Quicksand';

const subsets = ['latin', 'latin-ext'];
type Loaded = { fontFamily: string; waitUntilDone: () => Promise<unknown> };
// the generated font packages type each one's styles and weights exactly; we pass plain strings
const L = (fn: unknown) => fn as (style?: string, o?: { weights?: string[]; subsets?: string[] }) => Loaded;
// every font is loaded only when a template asks for it, so a render downloads just its own fonts
const REG: Record<string, () => Loaded> = {
  anton: () => L(anton)('normal', { weights: ['400'], subsets }),
  barlowCondensed: () => L(barlowCondensed)('normal', { weights: ['300', '400', '500', '600'], subsets }),
  instrumentSerif: () => L(instrumentSerif)(undefined, { subsets }),
  playfair: () => L(playfair)('normal', { weights: ['400', '500'], subsets }),
  playfairItalic: () => L(playfair)('italic', { weights: ['400'], subsets }),
  playfairBlackItalic: () => L(playfair)('italic', { weights: ['900'], subsets }),
  pinyon: () => L(pinyon)('normal', { weights: ['400'], subsets }),
  arimo: () => L(arimo)(undefined, { weights: ['400', '700'], subsets }),
  dmSerif: () => L(dmSerif)('normal', { weights: ['400'], subsets }),
  oswald: () => L(oswald)('normal', { weights: ['600', '700'], subsets }),
  silkscreen: () => L(silkscreen)('normal', { weights: ['400', '700'], subsets }),
  spaceMono: () => L(spaceMono)('normal', { weights: ['700'], subsets }),
  fredoka: () => L(fredoka)('normal', { weights: ['600', '700'], subsets }),
  fraunces: () => L(fraunces)('normal', { weights: ['600', '700', '900'], subsets }),
  interTight: () => L(interTight)(undefined, { weights: ['700', '800'], subsets }),
  inter: () => L(inter)(undefined, { weights: ['300', '400', '500', '600', '700'], subsets }),
  patrickHandSC: () => L(patrickHandSC)('normal', { weights: ['400'], subsets }),
  ebGaramond: () => L(ebGaramond)(undefined, { weights: ['400', '500'], subsets }),
  bebas: () => L(bebas)('normal', { weights: ['400'], subsets }),
  shadowsTwo: () => L(shadowsTwo)('normal', { weights: ['400'], subsets }),
  gelasio: () => L(gelasio)('normal', { weights: ['400', '600', '700'], subsets }),
  poppins: () => L(poppins)('normal', { weights: ['300', '400'], subsets }),
  cinzel: () => L(cinzel)('normal', { weights: ['400', '500'], subsets }),
  gloock: () => L(gloock)('normal', { weights: ['400'], subsets }),
  cormorant: () => L(cormorant)('normal', { weights: ['500', '600'], subsets }),
  oldStandard: () => L(oldStandard)('normal', { weights: ['400', '700'], subsets }),
  nunito: () => L(nunito)('normal', { weights: ['600', '700'], subsets }),
  pathway: () => L(pathway)('normal', { weights: ['400'], subsets }),
  openSans: () => L(openSans)('normal', { weights: ['400', '600', '700', '800'], subsets }),
  tinos: () => L(tinos)('normal', { weights: ['400'], subsets }),
  courierPrime: () => L(courierPrime)('normal', { weights: ['400'], subsets }),
  archivoBlack: () => L(archivoBlack)('normal', { weights: ['400'], subsets }),
  caveatBrush: () => L(caveatBrush)('normal', { weights: ['400'], subsets }),
  caveat: () => L(caveat)('normal', { weights: ['500', '600'], subsets }),
  shrikhand: () => L(shrikhand)('normal', { weights: ['400'], subsets }),
  monoton: () => L(monoton)('normal', { weights: ['400'], subsets }),
  bungeeShade: () => L(bungeeShade)('normal', { weights: ['400'], subsets }),
  rubikMonoOne: () => L(rubikMonoOne)('normal', { weights: ['400'], subsets }),
  bodoni: () => L(bodoni)(undefined, { weights: ['500', '700'], subsets }),
  bungee: () => L(bungee)('normal', { weights: ['400'], subsets }),
  kalam: () => L(kalam)('normal', { weights: ['300', '400'], subsets }),
  rakkas: () => L(rakkas)('normal', { weights: ['400'], subsets }),
  montserrat: () => L(montserrat)('normal', { weights: ['400', '500', '600', '700', '800'], subsets }),
  robotoCondensed: () => L(robotoCondensed)('normal', { weights: ['300', '400', '700'], subsets }),
  caslonCondensed: () => L(caslonCondensed)('normal', { weights: ['500', '600', '700'], subsets }),
  imbue: () => L(imbue)('normal', { weights: ['400', '500', '600'], subsets }),
  arimoItalic: () => L(arimo)('italic', { weights: ['700'], subsets }),
  lobster: () => L(lobster)('normal', { weights: ['400'], subsets }),
  plexMonoItalic: () => L(plexMono)('italic', { weights: ['600', '700'], subsets }),
  italianno: () => L(italianno)('normal', { weights: ['400'], subsets }),
  quicksand: () => L(quicksand)('normal', { weights: ['400', '500'], subsets }),
  montserratItalic: () => L(montserrat)('italic', { weights: ['400'], subsets }),
};

export type FontKey = keyof typeof REG;
const cache = new Map<string, Loaded & { done: Promise<unknown> }>();

export const font = (key: FontKey) => {
  let f = cache.get(key);
  if (!f) {
    const l = REG[key]();
    f = { ...l, done: l.waitUntilDone() };
    cache.set(key, f);
  }
  return f;
};

/** load fonts and hold the render until they are ready (text is measured with them) */
export const useFonts = (keys: FontKey[]) => {
  const [handle] = useState(() => delayRender('fonts ' + keys.join(',')));
  const [ready, setReady] = useState(false);
  const fams = Object.fromEntries(keys.map((k) => [k, font(k).fontFamily])) as Record<FontKey, string>;
  useEffect(() => {
    Promise.all(keys.map((k) => font(k).done)).then(() => {
      // a frame later, so layout code that measures text sees the real glyphs
      requestAnimationFrame(() => {
        setReady(true);
        continueRender(handle);
      });
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return { ready, f: fams };
};
