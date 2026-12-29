import { create } from 'zustand';

export interface Message {
  id: string;
  role: 'user' | 'bot';
  text: string;
}

interface MessageStore {
  messages: Message[];
  addMessage: (message: Message) => void;
  // streamed replies: the first chunk creates the bubble, the rest extend it
  appendChunk: (id: string, chunk: string) => void;
}

export const useMessages = create<MessageStore>((set) => ({
  messages: [],
  addMessage: (message) =>
    set((state) => ({ messages: [...state.messages, message] })),
  appendChunk: (id, chunk) =>
    set(({ messages }) => ({
      messages: messages.some((m) => m.id === id)
        ? messages.map((m) =>
            m.id === id ? { ...m, text: m.text + chunk } : m,
          )
        : [...messages, { id, role: 'bot', text: chunk }],
    })),
}));
