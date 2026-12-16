import { create } from 'zustand';
import { socket, emit } from './socket';

const STATS_KEY = 'draft-show-stats';
const THEME_KEY = 'draft-theme';

// Tema: o que a pessoa escolheu; sem escolha, segue o sistema.
const initialTheme = () =>
  localStorage.getItem(THEME_KEY) || (window.matchMedia?.('(prefers-color-scheme: light)').matches ? 'light' : 'dark');
const applyTheme = (t) => { document.documentElement.dataset.theme = t; };
applyTheme(initialTheme());

export const useGame = create((set) => {
  const call = async (event, data) => {
    const r = await emit(event, data);
    set({ error: r.error || '' });
    return r;
  };
  return {
    connected: false,
    room: null,
    offset: 0,
    error: '',
    openRooms: [],
    info: null,
    theme: initialTheme(),
    toggleTheme: () => set((s) => {
      const theme = s.theme === 'dark' ? 'light' : 'dark';
      localStorage.setItem(THEME_KEY, theme);
      applyTheme(theme);
      return { theme };
    }),
    showStats: localStorage.getItem(STATS_KEY) !== '0', // mostrar notas e atributos nas cartas
    toggleStats: () => set((s) => {
      localStorage.setItem(STATS_KEY, s.showStats ? '0' : '1');
      return { showStats: !s.showStats };
    }),
    init() {
      socket.on('connect', () => set({ connected: true }));
      socket.on('disconnect', () => set({ connected: false }));
      socket.on('room:state', (room) => set({ room, offset: room.now - Date.now(), error: '' }));
      socket.on('room:closed', () => set({ room: null }));
      socket.connect();
      return () => { socket.off(); socket.disconnect(); };
    },
    create: (nickname, isPublic) => call('room:create', { nickname, pack: 'ucm', public: isPublic }),
    listRooms: async () => {
      const r = await emit('rooms:list');
      if (r.rooms) set({ openRooms: r.rooms, info: r.config });
    },
    join: (code, nickname) => call('room:join', { code: code.trim().toUpperCase(), nickname }),
    start: () => call('auction:start'),
    bid: (lotId, amount) => call('bid:place', { lotId, amount }),
    leave: async () => { await call('room:leave'); set({ room: null }); },
  };
});