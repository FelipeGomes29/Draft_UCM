import { create } from 'zustand';
import { socket, emit } from './socket';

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
