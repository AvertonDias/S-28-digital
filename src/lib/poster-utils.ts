import { PlaceHolderImages, ImagePlaceholder } from '@/lib/placeholder-images';
import { OFFICIAL_PUBLICATIONS } from '@/app/lib/publications';

export interface PosterItem {
  id: string;
  name: string;
  code: string;
  type: 'carrinho' | 'display' | 'ambos';
  quantity: number;
  condition?: 'novo' | 'bom' | 'desgastado' | 'substituir';
  notes?: string;
  imageUrl?: string;
  createdAt: string;
  updatedAt?: string;
}

export interface PosterFormatInfo {
  format: 'mvp' | 'vp' | 'hp' | 'outro';
  label: 'Cartaz magnético vertical' | 'Cartaz vertical' | 'Cartaz para display' | 'Cartaz';
  shortLabel: 'Carrinho' | 'Magnético Vertical' | 'Vertical' | 'Display' | 'Padrão';
  suggestedType: 'carrinho' | 'display';
  description: string;
}

export interface PosterLanguageInfo {
  code: string;
  name: string;
  isPortuguese: boolean;
}

export interface ResolvedPublication {
  code: string;
  cleanCode: string;
  name: string;
  publicationReference?: string;
  imageUrl: string;
  publicationCoverUrl?: string;
  foundInDatabase: boolean;
  formatInfo?: PosterFormatInfo;
  languageInfo?: PosterLanguageInfo;
}

/**
 * Tabela de idiomas oficiais do JW.ORG por código / símbolo de idioma.
 * T = Português, E = Inglês, S = Espanhol, etc.
 */
export const JW_LANGUAGES_MAP: Record<string, string> = {
  't': 'Português',
  't-af': 'Português (Variante Africana)',
  'e': 'Inglês',
  's': 'Espanhol',
  'f': 'Francês',
  'i': 'Italiano',
  'x': 'Alemão',
  'j': 'Japonês',
  'c': 'Chinês Simplificado',
  'chs': 'Chinês Simplificado',
  'ch': 'Chinês Tradicional',
  'cht': 'Chinês Tradicional',
  'k': 'Coreano',
  'ko': 'Coreano',
  'r': 'Russo',
  'rea': 'Russo',
  'a': 'Árabe',
  'alb': 'Albanês',
  'g': 'Grego',
  'd': 'Holandês',
  'p': 'Polonês',
  'h': 'Húngaro',
  'ha': 'Crioulo Haitiano',
  'hat': 'Crioulo Haitiano',
  'lsb': 'Língua Brasileira de Sinais (Libras)',
  'asl': 'American Sign Language (ASL)',
  'lse': 'Língua de Sinais Espanhola (LSE)',
  'ro': 'Romeno',
  'sw': 'Suaíli',
  'tg': 'Tagalo',
  'uk': 'Ucraniano',
  'v': 'Vietnamita',
  'zu': 'Zulu',
  'y': 'Iorubá',
  'af': 'Africâner',
  'cr': 'Crioulo Cabo-verdiano',
  'bg': 'Búlgaro',
  'cs': 'Tcheco',
  'da': 'Dinamarquês',
  'fi': 'Finlandês',
  'sv': 'Sueco',
  'no': 'Norueguês',
  'tr': 'Turco',
  'th': 'Tailandês',
  'hi': 'Híndi',
  'id': 'Indonésio',
  'he': 'Hebraico',
  'gu': 'Guzerate',
  'pa': 'Panjabi',
  'ta': 'Tâmil',
  'te': 'Télugo',
  'bn': 'Bengali',
};

/**
 * Detecta o formato do cartaz pelo prefixo:
 * - mvp* -> Cartaz magnético vertical (Carrinho)
 * - vp*  -> Cartaz vertical (Carrinho)
 * - hp* / hpg* / hpwp* -> Cartaz para display (Display de mesa)
 */
export function detectPosterFormat(rawCode: string): PosterFormatInfo {
  if (!rawCode) {
    return {
      format: 'outro',
      label: 'Cartaz',
      shortLabel: 'Padrão',
      suggestedType: 'carrinho',
      description: 'Cartaz padrão'
    };
  }

  const clean = rawCode.trim().toLowerCase().replace(/^(pub|iss)-/i, '');

  // 1. mvp* -> Cartaz vertical (para carrinho)
  if (clean.startsWith('mvp') || clean.includes('-mvp')) {
    return {
      format: 'mvp',
      label: 'Cartaz vertical',
      shortLabel: 'Carrinho',
      suggestedType: 'carrinho',
      description: 'Cartaz vertical para carrinho'
    };
  }

  // 2. vp* -> Cartaz vertical (para carrinho)
  if (clean.startsWith('vp') || clean.includes('-vp')) {
    return {
      format: 'vp',
      label: 'Cartaz vertical',
      shortLabel: 'Carrinho',
      suggestedType: 'carrinho',
      description: 'Cartaz vertical para carrinho'
    };
  }

  // 3. hp* / hpg* / hpwp* / dsp* -> Cartaz para display (mesa / balcão)
  if (clean.startsWith('hp') || clean.startsWith('dsp') || clean.startsWith('disp') || clean.includes('-hp')) {
    return {
      format: 'hp',
      label: 'Cartaz para display',
      shortLabel: 'Display',
      suggestedType: 'display',
      description: 'Cartaz horizontal para display de mesa'
    };
  }

  return {
    format: 'outro',
    label: 'Cartaz',
    shortLabel: 'Padrão',
    suggestedType: 'carrinho',
    description: 'Cartaz de testemunho público'
  };
}

/**
 * Detecta o idioma do cartaz pelo sufixo do código (ex: -T, -E, -S, -F, etc.):
 * - T -> Português
 * - E -> Inglês
 * - S -> Espanhol, etc.
 */
export function detectPosterLanguage(rawCode: string): PosterLanguageInfo {
  if (!rawCode) {
    return { code: 'T', name: 'Português', isPortuguese: true };
  }

  const trimmed = rawCode.trim();

  // Verifica se há pipe com nome de idioma (ex: "mvpwp19.2-T | Português")
  if (trimmed.includes('|')) {
    const langPart = trimmed.split('|')[1].trim();
    if (langPart) {
      return {
        code: 'T',
        name: langPart,
        isPortuguese: /portugu[eê]s/i.test(langPart),
      };
    }
  }

  const clean = trimmed.split('|')[0].trim().toLowerCase();

  // Caso especial: Variante Africana (ex: -T Af ou -af)
  if (/\baf\b/i.test(clean) || clean.endsWith('-af') || clean.endsWith(' af')) {
    return { code: 'T-AF', name: 'Português (Variante Africana)', isPortuguese: true };
  }

  // Procura padrão de hífen no final (ex: -t, -e, -s, -f, -rea, -lsb, etc.)
  const matchSuffix = clean.match(/-([a-z0-9]+)$/i);
  if (matchSuffix) {
    const suffix = matchSuffix[1].toLowerCase();
    // Se o sufixo for apenas número (ex: 202609), não é idioma
    if (!/^\d+$/.test(suffix)) {
      if (JW_LANGUAGES_MAP[suffix]) {
        return {
          code: suffix.toUpperCase(),
          name: JW_LANGUAGES_MAP[suffix],
          isPortuguese: suffix === 't' || suffix === 't-af',
        };
      }
      return {
        code: suffix.toUpperCase(),
        name: `Idioma (${suffix.toUpperCase()})`,
        isPortuguese: suffix === 't',
      };
    }
  }

  // Se termina com T ou outra letra logo após os números (ex: mvpg18.2t, mvpg18.2e)
  const matchInlineLetter = clean.match(/\d([a-z]{1,3})$/i);
  if (matchInlineLetter) {
    const letter = matchInlineLetter[1].toLowerCase();
    if (JW_LANGUAGES_MAP[letter]) {
      return {
        code: letter.toUpperCase(),
        name: JW_LANGUAGES_MAP[letter],
        isPortuguese: letter === 't',
      };
    }
  }

  // Padrão do JW Brasil/Portugal quando não especificado é Português (T)
  return { code: 'T', name: 'Português', isPortuguese: true };
}

/**
 * Limpa o código do cartaz removendo prefixos de formato (mvp-, vp-, hp-, etc.)
 * e qualquer sufixo de idioma como -T, -E, -S, -F, -X, etc.
 * Exemplo: 'mvpwp20.1-T' -> 'wp20.1', 'mvpwp20.1-E' -> 'wp20.1', 'vp18.2-S' -> '18.2' ou 'wp18.2'
 */
export function cleanPosterCode(rawCode: string): string {
  if (!rawCode) return '';
  // Trata cópias diretas do portal com pipe (ex: "mvpwp19.2-T | Português (Brasil)")
  let str = rawCode.split('|')[0].trim().toLowerCase();
  
  // Trata prefixos docs.jw.org como pub- ou iss- (ex: pub-hpt-fam -> hpt-fam, iss-hpwp-202609 -> hpwp-202609)
  str = str.replace(/^(pub|iss)-/i, '');

  // Detecta gravuras especiais, como variante africana
  const isAf = /\baf\b/i.test(str);

  // Remove prefixos de tipo/formato (mvp, vp, hp, dsp, etc.)
  str = str.replace(/^(mvp|vp|hp|hpg|hpwp|cp|mp|dsp|disp|display|cart|carrinho)[-_\s]*/i, '');

  // Remove sufixos de idioma (ex: -t, -e, -s, -f, -x, -i, -j, -k, -chs, -cht, -rea, etc. ou -t af)
  str = str
    .replace(/[-_\s]+(af|t\s+af)$/i, '')
    .replace(/[-_\s]+[a-z]{1,4}$/i, '')
    .replace(/\s+af$/i, '');

  if (isAf && !str.endsWith('-af')) {
    str += '-af';
  }
  return str;
}

/**
 * Imagens oficiais de alta resolução do jw-cdn para cartazes temáticos especiais,
 * folhetos e convites disponíveis no my.jw.org (Equipamento de Testemunho Público).
 */
