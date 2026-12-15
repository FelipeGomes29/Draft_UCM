import { readFileSync } from 'node:fs';

export const LIST = JSON.parse(readFileSync(new URL('./data/players.json', import.meta.url), 'utf8'));
export const PLAYERS = Object.fromEntries(LIST.map((p) => [p.id, p]));
