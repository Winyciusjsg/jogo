export interface Tipo { cor: number; vida: number; dano: number; vel: number; recarga: number; xp: number; escala: number; }

export const TIPOS = {
  comum:  { cor: 0xc4432f, vida: 50,  dano: 8,  vel: 0.10, recarga: 1200, xp: 20,  escala: 1 },
  rapido: { cor: 0xd9a21b, vida: 35,  dano: 6,  vel: 0.19, recarga: 850,  xp: 25,  escala: 0.85 },
  forte:  { cor: 0x6b3fa0, vida: 110, dano: 16, vel: 0.07, recarga: 1600, xp: 40,  escala: 1.25 },
  chefe:  { cor: 0x23161d, vida: 420, dano: 24, vel: 0.09, recarga: 1400, xp: 250, escala: 1.8 },
  capitao:{ cor: 0x17506b, vida: 520, dano: 26, vel: 0.12, recarga: 1100, xp: 400, escala: 1.7 },
} satisfies Record<string, Tipo>;

export const AREAS: { nome: string; niveis: string; forca: number; mapa: [number, number]; ceu: number; chao: number; inimigos: (keyof typeof TIPOS)[] }[] = [
  { nome: 'Porto da Alvorada', niveis: '1 a 3', forca: 1, mapa: [400, 1200], ceu: 0x8fd0e8, chao: 0xd8c07a, inimigos: ['comum', 'comum'] },
  { nome: 'Selva dos Ecos', niveis: '4 a 7', forca: 1.4, mapa: [1000, 650], ceu: 0x6fb5a8, chao: 0x3d6b42, inimigos: ['rapido', 'comum', 'rapido'] },
  { nome: 'Forte Rubro', niveis: '8 a 12', forca: 1.9, mapa: [1750, 1150], ceu: 0xb5656a, chao: 0x6d5a55, inimigos: ['forte', 'rapido', 'chefe'] },
  { nome: 'Ilha da Tempestade', niveis: '13+', forca: 2.8, mapa: [2050, 320], ceu: 0x3b4466, chao: 0x55606a, inimigos: ['forte', 'forte', 'capitao'] },
];

export const MISSOES = [
  { texto: 'Proteja o porto: derrote 4 inimigos nela.', area: 0, meta: 4, premio: 60 },
  { texto: 'Limpe a Selva dos Ecos: derrote 6 inimigos lá.', area: 1, meta: 6, premio: 120 },
  { texto: 'Derrote o General Karvox no Forte Rubro.', area: 2, meta: 1, premio: 300 },
];