export const POSTER_SPECIAL_IMAGES: Record<string, string> = {
  // Folhetos Oficiais jw.org com imagem de cartaz no Cloudinary
  't-ftr': 'https://res.cloudinary.com/ju0kcp8a/image/upload/v1789170831/mvpT-ftr-T.jpg',
  't-ftr-t': 'https://res.cloudinary.com/ju0kcp8a/image/upload/v1789170831/mvpT-ftr-T.jpg',
  'ftr': 'https://res.cloudinary.com/ju0kcp8a/image/upload/v1789170831/mvpT-ftr-T.jpg',
  'ftr-t': 'https://res.cloudinary.com/ju0kcp8a/image/upload/v1789170831/mvpT-ftr-T.jpg',
  'hpt-ftr': 'https://res.cloudinary.com/ju0kcp8a/image/upload/v1789170831/mvpT-ftr-T.jpg',
  'hpt-ftr-t': 'https://res.cloudinary.com/ju0kcp8a/image/upload/v1789170831/mvpT-ftr-T.jpg',
  'vpt-ftr': 'https://res.cloudinary.com/ju0kcp8a/image/upload/v1789170831/mvpT-ftr-T.jpg',
  'vpt-ftr-t': 'https://res.cloudinary.com/ju0kcp8a/image/upload/v1789170831/mvpT-ftr-T.jpg',
  'mvpt-ftr': 'https://res.cloudinary.com/ju0kcp8a/image/upload/v1789170831/mvpT-ftr-T.jpg',
  'mvpt-ftr-t': 'https://res.cloudinary.com/ju0kcp8a/image/upload/v1789170831/mvpT-ftr-T.jpg',
  'mvpt-ftr-t.jpg': 'https://res.cloudinary.com/ju0kcp8a/image/upload/v1789170831/mvpT-ftr-T.jpg',

  // Imagens do Cloudinary ju0kcp8a (Poster Display - hp* e Poster Magnético - mvp*)
  'hpwp21.3-t': 'https://res.cloudinary.com/ju0kcp8a/image/upload/hpwp21.3-T.jpg',
  'hpwp18.2-t': 'https://res.cloudinary.com/ju0kcp8a/image/upload/hpwp18.2-T.jpg',
  'hpwp20.2-t': 'https://res.cloudinary.com/ju0kcp8a/image/upload/hpwp20.2-T.jpg',
  'hpwp20.3-t': 'https://res.cloudinary.com/ju0kcp8a/image/upload/hpwp20.3-T.jpg',
  'hpg21.3-t': 'https://res.cloudinary.com/ju0kcp8a/image/upload/hpg21.3-T.jpg',
  'hpwp21.2-t': 'https://res.cloudinary.com/ju0kcp8a/image/upload/hpwp21.2-T.jpg',
  'hpwp19.2-t': 'https://res.cloudinary.com/ju0kcp8a/image/upload/hpwp19.2-T.jpg',
  'hpwp20.1-t': 'https://res.cloudinary.com/ju0kcp8a/image/upload/hpwp20.1-T.jpg',
  'hpwp18.3-t': 'https://res.cloudinary.com/ju0kcp8a/image/upload/hpwp18.3-T.jpg',
  'hppbs2-t': 'https://res.cloudinary.com/ju0kcp8a/image/upload/hppbs2-T.jpg',
  'hpwp19.1-t': 'https://res.cloudinary.com/ju0kcp8a/image/upload/hpwp19.1-T.jpg',
  'hpwp18.1-t': 'https://res.cloudinary.com/ju0kcp8a/image/upload/hpwp18.1-T.jpg',
  'hppbs3-t': 'https://res.cloudinary.com/ju0kcp8a/image/upload/hppbs3-T.jpg',
  'hpt-sfr-t': 'https://res.cloudinary.com/ju0kcp8a/image/upload/hpT-sfr-T.jpg',
  'hpt-kng-t': 'https://res.cloudinary.com/ju0kcp8a/image/upload/hpT-kng-T.jpg',
  'hpg23.1-t': 'https://res.cloudinary.com/ju0kcp8a/image/upload/hpg23.1-T.jpg',
  'hpg24.1-t': 'https://res.cloudinary.com/ju0kcp8a/image/upload/hpg24.1-T.jpg',
  'hpg25.1-t': 'https://res.cloudinary.com/ju0kcp8a/image/upload/hpg25.1-T.jpg',
  'hpg26.1-t': 'https://res.cloudinary.com/ju0kcp8a/image/upload/v1791811525/hpg_T_202611.jpg',
  'hpg26.1': 'https://res.cloudinary.com/ju0kcp8a/image/upload/v1791811525/hpg_T_202611.jpg',
  'iss-hpg-202611': 'https://res.cloudinary.com/ju0kcp8a/image/upload/v1791811525/hpg_T_202611.jpg',
  'hpg_t_202611': 'https://res.cloudinary.com/ju0kcp8a/image/upload/v1791811525/hpg_T_202611.jpg',
  'hpg26.1-t.pdf': 'https://res.cloudinary.com/ju0kcp8a/image/upload/v1791811525/hpg_T_202611.pdf',
  'hpg26.1.pdf': 'https://res.cloudinary.com/ju0kcp8a/image/upload/v1791811525/hpg_T_202611.pdf',
  'https://res.cloudinary.com/ju0kcp8a/image/upload/v1791811525/hpg_T_202611.pdf': 'https://res.cloudinary.com/ju0kcp8a/image/upload/v1791811525/hpg_T_202611.pdf',
  'hpg22.1-t': 'https://res.cloudinary.com/ju0kcp8a/image/upload/hpg22.1-T.jpg',
  'hpg21.2-t': 'https://res.cloudinary.com/ju0kcp8a/image/upload/hpg21.2-T.jpg',
  'hpg18.3-t': 'https://res.cloudinary.com/ju0kcp8a/image/upload/hpg18.3-T.jpg',
  'hpg20.3-t': 'https://res.cloudinary.com/ju0kcp8a/image/upload/hpg20.3-T.jpg',
  'hpg20.1-t': 'https://res.cloudinary.com/ju0kcp8a/image/upload/hpg20.1-T.jpg',
  'hpg18.2-t': 'https://res.cloudinary.com/ju0kcp8a/image/upload/hpg18.2-T.jpg',
  'hpg19.1-t': 'https://res.cloudinary.com/ju0kcp8a/image/upload/hpg19.1-T.jpg',
  'hpg18.1-t': 'https://res.cloudinary.com/ju0kcp8a/image/upload/hpg18.1-T.jpg',
  'hpg19.2-t': 'https://res.cloudinary.com/ju0kcp8a/image/upload/hpg19.2-T.jpg',
  'hpwp22.1-t': 'https://res.cloudinary.com/ju0kcp8a/image/upload/hpwp22.1-T.jpg',
  'hpg19.3-t': 'https://res.cloudinary.com/ju0kcp8a/image/upload/hpg19.3-T.jpg',
  'hpwp25.1-t': 'https://res.cloudinary.com/ju0kcp8a/image/upload/hpwp25.1-T.jpg',
  'hpt-fam-t': 'https://res.cloudinary.com/ju0kcp8a/image/upload/hpT-fam-T.jpg',
  'hpwp24.1-t': 'https://res.cloudinary.com/ju0kcp8a/image/upload/hpwp24.1-T.jpg',
  'hpfbc1-t': 'https://res.cloudinary.com/ju0kcp8a/image/upload/hpfbc1-T.jpg',
  'hpwp21.1-t': 'https://res.cloudinary.com/ju0kcp8a/image/upload/hpwp21.1-T.jpg',
  'hpwp19.3-t': 'https://res.cloudinary.com/ju0kcp8a/image/upload/hpwp19.3-T.jpg',
  'hpwp26.1-t': 'https://res.cloudinary.com/ju0kcp8a/image/upload/hpwp26.1-T.jpg',
  'hpwp23.1-t': 'https://res.cloudinary.com/ju0kcp8a/image/upload/hpwp23.1-T.jpg',
  'hpfbc2-t': 'https://res.cloudinary.com/ju0kcp8a/image/upload/hpfbc2-T.jpg',

  // Poster magnético (mvp*)
  'mvpg18.2-t': 'https://res.cloudinary.com/ju0kcp8a/image/upload/mvpg18.2-T.jpg',
  'mvpg21.3-t': 'https://res.cloudinary.com/ju0kcp8a/image/upload/mvpg21.3-T.jpg',
  'mvpwp18.2-t': 'https://res.cloudinary.com/ju0kcp8a/image/upload/mvpwp18.2-T.jpg',
  'mvpwp21.2-t': 'https://res.cloudinary.com/ju0kcp8a/image/upload/mvpwp21.2-T.jpg',
  'mvpg20.3-t': 'https://res.cloudinary.com/ju0kcp8a/image/upload/mvpg20.3-T.jpg',
  'mvpg23.1-t': 'https://res.cloudinary.com/ju0kcp8a/image/upload/mvpg23.1-T.jpg',
  'mvpg18.3-t': 'https://res.cloudinary.com/ju0kcp8a/image/upload/mvpg18.3-T.jpg',
  'mvpwp22.1-t': 'https://res.cloudinary.com/ju0kcp8a/image/upload/mvpwp22.1-T.jpg',
  'mvpg19.1-t': 'https://res.cloudinary.com/ju0kcp8a/image/upload/mvpg19.1-T.jpg',
  'mvpg19.2-t': 'https://res.cloudinary.com/ju0kcp8a/image/upload/mvpg19.2-T.jpg',
  'mvpg20.1-t': 'https://res.cloudinary.com/ju0kcp8a/image/upload/v1789170832/mvpg20.1-T.jpg',
  'mvpg20.1': 'https://res.cloudinary.com/ju0kcp8a/image/upload/v1789170832/mvpg20.1-T.jpg',
  'mvpg20.2-t': 'https://res.cloudinary.com/ju0kcp8a/image/upload/v1789177239/vpg20.2-T.jpg',
  'mvpg20.2': 'https://res.cloudinary.com/ju0kcp8a/image/upload/v1789177239/vpg20.2-T.jpg',
  'vpg20.2-t': 'https://res.cloudinary.com/ju0kcp8a/image/upload/v1789177239/vpg20.2-T.jpg',
  'vpg20.2': 'https://res.cloudinary.com/ju0kcp8a/image/upload/v1789177239/vpg20.2-T.jpg',
  'mvpg19.3-t': 'https://res.cloudinary.com/ju0kcp8a/image/upload/mvpg19.3-T.jpg',
  'mvpg22.1-t': 'https://res.cloudinary.com/ju0kcp8a/image/upload/mvpg22.1-T.jpg',
  'mvpg24.1-t': 'https://res.cloudinary.com/ju0kcp8a/image/upload/mvpg24.1-T.jpg',
  'mvpg21.2-t': 'https://res.cloudinary.com/ju0kcp8a/image/upload/mvpg21.2-T.jpg',
  'mvpwp18.3-t': 'https://res.cloudinary.com/ju0kcp8a/image/upload/mvpwp18.3-T.jpg',
  'mvppbs2-t': 'https://res.cloudinary.com/ju0kcp8a/image/upload/mvppbs2-T.jpg',
  'mvpwp21.3-t': 'https://res.cloudinary.com/ju0kcp8a/image/upload/mvpwp21.3-T.jpg',
  'mvppbs3-t': 'https://res.cloudinary.com/ju0kcp8a/image/upload/mvppbs3-T.jpg',
  'mvpwp25.1-t': 'https://res.cloudinary.com/ju0kcp8a/image/upload/mvpwp25.1-T.jpg',
  'mvpt-kng-t': 'https://res.cloudinary.com/ju0kcp8a/image/upload/mvpT-kng-T.jpg',
  'mvpg25.1-t': 'https://res.cloudinary.com/ju0kcp8a/image/upload/mvpg25.1-T.jpg',
  'mvpg26.1-t': 'https://res.cloudinary.com/ju0kcp8a/image/upload/mvpg26.1-T.jpg',
  'mvpg26.1': 'https://res.cloudinary.com/ju0kcp8a/image/upload/mvpg26.1-T.jpg',
  'mvpwp18.1-t': 'https://res.cloudinary.com/ju0kcp8a/image/upload/mvpwp18.1-T.jpg',
  'mvpwp20.3-t': 'https://res.cloudinary.com/ju0kcp8a/image/upload/mvpwp20.3-T.jpg',
  'mvpt-sfr-t': 'https://res.cloudinary.com/ju0kcp8a/image/upload/mvpT-sfr-T.jpg',
  'mvpwp19.1-t': 'https://res.cloudinary.com/ju0kcp8a/image/upload/mvpwp19.1-T.jpg',
  'mvpwp19.2-t': 'https://res.cloudinary.com/ju0kcp8a/image/upload/mvpwp19.2-T.jpg',
  'mvpg18.1-t': 'https://res.cloudinary.com/ju0kcp8a/image/upload/mvpg18.1-T.jpg',
  'mvpwp20.1-t': 'https://res.cloudinary.com/ju0kcp8a/image/upload/mvpwp20.1-T.jpg',
  'mvpwp20.2-t': 'https://res.cloudinary.com/ju0kcp8a/image/upload/mvpwp20.2-T.jpg',
  'mvpwp21.1-t': 'https://res.cloudinary.com/ju0kcp8a/image/upload/mvpwp21.1-T.jpg',
  'mvpt-fam-t': 'https://res.cloudinary.com/ju0kcp8a/image/upload/mvpT-fam-T.jpg',
  'mvpwp26.1-t': 'https://res.cloudinary.com/ju0kcp8a/image/upload/mvpwp26.1-T.jpg',
  'mvpwp24.1-t': 'https://res.cloudinary.com/ju0kcp8a/image/upload/mvpwp24.1-T.jpg',
  'mvpfbc2-t': 'https://res.cloudinary.com/ju0kcp8a/image/upload/mvpfbc2-T.jpg',
  'mvpwp23.1-t': 'https://res.cloudinary.com/ju0kcp8a/image/upload/mvpwp23.1-T.jpg',
  'mvpwp19.3-t': 'https://res.cloudinary.com/ju0kcp8a/image/upload/mvpwp19.3-T.jpg',
  'mvpfbc1-t': 'https://res.cloudinary.com/ju0kcp8a/image/upload/mvpfbc1-T.jpg',

  // Cartazes de Testemunho Público / Curso Bíblico
  'hpfbc1': 'https://res.cloudinary.com/ju0kcp8a/image/upload/hpfbc1-T.jpg',
  'hpfbc2': 'https://res.cloudinary.com/ju0kcp8a/image/upload/hpfbc2-T.jpg',
  'vpfbc1': 'https://res.cloudinary.com/ju0kcp8a/image/upload/mvpfbc1-T.jpg',
  'vpfbc2': 'https://res.cloudinary.com/ju0kcp8a/image/upload/mvpfbc2-T.jpg',
  'hppbs2': 'https://res.cloudinary.com/ju0kcp8a/image/upload/hppbs2-T.jpg',
  'hppbs3': 'https://res.cloudinary.com/ju0kcp8a/image/upload/hppbs3-T.jpg',
  'vppbs2': 'https://res.cloudinary.com/ju0kcp8a/image/upload/mvppbs2-T.jpg',
  'vppbs3': 'https://res.cloudinary.com/ju0kcp8a/image/upload/mvppbs3-T.jpg',
};

/**
 * Mapeamento de títulos/temas conhecidos dos cartazes de Testemunho Público (my.jw.org),
 * revistas (A Sentinela e Despertai!), brochuras, livros e folhetos.
 */
export const KNOWN_POSTER_TITLES: Record<string, string> = {
  // Folhetos Oficiais (jw.org / my.jw.org)
  't-dth': 'Será Que as Pessoas Que Amamos Voltarão a Viver?',
  'dth': 'Será Que as Pessoas Que Amamos Voltarão a Viver?',
  't-dth-af': 'Será Que as Pessoas Que Amamos Voltarão a Viver? (Africana - gravuras)',
  'dth-af': 'Será Que as Pessoas Que Amamos Voltarão a Viver? (Africana - gravuras)',

  't-fam': 'Como Ter uma Família Feliz?',
  'fam': 'Como Ter uma Família Feliz?',

  't-ftr': 'É Possível Viver Feliz para Sempre?',
  'ftr': 'Como você vê o futuro?',
  'ftr-t': 'Como você vê o futuro?',

  't-god': 'Quem É o Verdadeiro Deus?',
  'god': 'Quem É o Verdadeiro Deus?',

  't-jss': 'Os Conselhos de Jesus Funcionam Hoje?',
  'jss': 'Os Conselhos de Jesus Funcionam Hoje?',

  't-kng': 'Como o Reino de Deus Vai Resolver Nossos Problemas?',
  'kng': 'Como o Reino de Deus Vai Resolver Nossos Problemas?',
  't-kng-af': 'Como o Reino de Deus Vai Resolver Nossos Problemas? (Africana - gravuras)',
  'kng-af': 'Como o Reino de Deus Vai Resolver Nossos Problemas? (Africana - gravuras)',

  't-pry': 'Alguém Ouve Nossas Orações?',
  'pry': 'Alguém Ouve Nossas Orações?',
  't-pry-af': 'Alguém Ouve Nossas Orações? (Africana - gravuras)',
  'pry-af': 'Alguém Ouve Nossas Orações? (Africana - gravuras)',

  't-rlg': 'Deus Aprova Todas as Religiões?',
  'rlg': 'Deus Aprova Todas as Religiões?',

  't-sfr': 'A Dor e a Tristeza Vão Acabar Algum Dia?',
  'sfr': 'A Dor e a Tristeza Vão Acabar Algum Dia?',
  'sff': 'A Dor e a Tristeza Vão Acabar Algum Dia?',
  't-sfr-af': 'A Dor e a Tristeza Vão Acabar Algum Dia? (Africana - gravuras)',
  'sfr-af': 'A Dor e a Tristeza Vão Acabar Algum Dia? (Africana - gravuras)',

  't-bbl': 'Como você vê a Bíblia?',
  'bbl': 'Como você vê a Bíblia?',
  't-wld': 'Quem realmente governa o mundo?',
  'wld': 'Quem realmente governa o mundo?',
  't-ded': 'Será que os mortos podem voltar a viver?',
  'ded': 'Será que os mortos podem voltar a viver?',
  't-ans': 'Onde encontrar respostas para as grandes perguntas da vida?',
  'ans': 'Onde encontrar respostas para as grandes perguntas da vida?',
  't-jw': 'Onde encontrar respostas para perguntas importantes da vida?',
  'jw': 'Onde encontrar respostas para perguntas importantes da vida?',

  // Folhetos com códigos numéricos T-30 até T-38
  't-30': 'Como você vê a Bíblia?',
  't-31': 'Como você vê o futuro?',
  't-32': 'Como Ter uma Família Feliz?',
  't-33': 'Quem realmente governa o mundo?',
  't-34': 'A Dor e a Tristeza Vão Acabar Algum Dia?',
  't-35': 'Será que os mortos podem voltar a viver?',
  't-36': 'Como o Reino de Deus Vai Resolver Nossos Problemas?',
  't-37': 'Onde encontrar respostas para as grandes perguntas da vida?',
  't-38': 'Onde encontrar respostas para perguntas importantes da vida?',

  // Cartazes especiais de Carrinho / Display
  'wlc': 'Como a vida começou?',
  'ffy': 'Como ter uma família feliz',
  'fbc1': 'Curso bíblico gratuito — Divulgando cursos bíblicos presenciais',
  'fbc2': 'Curso bíblico gratuito — Divulgando cursos bíblicos virtuais',
  'fbc1-af': 'Curso bíblico gratuito (Africana - Presenciais)',
  'fbc2-af': 'Curso bíblico gratuito (Africana - Virtuais)',
  'trs': 'O que é ser feliz de verdade?',
  'pce': 'Vamos ter paz um dia?',
  'nvt': 'Você está convidado',

  // A Sentinela (wp)
  'wp17.1': 'O que você acha do futuro?',
  'wp17.2': 'Qual é o maior presente de Deus?',
  'wp17.3': 'O que vai acontecer com este mundo?',
  'wp17.4': 'Será que Deus queria que a gente sofresse?',
  'wp17.5': 'Será que os anjos existem?',
  'wp17.6': 'Como encontrar consolo?',
  'wp18.1': 'Será que a Bíblia ainda é útil?',
  'wp18.2': 'É possível saber o futuro?',
  'wp18.3': 'Será que Deus se importa com você?',
  'wp19.1': 'O que você sabe sobre Deus?',
  'wp19.2': 'Você perdeu a alegria de viver?',
  'wp19.3': 'Será que a vida é só isso?',
  'wp20.1': 'Em busca da verdade',
  'wp20.2': 'O que é o Reino de Deus?',
  'wp20.3': 'Bênçãos eternas de um Deus amoroso',
  'wp21.1': 'Será que Deus ouve nossas orações?',
  'wp21.2': 'Um mundo melhor está próximo',
  'wp21.3': 'Como ter um futuro seguro?',
  'wp22.1': 'Como parar o ciclo do ódio',
  'wp23.1': 'Saúde mental — Como a Bíblia pode ajudar',
  'wp24.1': 'Como saber o que é certo e errado?',
  'wp25.1': 'O fim das guerras — Como?',
  'wp26.1': 'Paz mundial — Apenas um sonho?',
  'wp27.1': 'A Sentinela (Edição Especial 2027)',

  // Despertai! (g)
  'g17.1': 'Você se sente sobrecarregado?',
  'g17.2': 'Ciência e fé — Elas se combinam?',
  'g17.3': 'O que é o verdadeiro sucesso?',
  'g17.4': 'Como lidar com a dor da perda?',
  'g17.5': 'A religião promove a paz ou a violência?',
  'g17.6': 'Como ser um bom pai ou boa mãe?',
  'g18.1': 'O caminho para a felicidade',
  'g18.2': '12 segredos para uma família ser feliz',
  'g18.3': 'Como lidar com a dor da morte',
  'g19.1': 'Vamos nos sentir seguros algum dia?',
  'g19.2': 'Seis lições para ensinar ao seu filho',
  'g19.3': 'A Bíblia pode fazer sua vida ficar melhor?',
  'g20.1': 'Como aliviar o estresse',
  'g20.2': 'Sofrimento — 5 coisas que você precisa saber',
  'g20.3': 'O preconceito vai acabar?',
  'g21.1': 'A sabedoria que leva à felicidade',
  'g21.2': 'Tecnologia: Quem manda em quem?',
  'g21.3': 'Faz sentido acreditar num Criador?',
  'g22.1': 'Um mundo em crise — O que você pode fazer?',
  'g23.1': 'Será que a Terra vai sobreviver? — Motivos para ter esperança',
  'g24.1': 'O que aconteceu com o respeito?',
  'g25.1': '5 dicas para lidar com a alta nos preços',
  'g26.1': 'O que fazer se me sinto sozinho?',
  'g27.1': 'Despertai! (Edição Especial 2027)',

  // Livros, Brochuras e Cursos da Bíblia
  'lff': 'Seja Feliz para Sempre! — Um Curso da Bíblia para Você',
  'lffi': 'Seja Feliz para Sempre! (Brochura de Introdução)',
  'bhs': 'O Que a Bíblia Pode Nos Ensinar?',
  'th': 'Melhore Sua Leitura e Seu Ensino',
  'fg': 'Boas Notícias de Deus para Você!',
  'hf': 'Sua Família Pode Ser Feliz',
  'ypq': 'Respostas para 10 Perguntas dos Jovens',
  'jl': 'Quem Está Fazendo a Vontade de Jeová Hoje?',
  'mwb': 'Apostila Vida e Ministério',
  'nwt': 'Bíblia Sagrada — Tradução do Novo Mundo',
  'bm': 'A Bíblia — Qual É a Sua Mensagem?',
  'rr': 'A Adoração Pura de Jeová É Restaurada!',
  'cl': 'Achegue-se a Jeová',
  'ia': 'Imite a Sua Fé',
  'jy': 'Jesus — O Caminho, a Verdade e a Vida',
  'be': 'Beneficie-se da Escola do Ministério Teocrático',
};

