// Regras de combate sem Phaser: o servidor multiplayer usará o mesmo arquivo.
export interface Fighter { x: number; y: number; hp: number; maxHp: number; facing: 1 | -1; readyAt: number; }

export function createFighter(x: number, y: number, hp: number): Fighter {
  return { x, y, hp, maxHp: hp, facing: 1, readyAt: 0 };
}

export function inRange(a: Fighter, b: Fighter): boolean {
  const ahead = (b.x - a.x) * a.facing;
  return ahead > -10 && ahead < 90 && Math.abs(b.y - a.y) < 30;
}

/** Retorna null se ainda está em recarga; senão, se o golpe acertou. */
export function attack(a: Fighter, b: Fighter, now: number, damage: number, cooldown: number): boolean | null {
  if (a.hp <= 0 || now < a.readyAt) return null;
  a.readyAt = now + cooldown;
  if (b.hp <= 0 || !inRange(a, b)) return false;
  b.hp = Math.max(0, b.hp - damage);
  return true;
}

// Evolução do personagem
export const vidaMaxima = (nivel: number) => 100 + (nivel - 1) * 20;
export const dano = (nivel: number) => 15 + (nivel - 1) * 3;
export const xpParaSubir = (nivel: number) => nivel * 50;
