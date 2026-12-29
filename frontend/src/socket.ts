import { io, type Socket } from 'socket.io-client';
import { useMessages } from './store/messageStore';
import { useSocketStatus } from './store/socketStore';

interface ServerToClientEvents {
  'chat:start': (payload: { id: string; createdAt: number }) => void;
  'chat:chunk': (payload: { id: string; chunk: string }) => void;
  'chat:end': (payload: { id: string }) => void;
  'chat:error': (payload: { id: string; message: string }) => void;
  // Nest's WsException, e.g. when the server rate limits a message
  exception: (payload: { status: 'error'; message: string }) => void;
}

interface ClientToServerEvents {
  'chat:message': (payload: { message: string }) => void;
}

const visitorId = localStorage.getItem('visitorId') ?? crypto.randomUUID();
localStorage.setItem('visitorId', visitorId);

// one thread per page load; reconnects keep it
const conversationId = crypto.randomUUID();

export const socket: Socket<ServerToClientEvents, ClientToServerEvents> = io(
  import.meta.env.VITE_API_BASE_URL || window.location.origin,
  {
    autoConnect: false,
    transports: ['websocket'],
    auth: { visitorId, conversationId },
  },
);

const showNotice = ({ message }: { message: string }) => {
  useSocketStatus.getState().setBotTyping(false);
  useMessages
    .getState()
    .addMessage({ id: crypto.randomUUID(), role: 'bot', text: message });
};

socket.on('connect', () => useSocketStatus.getState().setConnected(true));
socket.on('disconnect', () => {
  useSocketStatus.getState().setConnected(false);
  useSocketStatus.getState().setBotTyping(false);
});
socket.on('chat:start', () => useSocketStatus.getState().setBotTyping(true));
socket.on('chat:chunk', ({ id, chunk }) =>
  useMessages.getState().appendChunk(id, chunk),
);
socket.on('chat:end', () => useSocketStatus.getState().setBotTyping(false));
socket.on('chat:error', showNotice);
socket.on('exception', showNotice);

export const sendChatMessage = (message: string) => {
  useMessages
    .getState()
    .addMessage({ id: crypto.randomUUID(), role: 'user', text: message });
  useSocketStatus.getState().setBotTyping(true);
  socket.emit('chat:message', { message });
};
