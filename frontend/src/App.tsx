import { useState, useEffect, useCallback } from 'react';
import socket from './socket';
import type { RoomDetail } from './types';
import Lobby from './components/Lobby';
import Room from './components/Room';

type View = 'lobby' | 'room';

export default function App() {
  const [currentView, setCurrentView] = useState<View>('lobby');
  const [currentRoom, setCurrentRoom] = useState<RoomDetail | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isConnected, setIsConnected] = useState(socket.connected);

  // ── Connection status ───────────────────────────────────
  useEffect(() => {
    const onConnect = () => setIsConnected(true);
    const onDisconnect = () => setIsConnected(false);

    socket.on('connect', onConnect);
    socket.on('disconnect', onDisconnect);

    return () => {
      socket.off('connect', onConnect);
      socket.off('disconnect', onDisconnect);
    };
  }, []);

  // ── Room events ─────────────────────────────────────────
  useEffect(() => {
    const handleJoined = (room: RoomDetail) => {
      setCurrentRoom(room);
      setCurrentView('room');
      setError(null);
    };

    const handleError = (message: string) => {
      setError(message);
    };

    const handleClosed = () => {
      setCurrentRoom(null);
      setCurrentView('lobby');
    };

    socket.on('room:joined', handleJoined);
    socket.on('room:error', handleError);
    socket.on('room:closed', handleClosed);

    return () => {
      socket.off('room:joined', handleJoined);
      socket.off('room:error', handleError);
      socket.off('room:closed', handleClosed);
    };
  }, []);

  // ── Clear error after timeout ───────────────────────────
  useEffect(() => {
    if (!error) return;
    const timer = setTimeout(() => setError(null), 5000);
    return () => clearTimeout(timer);
  }, [error]);

  // ── Leave handler ───────────────────────────────────────
  const handleLeave = useCallback(() => {
    setCurrentRoom(null);
    setCurrentView('lobby');
  }, []);

  // ── Error handler from child components ─────────────────
  const handleError = useCallback((msg: string) => {
    setError(msg);
  }, []);

  return (
    <div className="min-h-screen bg-gray-950 text-white relative overflow-hidden">
      {/* ── Background Decoration ──────────────────────────── */}
      <div className="fixed inset-0 pointer-events-none overflow-hidden">
        {/* Top-left gradient orb */}
        <div className="absolute -top-40 -left-40 w-96 h-96 rounded-full bg-violet-600/10 blur-3xl" />
        {/* Bottom-right gradient orb */}
        <div className="absolute -bottom-40 -right-40 w-96 h-96 rounded-full bg-fuchsia-600/10 blur-3xl" />
        {/* Center subtle glow */}
        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[600px] h-[600px] rounded-full bg-violet-600/5 blur-3xl" />
      </div>

      {/* ── Connection Status Bar ──────────────────────────── */}
      {!isConnected && (
        <div className="fixed top-0 left-0 right-0 z-50 bg-amber-500/20 backdrop-blur-lg border-b border-amber-500/30 px-4 py-2.5 text-center animate-slide-up">
          <div className="flex items-center justify-center gap-2">
            <svg className="w-4 h-4 text-amber-400 animate-spin" fill="none" viewBox="0 0 24 24">
              <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
              <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
            </svg>
            <span className="text-sm font-medium text-amber-300">
              Łączenie z serwerem…
            </span>
          </div>
        </div>
      )}

      {/* ── Error Toast ────────────────────────────────────── */}
      {error && (
        <div className="fixed top-4 left-1/2 -translate-x-1/2 z-50 animate-slide-up">
          <div className="flex items-center gap-3 px-5 py-3 rounded-xl bg-red-500/20 backdrop-blur-xl border border-red-500/30 shadow-2xl shadow-red-500/10">
            <svg className="w-5 h-5 text-red-400 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                d="M12 9v3.75m9-.75a9 9 0 1 1-18 0 9 9 0 0 1 18 0Zm-9 3.75h.008v.008H12v-.008Z"
              />
            </svg>
            <p className="text-sm font-medium text-red-300">{error}</p>
            <button
              onClick={() => setError(null)}
              className="text-red-400 hover:text-red-300 transition-colors ml-2"
            >
              <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M6 18 18 6M6 6l12 12" />
              </svg>
            </button>
          </div>
        </div>
      )}

      {/* ── Main Content ───────────────────────────────────── */}
      <div className="relative z-10">
        {currentView === 'lobby' && (
          <Lobby onError={handleError} />
        )}

        {currentView === 'room' && currentRoom && (
          <Room room={currentRoom} onLeave={handleLeave} />
        )}
      </div>
    </div>
  );
}
