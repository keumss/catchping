import rawData from './teeniepings.json';
import { Teenieping } from '../types/teenieping';

export const TEENIEPINGS: Teenieping[] = rawData as Teenieping[];

export const TEENIEPING_MAP: Record<string, Teenieping> = Object.fromEntries(
  TEENIEPINGS.map((t) => [t.id, t]),
);

export function getTeeniepingById(id: string): Teenieping | undefined {
  return TEENIEPING_MAP[id];
}