/**
 * Busca o título oficial ou tema do cartaz a partir de variações do código.
 */
export function getKnownPosterTitle(code: string): string | null {
  if (!code) return null;
  const clean = cleanPosterCode(code).toLowerCase();

  // 1. Busca direta
  if (KNOWN_POSTER_TITLES[clean]) {
    return KNOWN_POSTER_TITLES[clean];
  }

  // 2. Com ou sem ponto (ex: wp191 <-> wp19.1)
  const dotted = clean.includes('.')
    ? clean.replace('.', '')
    : clean.replace(/([a-z]+)(\d{2})(\d)/i, '$1$2.$3');

  if (KNOWN_POSTER_TITLES[dotted]) {
    return KNOWN_POSTER_TITLES[dotted];
  }

  // 3. Folhetos com ou sem hífen (ex: t30 <-> t-30)
  if (/^t-?\d{2}$/i.test(clean)) {
    const num = clean.replace(/[^0-9]/g, '');
    const key = `t-${num}`;
    if (KNOWN_POSTER_TITLES[key]) {
      return KNOWN_POSTER_TITLES[key];
    }
  }

  return null;
}

/**
 * Mapeamento dos meses usuais para as edições de A Sentinela e Despertai!
 */
function getWatchtowerIssueMonth(issue: string): string {
  if (issue === '1') return '01';
  if (issue === '2') return '05';
  if (issue === '3') return '09';
  return '01';
}

function getAwakeIssueMonth(issue: string): string {
  if (issue === '1') return '03';
  if (issue === '2') return '07';
  if (issue === '3') return '11';
  return '03';
}

export const CLOUDINARY_CLOUD_NAME = 'ju0kcp8a';

/**
 * Mapeamento exato dos arquivos JPG disponíveis na sua conta Cloudinary ju0kcp8a.
 */
export const CLOUDINARY_ASSETS_MAP: Record<string, string> = {
  // Poster Display (hp*)
  'hpwp21.3': 'hpwp21.3-T',
  'hpwp21.3-t': 'hpwp21.3-T',
  'hpwp18.2': 'hpwp18.2-T',
  'hpwp18.2-t': 'hpwp18.2-T',
  'hpwp20.2': 'hpwp20.2-T',
  'hpwp20.2-t': 'hpwp20.2-T',
  'hpwp20.3': 'hpwp20.3-T',
  'hpwp20.3-t': 'hpwp20.3-T',
  'hpg21.3': 'hpg21.3-T',
  'hpg21.3-t': 'hpg21.3-T',
  'hpwp21.2': 'hpwp21.2-T',
  'hpwp21.2-t': 'hpwp21.2-T',
  'hpwp19.2': 'hpwp19.2-T',
  'hpwp19.2-t': 'hpwp19.2-T',
  'hpwp20.1': 'hpwp20.1-T',
  'hpwp20.1-t': 'hpwp20.1-T',
  'hpwp18.3': 'hpwp18.3-T',
  'hpwp18.3-t': 'hpwp18.3-T',
  'hppbs2': 'hppbs2-T',
  'hppbs2-t': 'hppbs2-T',
  'hpwp19.1': 'hpwp19.1-T',
  'hpwp19.1-t': 'hpwp19.1-T',
  'hpwp18.1': 'hpwp18.1-T',
  'hpwp18.1-t': 'hpwp18.1-T',
  'hppbs3': 'hppbs3-T',
  'hppbs3-t': 'hppbs3-T',
  'hpt-sfr': 'hpT-sfr-T',
  'hpt-sfr-t': 'hpT-sfr-T',
  'hpt-kng': 'hpT-kng-T',
  'hpt-kng-t': 'hpT-kng-T',
  'hpt-ftr': 'hpT-ftr-T',
  'hpt-ftr-t': 'hpT-ftr-T',
  'hpg23.1': 'hpg23.1-T',
  'hpg23.1-t': 'hpg23.1-T',
  'hpg24.1': 'hpg24.1-T',
  'hpg24.1-t': 'hpg24.1-T',
  'hpg25.1': 'hpg25.1-T',
  'hpg25.1-t': 'hpg25.1-T',
  'hpg26.1': 'https://res.cloudinary.com/ju0kcp8a/image/upload/v1791811525/hpg_T_202611.jpg',
  'hpg26.1-t': 'https://res.cloudinary.com/ju0kcp8a/image/upload/v1791811525/hpg_T_202611.jpg',
  'iss-hpg-202611': 'https://res.cloudinary.com/ju0kcp8a/image/upload/v1791811525/hpg_T_202611.jpg',
  'hpg22.1': 'hpg22.1-T',
  'hpg22.1-t': 'hpg22.1-T',
  'hpg21.2': 'hpg21.2-T',
  'hpg21.2-t': 'hpg21.2-T',
  'hpg18.3': 'hpg18.3-T',
  'hpg18.3-t': 'hpg18.3-T',
  'hpg20.3': 'hpg20.3-T',
  'hpg20.3-t': 'hpg20.3-T',
  'hpg20.1': 'hpg20.1-T',
  'hpg20.1-t': 'hpg20.1-T',
  'hpg18.2': 'hpg18.2-T',
  'hpg18.2-t': 'hpg18.2-T',
  'hpg19.1': 'hpg19.1-T',
  'hpg19.1-t': 'hpg19.1-T',
  'hpg18.1': 'hpg18.1-T',
  'hpg18.1-t': 'hpg18.1-T',
  'hpg19.2': 'hpg19.2-T',
  'hpg19.2-t': 'hpg19.2-T',
  'hpwp22.1': 'hpwp22.1-T',
  'hpwp22.1-t': 'hpwp22.1-T',
  'hpg19.3': 'hpg19.3-T',
  'hpg19.3-t': 'hpg19.3-T',
  'hpwp25.1': 'hpwp25.1-T',
  'hpwp25.1-t': 'hpwp25.1-T',
  'hpt-fam': 'hpT-fam-T',
  'hpt-fam-t': 'hpT-fam-T',
  'hpwp24.1': 'hpwp24.1-T',
  'hpwp24.1-t': 'hpwp24.1-T',
  'hpfbc1': 'hpfbc1-T',
  'hpfbc1-t': 'hpfbc1-T',
  'hpwp21.1': 'hpwp21.1-T',
  'hpwp21.1-t': 'hpwp21.1-T',
  'hpwp19.3': 'hpwp19.3-T',
  'hpwp19.3-t': 'hpwp19.3-T',
  'hpwp26.1': 'hpwp26.1-T',
  'hpwp26.1-t': 'hpwp26.1-T',
  'hpwp23.1': 'hpwp23.1-T',
  'hpwp23.1-t': 'hpwp23.1-T',
  'hpfbc2': 'hpfbc2-T',
  'hpfbc2-t': 'hpfbc2-T',

  // Poster magnético (mvp*)
  'mvpg18.2': 'mvpg18.2-T',
  'mvpg18.2-t': 'mvpg18.2-T',
  'mvpg21.3': 'mvpg21.3-T',
  'mvpg21.3-t': 'mvpg21.3-T',
  'mvpwp18.2': 'mvpwp18.2-T',
  'mvpwp18.2-t': 'mvpwp18.2-T',
  'mvpwp21.2': 'mvpwp21.2-T',
  'mvpwp21.2-t': 'mvpwp21.2-T',
  'mvpg20.3': 'mvpg20.3-T',
  'mvpg20.3-t': 'mvpg20.3-T',
  'mvpg23.1': 'mvpg23.1-T',
  'mvpg23.1-t': 'mvpg23.1-T',
  'mvpg18.3': 'mvpg18.3-T',
  'mvpg18.3-t': 'mvpg18.3-T',
  'mvpwp22.1': 'mvpwp22.1-T',
  'mvpwp22.1-t': 'mvpwp22.1-T',
  'mvpg19.1': 'mvpg19.1-T',
  'mvpg19.1-t': 'mvpg19.1-T',
  'mvpg19.2': 'mvpg19.2-T',
  'mvpg19.2-t': 'mvpg19.2-T',
  'mvpg20.1': 'mvpg20.1-T',
  'mvpg20.1-t': 'mvpg20.1-T',
  'hpg20.2': 'https://res.cloudinary.com/ju0kcp8a/image/upload/v1789177191/hpg20.2-T.jpg',
  'hpg20.2-t': 'https://res.cloudinary.com/ju0kcp8a/image/upload/v1789177191/hpg20.2-T.jpg',
  'mvpg20.2': 'https://res.cloudinary.com/ju0kcp8a/image/upload/v1789177239/vpg20.2-T.jpg',
  'mvpg20.2-t': 'https://res.cloudinary.com/ju0kcp8a/image/upload/v1789177239/vpg20.2-T.jpg',
  'vpg20.2': 'https://res.cloudinary.com/ju0kcp8a/image/upload/v1789177239/vpg20.2-T.jpg',
  'vpg20.2-t': 'https://res.cloudinary.com/ju0kcp8a/image/upload/v1789177239/vpg20.2-T.jpg',
  'mvpg19.3': 'mvpg19.3-T',
  'mvpg19.3-t': 'mvpg19.3-T',
  'mvpg22.1': 'mvpg22.1-T',
  'mvpg22.1-t': 'mvpg22.1-T',
  'mvpg24.1': 'mvpg24.1-T',
  'mvpg24.1-t': 'mvpg24.1-T',
  'mvpt-ftr': 'mvpT-ftr-T',
  'mvpt-ftr-t': 'mvpT-ftr-T',
  'mvpg21.2': 'mvpg21.2-T',
  'mvpg21.2-t': 'mvpg21.2-T',
  'mvpwp18.3': 'mvpwp18.3-T',
  'mvpwp18.3-t': 'mvpwp18.3-T',
  'mvppbs2': 'mvppbs2-T',
  'mvppbs2-t': 'mvppbs2-T',
  'mvpwp21.3': 'mvpwp21.3-T',
  'mvpwp21.3-t': 'mvpwp21.3-T',
  'mvppbs3': 'mvppbs3-T',
  'mvppbs3-t': 'mvppbs3-T',
  'mvpwp25.1': 'mvpwp25.1-T',
  'mvpwp25.1-t': 'mvpwp25.1-T',
  'mvpt-kng': 'mvpT-kng-T',
  'mvpt-kng-t': 'mvpT-kng-T',
  'mvpg25.1': 'mvpg25.1-T',
  'mvpg25.1-t': 'mvpg25.1-T',
  'mvpg26.1': 'mvpg26.1-T',
  'mvpg26.1-t': 'mvpg26.1-T',
  'mvpwp18.1': 'mvpwp18.1-T',
  'mvpwp18.1-t': 'mvpwp18.1-T',
  'mvpwp20.3': 'mvpwp20.3-T',
  'mvpwp20.3-t': 'mvpwp20.3-T',
  'mvpt-sfr': 'mvpT-sfr-T',
  'mvpt-sfr-t': 'mvpT-sfr-T',
  'mvpwp19.1': 'mvpwp19.1-T',
  'mvpwp19.1-t': 'mvpwp19.1-T',
  'mvpwp19.2': 'mvpwp19.2-T',
  'mvpwp19.2-t': 'mvpwp19.2-T',
  'mvpg18.1': 'mvpg18.1-T',
  'mvpg18.1-t': 'mvpg18.1-T',
  'mvpwp20.1': 'mvpwp20.1-T',
  'mvpwp20.1-t': 'mvpwp20.1-T',
  'mvpwp20.2': 'mvpwp20.2-T',
  'mvpwp20.2-t': 'mvpwp20.2-T',
  'mvpwp21.1': 'mvpwp21.1-T',
  'mvpwp21.1-t': 'mvpwp21.1-T',
  'mvpt-fam': 'mvpT-fam-T',
  'mvpt-fam-t': 'mvpT-fam-T',
  'mvpwp26.1': 'mvpwp26.1-T',
  'mvpwp26.1-t': 'mvpwp26.1-T',
  'mvpwp24.1': 'mvpwp24.1-T',
  'mvpwp24.1-t': 'mvpwp24.1-T',
  'mvpfbc2': 'mvpfbc2-T',
  'mvpfbc2-t': 'mvpfbc2-T',
  'mvpwp23.1': 'mvpwp23.1-T',
  'mvpwp23.1-t': 'mvpwp23.1-T',
  'mvpwp19.3': 'mvpwp19.3-T',
  'mvpwp19.3-t': 'mvpwp19.3-T',
  'mvpfbc1': 'mvpfbc1-T',
  'mvpfbc1-t': 'mvpfbc1-T',
  'vpfbc1': 'mvpfbc1-T',
  'vpfbc2': 'mvpfbc2-T',
  'vppbs2': 'mvppbs2-T',
  'vppbs3': 'mvppbs3-T',
  'vpt-fam': 'mvpT-fam-T',
  'vpt-ftr': 'mvpT-ftr-T',
  'vpt-kng': 'mvpT-kng-T',
  'vpt-sfr': 'mvpT-sfr-T',
};

export function formatCloudinaryUrl(assetOrUrl: string, transformation = 'f_auto,q_auto,w_800'): string {
  if (!assetOrUrl) return '';
  if (assetOrUrl.startsWith('http://') || assetOrUrl.startsWith('https://')) {
    if (assetOrUrl.includes('res.cloudinary.com') && assetOrUrl.includes('/image/upload/')) {
      if (!assetOrUrl.includes('/image/upload/f_auto') && !assetOrUrl.includes('/image/upload/q_auto')) {
        return assetOrUrl.replace('/image/upload/', `/image/upload/${transformation}/`);
      }
    }
    return assetOrUrl;
  }
  const cleanFilename = assetOrUrl.endsWith('.jpg') || assetOrUrl.endsWith('.png') || assetOrUrl.endsWith('.webp') ? assetOrUrl : `${assetOrUrl}.jpg`;
  return `https://res.cloudinary.com/${CLOUDINARY_CLOUD_NAME}/image/upload/${transformation}/${cleanFilename}`;
}

