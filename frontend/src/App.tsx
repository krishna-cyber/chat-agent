import { useEffect } from 'react';
import { socket } from './socket';

// only owns the socket connection; the UI goes here
export default function App() {
  useEffect(() => {
    socket.connect();
    return () => {
      socket.disconnect();
    };
  }, []);

  return null;
}
