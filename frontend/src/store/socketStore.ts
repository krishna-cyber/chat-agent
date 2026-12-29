import { create } from 'zustand';

interface SocketStore {
  isConnected: boolean;
  isBotTyping: boolean;
  setConnected: (isConnected: boolean) => void;
  setBotTyping: (isBotTyping: boolean) => void;
}

export const useSocketStatus = create<SocketStore>((set) => ({
  isConnected: false,
  isBotTyping: false,
  setConnected: (isConnected) => set({ isConnected }),
  setBotTyping: (isBotTyping) => set({ isBotTyping }),
}));