export function getOptimizedPosterImageUrl(code: string, type?: 'carrinho' | 'display' | 'ambos' | string, customUrl?: string, context: 'thumb' | 'card' | 'zoom' | 'print' = 'card'): string {
  const rawUrl = getPosterImageUrl(code, type as any, customUrl);
  if (!rawUrl) return '';
  const transform =
    context === 'thumb' ? 'f_auto,q_auto,w_300,h_375,c_fill' :
    context === 'card' ? 'f_auto,q_auto,w_600' :
    context === 'print' ? 'f_auto,q_auto,w_1000,q_90' :
    'f_auto,q_auto,w_1200';
  return formatCloudinaryUrl(rawUrl, transform);
}

/**
 * Retorna a URL direta do Cloudinary para o código do cartaz.
 * Se o código for de outro idioma (ex: -E, -S, -F), utiliza automaticamente a imagem em Português (-T).
 */
export function getCloudinaryPosterUrl(codeOrCleanCode: string, allowDynamicFallback = false): string {
  if (!codeOrCleanCode) return '';
  const raw = codeOrCleanCode.trim();
  const rawLower = raw.toLowerCase();
  const clean = cleanPosterCode(codeOrCleanCode);

  const isHp = rawLower.startsWith('hp') || rawLower.startsWith('dsp') || rawLower.startsWith('disp') || rawLower.includes('-hp') || clean.startsWith('hp');
  const isMvp = rawLower.startsWith('mvp') || clean.startsWith('mvp');
  const isVp = rawLower.startsWith('vp') || clean.startsWith('vp');

  // Definimos a ordem de busca com base no tipo solicitado
  let searchKeys: string[] = [];

  if (isHp) {
    // Se o usuário pediu DISPLAY (HP), prioridade máxima para chaves HP
    searchKeys = [
      rawLower,
      `${rawLower}-t`,
      `hp${clean}`,
      `hp${clean}-t`,
      `hpg${clean}`,
      `hpg${clean}-t`,
      `hpwp${clean}`,
      `hpwp${clean}-t`,
    ];
  } else if (isMvp) {
    // Se pediu MAGNÉTICO (MVP)
    searchKeys = [
      rawLower,
      `${rawLower}-t`,
      `mvp${clean}`,
      `mvp${clean}-t`,
    ];
  } else if (isVp) {
    // Se pediu VERTICAL (VP)
    searchKeys = [
      rawLower,
      `${rawLower}-t`,
      `vp${clean}`,
      `vp${clean}-t`,
      `v${clean}`,
      `v${clean}-t`,
    ];
  } else {
    // Genérico
    searchKeys = [
      rawLower,
      `${rawLower}-t`,
      clean,
      `${clean}-t`,
    ];
  }

  // Chaves secundárias de fallback se não achar nada do tipo específico
  const fallbackKeys = [
    clean,
    `${clean}-t`,
    `mvp${clean}-t`,
    `mvp${clean}`,
    `v${clean}-t`,
    `v${clean}`,
    `hp${clean}-t`,
    `hp${clean}`,
  ];

  // 1. Procura nas chaves específicas do formato solicitado em POSTER_SPECIAL_IMAGES
  for (const key of searchKeys) {
    const val = POSTER_SPECIAL_IMAGES[key];
    if (val) return formatCloudinaryUrl(val);
  }

  // 2. Procura nas chaves específicas em CLOUDINARY_ASSETS_MAP
  for (const key of searchKeys) {
    const val = CLOUDINARY_ASSETS_MAP[key];
    if (val) return formatCloudinaryUrl(val);
  }

  // 3. Se não achou nas específicas, tenta no fallback em POSTER_SPECIAL_IMAGES
  for (const key of fallbackKeys) {
    const val = POSTER_SPECIAL_IMAGES[key];
    if (val) return formatCloudinaryUrl(val);
  }

  // 4. Se não achou no fallback, tenta no fallback em CLOUDINARY_ASSETS_MAP
  for (const key of fallbackKeys) {
    const val = CLOUDINARY_ASSETS_MAP[key];
    if (val) return formatCloudinaryUrl(val);
  }

  // 5. Fallback dinâmico (construção direta se começar com os prefixos e for permitido)
  if (allowDynamicFallback && (isHp || isMvp || isVp)) {
    let filename = raw;
    if (!filename.toLowerCase().endsWith('-t')) {
      filename = `${filename}-T`;
    } else {
      filename = filename.replace(/[-_]t$/i, '-T');
    }
    return formatCloudinaryUrl(filename);
  }

  if (raw.startsWith('http://') || raw.startsWith('https://')) {
    return raw;
  }

  return '';
}

/**
 * Retorna exclusivamente a imagem do cartaz vertical (mvp* ou vp*) correspondente ao código.
 * Se o código for de display (hp*), busca a arte do cartaz magnético vertical (mvp*)
 * para garantir exibição sempre na vertical com máxima resolução e enquadramento ideal.
 */
export function getVerticalPosterUrl(codeOrCleanCode: string): string {
  if (!codeOrCleanCode) return '';
  const raw = codeOrCleanCode.trim();
  const rawLower = raw.toLowerCase();
  const clean = cleanPosterCode(codeOrCleanCode);

  // 1. Chaves verticais prioritárias
  const verticalKeys = [
    `mvp${clean}-t`,
    `mvp${clean}`,
    `vp${clean}-t`,
    `vp${clean}`,
    `v${clean}-t`,
    `v${clean}`,
  ];

  for (const key of verticalKeys) {
    if (POSTER_SPECIAL_IMAGES[key]) return formatCloudinaryUrl(POSTER_SPECIAL_IMAGES[key]);
    if (CLOUDINARY_ASSETS_MAP[key]) return formatCloudinaryUrl(CLOUDINARY_ASSETS_MAP[key]);
  }

  // 2. Chave direta caso já seja mvp* ou vp*
  if (POSTER_SPECIAL_IMAGES[rawLower]) return formatCloudinaryUrl(POSTER_SPECIAL_IMAGES[rawLower]);
  if (CLOUDINARY_ASSETS_MAP[rawLower]) return formatCloudinaryUrl(CLOUDINARY_ASSETS_MAP[rawLower]);

  return getCloudinaryPosterUrl(codeOrCleanCode);
}

/**
 * Retorna a URL da imagem ideal para o cartaz com base no tipo:
 * - Quando Display (type === 'display' ou código começa com hp): usa a imagem para display.
 * - Quando Carrinho (type === 'carrinho' ou código começa com mvp/vp): usa a imagem vertical para carrinho.
 */
export function getPosterImageUrl(codeOrCleanCode: string, type?: 'carrinho' | 'display' | 'ambos', customUrl?: string): string {
  if (customUrl && customUrl.startsWith('http')) return customUrl;
  if (!codeOrCleanCode) return '';

  const rawLower = codeOrCleanCode.trim().toLowerCase();
  const clean = cleanPosterCode(codeOrCleanCode);
  const isDisplay = type === 'display' || rawLower.startsWith('hp') || clean.startsWith('hp') || rawLower.startsWith('dsp');

  if (isDisplay) {
    return getCloudinaryPosterUrl(codeOrCleanCode);
  }

  return getVerticalPosterUrl(codeOrCleanCode) || getCloudinaryPosterUrl(codeOrCleanCode);
}

/**
 * Resolve a publicação e a URL da imagem correspondente ao código do cartaz.
 * Prioriza as imagens verticais de alta resolução do Cloudinary ju0kcp8a.
 */
function resolvePosterPublicationRaw(rawCode: string, customUrl?: string): ResolvedPublication {
  const code = (rawCode || '').trim();
  const cleanCode = cleanPosterCode(code);
  const knownTitle = getKnownPosterTitle(cleanCode) || getKnownPosterTitle(code);

  if (customUrl && customUrl.startsWith('http')) {
    return {
      code,
      cleanCode,
      name: knownTitle || code || 'Cartaz Personalizado',
      imageUrl: customUrl,
      foundInDatabase: true,
    };
  }

  // Se o usuário colou ou cadastrou diretamente uma URL do Cloudinary no código do cartaz
  if (code.includes('cloudinary.com')) {
    return {
      code,
      cleanCode,
      name: knownTitle || 'Cartaz Cloudinary',
      imageUrl: code,
      foundInDatabase: true,
    };
  }

  if (!code) {
    return {
      code: '',
      cleanCode: '',
      name: '',
      imageUrl: '',
      foundInDatabase: false,
    };
  }

  // 1. Busca prioritariamente a arte do cartaz vertical
  const lowerCode = code.toLowerCase();
  const codeWithT = lowerCode.replace(/[-_\s]+[a-z]{1,4}$/i, '-t');
  const verticalUrl = getVerticalPosterUrl(code);
  const cloudinaryDirectUrl = verticalUrl || getCloudinaryPosterUrl(code) || null;
  const specialImage = cloudinaryDirectUrl;

  // 2. Catálogo oficial dos cartazes do my.jw.org (busca pelo código original ex: mvpg18.2, com -T ou código limpo)
  const officialMyJwMatch = OFFICIAL_MY_JW_POSTERS.find((p) => {
    const pCode = p.code.toLowerCase();
    const raw = code.toLowerCase();
    return pCode === raw || pCode === codeWithT || cleanPosterCode(p.code) === cleanCode;
  });

  // Se tiver correspondência no Cloudinary, usa com prioridade máxima
  if (cloudinaryDirectUrl) {
    let magazineRef = officialMyJwMatch?.publicationReference;
    
    // Se não encontrou no catálogo direto, deduz pelo padrão do código
    if (!magazineRef) {
      const wpM = cleanCode.match(/^wp(\d{2})\.?([1-3])$/i);
      if (wpM) {
        magazineRef = `A Sentinela N.º ${wpM[2]} 20${wpM[1]}`;
      } else {
        const gM = cleanCode.match(/^g(\d{2})\.?([1-3])$/i);
        if (gM) {
          magazineRef = `Despertai! N.º ${gM[2]} 20${gM[1]}`;
        }
      }
    }

    return {
      code,
      cleanCode,
      name: officialMyJwMatch?.name || knownTitle || `Cartaz ${cleanCode.toUpperCase()}`,
      publicationReference: magazineRef || 'Testemunho Público',
      imageUrl: cloudinaryDirectUrl,
      foundInDatabase: true,
    };
  }

  // 3. Imagem Especial do catálogo my.jw.org (folhetos temáticos, convites, cursos e brochuras de carrinho)
  if (specialImage) {
    return {
      code,
      cleanCode,
      name: officialMyJwMatch ? officialMyJwMatch.name : (knownTitle || code),
      publicationReference: officialMyJwMatch?.publicationReference || 'Testemunho Público',
      imageUrl: formatCloudinaryUrl(specialImage),
      foundInDatabase: true,
    };
  }

  // 4. Se for A Sentinela (wpYY.N ou wpYYN)
  const wpRegex = /^wp(\d{2})\.?([1-3])$/i;
  const wpMatch = cleanCode.match(wpRegex);
  if (wpMatch) {
    const yearDigits = wpMatch[1];
    const issueNum = wpMatch[2];
    const yearFull = `20${yearDigits}`;
    const theme = knownTitle || getKnownPosterTitle(`wp${yearDigits}.${issueNum}`) || officialMyJwMatch?.name;
    const magazineName = `A Sentinela N.º ${issueNum} ${yearFull}`;

    return {
      code,
      cleanCode,
      name: theme || officialMyJwMatch?.name || magazineName,
      publicationReference: magazineName,
      imageUrl: cloudinaryDirectUrl || specialImage || '',
      foundInDatabase: true,
    };
  }

  // 5. Se for Despertai! (gYY.N ou gYYN)
  const gRegex = /^g(\d{2})\.?([1-3])$/i;
  const gMatch = cleanCode.match(gRegex);
  if (gMatch) {
    const yearDigits = gMatch[1];
    const issueNum = gMatch[2];
    const yearFull = `20${yearDigits}`;
    const theme = knownTitle || getKnownPosterTitle(`g${yearDigits}.${issueNum}`) || officialMyJwMatch?.name;
    const magazineName = `Despertai! N.º ${issueNum} ${yearFull}`;

    return {
      code,
      cleanCode,
      name: theme || officialMyJwMatch?.name || magazineName,
      publicationReference: magazineName,
      imageUrl: cloudinaryDirectUrl || specialImage || '',
      foundInDatabase: true,
    };
  }

  // 6. Se for Folheto (T-30 até T-38)
  const tractRegex = /^t-?(\d{2})$/i;
  const tractMatch = cleanCode.match(tractRegex);
  if (tractMatch) {
    const tractNum = tractMatch[1];
    const tractKey = `t-${tractNum}`;
    const theme = knownTitle || getKnownPosterTitle(tractKey) || officialMyJwMatch?.name;
    const tractName = `Folheto T-${tractNum}`;

    return {
      code,
      cleanCode,
      name: theme || officialMyJwMatch?.name || tractName,
      publicationReference: tractName,
      imageUrl: POSTER_SPECIAL_IMAGES[tractKey] || specialImage || cloudinaryDirectUrl || '',
      foundInDatabase: true,
    };
  }

  // 7. Se for do catálogo oficial ou reconhecido por título ou catálogo MyJW
  const officialMatch = OFFICIAL_PUBLICATIONS.find((pub) => {
    if (!pub.abbr && !pub.code) return false;
    const pubAbbr = String(pub.abbr || '').toLowerCase();
    const pubCode = String(pub.code || '').toLowerCase();
    return pubAbbr === cleanCode || pubCode === cleanCode;
  });

  if (officialMyJwMatch || knownTitle || (officialMatch && officialMatch.item)) {
    return {
      code,
      cleanCode,
      name: officialMyJwMatch?.name || knownTitle || String(officialMatch?.item || ''),
      publicationReference: officialMyJwMatch?.publicationReference || (officialMatch ? String(officialMatch.item || '') : undefined),
      imageUrl: officialMyJwMatch?.code ? (getCloudinaryPosterUrl(officialMyJwMatch.code) || '') : (cloudinaryDirectUrl || specialImage || ''),
      foundInDatabase: true,
    };
  }

  // 10. Se NÃO foi encontrado no catálogo oficial, NÃO inventa publicação fake nem imagem
  return {
    code,
    cleanCode,
    name: '',
    publicationReference: undefined,
    imageUrl: '',
    foundInDatabase: false,
  };
}

/**
 * Detecta a publicação em que o cartaz se baseia a partir do código
 */
