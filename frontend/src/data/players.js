import list from './players.json';
export const PLAYERS = Object.fromEntries(list.map((p) => [p.id, p]));
