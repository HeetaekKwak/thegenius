import type { TeamId } from '../types';

function compareKeys(a: number[], b: number[]): number {
  for (let i = 0; i < Math.max(a.length, b.length); i++) {
    const d = (a[i] ?? 0) - (b[i] ?? 0);
    if (Math.abs(d) > 1e-9) return d;
  }
  return 0;
}

/** 키 배열 내림차순(사전식)으로 순위 그룹을 만든다. 키가 완전히 같으면 동순위. */
export function rankByKeys(ids: TeamId[], key: (id: TeamId) => number[]): TeamId[][] {
  const sorted = [...ids].sort((a, b) => compareKeys(key(b), key(a)));
  const groups: TeamId[][] = [];
  let prev: number[] | null = null;
  for (const id of sorted) {
    const k = key(id);
    if (prev && compareKeys(prev, k) === 0) groups[groups.length - 1]!.push(id);
    else groups.push([id]);
    prev = k;
  }
  return groups;
}

export const HOUSE_COLORS = ['#94a3b8', '#d6d3d1', '#a8a29e'];

export function makeHouses(names: string[]): { id: string; name: string; color: string }[] {
  return names.map((name, i) => ({ id: `h${i + 1}`, name, color: HOUSE_COLORS[i % HOUSE_COLORS.length]! }));
}

export const round2 =(x: number): number => Math.round(x * 100) / 100;

export function lowerMedian(values: number[]): number {
  if (values.length === 0) return 0;
  const s = [...values].sort((a, b) => a - b);
  return s[Math.floor((s.length - 1) / 2)]!;
}