export function detectPosterPublicationReference(rawCode: string): string | undefined {
  if (!rawCode) return undefined;
  const clean = cleanPosterCode(rawCode).toLowerCase();
  const raw = rawCode.trim().toLowerCase();

  // 1. Sentinela (ex: wp19.3, wp20.1, wp21.2, wp18.1, wp26.1)
  const wpMatch = clean.match(/^wp(\d{2})\.?([1-3])$/i) || raw.match(/wp(\d{2})\.?([1-3])/i);
  if (wpMatch) {
    return `A Sentinela N.º ${wpMatch[2]} 20${wpMatch[1]}`;
  }

  // 2. Despertai! (ex: g18.1, g18.2, g19.1, g19.2, g19.3, g20.1, g20.2, g21.1)
  const gMatch = clean.match(/^g(\d{2})\.?([1-3])$/i) || raw.match(/g(\d{2})\.?([1-3])/i);
  if (gMatch) {
    return `Despertai! N.º ${gMatch[2]} 20${gMatch[1]}`;
  }

  // 3. Folhetos T-30 até T-37
  const tractNum = clean.match(/^t-?(\d{2})$/i) || raw.match(/t-?(\d{2})/i);
  if (tractNum) {
    return `Folheto T-${tractNum[1]}`;
  }

  // 4. Folhetos por mnemônico
  const isAf = clean.includes('-af') || raw.includes(' af');
  if (clean === 't-dth' || raw.includes('t-dth') || clean === 'dth') {
    return isAf ? 'Folheto — Será Que as Pessoas Que Amamos Voltarão a Viver? (T-dth-T Af)' : 'Folheto — Será Que as Pessoas Que Amamos Voltarão a Viver? (T-dth-T)';
  }
  if (clean === 't-fam' || raw.includes('t-fam') || clean === 'fam') return 'Folheto — Como Ter uma Família Feliz? (T-fam-T)';
  if (clean === 't-ftr' || raw.includes('t-ftr')) return 'Folheto — É Possível Viver Feliz para Sempre? (T-ftr-T)';
  if (clean === 'ftr' || raw.includes('ftr')) return 'Folheto — Como Você Vê o Futuro? (ftr-T)';
  if (clean === 't-god' || raw.includes('t-god') || clean === 'god') return 'Folheto — Quem É o Verdadeiro Deus? (T-god-T)';
  if (clean === 't-jss' || raw.includes('t-jss') || clean === 'jss') return 'Folheto — Os Conselhos de Jesus Funcionam Hoje? (T-jss-T)';
  if (clean === 't-kng' || raw.includes('t-kng') || clean === 'kng') {
    return isAf ? 'Folheto — Como o Reino de Deus Vai Resolver Nossos Problemas? (T-kng-T Af)' : 'Folheto — Como o Reino de Deus Vai Resolver Nossos Problemas? (T-kng-T)';
  }
  if (clean === 't-pry' || raw.includes('t-pry') || clean === 'pry') {
    return isAf ? 'Folheto — Alguém Ouve Nossas Orações? (T-pry-T Af)' : 'Folheto — Alguém Ouve Nossas Orações? (T-pry-T)';
  }
  if (clean === 't-rlg' || raw.includes('t-rlg') || clean === 'rlg') return 'Folheto — Deus Aprova Todas as Religiões? (T-rlg-T)';
  if (clean === 't-sfr' || raw.includes('t-sfr') || clean === 'sfr' || clean === 'sff') {
    return isAf ? 'Folheto — A Dor e a Tristeza Vão Acabar Algum Dia? (T-sfr-T Af)' : 'Folheto — A Dor e a Tristeza Vão Acabar Algum Dia? (T-sfr-T)';
  }
  if (clean === 't-bbl' || raw.includes('t-bbl') || clean === 'bbl') return 'Folheto — Como você vê a Bíblia? (T-bbl-T)';
  if (clean === 't-wld' || raw.includes('t-wld') || clean === 'wld') return 'Folheto — Quem realmente governa o mundo? (T-wld-T)';
  if (clean === 't-ded' || raw.includes('t-ded') || clean === 'ded') return 'Folheto — Será que os mortos podem voltar a viver? (T-ded-T)';
  if (clean === 't-ans' || raw.includes('t-ans') || clean === 'ans') return 'Folheto — Onde encontrar respostas para as grandes perguntas da vida? (T-ans-T)';
  if (clean === 't-jw' || raw.includes('t-jw') || clean === 'jw') return 'Folheto — jw.org (T-jw-T)';

  // 5. Brochuras e Livros
  if (clean.startsWith('fbc1') || raw.includes('fbc1')) return 'Brochura Boas Notícias de Deus!';
  if (clean.startsWith('fbc2') || raw.includes('fbc2')) return 'Brochura Escute a Deus e Viva';
  if (clean.startsWith('pbs2') || clean.startsWith('pbs3') || clean.startsWith('lff') || raw.includes('pbs') || raw.includes('lff')) return 'Livro Seja Feliz para Sempre!';
  if (clean.startsWith('bhs') || raw.includes('bhs')) return 'Livro O Que a Bíblia Nos Ensina?';
  if (clean.startsWith('th') || raw.includes('th')) return 'Brochura Melhore Sua Leitura';
  if (clean.startsWith('hf') || raw.includes('hf')) return 'Brochura Sua Família Pode Ser Feliz';
  if (clean.startsWith('yp1') || clean.startsWith('yp2') || raw.includes('yp')) return 'Livro Os Jovens Perguntam';
  if (clean.startsWith('ijwyp') || raw.includes('ijwyp')) return 'Artigo para Jovens (JW.ORG)';
  if (clean.includes('wlc') || raw.includes('wlc')) return 'Brochura A Origem da Vida';
  if (clean.includes('trs') || raw.includes('trs')) return 'Brochura O Que É Ser Feliz de Verdade?';
  if (clean.includes('pce') || raw.includes('pce')) return 'Folheto — Vamos ter paz um dia? (T-ftr-T)';

  // 6. Procura no catálogo oficial
  const official = OFFICIAL_MY_JW_POSTERS.find(p => cleanPosterCode(p.code) === clean);
  if (official?.publicationReference) {
    return official.publicationReference;
  }

  return undefined;
}

// Mapeamento de nomes de publicações para códigos oficiais do JW
const NAME_TO_CODE_MAP: Record<string, string> = {
  'sua familia pode ser feliz': 'ffy',
  'sua família pode ser feliz': 'ffy',
  'familia feliz': 'fy',
  'família feliz': 'fy',
  'familia': 'hf',
  'família': 'hf',
  'seja feliz para sempre': 'lff',
  'boas noticias': 'fg',
  'boas notícias': 'fg',
  'jesus o caminho': 'jy',
  'jesus — o caminho': 'jy',
  'entenda a biblia': 'bhs',
  'entenda a bíblia': 'bhs',
  'o que a biblia nos ensina': 'bhs',
  'o que a bíblia nos ensina': 'bhs',
  'o que a biblia ensina': 'bh',
  'o que a bíblia ensina': 'bh',
  'biblia ensina': 'bh',
  'bíblia ensina': 'bh',
  'imite a sua fe': 'ia',
  'imite a sua fé': 'ia',
  'traducao do novo mundo': 'nwt',
  'tradução do novo mundo': 'nwt',
  'novo mundo': 'nwt',
  'quem esta fazendo a vontade': 'jl',
  'quem está fazendo a vontade': 'jl',
  'vontade de jeova': 'jl',
  'vontade de jeová': 'jl',
  'examine as escrituras': 'es',
  'vida feliz': 'hl',
  'caminho para a paz': 'ph',
  'caminho para vida': 'lf',
  'caminho para a vida': 'lf',
  'origem da vida': 'lf',
  'teve um criador': 'lc',
  'verdadeira fe': 'we',
  'verdadeira fé': 'we',
  'testemunho cabal': 'bt',
  'espiritos dos mortos': 'sp',
  'espíritos dos mortos': 'sp',
  'satisfeita com a vida': 'la',
  'paz e seguranca': 'tp',
  'paz e segurança': 'tp',
  'governo que estabelecera': 'gg',
  'governo que estabelecerá': 'gg',
  'ouvir a deus': 'ld',
};

/**
 * Obtém a imagem da capa da publicação base buscando pelo nome dela
 */
export function getBasePublicationCoverByName(name: string): string | undefined {
  if (!name) return undefined;
  
  // Se contiver um padrão do tipo T-30, T-31, T-32, etc., tenta encontrar pelo ID do folheto
  const tractMatch = name.match(/T-(\d{2})/i);
  if (tractMatch) {
    const tractCode = `t-${tractMatch[1]}`;
    const match = PlaceHolderImages.find(img => img.id.toLowerCase() === tractCode);
    if (match) return match.imageUrl;
  }

  // Se contiver um código entre parênteses, ex: "(ffy-T)", "(ffy)" ou "(lff)", tenta extrair
  const codeInParen = name.match(/\(([a-z0-9-]+)\)/i);
  if (codeInParen) {
    let extractedCode = codeInParen[1].toLowerCase();
    // Limpa o código extraído (remove -t, etc.)
    extractedCode = extractedCode.replace(/[-_][a-z0-9]{1,4}$/i, '');
    const codeMatch = PlaceHolderImages.find(img => img.id.toLowerCase() === extractedCode);
    if (codeMatch) return codeMatch.imageUrl;
    
    // Fallback dinâmico para o código extraído
    if (extractedCode && extractedCode.length >= 2 && extractedCode.length <= 10 && !extractedCode.includes('.') && !extractedCode.includes('/')) {
      return `https://cms-imgp.jw-cdn.org/img/p/${extractedCode}/T/pt/${extractedCode}_T_lg.jpg`;
    }
  }

  // Limpeza padrão do termo de busca
  const cleanName = name.toLowerCase().trim();
  const normalizedQuery = cleanName
    .replace(/^(brochura|livro|revista|folheto|tratado)\s+/i, '')
    .trim();

  // 1. Verifica no mapa estático de nomes comuns
  for (const [key, code] of Object.entries(NAME_TO_CODE_MAP)) {
    if (normalizedQuery.includes(key) || key.includes(normalizedQuery)) {
      return `https://cms-imgp.jw-cdn.org/img/p/${code}/T/pt/${code}_T_lg.jpg`;
    }
  }

  // 2. Procura em PlaceHolderImages por correspondência no campo description
  const match = PlaceHolderImages.find(img => {
    const descLower = img.description.toLowerCase();
    return descLower.includes(normalizedQuery) || normalizedQuery.includes(descLower);
  });

  if (match) {
    return match.imageUrl;
  }

  return undefined;
}

/**
 * Resolve a publicação, imagem, formato (mvp / vp / hp) e idioma (-T, -E, -S, etc.)
 */
export function resolvePosterPublication(rawCode: string, customUrl?: string): ResolvedPublication {
  const result = resolvePosterPublicationRaw(rawCode, customUrl);
  const detectedRef = detectPosterPublicationReference(rawCode);
  
  // A imagem principal do cartaz (imageUrl) representa apenas o layout do cartaz (do Cloudinary ou Custom)!
  // Ela NÃO recebe a capa da publicação como fallback, para que o carrinho exiba "Imagem indisponível" se não tiver layout.
  let resolvedImg = result.imageUrl;
  if (!resolvedImg) {
    resolvedImg = getCloudinaryPosterUrl(rawCode, false) || '';
  }

  // Resolvemos a capa da publicação separadamente no campo publicationCoverUrl
  let resolvedCover = '';
  
  // 1. Tenta obter a capa de publicação estática associada ao código (sem o fallback dinâmico de URL fictícia)
  resolvedCover = getBasePublicationCoverUrl(rawCode, true) || '';
  
  // 2. Se não houver, tenta obter pelo nome/referência de publicação
  if (!resolvedCover) {
    resolvedCover = (result.publicationReference ? getBasePublicationCoverByName(result.publicationReference) : '') ||
                    (result.name ? getBasePublicationCoverByName(result.name) : '') ||
                    (detectedRef ? getBasePublicationCoverByName(detectedRef) : '') ||
                    '';
  }
  
  // 3. Se ainda assim não encontrar nada, como último recurso, constrói o link dinâmico a partir do código na JW.org
  if (!resolvedCover) {
    resolvedCover = getBasePublicationCoverUrl(rawCode, false) || '';
  }

  return {
    ...result,
    imageUrl: resolvedImg,
    publicationCoverUrl: resolvedCover,
    publicationReference: result.publicationReference || detectedRef,
    formatInfo: detectPosterFormat(rawCode),
    languageInfo: detectPosterLanguage(rawCode),
  };
}

/**
 * Obtém a imagem da capa da publicação base a partir do código do cartaz
 */
export function getBasePublicationCoverUrl(rawCode: string, staticOnly = false): string | undefined {
  if (!rawCode) return undefined;
  
  // Limpa o código para obter o ID da publicação base
  let code = rawCode.trim().toLowerCase();
  
  // Remove prefixos como "mvp", "hp", "vp", "v" (se for seguido de um prefixo conhecido como wp, g, t, etc.)
  let clean = code;
  if (clean.startsWith('mvp')) {
    clean = clean.substring(3);
  } else if (clean.startsWith('hp')) {
    clean = clean.substring(2);
  } else if (clean.startsWith('vp')) {
    clean = clean.substring(2);
  } else if (clean.startsWith('v') && !clean.startsWith('vol') && !clean.startsWith('vj')) {
    clean = clean.substring(1);
  }
  
  // Remove sufixos de idioma como -t, -e, -s, -af, etc.
  clean = clean.replace(/[-_][a-z0-9]{1,4}$/i, '');
  clean = clean.trim();
  
  const cleanLower = clean.toLowerCase();
  
  // Procura por correspondência direta no PlaceHolderImages
  const directMatch = PlaceHolderImages.find(img => {
    const idLower = img.id.toLowerCase();
    return idLower === cleanLower ||
           idLower === cleanLower.replace('-', '') ||
           cleanLower === idLower.replace('-', '');
  });
  
  if (directMatch) {
    return directMatch.imageUrl;
  }
  
  // Mapeamentos específicos para folhetos por mnemônico
  if (cleanLower.includes('dth')) {
    return 'https://cms-imgp.jw-cdn.org/img/p/T-35/T/pt/T-35_T_lg.jpg';
  }
  if (cleanLower.includes('fam') || cleanLower === 't-fam') {
    const famMatch = PlaceHolderImages.find(img => img.id.toLowerCase() === 't-32' || img.id.toLowerCase() === 't-fam');
    if (famMatch) return famMatch.imageUrl;
  }
  if (cleanLower.includes('ftr') || cleanLower === 't-ftr') {
    const ftrMatch = PlaceHolderImages.find(img => img.id.toLowerCase() === 't-31' || img.id.toLowerCase() === 't-ftr');
    if (ftrMatch) return ftrMatch.imageUrl;
  }
  if (cleanLower.includes('god') || cleanLower === 't-god') {
    const godMatch = PlaceHolderImages.find(img => img.id.toLowerCase() === 't-god');
    if (godMatch) return godMatch.imageUrl;
  }
  if (cleanLower.includes('jss') || cleanLower === 't-jss') {
    const jssMatch = PlaceHolderImages.find(img => img.id.toLowerCase() === 't-jss');
    if (jssMatch) return jssMatch.imageUrl;
  }
  if (cleanLower.includes('kng') || cleanLower === 't-kng') {
    const kngMatch = PlaceHolderImages.find(img => img.id.toLowerCase() === 't-36' || img.id.toLowerCase() === 't-kng');
    if (kngMatch) return kngMatch.imageUrl;
  }
  if (cleanLower.includes('pry') || cleanLower === 't-pry') {
    const pryMatch = PlaceHolderImages.find(img => img.id.toLowerCase() === 't-pry');
    if (pryMatch) return pryMatch.imageUrl;
  }
  if (cleanLower.includes('rlg') || cleanLower === 't-rlg') {
    const rlgMatch = PlaceHolderImages.find(img => img.id.toLowerCase() === 't-rlg');
    if (rlgMatch) return rlgMatch.imageUrl;
  }
  if (cleanLower.includes('sfr') || cleanLower === 't-sfr') {
    const sfrMatch = PlaceHolderImages.find(img => img.id.toLowerCase() === 't-34' || img.id.toLowerCase() === 't-sfr');
    if (sfrMatch) return sfrMatch.imageUrl;
  }
  if (cleanLower.includes('bbl') || cleanLower === 't-bbl') {
    const bblMatch = PlaceHolderImages.find(img => img.id.toLowerCase() === 't-30' || img.id.toLowerCase() === 't-bbl');
    if (bblMatch) return bblMatch.imageUrl;
  }
  if (cleanLower.includes('wld') || cleanLower === 't-wld') {
    const wldMatch = PlaceHolderImages.find(img => img.id.toLowerCase() === 't-33' || img.id.toLowerCase() === 't-wld');
    if (wldMatch) return wldMatch.imageUrl;
  }
  
  // Fallback específico para ffy (Sua Família Pode Ser Feliz)
  if (cleanLower === 'ffy') {
    return 'https://cms-imgp.jw-cdn.org/img/p/ffy/T/pt/ffy_T_lg.jpg';
  }

  // Se staticOnly for true, para por aqui e não constrói URL dinâmica
  if (staticOnly) {
    return undefined;
  }

  // Se não encontrou de forma estática, tenta construir o link padrão do CMS da JW
  // Ex: https://cms-imgp.jw-cdn.org/img/p/ffy/T/pt/ffy_T_lg.jpg
  if (cleanLower && cleanLower.length >= 2 && cleanLower.length <= 10 && !cleanLower.includes('.') && !cleanLower.includes('/')) {
    return `https://cms-imgp.jw-cdn.org/img/p/${cleanLower}/T/pt/${cleanLower}_T_lg.jpg`;
  }
  
  return undefined;
}

