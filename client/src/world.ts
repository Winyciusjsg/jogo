export interface Tipo { cor: number; vida: number; dano: number; vel: number; recarga: number; xp: number; escala: number; }

export const TIPOS = {
  comum:  { cor: 0xc4432f, vida: 50,  dano: 8,  vel: 0.10, recarga: 1200, xp: 20,  escala: 1 },
  rapido: { cor: 0xd9a21b, vida: 35,  dano: 6,  vel: 0.19, recarga: 850,  xp: 25,  escala: 0.85 },
  forte:  { cor: 0x6b3fa0, vida: 110, dano: 16, vel: 0.07, recarga: 1600, xp: 40,  escala: 1.25 },
  chefe:  { cor: 0x23161d, vida: 420, dano: 24, vel: 0.09, recarga: 1400, xp: 250, escala: 1.8 },
} satisfies Record<string, Tipo>;

export const AREAS: { nome: string; ceu: number; chao: number; inimigos: (keyof typeof TIPOS)[] }[] = [
  { nome: 'Vila do Amanhecer', ceu: 0x8fd0e8, chao: 0x6fae5a, inimigos: ['comum', 'comum'] },
  { nome: 'Floresta dos Ecos', ceu: 0x3f6f6a, chao: 0x3d6b42, inimigos: ['rapido', 'comum', 'rapido'] },
  { nome: 'Fortaleza Rubra',   ceu: 0x5a2a35, chao: 0x6d5a55, inimigos: ['forte', 'chefe'] },
];
