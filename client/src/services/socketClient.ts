import axios from 'axios';
import { io, Socket } from 'socket.io-client';
import { ENV } from '../config/env.js';
import { useAuthStore } from '../store/useAuthStore.js';
import { User } from '../types/auth.js';

let socket: Socket | null = null;
let currentToken: string | null = null;
let pendingRefreshPromise: Promise<string | null> | null = null;

const refreshSocketAccessToken = async (): Promise<string | null> => {
  if (pendingRefreshPromise) return pendingRefreshPromise;

  pendingRefreshPromise = (async () => {
    try {
      const refreshResponse = await axios.post<{
        data: { user: User; accessToken: string };
      }>(`${ENV.API_BASE_URL}/auth/refresh`, {}, { withCredentials: true });

      const payload = refreshResponse.data?.data;
      if (payload?.user && payload?.accessToken) {
        useAuthStore.getState().setAuth(payload.user, payload.accessToken);
        return payload.accessToken;
      }
      return null;
    } catch {
      useAuthStore.getState().clearAuth();
      return null;
    } finally {
      pendingRefreshPromise = null;
    }
  })();

  return pendingRefreshPromise;
};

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
    if (!isAuthenticated || !accessToken || !user) {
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

    socket.on('connect_error', async (err) => {
      const latestToken = useAuthStore.getState().accessToken;
      if (socket && latestToken && latestToken !== currentToken) {
        currentToken = latestToken;
        socket.auth = { token: latestToken };
        return;
      }

      if (err?.message === 'TOKEN_INVALID' || err?.message === 'AUTH_TOKEN_MISSING') {
        const refreshedToken = await refreshSocketAccessToken();
        if (socket && refreshedToken) {
          currentToken = refreshedToken;
          socket.auth = { token: refreshedToken };
          socket.connect();
        }
      }
    });

    socket.on('fyp_chat:auth_expired', async () => {
      const latestToken = useAuthStore.getState().accessToken;
      if (socket && latestToken && latestToken !== currentToken) {
        currentToken = latestToken;
        socket.auth = { token: latestToken };
        socket.connect();
        return;
      }

      const refreshedToken = await refreshSocketAccessToken();
      if (socket && refreshedToken) {
        currentToken = refreshedToken;
        socket.auth = { token: refreshedToken };
        socket.connect();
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