/**
 * Sugestões comuns de cartazes para Testemunho com Carrinho e Display
 */
export const COMMON_POSTER_PRESETS: { code: string; name: string; type: 'carrinho' | 'display' | 'ambos' }[] = [
  { code: 'mvpwp20.1', name: 'Em busca da verdade', type: 'carrinho' },
  { code: 'mvpwp20.2', name: 'O que é o Reino de Deus?', type: 'carrinho' },
  { code: 'mvpwp21.3', name: 'Como ter um futuro seguro?', type: 'carrinho' },
  { code: 'mvpwp22.1', name: 'Como parar o ciclo do ódio', type: 'carrinho' },
  { code: 'mvpwp23.1', name: 'Saúde mental — Como a Bíblia pode ajudar', type: 'carrinho' },
  { code: 'mvpwp24.1', name: 'Como saber o que é certo e errado?', type: 'carrinho' },
  { code: 'mvpg20.1', name: 'Como aliviar o estresse', type: 'carrinho' },
  { code: 'mvpg20.2', name: 'Sofrimento — 5 coisas que você precisa saber', type: 'carrinho' },
  { code: 'mvpg22.1', name: 'Um mundo em crise — O que você pode fazer?', type: 'carrinho' },
  { code: 'mvpg26.1', name: 'O que fazer se me sinto sozinho?', type: 'carrinho' },
  { code: 'hpg26.1', name: 'O que fazer se me sinto sozinho?', type: 'display' },
  { code: 'mvplff', name: 'Seja Feliz para Sempre! — Um Curso da Bíblia para Você', type: 'carrinho' },
  { code: 'mvpbhs', name: 'O Que a Bíblia Pode Nos Ensinar?', type: 'carrinho' },
  { code: 'mvpth', name: 'Melhore Sua Leitura e Seu Ensino', type: 'display' },
  { code: 'mvplmd', name: 'Ame as Pessoas — Faça Discípulos', type: 'display' },
  { code: 'mvpyp1', name: 'Os Jovens Perguntam — Respostas Práticas (Vol. 1)', type: 'carrinho' },
  { code: 'mvpyp2', name: 'Os Jovens Perguntam — Respostas Práticas (Vol. 2)', type: 'carrinho' },

  // Folhetos Oficiais do jw.org
  { code: 'mvpT-dth', name: 'Será Que as Pessoas Que Amamos Voltarão a Viver?', type: 'carrinho' },
  { code: 'mvpT-fam', name: 'Como Ter uma Família Feliz?', type: 'carrinho' },
  { code: 'mvpT-ftr', name: 'É Possível Viver Feliz para Sempre?', type: 'carrinho' },
  { code: 'mvpftr', name: 'Como você vê o futuro?', type: 'carrinho' },
  { code: 'mvpT-god', name: 'Quem É o Verdadeiro Deus?', type: 'carrinho' },
  { code: 'mvpT-jss', name: 'Os Conselhos de Jesus Funcionam Hoje?', type: 'carrinho' },
  { code: 'mvpT-kng', name: 'Como o Reino de Deus Vai Resolver Nossos Problemas?', type: 'carrinho' },
  { code: 'mvpT-pry', name: 'Alguém Ouve Nossas Orações?', type: 'carrinho' },
  { code: 'mvpT-rlg', name: 'Deus Aprova Todas as Religiões?', type: 'carrinho' },
  { code: 'mvpT-sfr', name: 'A Dor e a Tristeza Vão Acabar Algum Dia?', type: 'carrinho' },
  { code: 'mvpT-bbl', name: 'Como você vê a Bíblia?', type: 'carrinho' },
  { code: 'mvpT-wld', name: 'Quem realmente governa o mundo?', type: 'carrinho' },
  { code: 'mvpT-ded', name: 'Será que os mortos podem voltar a viver?', type: 'carrinho' },
  { code: 'mvpT-ans', name: 'Onde encontrar respostas para as grandes perguntas da vida?', type: 'carrinho' },
  { code: 'mvpT-jw', name: 'Onde encontrar respostas para perguntas importantes da vida? (jw.org)', type: 'carrinho' },

  // Numeração T-30 a T-38
  { code: 'mvpT-30', name: 'Como você vê a Bíblia?', type: 'carrinho' },
  { code: 'mvpT-31', name: 'Como você vê o futuro?', type: 'carrinho' },
  { code: 'mvpT-32', name: 'Como Ter uma Família Feliz?', type: 'carrinho' },
  { code: 'mvpT-33', name: 'Quem realmente governa o mundo?', type: 'carrinho' },
  { code: 'mvpT-34', name: 'A Dor e a Tristeza Vão Acabar Algum Dia?', type: 'carrinho' },
  { code: 'mvpT-35', name: 'Será que os mortos podem voltar a viver?', type: 'carrinho' },
  { code: 'mvpT-36', name: 'Como o Reino de Deus Vai Resolver Nossos Problemas?', type: 'carrinho' },
  { code: 'mvpT-37', name: 'Onde encontrar respostas para as grandes perguntas da vida?', type: 'carrinho' },
  { code: 'mvpT-38', name: 'Onde encontrar respostas para perguntas importantes da vida? (jw.org)', type: 'carrinho' },

  { code: 'mvpinv', name: 'Você está convidado', type: 'ambos' },
  { code: 'mvpjwcd1', name: 'A Bíblia no Seu Dia a Dia', type: 'display' },
  { code: 'mvpjwcd4', name: 'Acesse jw.org', type: 'display' },
];

/**
 * Catálogo dos Cartazes Oficiais de Testemunho Público do portal my.jw.org
 * (Equipamento de Testemunho Público / Cartaz magnético vertical)
 */
export interface OfficialMyJwPoster {
  code: string;
  name: string;
  publicationReference?: string;
  category: string;
  type: 'carrinho' | 'display';
}

