import { io, Socket } from 'socket.io-client';

class SocketClientService {
  private socket: Socket | null = null;
  private currentUrl = '';

  connect(serverUrl: string): Socket {
    const cleanUrl = serverUrl.trim().replace(/\/+$/, '');
    if (this.socket && this.currentUrl === cleanUrl) {
      if (!this.socket.connected) {
        this.socket.connect();
      }
      return this.socket;
    }

    if (this.socket) {
      this.socket.removeAllListeners();
      this.socket.disconnect();
    }

    this.currentUrl = cleanUrl;
    this.socket = io(cleanUrl, {
      transports: ['websocket', 'polling'],
      reconnection: true,
      reconnectionAttempts: Infinity,
      reconnectionDelay: 1000,
      reconnectionDelayMax: 5000,
      timeout: 15000
    });

    return this.socket;
  }

  getSocket(): Socket | null {
    return this.socket;
  }

  emitAck<T = any>(event: string, payload: Record<string, any> = {}): Promise<T & { ok: boolean; error?: string }> {
    return new Promise((resolve, reject) => {
      if (!this.socket) {
        reject(new Error('Not connected to game server.'));
        return;
      }

      const timer = setTimeout(() => {
        reject(new Error('Server request timed out. Check your internet connection.'));
      }, 12000);

      this.socket.emit(event, payload, (res: any) => {
        clearTimeout(timer);
        if (!res) {
          reject(new Error('Empty response from server.'));
          return;
        }
        resolve(res);
      });
    });
  }

  disconnect() {
    if (this.socket) {
      this.socket.removeAllListeners();
      this.socket.disconnect();
      this.socket = null;
    }
  }
}

export const socketClient = new SocketClientService();
