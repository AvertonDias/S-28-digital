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

export interface ResolvedPublication {
  code: string;
  cleanCode: string;
  name: string;
  publicationReference?: string;
  imageUrl: string;
  foundInDatabase: boolean;
}

/**
 * Limpa o código do cartaz removendo prefixos usuais como mvp-, cp-, mp-, dsp-, etc.
 * e sufixos de idioma do my.jw.org como -T, -T Af, etc.
 * Exemplo: 'mvpwp20.1-T' -> 'wp20.1', 'mvpfbc1-T Af' -> 'fbc1-af', 'mvpT-sfr-T' -> 't-sfr'
 */
export function cleanPosterCode(rawCode: string): string {
  if (!rawCode) return '';
  // Trata cópias diretas do portal com pipe (ex: "mvpwp19.2-T | Português (Brasil)")
  let str = rawCode.split('|')[0].trim().toLowerCase();
  
  // Detecta gravuras especiais, como variante africana
  const isAf = /\baf\b/i.test(str);

  str = str
    .replace(/^(mvp|cp|mp|dsp|disp|display|cart|carrinho)[-_\s]*/i, '')
    .replace(/[-_\s]+t(\s+af)?$/i, '')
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
  // Folhetos Oficiais jw.org (códigos t-* e mnemônicos do WOL / jw.org)
  't-ftr': 'https://cms-imgp.jw-cdn.org/img/p/t-ftr/T/pt/t-ftr_T_lg.jpg',
  'ftr': 'https://cms-imgp.jw-cdn.org/img/p/t-ftr/T/pt/t-ftr_T_lg.jpg',
  't-31': 'https://cms-imgp.jw-cdn.org/img/p/t-ftr/T/pt/t-ftr_T_lg.jpg',
  't31': 'https://cms-imgp.jw-cdn.org/img/p/t-ftr/T/pt/t-ftr_T_lg.jpg',
  '7131': 'https://cms-imgp.jw-cdn.org/img/p/t-ftr/T/pt/t-ftr_T_lg.jpg',

  't-sfr': 'https://cms-imgp.jw-cdn.org/img/p/t-sfr/T/pt/t-sfr_T_lg.jpg',
  'sfr': 'https://cms-imgp.jw-cdn.org/img/p/t-sfr/T/pt/t-sfr_T_lg.jpg',
  'sff': 'https://cms-imgp.jw-cdn.org/img/p/t-sfr/T/pt/t-sfr_T_lg.jpg',
  't-34': 'https://cms-imgp.jw-cdn.org/img/p/t-sfr/T/pt/t-sfr_T_lg.jpg',
  't34': 'https://cms-imgp.jw-cdn.org/img/p/t-sfr/T/pt/t-sfr_T_lg.jpg',
  '7134': 'https://cms-imgp.jw-cdn.org/img/p/t-sfr/T/pt/t-sfr_T_lg.jpg',

  't-fam': 'https://cms-imgp.jw-cdn.org/img/p/t-fam/T/pt/t-fam_T_lg.jpg',
  'fam': 'https://cms-imgp.jw-cdn.org/img/p/t-fam/T/pt/t-fam_T_lg.jpg',
  't-32': 'https://cms-imgp.jw-cdn.org/img/p/t-fam/T/pt/t-fam_T_lg.jpg',
  't32': 'https://cms-imgp.jw-cdn.org/img/p/t-fam/T/pt/t-fam_T_lg.jpg',
  '7132': 'https://cms-imgp.jw-cdn.org/img/p/t-fam/T/pt/t-fam_T_lg.jpg',

  't-kng': 'https://cms-imgp.jw-cdn.org/img/p/t-kng/T/pt/t-kng_T_lg.jpg',
  'kng': 'https://cms-imgp.jw-cdn.org/img/p/t-kng/T/pt/t-kng_T_lg.jpg',
  't-36': 'https://cms-imgp.jw-cdn.org/img/p/t-kng/T/pt/t-kng_T_lg.jpg',
  't36': 'https://cms-imgp.jw-cdn.org/img/p/t-kng/T/pt/t-kng_T_lg.jpg',
  '7136': 'https://cms-imgp.jw-cdn.org/img/p/t-kng/T/pt/t-kng_T_lg.jpg',

  't-bbl': 'https://cms-imgp.jw-cdn.org/img/p/t-bbl/T/pt/t-bbl_T_lg.jpg',
  'bbl': 'https://cms-imgp.jw-cdn.org/img/p/t-bbl/T/pt/t-bbl_T_lg.jpg',
  't-30': 'https://cms-imgp.jw-cdn.org/img/p/t-bbl/T/pt/t-bbl_T_lg.jpg',
  't30': 'https://cms-imgp.jw-cdn.org/img/p/t-bbl/T/pt/t-bbl_T_lg.jpg',
  '7130': 'https://cms-imgp.jw-cdn.org/img/p/t-bbl/T/pt/t-bbl_T_lg.jpg',

  't-wld': 'https://cms-imgp.jw-cdn.org/img/p/t-wld/T/pt/t-wld_T_lg.jpg',
  'wld': 'https://cms-imgp.jw-cdn.org/img/p/t-wld/T/pt/t-wld_T_lg.jpg',
  't-33': 'https://cms-imgp.jw-cdn.org/img/p/t-wld/T/pt/t-wld_T_lg.jpg',
  't33': 'https://cms-imgp.jw-cdn.org/img/p/t-wld/T/pt/t-wld_T_lg.jpg',
  '7133': 'https://cms-imgp.jw-cdn.org/img/p/t-wld/T/pt/t-wld_T_lg.jpg',

  't-ded': 'https://cms-imgp.jw-cdn.org/img/p/t-ded/T/pt/t-ded_T_lg.jpg',
  'ded': 'https://cms-imgp.jw-cdn.org/img/p/t-ded/T/pt/t-ded_T_lg.jpg',
  't-dth': 'https://cms-imgp.jw-cdn.org/img/p/t-ded/T/pt/t-ded_T_lg.jpg',
  'dth': 'https://cms-imgp.jw-cdn.org/img/p/t-ded/T/pt/t-ded_T_lg.jpg',
  't-35': 'https://cms-imgp.jw-cdn.org/img/p/t-ded/T/pt/t-ded_T_lg.jpg',
  't35': 'https://cms-imgp.jw-cdn.org/img/p/t-ded/T/pt/t-ded_T_lg.jpg',
  '7135': 'https://cms-imgp.jw-cdn.org/img/p/t-ded/T/pt/t-ded_T_lg.jpg',

  't-ans': 'https://cms-imgp.jw-cdn.org/img/p/t-37/T/pt/t-37_T_lg.jpg',
  'ans': 'https://cms-imgp.jw-cdn.org/img/p/t-37/T/pt/t-37_T_lg.jpg',
  't-37': 'https://cms-imgp.jw-cdn.org/img/p/t-37/T/pt/t-37_T_lg.jpg',
  't37': 'https://cms-imgp.jw-cdn.org/img/p/t-37/T/pt/t-37_T_lg.jpg',
  '7137': 'https://cms-imgp.jw-cdn.org/img/p/t-37/T/pt/t-37_T_lg.jpg',

  't-jw': 'https://cms-imgp.jw-cdn.org/img/p/t-jw/T/pt/t-jw_T_lg.jpg',
  'jw': 'https://cms-imgp.jw-cdn.org/img/p/t-jw/T/pt/t-jw_T_lg.jpg',
  't-38': 'https://cms-imgp.jw-cdn.org/img/p/t-jw/T/pt/t-jw_T_lg.jpg',
  't38': 'https://cms-imgp.jw-cdn.org/img/p/t-jw/T/pt/t-jw_T_lg.jpg',
  '7138': 'https://cms-imgp.jw-cdn.org/img/p/t-jw/T/pt/t-jw_T_lg.jpg',

  // Outros cartazes especiais
  'wlc': 'https://cms-imgp.jw-cdn.org/img/p/lf/T/pt/lf_T_lg.jpg',
  'ffy': 'https://cms-imgp.jw-cdn.org/img/p/hf/T/pt/hf_T_lg.jpg',
  'fbc1': 'https://cms-imgp.jw-cdn.org/img/p/lff/T/pt/lff_T_lg.jpg',
  'fbc2': 'https://cms-imgp.jw-cdn.org/img/p/lff/T/pt/lff_T_lg.jpg',
  'fbc1-af': 'https://cms-imgp.jw-cdn.org/img/p/lff/T/pt/lff_T_lg.jpg',
  'fbc2-af': 'https://cms-imgp.jw-cdn.org/img/p/lff/T/pt/lff_T_lg.jpg',
  'trs': 'https://cms-imgp.jw-cdn.org/img/p/lff/T/pt/lff_T_lg.jpg',
  'pce': 'https://cms-imgp.jw-cdn.org/img/p/t-ftr/T/pt/t-ftr_T_lg.jpg',
  'nvt': 'https://cms-imgp.jw-cdn.org/img/p/inv/T/pt/inv_T_lg.jpg',
  'inv': 'https://cms-imgp.jw-cdn.org/img/p/inv/T/pt/inv_T_lg.jpg',
  '7305': 'https://cms-imgp.jw-cdn.org/img/p/inv/T/pt/inv_T_lg.jpg',
};