export const OFFICIAL_MY_JW_POSTERS: OfficialMyJwPoster[] = [
  // --- ITENS OFICIAIS DE COMUNICAÇÃO VISUAL (docs.jw.org / my.jw.org) ---
  // Cursos e Campanhas
  { code: 'hpfbc1', name: 'Cartaz para testemunho público do curso bíblico gratuito [horizontal]', publicationReference: 'Curso Bíblico Gratuito (Presenciais)', category: 'Curso Bíblico', type: 'carrinho' },
  { code: 'hpfbc2', name: 'Cartaz para testemunho público do curso bíblico gratuito [horizontal]', publicationReference: 'Curso Bíblico Gratuito (Virtuais)', category: 'Curso Bíblico', type: 'carrinho' },
  { code: 'vpfbc1', name: 'Cartaz para testemunho público do curso bíblico gratuito [vertical]', publicationReference: 'Curso Bíblico Gratuito (Presenciais)', category: 'Curso Bíblico', type: 'carrinho' },
  { code: 'vpfbc2', name: 'Cartaz para testemunho público do curso bíblico gratuito [vertical]', publicationReference: 'Curso Bíblico Gratuito (Virtuais)', category: 'Curso Bíblico', type: 'carrinho' },
  { code: 'hppbs2', name: 'Curso bíblico particular gratuito [horizontal]', publicationReference: 'Curso Bíblico Particular', category: 'Curso Bíblico', type: 'carrinho' },
  { code: 'hppbs3', name: 'Curso bíblico particular gratuito [horizontal]', publicationReference: 'Curso Bíblico Particular', category: 'Curso Bíblico', type: 'carrinho' },
  { code: 'vppbs2', name: 'Curso bíblico particular gratuito [vertical]', publicationReference: 'Curso Bíblico Particular', category: 'Curso Bíblico', type: 'carrinho' },
  { code: 'vppbs3', name: 'Curso bíblico particular gratuito [vertical]', publicationReference: 'Curso Bíblico Particular', category: 'Curso Bíblico', type: 'carrinho' },
  { code: 'yt26', name: 'Texto do ano para 2026', publicationReference: 'Letreiro Anual 2026', category: 'Letreiros', type: 'display' },

  // Folhetos / Temáticos
  { code: 'hpT-dth', name: 'Será Que as Pessoas Que Amamos Voltarão a Viver? [horizontal]', publicationReference: 'Folheto — Será Que as Pessoas Que Amamos Voltarão a Viver? (T-dth-T)', category: 'Esperança', type: 'display' },
  { code: 'vpT-dth', name: 'Será Que as Pessoas Que Amamos Voltarão a Viver? [vertical]', publicationReference: 'Folheto — Será Que as Pessoas Que Amamos Voltarão a Viver? (T-dth-T)', category: 'Esperança', type: 'carrinho' },
  { code: 'hpT-fam', name: 'Como ter uma família feliz? [horizontal]', publicationReference: 'Folheto — Como Ter uma Família Feliz? (T-fam-T)', category: 'Família', type: 'display' },
  { code: 'vpT-fam', name: 'Como ter uma família feliz? [vertical]', publicationReference: 'Folheto — Como Ter uma Família Feliz? (T-fam-T)', category: 'Família', type: 'carrinho' },
  { code: 'hpT-ftr', name: 'É Possível Viver Feliz para Sempre? [horizontal]', publicationReference: 'Folheto — É Possível Viver Feliz para Sempre? (T-ftr-T)', category: 'Esperança', type: 'display' },
  { code: 'vpT-ftr', name: 'É Possível Viver Feliz para Sempre? [vertical]', publicationReference: 'Folheto — É Possível Viver Feliz para Sempre? (T-ftr-T)', category: 'Esperança', type: 'carrinho' },
  { code: 'hpftr', name: 'Como você vê o futuro? [horizontal]', publicationReference: 'Folheto — Como Você Vê o Futuro? (ftr-T)', category: 'Esperança', type: 'display' },
  { code: 'vpftr', name: 'Como você vê o futuro? [vertical]', publicationReference: 'Folheto — Como Você Vê o Futuro? (ftr-T)', category: 'Esperança', type: 'carrinho' },
  { code: 'hpT-god', name: 'Quem É o Verdadeiro Deus? [horizontal]', publicationReference: 'Folheto — Quem É o Verdadeiro Deus? (T-god-T)', category: 'Deus', type: 'display' },
  { code: 'vpT-god', name: 'Quem É o Verdadeiro Deus? [vertical]', publicationReference: 'Folheto — Quem É o Verdadeiro Deus? (T-god-T)', category: 'Deus', type: 'carrinho' },
  { code: 'hpT-jss', name: 'Os Conselhos de Jesus Funcionam Hoje? [horizontal]', publicationReference: 'Folheto — Os Conselhos de Jesus Funcionam Hoje? (T-jss-T)', category: 'Jesus', type: 'display' },
  { code: 'vpT-jss', name: 'Os Conselhos de Jesus Funcionam Hoje? [vertical]', publicationReference: 'Folheto — Os Conselhos de Jesus Funcionam Hoje? (T-jss-T)', category: 'Jesus', type: 'carrinho' },
  { code: 'hpT-kng', name: 'Como o Reino de Deus vai resolver nossos problemas? [horizontal]', publicationReference: 'Folheto — Como o Reino de Deus Vai Resolver Nossos Problemas? (T-kng-T)', category: 'Reino de Deus', type: 'display' },
  { code: 'vpT-kng', name: 'Como o Reino de Deus vai resolver nossos problemas? [vertical]', publicationReference: 'Folheto — Como o Reino de Deus Vai Resolver Nossos Problemas? (T-kng-T)', category: 'Reino de Deus', type: 'carrinho' },
  { code: 'hpT-pry', name: 'Alguém Ouve Nossas Orações? [horizontal]', publicationReference: 'Folheto — Alguém Ouve Nossas Orações? (T-pry-T)', category: 'Oração', type: 'display' },
  { code: 'vpT-pry', name: 'Alguém Ouve Nossas Orações? [vertical]', publicationReference: 'Folheto — Alguém Ouve Nossas Orações? (T-pry-T)', category: 'Oração', type: 'carrinho' },
  { code: 'hpT-rlg', name: 'Deus Aprova Todas as Religiões? [horizontal]', publicationReference: 'Folheto — Deus Aprova Todas as Religiões? (T-rlg-T)', category: 'Religião', type: 'display' },
  { code: 'vpT-rlg', name: 'Deus Aprova Todas as Religiões? [vertical]', publicationReference: 'Folheto — Deus Aprova Todas as Religiões? (T-rlg-T)', category: 'Religião', type: 'carrinho' },
  { code: 'hpT-sfr', name: 'A dor e a tristeza vão acabar algum dia? [horizontal]', publicationReference: 'Folheto — A Dor e a Tristeza Vão Acabar Algum Dia? (T-sfr-T)', category: 'Esperança', type: 'display' },
  { code: 'vpT-sfr', name: 'A dor e a tristeza vão acabar algum dia? [vertical]', publicationReference: 'Folheto — A Dor e a Tristeza Vão Acabar Algum Dia? (T-sfr-T)', category: 'Esperança', type: 'carrinho' },

  // Despertai! (Horizontais e Verticais docs.jw.org)
  { code: 'iss-hpg-202611', name: 'Despertai!, N.º 1 2026 [horizontal]', publicationReference: 'Despertai! N.º 1 2026', category: 'Despertai!', type: 'carrinho' },
  { code: 'iss-vpg-202611', name: 'Despertai!, N.º 1 2026 [vertical]', publicationReference: 'Despertai! N.º 1 2026', category: 'Despertai!', type: 'carrinho' },
  { code: 'iss-hpg-202511', name: 'Despertai!, N.º 1 2025 [horizontal]', publicationReference: 'Despertai! N.º 1 2025', category: 'Despertai!', type: 'carrinho' },
  { code: 'iss-vpg-202511', name: 'Despertai!, N.º 1 2025 [vertical]', publicationReference: 'Despertai! N.º 1 2025', category: 'Despertai!', type: 'carrinho' },
  { code: 'iss-hpg-202411', name: 'Despertai!, N.º 1 2024 [horizontal]', publicationReference: 'Despertai! N.º 1 2024', category: 'Despertai!', type: 'carrinho' },
  { code: 'iss-vpg-202411', name: 'Despertai!, N.º 1 2024 [vertical]', publicationReference: 'Despertai! N.º 1 2024', category: 'Despertai!', type: 'carrinho' },
  { code: 'iss-hpg-202311', name: 'Despertai!, N.º 1 2023 [horizontal]', publicationReference: 'Despertai! N.º 1 2023', category: 'Despertai!', type: 'carrinho' },
  { code: 'iss-vpg-202311', name: 'Despertai!, N.º 1 2023 [vertical]', publicationReference: 'Despertai! N.º 1 2023', category: 'Despertai!', type: 'carrinho' },
  { code: 'iss-hpg-202207', name: 'Despertai!, N.º 1 2022 [horizontal]', publicationReference: 'Despertai! N.º 1 2022', category: 'Despertai!', type: 'carrinho' },
  { code: 'iss-vpg-202207', name: 'Despertai!, N.º 1 2022 [vertical]', publicationReference: 'Despertai! N.º 1 2022', category: 'Despertai!', type: 'carrinho' },
  { code: 'iss-hpg-202111', name: 'Despertai!, N.º 3 2021 [horizontal]', publicationReference: 'Despertai! N.º 3 2021', category: 'Despertai!', type: 'carrinho' },
  { code: 'iss-vpg-202111', name: 'Despertai!, N.º 3 2021 [vertical]', publicationReference: 'Despertai! N.º 3 2021', category: 'Despertai!', type: 'carrinho' },
  { code: 'iss-hpg-202107', name: 'Despertai!, N.º 2 2021 [horizontal]', publicationReference: 'Despertai! N.º 2 2021', category: 'Despertai!', type: 'carrinho' },
  { code: 'iss-vpg-202107', name: 'Despertai!, N.º 2 2021 [vertical]', publicationReference: 'Despertai! N.º 2 2021', category: 'Despertai!', type: 'carrinho' },
  { code: 'iss-hpg-202103', name: 'Awake!, No. 1 2021 [horizontal]', publicationReference: 'Awake! No. 1 2021 (English)', category: 'Despertai!', type: 'carrinho' },
  { code: 'iss-vpg-202103', name: 'Awake!, No. 1 2021 [vertical]', publicationReference: 'Awake! No. 1 2021 (English)', category: 'Despertai!', type: 'carrinho' },
  { code: 'iss-hpg-202011', name: 'Despertai!, N.º 3 2020 [horizontal]', publicationReference: 'Despertai! N.º 3 2020', category: 'Despertai!', type: 'carrinho' },
  { code: 'iss-vpg-202011', name: 'Despertai!, N.º 3 2020 [vertical]', publicationReference: 'Despertai! N.º 3 2020', category: 'Despertai!', type: 'carrinho' },
  { code: 'iss-hpg-202007', name: 'Despertai!, N.º 2 2020 [horizontal]', publicationReference: 'Despertai! N.º 2 2020', category: 'Despertai!', type: 'carrinho' },
  { code: 'iss-vpg-202007', name: 'Despertai!, N.º 2 2020 [vertical]', publicationReference: 'Despertai! N.º 2 2020', category: 'Despertai!', type: 'carrinho' },
  { code: 'iss-hpg-202003', name: 'Despertai!, N.º 1 2020 [horizontal]', publicationReference: 'Despertai! N.º 1 2020', category: 'Despertai!', type: 'carrinho' },
  { code: 'iss-vpg-202003', name: 'Despertai!, N.º 1 2020 [vertical]', publicationReference: 'Despertai! N.º 1 2020', category: 'Despertai!', type: 'carrinho' },
  { code: 'iss-hpg-201911', name: 'Despertai!, N.º 3 2019 [horizontal]', publicationReference: 'Despertai! N.º 3 2019', category: 'Despertai!', type: 'carrinho' },
  { code: 'iss-vpg-201911', name: 'Despertai!, N.º 3 2019 [vertical]', publicationReference: 'Despertai! N.º 3 2019', category: 'Despertai!', type: 'carrinho' },
  { code: 'iss-hpg-201907', name: 'Despertai!, N.º 2 2019 [horizontal]', publicationReference: 'Despertai! N.º 2 2019', category: 'Despertai!', type: 'carrinho' },
  { code: 'iss-vpg-201907', name: 'Despertai!, N.º 2 2019 [vertical]', publicationReference: 'Despertai! N.º 2 2019', category: 'Despertai!', type: 'carrinho' },
  { code: 'iss-hpg-201903', name: 'Despertai!, N.º 1 2019 [horizontal]', publicationReference: 'Despertai! N.º 1 2019', category: 'Despertai!', type: 'carrinho' },
  { code: 'iss-vpg-201903', name: 'Despertai!, N.º 1 2019 [vertical]', publicationReference: 'Despertai! N.º 1 2019', category: 'Despertai!', type: 'carrinho' },
  { code: 'iss-hpg-201811', name: 'Despertai!, N.º 3 2018 [horizontal]', publicationReference: 'Despertai! N.º 3 2018', category: 'Despertai!', type: 'carrinho' },
  { code: 'iss-vpg-201811', name: 'Despertai!, N.º 3 2018 [vertical]', publicationReference: 'Despertai! N.º 3 2018', category: 'Despertai!', type: 'carrinho' },
  { code: 'iss-hpg-201807', name: 'Despertai!, N.º 2 2018 [horizontal]', publicationReference: 'Despertai! N.º 2 2018', category: 'Despertai!', type: 'carrinho' },
  { code: 'iss-vpg-201807', name: 'Despertai!, N.º 2 2018 [vertical]', publicationReference: 'Despertai! N.º 2 2018', category: 'Despertai!', type: 'carrinho' },
  { code: 'iss-hpg-201803', name: 'Despertai!, N.° 1 2018 [horizontal]', publicationReference: 'Despertai! N.º 1 2018', category: 'Despertai!', type: 'carrinho' },
  { code: 'iss-vpg-201803', name: 'Despertai!, N.° 1 2018 [vertical]', publicationReference: 'Despertai! N.º 1 2018', category: 'Despertai!', type: 'carrinho' },

  // A Sentinela (Horizontais e Verticais docs.jw.org)
  { code: 'iss-hpwp-202609', name: 'A Sentinela, Nº 1 2026 [horizontal]', publicationReference: 'A Sentinela N.º 1 2026', category: 'A Sentinela', type: 'carrinho' },
  { code: 'iss-vpwp-202609', name: 'A Sentinela, Nº 1 2026 [vertical]', publicationReference: 'A Sentinela N.º 1 2026', category: 'A Sentinela', type: 'carrinho' },
  { code: 'iss-hpwp-202509', name: 'A Sentinela, N.º 1 2025 [horizontal]', publicationReference: 'A Sentinela N.º 1 2025', category: 'A Sentinela', type: 'carrinho' },
  { code: 'iss-vpwp-202509', name: 'A Sentinela, N.º 1 2025 [vertical]', publicationReference: 'A Sentinela N.º 1 2025', category: 'A Sentinela', type: 'carrinho' },
  { code: 'iss-hpwp-202407', name: 'A Sentinela, N.º 1 2024 [horizontal]', publicationReference: 'A Sentinela N.º 1 2024', category: 'A Sentinela', type: 'carrinho' },
  { code: 'iss-vpwp-202407', name: 'A Sentinela, N.º 1 2024 [vertical]', publicationReference: 'A Sentinela N.º 1 2024', category: 'A Sentinela', type: 'carrinho' },
  { code: 'iss-hpwp-202305', name: 'A Sentinela, N.º 1 2023 [horizontal]', publicationReference: 'A Sentinela N.º 1 2023', category: 'A Sentinela', type: 'carrinho' },
  { code: 'iss-vpwp-202305', name: 'A Sentinela, N.º 1 2023 [vertical]', publicationReference: 'A Sentinela N.º 1 2023', category: 'A Sentinela', type: 'carrinho' },
  { code: 'iss-hpwp-202205', name: 'A Sentinela, N.º 1 2022 [horizontal]', publicationReference: 'A Sentinela N.º 1 2022', category: 'A Sentinela', type: 'carrinho' },
  { code: 'iss-vpwp-202205', name: 'A Sentinela, N.º 1 2022 [vertical]', publicationReference: 'A Sentinela N.º 1 2022', category: 'A Sentinela', type: 'carrinho' },
  { code: 'iss-hpwp-202109', name: 'A Sentinela, N.º 3 2021 [horizontal]', publicationReference: 'A Sentinela N.º 3 2021', category: 'A Sentinela', type: 'carrinho' },
  { code: 'iss-vpwp-202109', name: 'A Sentinela, N.º 3 2021 [vertical]', publicationReference: 'A Sentinela N.º 3 2021', category: 'A Sentinela', type: 'carrinho' },
  { code: 'iss-hpwp-202105', name: 'A Sentinela, N.º 2 2021 [horizontal]', publicationReference: 'A Sentinela N.º 2 2021', category: 'A Sentinela', type: 'carrinho' },
  { code: 'iss-vpwp-202105', name: 'A Sentinela, N.º 2 2021 [vertical]', publicationReference: 'A Sentinela N.º 2 2021', category: 'A Sentinela', type: 'carrinho' },
  { code: 'iss-hpwp-202101', name: 'A Sentinela, N.º 1 2021 [horizontal]', publicationReference: 'A Sentinela N.º 1 2021', category: 'A Sentinela', type: 'carrinho' },
  { code: 'iss-vpwp-202101', name: 'A Sentinela, N.º 1 2021 [vertical]', publicationReference: 'A Sentinela N.º 1 2021', category: 'A Sentinela', type: 'carrinho' },
  { code: 'iss-hpwp-202009', name: 'A Sentinela, N.º 3 2020 [horizontal]', publicationReference: 'A Sentinela N.º 3 2020', category: 'A Sentinela', type: 'carrinho' },
  { code: 'iss-vpwp-202009', name: 'A Sentinela, N.º 3 2020 [vertical]', publicationReference: 'A Sentinela N.º 3 2020', category: 'A Sentinela', type: 'carrinho' },
  { code: 'iss-hpwp-202005', name: 'A Sentinela, N.º 2 2020 [horizontal]', publicationReference: 'A Sentinela N.º 2 2020', category: 'A Sentinela', type: 'carrinho' },
  { code: 'iss-vpwp-202005', name: 'A Sentinela, N.º 2 2020 [vertical]', publicationReference: 'A Sentinela N.º 2 2020', category: 'A Sentinela', type: 'carrinho' },
  { code: 'iss-hpwp-202001', name: 'A Sentinela, N.º 1 2020 [horizontal]', publicationReference: 'A Sentinela N.º 1 2020', category: 'A Sentinela', type: 'carrinho' },
  { code: 'iss-vpwp-202001', name: 'A Sentinela, N.º 1 2020 [vertical]', publicationReference: 'A Sentinela N.º 1 2020', category: 'A Sentinela', type: 'carrinho' },
  { code: 'iss-hpwp-201909', name: 'A Sentinela, N.º 3 2019 [horizontal]', publicationReference: 'A Sentinela N.º 3 2019', category: 'A Sentinela', type: 'carrinho' },
  { code: 'iss-vpwp-201909', name: 'A Sentinela, N.º 3 2019 [vertical]', publicationReference: 'A Sentinela N.º 3 2019', category: 'A Sentinela', type: 'carrinho' },
  { code: 'iss-hpwp-201905', name: 'A Sentinela, N.º 2 2019 [horizontal]', publicationReference: 'A Sentinela N.º 2 2019', category: 'A Sentinela', type: 'carrinho' },
  { code: 'iss-vpwp-201905', name: 'A Sentinela, N.º 2 2019 [vertical]', publicationReference: 'A Sentinela N.º 2 2019', category: 'A Sentinela', type: 'carrinho' },
  { code: 'iss-hpwp-201901', name: 'A Sentinela, N.º 1 2019 [horizontal]', publicationReference: 'A Sentinela N.º 1 2019', category: 'A Sentinela', type: 'carrinho' },
  { code: 'iss-vpwp-201901', name: 'A Sentinela, N.º 1 2019 [vertical]', publicationReference: 'A Sentinela N.º 1 2019', category: 'A Sentinela', type: 'carrinho' },
  { code: 'iss-hpwp-201809', name: 'A Sentinela, N.° 3 2018 [horizontal]', publicationReference: 'A Sentinela N.º 3 2018', category: 'A Sentinela', type: 'carrinho' },
  { code: 'iss-vpwp-201809', name: 'A Sentinela, N.º 3 2018 [vertical]', publicationReference: 'A Sentinela N.º 3 2018', category: 'A Sentinela', type: 'carrinho' },
  { code: 'iss-hpwp-201805', name: 'A Sentinela, N.º 2 2018 [horizontal]', publicationReference: 'A Sentinela N.º 2 2018', category: 'A Sentinela', type: 'carrinho' },
  { code: 'iss-vpwp-201805', name: 'A Sentinela, N.° 2 2018 [vertical]', publicationReference: 'A Sentinela N.º 2 2018', category: 'A Sentinela', type: 'carrinho' },
  { code: 'iss-hpwp-201801', name: 'A Sentinela, N.º 1 2018 [horizontal]', publicationReference: 'A Sentinela N.º 1 2018', category: 'A Sentinela', type: 'carrinho' },
  { code: 'iss-vpwp-201801', name: 'A Sentinela, N.º 1 2018 [vertical]', publicationReference: 'A Sentinela N.º 1 2018', category: 'A Sentinela', type: 'carrinho' },

  // Mapeamentos com prefixo mvp e sufixo -T (my.jw.org)
  { code: 'mvpT-dth-T', name: 'Será Que as Pessoas Que Amamos Voltarão a Viver?', publicationReference: 'Folheto — Será Que as Pessoas Que Amamos Voltarão a Viver? (T-dth-T)', category: 'Esperança', type: 'carrinho' },
  { code: 'mvpT-dth-T Af', name: 'Será Que as Pessoas Que Amamos Voltarão a Viver? (Africana)', publicationReference: 'Folheto — Será Que as Pessoas Que Amamos Voltarão a Viver? (T-dth-T Af)', category: 'Esperança', type: 'carrinho' },
  { code: 'mvpT-fam-T', name: 'Como Ter uma Família Feliz?', publicationReference: 'Folheto — Como Ter uma Família Feliz? (T-fam-T)', category: 'Família', type: 'carrinho' },
  { code: 'mvpT-ftr-T', name: 'É Possível Viver Feliz para Sempre?', publicationReference: 'Folheto — É Possível Viver Feliz para Sempre? (T-ftr-T)', category: 'Esperança', type: 'carrinho' },
  { code: 'mvpT-god-T', name: 'Quem É o Verdadeiro Deus?', publicationReference: 'Folheto — Quem É o Verdadeiro Deus? (T-god-T)', category: 'Deus', type: 'carrinho' },
  { code: 'mvpT-jss-T', name: 'Os Conselhos de Jesus Funcionam Hoje?', publicationReference: 'Folheto — Os Conselhos de Jesus Funcionam Hoje? (T-jss-T)', category: 'Jesus', type: 'carrinho' },
  { code: 'mvpT-kng-T', name: 'Como o Reino de Deus Vai Resolver Nossos Problemas?', publicationReference: 'Folheto — Como o Reino de Deus Vai Resolver Nossos Problemas? (T-kng-T)', category: 'Reino de Deus', type: 'carrinho' },
  { code: 'mvpT-kng-T Af', name: 'Como o Reino de Deus Vai Resolver Nossos Problemas? (Africana)', publicationReference: 'Folheto — Como o Reino de Deus Vai Resolver Nossos Problemas? (T-kng-T Af)', category: 'Reino de Deus', type: 'carrinho' },
  { code: 'mvpT-pry-T', name: 'Alguém Ouve Nossas Orações?', publicationReference: 'Folheto — Alguém Ouve Nossas Orações? (T-pry-T)', category: 'Oração', type: 'carrinho' },
  { code: 'mvpT-pry-T Af', name: 'Alguém Ouve Nossas Orações? (Africana)', publicationReference: 'Folheto — Alguém Ouve Nossas Orações? (T-pry-T Af)', category: 'Oração', type: 'carrinho' },
  { code: 'mvpT-rlg-T', name: 'Deus Aprova Todas as Religiões?', publicationReference: 'Folheto — Deus Aprova Todas as Religiões? (T-rlg-T)', category: 'Religião', type: 'carrinho' },
  { code: 'mvpT-sfr-T', name: 'A Dor e a Tristeza Vão Acabar Algum Dia?', publicationReference: 'Folheto — A Dor e a Tristeza Vão Acabar Algum Dia? (T-sfr-T)', category: 'Esperança', type: 'carrinho' },
  { code: 'mvpT-sfr-T Af', name: 'A Dor e a Tristeza Vão Acabar Algum Dia? (Africana)', publicationReference: 'Folheto — A Dor e a Tristeza Vão Acabar Algum Dia? (T-sfr-T Af)', category: 'Esperança', type: 'carrinho' },
  { code: 'mvpT-bbl-T', name: 'Como você vê a Bíblia?', publicationReference: 'Folheto — Como Você Vê a Bíblia? (T-bbl-T)', category: 'Bíblia', type: 'carrinho' },
  { code: 'mvpT-wld-T', name: 'Quem realmente governa o mundo?', publicationReference: 'Folheto — Quem Realmente Governa o Mundo? (T-wld-T)', category: 'Mundo', type: 'carrinho' },
  { code: 'mvpT-ded-T', name: 'Será que os mortos podem voltar a viver?', publicationReference: 'Folheto — Será Que os Mortos Podem Voltar a Viver? (T-ded-T)', category: 'Esperança', type: 'carrinho' },
  { code: 'mvpT-ans-T', name: 'Onde encontrar respostas para as grandes perguntas da vida?', publicationReference: 'Folheto — Onde Encontrar Respostas para as Grandes Perguntas da Vida? (T-ans-T)', category: 'Bíblia', type: 'carrinho' },
  { code: 'mvpT-jw-T', name: 'Onde encontrar respostas para perguntas importantes da vida?', publicationReference: 'Folheto — jw.org (T-jw-T)', category: 'Bíblia', type: 'carrinho' },
  { code: 'mvpwp19.2-T', name: 'Você perdeu a alegria de viver?', publicationReference: 'A Sentinela N.º 2 2019', category: 'A Sentinela', type: 'carrinho' },
  { code: 'mvpwp20.2-T', name: 'O que é o Reino de Deus?', publicationReference: 'A Sentinela N.º 2 2020', category: 'A Sentinela', type: 'carrinho' },
  { code: 'mvpwp20.1-T', name: 'Em busca da verdade', publicationReference: 'A Sentinela N.º 1 2020', category: 'A Sentinela', type: 'carrinho' },
  { code: 'mvpwp20.3-T', name: 'Bênçãos eternas de um Deus amoroso', publicationReference: 'A Sentinela N.º 3 2020', category: 'A Sentinela', type: 'carrinho' },
  { code: 'mvpwp21.1-T', name: 'Será que Deus ouve nossas orações?', publicationReference: 'A Sentinela N.º 1 2021', category: 'A Sentinela', type: 'carrinho' },
  { code: 'mvpwp22.1-T', name: 'Como parar o ciclo do ódio', publicationReference: 'A Sentinela N.º 1 2022', category: 'A Sentinela', type: 'carrinho' },
  { code: 'mvpwp19.3-T', name: 'Será que a vida é só isso?', publicationReference: 'A Sentinela N.º 3 2019', category: 'A Sentinela', type: 'carrinho' },
  { code: 'mvpwp21.2-T', name: 'Um mundo melhor está próximo', publicationReference: 'A Sentinela N.º 2 2021', category: 'A Sentinela', type: 'carrinho' },
  { code: 'mvpwp24.1-T', name: 'Como saber o que é certo e errado?', publicationReference: 'A Sentinela N.º 1 2024', category: 'A Sentinela', type: 'carrinho' },
  { code: 'mvpwp19.1-T', name: 'O que você sabe sobre Deus?', publicationReference: 'A Sentinela N.º 1 2019', category: 'A Sentinela', type: 'carrinho' },
  { code: 'mvpwp25.1-T', name: 'O fim das guerras — Como?', publicationReference: 'A Sentinela N.º 1 2025', category: 'A Sentinela', type: 'carrinho' },
  { code: 'mvpwp18.3-T', name: 'Será que Deus se importa com você?', publicationReference: 'A Sentinela N.º 3 2018', category: 'A Sentinela', type: 'carrinho' },
  { code: 'mvpwlc-T', name: 'Como a vida começou?', publicationReference: 'Brochura A Origem da Vida', category: 'Criação', type: 'carrinho' },
  { code: 'mvpffy-T', name: 'Como ter uma família feliz', publicationReference: 'Brochura Sua Família Pode Ser Feliz', category: 'Família', type: 'carrinho' },
  { code: 'mvpfbc2-T Af', name: 'Curso bíblico gratuito (Virtuais)', publicationReference: 'Africana - Virtuais', category: 'Curso Bíblico', type: 'carrinho' },
  { code: 'mvpfbc1-T Af', name: 'Curso bíblico gratuito (Presenciais)', publicationReference: 'Africana - Presenciais', category: 'Curso Bíblico', type: 'carrinho' },
  { code: 'mvpfbc1-T', name: 'Curso bíblico gratuito — Presenciais', publicationReference: 'Brochura Seja Feliz para Sempre!', category: 'Curso Bíblico', type: 'carrinho' },
  { code: 'mvpfbc2-T', name: 'Curso bíblico gratuito — Virtuais', publicationReference: 'Brochura Seja Feliz para Sempre!', category: 'Curso Bíblico', type: 'carrinho' },
  { code: 'mvpg23.1-T', name: 'Será que a Terra vai sobreviver? — Motivos para ter esperança', publicationReference: 'Despertai! N.º 1 2023', category: 'Despertai!', type: 'carrinho' },
  { code: 'mvpg20.1-T', name: 'Como aliviar o estresse', publicationReference: 'Despertai! N.º 1 2020', category: 'Despertai!', type: 'carrinho' },
  { code: 'mvpg19.2-T', name: 'Seis lições para ensinar ao seu filho', publicationReference: 'Despertai! N.º 2 2019', category: 'Despertai!', type: 'carrinho' },
  { code: 'mvpg19.3-T', name: 'A Bíblia pode fazer sua vida ficar melhor?', publicationReference: 'Despertai! N.º 3 2019', category: 'Despertai!', type: 'carrinho' },
  { code: 'mvpg20.3-T', name: 'O preconceito vai acabar?', publicationReference: 'Despertai! N.º 3 2020', category: 'Despertai!', type: 'carrinho' },
  { code: 'mvpg21.1-T', name: 'A sabedoria que leva à felicidade', publicationReference: 'Despertai! N.º 1 2021', category: 'Despertai!', type: 'carrinho' },
  { code: 'mvpg21.3-T', name: 'Faz sentido acreditar num Criador?', publicationReference: 'Despertai! N.º 3 2021', category: 'Despertai!', type: 'carrinho' },
  { code: 'mvpg22.1-T', name: 'Um mundo em crise — O que você pode fazer?', publicationReference: 'Despertai! N.º 1 2022', category: 'Despertai!', type: 'carrinho' },
  { code: 'mvpg21.2-T', name: 'Tecnologia: Quem manda em quem?', publicationReference: 'Despertai! N.º 2 2021', category: 'Despertai!', type: 'carrinho' },
  { code: 'mvpg24.1-T', name: 'O que aconteceu com o respeito?', publicationReference: 'Despertai! N.º 1 2024', category: 'Despertai!', type: 'carrinho' },
  { code: 'mvpg25.1-T', name: '5 dicas para lidar com a alta nos preços', publicationReference: 'Despertai! N.º 1 2025', category: 'Despertai!', type: 'carrinho' },
  { code: 'mvpg26.1-T', name: 'O que fazer se me sinto sozinho?', publicationReference: 'Despertai! N.º 1 2026', category: 'Despertai!', type: 'carrinho' },
  { code: 'hpg26.1-T', name: 'O que fazer se me sinto sozinho?', publicationReference: 'Despertai! N.º 1 2026', category: 'Despertai!', type: 'display' },
  { code: 'mvpg18.2-T', name: '12 segredos para uma família ser feliz', publicationReference: 'Despertai! N.º 2 2018', category: 'Despertai!', type: 'carrinho' },
  { code: 'mvptrs-T', name: 'O que é ser feliz de verdade?', publicationReference: 'Cartaz Magnético', category: 'Felicidade', type: 'carrinho' },
  { code: 'mvpsff-T', name: 'O sofrimento vai ter fim?', publicationReference: 'Folheto — Sofrimento (T-34)', category: 'Esperança', type: 'carrinho' },
  { code: 'mvppce-T', name: 'Vamos ter paz um dia?', publicationReference: 'Folheto — Futuro (T-31)', category: 'Paz', type: 'carrinho' },
  { code: 'mvpnvt-T', name: 'Você está convidado', publicationReference: 'Convite Especial', category: 'Convite', type: 'carrinho' },
];

