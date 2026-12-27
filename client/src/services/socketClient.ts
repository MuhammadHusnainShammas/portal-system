import { io, Socket } from 'socket.io-client';
import { useAuthStore } from '../store/useAuthStore.js';

let socket: Socket | null = null;
let currentToken: string | null = null;

const getSocketBaseUrl = (): string | undefined => {
  const configured = import.meta.env.VITE_SOCKET_URL?.trim();
  return configured ? configured : undefined;
};

export const socketClient = {
  getSocket(): Socket | null {
    return socket;
  },

  connect(): Socket | null {
    const { accessToken, isAuthenticated, user } = useAuthStore.getState();
    if (!isAuthenticated || !accessToken || !user || user.role === 'ADMIN') {
      return null;
    }

    if (socket && currentToken === accessToken) {
      if (!socket.connected) {
        socket.connect();
      }
      return socket;
    }

    if (socket) {
      socket.disconnect();
      socket = null;
    }

    currentToken = accessToken;
    const baseUrl = getSocketBaseUrl();

    socket = baseUrl
      ? io(baseUrl, {
          auth: { token: accessToken },
          transports: ['websocket', 'polling'],
          autoConnect: true,
        })
      : io({
          auth: { token: accessToken },
          transports: ['websocket', 'polling'],
          autoConnect: true,
        });

    socket.on('connect_error', () => {
      const latestToken = useAuthStore.getState().accessToken;
      if (socket && latestToken && latestToken !== currentToken) {
        currentToken = latestToken;
        socket.auth = { token: latestToken };
      }
    });

    return socket;
  },

  joinConversation(conversationId: string): void {
    if (!socket || !conversationId) return;
    socket.emit('fyp_chat:join', { conversationId });
  },

  disconnect(): void {
    currentToken = null;
    if (socket) {
      socket.removeAllListeners();
      socket.disconnect();
      socket = null;
    }
  },
};