/**
 * Mapeamento de títulos/temas conhecidos dos cartazes de Testemunho Público (my.jw.org),
 * revistas (A Sentinela e Despertai!), brochuras, livros e folhetos.
 */
export const KNOWN_POSTER_TITLES: Record<string, string> = {
  // Folhetos Oficiais (jw.org / my.jw.org)
  't-ftr': 'Como você imagina o futuro?',
  'ftr': 'Como você imagina o futuro?',
  't-sfr': 'A Dor e a Tristeza Vão Acabar Algum Dia?',
  'sfr': 'A Dor e a Tristeza Vão Acabar Algum Dia?',
  'sff': 'A Dor e a Tristeza Vão Acabar Algum Dia?',
  't-fam': 'Como Ter uma Família Feliz?',
  'fam': 'Como Ter uma Família Feliz?',
  't-kng': 'Como o Reino de Deus Vai Resolver Nossos Problemas?',
  'kng': 'Como o Reino de Deus Vai Resolver Nossos Problemas?',
  't-bbl': 'Como você vê a Bíblia?',
  'bbl': 'Como você vê a Bíblia?',
  't-wld': 'Quem realmente governa o mundo?',
  'wld': 'Quem realmente governa o mundo?',
  't-ded': 'Será que os mortos podem voltar a viver?',
  'ded': 'Será que os mortos podem voltar a viver?',
  't-dth': 'Será que os mortos podem voltar a viver?',
  'dth': 'Será que os mortos podem voltar a viver?',
  't-ans': 'Onde encontrar respostas para as grandes perguntas da vida?',
  'ans': 'Onde encontrar respostas para as grandes perguntas da vida?',
  't-jw': 'Onde encontrar respostas para perguntas importantes da vida?',
  'jw': 'Onde encontrar respostas para perguntas importantes da vida?',

  // Folhetos com códigos numéricos T-30 até T-38
  't-30': 'Como você vê a Bíblia?',
  't-31': 'Como você imagina o futuro?',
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

/**
 * Resolve a publicação e a URL da imagem correspondente ao código do cartaz.
 * Trata códigos como 'mvpwp20.1' -> 'wp20.1' -> https://cms-imgp.jw-cdn.org/img/p/wp/202001/T/pt/wp_T_202001_lg.jpg
 */
export function resolvePosterPublication(rawCode: string, customUrl?: string): ResolvedPublication {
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

  if (!code) {
    return {
      code: '',
      cleanCode: '',
      name: '',
      imageUrl: '',
      foundInDatabase: false,
    };
  }

  // 1. Catálogo oficial dos 38 cartazes do my.jw.org (busca pelo código original ex: mvpwp20.1-T ou código limpo)
  const officialMyJwMatch = OFFICIAL_MY_JW_POSTERS.find((p) => {
    const pCode = p.code.toLowerCase();
    const raw = code.toLowerCase();
    return pCode === raw || cleanPosterCode(p.code) === cleanCode;
  });

  // 2. Imagem Especial do catálogo my.jw.org (folhetos temáticos, convites, cursos e brochuras de carrinho)
  if (POSTER_SPECIAL_IMAGES[cleanCode]) {
    return {
      code,
      cleanCode,
      name: officialMyJwMatch ? officialMyJwMatch.name : (knownTitle || code),
      publicationReference: officialMyJwMatch?.publicationReference || 'Testemunho Público',
      imageUrl: POSTER_SPECIAL_IMAGES[cleanCode],
      foundInDatabase: true,
    };
  }

  // 3. Se for A Sentinela (wpYY.N ou wpYYN)
  const wpRegex = /^wp(\d{2})\.?([1-3])$/i;
  const wpMatch = cleanCode.match(wpRegex);
  if (wpMatch) {
    const yearDigits = wpMatch[1];
    const issueNum = wpMatch[2];
    const yearFull = `20${yearDigits}`;
    const month = getWatchtowerIssueMonth(issueNum);
    const theme = knownTitle || getKnownPosterTitle(`wp${yearDigits}.${issueNum}`) || officialMyJwMatch?.name;
    const magazineName = `A Sentinela N.º ${issueNum} ${yearFull}`;

    // Procura imagem em PlaceHolderImages ou usa URL direta do jw-cdn
    const placeholderImg = PlaceHolderImages.find((img) => {
      const idLower = img.id.toLowerCase();
      return idLower === cleanCode || idLower === `wp${yearDigits}.${issueNum}` || idLower === `wp${yearDigits}${issueNum}`;
    });

    return {
      code,
      cleanCode,
      name: theme || officialMyJwMatch?.name || magazineName,
      publicationReference: magazineName,
      imageUrl: placeholderImg?.imageUrl || `https://cms-imgp.jw-cdn.org/img/p/wp/${yearFull}${month}/T/pt/wp_T_${yearFull}${month}_lg.jpg`,
      foundInDatabase: true,
    };
  }

  // 4. Se for Despertai! (gYY.N ou gYYN)
  const gRegex = /^g(\d{2})\.?([1-3])$/i;
  const gMatch = cleanCode.match(gRegex);
  if (gMatch) {
    const yearDigits = gMatch[1];
    const issueNum = gMatch[2];
    const yearFull = `20${yearDigits}`;
    const month = getAwakeIssueMonth(issueNum);
    const theme = knownTitle || getKnownPosterTitle(`g${yearDigits}.${issueNum}`) || officialMyJwMatch?.name;
    const magazineName = `Despertai! N.º ${issueNum} ${yearFull}`;

    const placeholderImg = PlaceHolderImages.find((img) => {
      const idLower = img.id.toLowerCase();
      return idLower === cleanCode || idLower === `g${yearDigits}.${issueNum}` || idLower === `g${yearDigits}${issueNum}`;
    });

    return {
      code,
      cleanCode,
      name: theme || officialMyJwMatch?.name || magazineName,
      publicationReference: magazineName,
      imageUrl: placeholderImg?.imageUrl || `https://cms-imgp.jw-cdn.org/img/p/g/${yearFull}${month}/T/pt/g_T_${yearFull}${month}_lg.jpg`,
      foundInDatabase: true,
    };
  }

  // 5. Se for Folheto (T-30 até T-38)
  const tractRegex = /^t-?(\d{2})$/i;
  const tractMatch = cleanCode.match(tractRegex);
  if (tractMatch) {
    const tractNum = tractMatch[1];
    const tractKey = `t-${tractNum}`;
    const theme = knownTitle || getKnownPosterTitle(tractKey) || officialMyJwMatch?.name;
    const tractName = `Folheto T-${tractNum}`;

    const placeholderImg = PlaceHolderImages.find((img) => {
      const idLower = img.id.toLowerCase();
      return idLower === cleanCode || idLower === tractKey || idLower === `t${tractNum}`;
    });

    return {
      code,
      cleanCode,
      name: theme || officialMyJwMatch?.name || tractName,
      publicationReference: tractName,
      imageUrl: POSTER_SPECIAL_IMAGES[tractKey] || placeholderImg?.imageUrl || `https://cms-imgp.jw-cdn.org/img/p/t-${tractNum}/T/pt/t-${tractNum}_T_lg.jpg`,
      foundInDatabase: true,
    };
  }

  // 6. Procura diretamente em PlaceHolderImages pelo código limpo ou original
  const directMatch = PlaceHolderImages.find((img) => {
    const idLower = img.id.toLowerCase();
    return idLower === cleanCode || idLower === code.toLowerCase();
  });

  if (directMatch) {
    return {
      code,
      cleanCode,
      name: officialMyJwMatch?.name || knownTitle || directMatch.description,
      publicationReference: officialMyJwMatch?.publicationReference || directMatch.description,
      imageUrl: directMatch.imageUrl,
      foundInDatabase: true,
    };
  }

  // 7. Tenta variação sem ponto ou com hífen (ex: 'wp201' <-> 'wp20.1' ou 't30' <-> 't-30')
  const altCleanCode = cleanCode.includes('.') 
    ? cleanCode.replace('.', '') 
    : cleanCode.replace(/([a-z]+)(\d{2})(\d)/i, '$1$2.$3');

  const altMatch = PlaceHolderImages.find((img) => {
    const idLower = img.id.toLowerCase();
    return idLower === altCleanCode || idLower === cleanCode.replace('-', '');
  });

  if (altMatch) {
    return {
      code,
      cleanCode,
      name: officialMyJwMatch?.name || knownTitle || altMatch.description,
      publicationReference: officialMyJwMatch?.publicationReference || altMatch.description,
      imageUrl: altMatch.imageUrl,
      foundInDatabase: true,
    };
  }

  // 8. Procura em OFFICIAL_PUBLICATIONS
  const officialMatch = OFFICIAL_PUBLICATIONS.find((pub) => {
    if (!pub.abbr && !pub.code) return false;
    const pubAbbr = String(pub.abbr || '').toLowerCase();
    const pubCode = String(pub.code || '').toLowerCase();
    return pubAbbr === cleanCode || pubCode === cleanCode;
  });

  if (officialMatch && officialMatch.imageKey) {
    const targetImageKey = String(officialMatch.imageKey).toLowerCase();
    const imageKeyMatch = PlaceHolderImages.find(
      (img) => img.id.toLowerCase() === targetImageKey
    );
    if (imageKeyMatch) {
      return {
        code,
        cleanCode,
        name: officialMyJwMatch?.name || knownTitle || String(officialMatch.item || ''),
        publicationReference: String(officialMatch.item || ''),
        imageUrl: imageKeyMatch.imageUrl,
        foundInDatabase: true,
      };
    }
  }

  // 9. Fallback padrão jw-cdn para livros e brochuras
  return {
    code,
    cleanCode,
    name: officialMyJwMatch?.name || knownTitle || (officialMatch ? String(officialMatch.item || '') : `Publicação ${cleanCode.toUpperCase()}`),
    publicationReference: officialMyJwMatch?.publicationReference || (officialMatch ? String(officialMatch.item || '') : undefined),
    imageUrl: `https://cms-imgp.jw-cdn.org/img/p/${cleanCode}/T/pt/${cleanCode}_T_lg.jpg`,
    foundInDatabase: Boolean(officialMyJwMatch || knownTitle),
  };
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
  { code: 'mvplff', name: 'Seja Feliz para Sempre! — Um Curso da Bíblia para Você', type: 'carrinho' },
  { code: 'mvpbhs', name: 'O Que a Bíblia Pode Nos Ensinar?', type: 'carrinho' },
  { code: 'mvpth', name: 'Melhore Sua Leitura e Seu Ensino', type: 'display' },
  { code: 'mvplmd', name: 'Ame as Pessoas — Faça Discípulos', type: 'display' },
  { code: 'mvpyp1', name: 'Os Jovens Perguntam — Respostas Práticas (Vol. 1)', type: 'carrinho' },
  { code: 'mvpyp2', name: 'Os Jovens Perguntam — Respostas Práticas (Vol. 2)', type: 'carrinho' },

  // Folhetos Oficiais do jw.org
  { code: 'mvpT-ftr', name: 'Como você imagina o futuro?', type: 'carrinho' },
  { code: 'mvpT-sfr', name: 'A Dor e a Tristeza Vão Acabar Algum Dia?', type: 'carrinho' },
  { code: 'mvpT-fam', name: 'Como Ter uma Família Feliz?', type: 'carrinho' },
  { code: 'mvpT-kng', name: 'Como o Reino de Deus Vai Resolver Nossos Problemas?', type: 'carrinho' },
  { code: 'mvpT-bbl', name: 'Como você vê a Bíblia?', type: 'carrinho' },
  { code: 'mvpT-wld', name: 'Quem realmente governa o mundo?', type: 'carrinho' },
  { code: 'mvpT-ded', name: 'Será que os mortos podem voltar a viver?', type: 'carrinho' },
  { code: 'mvpT-ans', name: 'Onde encontrar respostas para as grandes perguntas da vida?', type: 'carrinho' },
  { code: 'mvpT-jw', name: 'Onde encontrar respostas para perguntas importantes da vida? (jw.org)', type: 'carrinho' },

  // Numeração T-30 a T-37
  { code: 'mvpT-30', name: 'Como você vê a Bíblia?', type: 'carrinho' },
  { code: 'mvpT-31', name: 'Como você imagina o futuro?', type: 'carrinho' },
  { code: 'mvpT-32', name: 'Como Ter uma Família Feliz?', type: 'carrinho' },
  { code: 'mvpT-33', name: 'Quem realmente governa o mundo?', type: 'carrinho' },
  { code: 'mvpT-34', name: 'A Dor e a Tristeza Vão Acabar Algum Dia?', type: 'carrinho' },
  { code: 'mvpT-35', name: 'Será que os mortos podem voltar a viver?', type: 'carrinho' },
  { code: 'mvpT-36', name: 'Como o Reino de Deus Vai Resolver Nossos Problemas?', type: 'carrinho' },
  { code: 'mvpT-37', name: 'Onde encontrar respostas para as grandes perguntas da vida?', type: 'carrinho' },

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
  // Folhetos Oficiais jw.org
  { code: 'mvpT-ftr-T', name: 'Como você imagina o futuro?', publicationReference: 'Folheto — Futuro (T-31)', category: 'Esperança', type: 'carrinho' },
  { code: 'mvpT-sfr-T', name: 'A Dor e a Tristeza Vão Acabar Algum Dia?', publicationReference: 'Folheto — Sofrimento (T-34)', category: 'Esperança', type: 'carrinho' },
  { code: 'mvpT-fam-T', name: 'Como Ter uma Família Feliz?', publicationReference: 'Folheto — Família (T-32)', category: 'Família', type: 'carrinho' },
  { code: 'mvpT-kng-T', name: 'Como o Reino de Deus Vai Resolver Nossos Problemas?', publicationReference: 'Folheto — Reino (T-36)', category: 'Reino de Deus', type: 'carrinho' },
  { code: 'mvpT-bbl-T', name: 'Como você vê a Bíblia?', publicationReference: 'Folheto — Bíblia (T-30)', category: 'Bíblia', type: 'carrinho' },
  { code: 'mvpT-wld-T', name: 'Quem realmente governa o mundo?', publicationReference: 'Folheto — Mundo (T-33)', category: 'Mundo', type: 'carrinho' },
  { code: 'mvpT-ded-T', name: 'Será que os mortos podem voltar a viver?', publicationReference: 'Folheto — Mortos (T-35)', category: 'Esperança', type: 'carrinho' },
  { code: 'mvpT-ans-T', name: 'Onde encontrar respostas para as grandes perguntas da vida?', publicationReference: 'Folheto — Respostas (T-37)', category: 'Bíblia', type: 'carrinho' },
  { code: 'mvpT-jw-T', name: 'Onde encontrar respostas para perguntas importantes da vida?', publicationReference: 'Folheto — jw.org (T-38)', category: 'Bíblia', type: 'carrinho' },

  // A Sentinela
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

  // Brochuras e Cursos
  { code: 'mvpwlc-T', name: 'Como a vida começou?', publicationReference: 'Brochura A Origem da Vida', category: 'Criação', type: 'carrinho' },
  { code: 'mvpffy-T', name: 'Como ter uma família feliz', publicationReference: 'Brochura Sua Família Pode Ser Feliz', category: 'Família', type: 'carrinho' },
  { code: 'mvpfbc2-T Af', name: 'Curso bíblico gratuito (Virtuais)', publicationReference: 'Africana - Virtuais', category: 'Curso Bíblico', type: 'carrinho' },
  { code: 'mvpfbc1-T Af', name: 'Curso bíblico gratuito (Presenciais)', publicationReference: 'Africana - Presenciais', category: 'Curso Bíblico', type: 'carrinho' },
  { code: 'mvpfbc1-T', name: 'Curso bíblico gratuito — Presenciais', publicationReference: 'Brochura Seja Feliz para Sempre!', category: 'Curso Bíblico', type: 'carrinho' },
  { code: 'mvpfbc2-T', name: 'Curso bíblico gratuito — Virtuais', publicationReference: 'Brochura Seja Feliz para Sempre!', category: 'Curso Bíblico', type: 'carrinho' },

  // Despertai!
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
  { code: 'mvpg18.2-T', name: '12 segredos para uma família ser feliz', publicationReference: 'Despertai! N.º 2 2018', category: 'Despertai!', type: 'carrinho' },

  // Cartazes temáticos e convites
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