export type PosterSortOption = 'alpha-asc' | 'alpha-desc' | 'date-desc' | 'date-asc' | 'code-asc';

function getPosterTimestamp(dateVal: unknown): number {
  if (!dateVal) return 0;
  if (typeof dateVal === 'number') return dateVal;
  if (typeof (dateVal as any)?.toDate === 'function') {
    return (dateVal as any).toDate().getTime();
  }
  if (typeof (dateVal as any)?.toMillis === 'function') {
    return (dateVal as any).toMillis();
  }
  if (typeof (dateVal as any)?.seconds === 'number') {
    return (dateVal as any).seconds * 1000;
  }
  const parsed = new Date(dateVal as string).getTime();
  return isNaN(parsed) ? 0 : parsed;
}

/**
 * Ordena os cartazes de acordo com a opção selecionada (alfabética, data ou código)
 */
export function sortPosters(posters: PosterItem[], sortBy: PosterSortOption): PosterItem[] {
  return [...posters].sort((a, b) => {
    if (sortBy === 'alpha-asc') {
      return a.name.localeCompare(b.name, 'pt-BR');
    }
    if (sortBy === 'alpha-desc') {
      return b.name.localeCompare(a.name, 'pt-BR');
    }
    if (sortBy === 'date-desc') {
      const timeB = getPosterTimestamp(b.createdAt);
      const timeA = getPosterTimestamp(a.createdAt);
      if (timeB !== timeA) return timeB - timeA;
      return a.name.localeCompare(b.name, 'pt-BR');
    }
    if (sortBy === 'date-asc') {
      const timeA = getPosterTimestamp(a.createdAt);
      const timeB = getPosterTimestamp(b.createdAt);
      if (timeA !== timeB) return timeA - timeB;
      return a.name.localeCompare(b.name, 'pt-BR');
    }
    if (sortBy === 'code-asc') {
      return a.code.localeCompare(b.code, 'pt-BR', { numeric: true });
    }
    return 0;
  });
}

export interface PosterDisplaySuggestion {
  id: string;
  code: string;
  displayPeriod: string; // Ex: "Maio de 2027 – junho de 2027"
  deadlineDate?: string; // Ex: "21 de outubro de 2026"
  quantity: number;
  insertedBy?: string; // Ex: "Filial", "Averton Silva Dias"
  insertedAt?: string; // Ex: "16 de maio de 2026", "9 de junho de 2025"
  isFuture?: boolean;
  isPastDeadline?: boolean;
  categoryTag?: string; // Ex: "Números futuros"
  statusNote?: string; // Ex: "Não pode ser alterado. A data-limite é no passado."
}

export const POSTER_DISPLAY_SUGGESTIONS: PosterDisplaySuggestion[] = [
  // 2026
  {
    id: 'sug-mvpwp18.3-t',
    code: 'mvpwp18.3-T',
    displayPeriod: 'Janeiro de 2026 – fevereiro de 2026',
    quantity: 1,
  },
  {
    id: 'sug-mvpg20.1-t',
    code: 'mvpg20.1-T',
    displayPeriod: 'Março de 2026 – abril de 2026',
    quantity: 1,
  },
  {
    id: 'sug-mvpwp19.2-t',
    code: 'mvpwp19.2-T',
    displayPeriod: 'Maio de 2026 – junho de 2026',
    quantity: 1,
  },
  {
    id: 'sug-mvpg18.2-t',
    code: 'mvpg18.2-T',
    displayPeriod: 'Julho de 2026 – agosto de 2026',
    quantity: 1,
  },
  {
    id: 'sug-mvpwp26.1-t',
    code: 'mvpwp26.1-T',
    displayPeriod: 'Setembro de 2026 – outubro de 2026',
    quantity: 1,
  },
  {
    id: 'sug-mvpg26.1-t',
    code: 'mvpg26.1-T',
    displayPeriod: 'Novembro de 2026 – dezembro de 2026',
    quantity: 1,
  },
  // 2027
  {
    id: 'sug-mvpwp23.1-t',
    code: 'mvpwp23.1-T',
    displayPeriod: 'Janeiro de 2027 – fevereiro de 2027',
    quantity: 0,
  },
  {
    id: 'sug-mvpg20.2-t',
    code: 'mvpg20.2-T',
    displayPeriod: 'Março de 2027 – abril de 2027',
    quantity: 0,
  },
  {
    id: 'sug-mvpwp27.1-t',
    code: 'mvpwp27.1-T',
    displayPeriod: 'Maio de 2027 – junho de 2027',
    quantity: 1,
  },
  {
    id: 'sug-mvpg22.1-t',
    code: 'mvpg22.1-T',
    displayPeriod: 'Julho de 2027 – agosto de 2027',
    quantity: 0,
  },
  {
    id: 'sug-mvpwp21.3-t',
    code: 'mvpwp21.3-T',
    displayPeriod: 'Setembro de 2027 – outubro de 2027',
    quantity: 1,
  },
  {
    id: 'sug-mvpg27.1-t',
    code: 'mvpg27.1-T',
    displayPeriod: 'Novembro de 2027 – dezembro de 2027',
    quantity: 1,
  },
];

const MONTH_INDEX_MAP: Record<string, number> = {
  janeiro: 0,
  fevereiro: 1,
  março: 2,
  marco: 2,
  abril: 3,
  maio: 4,
  junho: 5,
  julho: 6,
  agosto: 7,
  setembro: 8,
  outubro: 9,
  novembro: 10,
  dezembro: 11,
};

/**
 * Analisa o período textual de uma sugestão (ex: "Novembro de 2026 – dezembro de 2026")
 * e determina se está à frente da data atual (futura/próxima), em exibição (atual) ou concluída (passada).
 */
export function parseSuggestionPeriod(displayPeriod: string, refDate: Date = new Date()) {
  const normalized = (displayPeriod || '').toLowerCase();
  
  const monthRegex = /(janeiro|fevereiro|março|marco|abril|maio|junho|julho|agosto|setembro|outubro|novembro|dezembro)/gi;
  const yearRegex = /\b(20\d{2})\b/g;

  const monthMatches: string[] = [];
  let m: RegExpExecArray | null;
  while ((m = monthRegex.exec(normalized)) !== null) {
    monthMatches.push(m[1].toLowerCase());
  }

  const yearMatches: number[] = [];
  let y: RegExpExecArray | null;
  while ((y = yearRegex.exec(normalized)) !== null) {
    yearMatches.push(parseInt(y[1], 10));
  }

  const currentYear = refDate.getFullYear();
  const startYear = yearMatches[0] || currentYear;
  const endYear = yearMatches[1] || yearMatches[0] || currentYear;

  const startMonthIdx = monthMatches[0] !== undefined ? MONTH_INDEX_MAP[monthMatches[0]] ?? 0 : 0;
  const endMonthIdx = monthMatches[1] !== undefined ? MONTH_INDEX_MAP[monthMatches[1]] ?? startMonthIdx : startMonthIdx;

  const startDate = new Date(startYear, startMonthIdx, 1, 0, 0, 0, 0);
  const endDate = new Date(endYear, endMonthIdx + 1, 0, 23, 59, 59, 999);

  const startOfToday = new Date(refDate.getFullYear(), refDate.getMonth(), refDate.getDate(), 0, 0, 0, 0);
  const endOfToday = new Date(refDate.getFullYear(), refDate.getMonth(), refDate.getDate(), 23, 59, 59, 999);

  const isPast = endDate.getTime() < startOfToday.getTime();
  const isStrictlyFuture = startDate.getTime() > endOfToday.getTime();
  const isCurrent = !isPast && !isStrictlyFuture;
  // Períodos com datas à frente da data atual (inclui o período atual em andamento e todos os períodos futuros)
  const isFuture = endDate.getTime() >= startOfToday.getTime();

  return {
    startDate,
    endDate,
    isFuture,
    isStrictlyFuture,
    isCurrent,
    isPast,
    startYear,
    endYear,
  };
}

export function getPosterSuggestionStatus(sug: PosterDisplaySuggestion, refDate: Date = new Date()) {
  const period = parseSuggestionPeriod(sug.displayPeriod, refDate);
  return {
    ...sug,
    isFuture: period.isFuture,
    isPastDeadline: period.isPast,
    isCurrent: period.isCurrent,
    isStrictlyFuture: period.isStrictlyFuture,
    period,
  };
}

