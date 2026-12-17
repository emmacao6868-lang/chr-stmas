export const TAU = Math.PI * 2;
export const BASE_Y = 0.55;
export const TREE_H = 5.0;

export const rand = (): number => Math.random();
export const randRange = (a: number, b: number): number => a + rand() * (b - a);
export const clamp = (x: number, a: number, b: number): number => Math.min(b, Math.max(a, x));

export const smoothstep = (a: number, b: number, x: number): number => {
  const t = clamp((x - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};

export const easeBack = (x: number): number => {
  const t = clamp(x, 0, 1);
  const c = 1.70158;
  return 1 + (c + 1) * Math.pow(t - 1, 3) + c * Math.pow(t - 1, 2);
};

export const profileR = (y: number): number =>
  2.1 * Math.pow(1 - clamp((y - BASE_Y) / TREE_H, 0, 1), 1.0) + 0.05;
