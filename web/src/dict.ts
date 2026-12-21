import { en } from './dict.en';
import { es } from './dict.es';
import { pt } from './dict.pt';
import { legal } from './legal';
import { sec } from './dict.sec';

export type Lang = 'en' | 'pt' | 'es';
export const dict: Record<Lang, Record<string, string>> = { en: { ...en, ...sec.en, ...legal.en }, pt: { ...pt, ...sec.pt, ...legal.pt }, es: { ...es, ...sec.es, ...legal.es } };
