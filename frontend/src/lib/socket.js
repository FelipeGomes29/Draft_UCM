import { io } from 'socket.io-client';

const KEY = 'draft-token';
export const token = localStorage.getItem(KEY) || (() => {
  const t = crypto.randomUUID();
  localStorage.setItem(KEY, t);
  return t;
})();

// O token identifica o técnico: ao reconectar, o servidor devolve a sala dele.
export const socket = io(import.meta.env.VITE_SERVER_URL || 'http://localhost:3001', {
  autoConnect: false,
  auth: { token },
});

export const emit = (event, data) =>
  new Promise((resolve) =>
    socket.timeout(5000).emit(event, data, (err, res) =>
      resolve(err ? { error: 'O servidor não respondeu. Tente de novo.' } : res || {})
    )
  );
