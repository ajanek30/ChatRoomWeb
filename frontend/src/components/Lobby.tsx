import { useState, useEffect } from 'react';
import socket from '../socket';
import type { RoomSummary } from '../types';

interface LobbyProps {
  onError: (msg: string) => void;
}

export default function Lobby({ onError }: LobbyProps) {
  const [rooms, setRooms] = useState<RoomSummary[]>([]);
  const [roomName, setRoomName] = useState('');
  const [nickname, setNickname] = useState('');
  const [joinRoomId, setJoinRoomId] = useState<string | null>(null);
  const [joinNickname, setJoinNickname] = useState('');
  const [isCreating, setIsCreating] = useState(false);

  // ── Fetch room list on mount + listen for updates ───────
  useEffect(() => {
    socket.emit('room:list');

    const handleRoomList = (updatedRooms: RoomSummary[]) => {
      setRooms(updatedRooms);
    };

    socket.on('room:list-update', handleRoomList);

    return () => {
      socket.off('room:list-update', handleRoomList);
    };
  }, []);

  // ── Create Room ─────────────────────────────────────────
  const handleCreate = () => {
    const name = roomName.trim();
    const nick = nickname.trim();
    if (!name || !nick) {
      onError('Podaj nazwę pokoju i swój nick.');
      return;
    }
    setIsCreating(true);
    socket.emit('room:create', { roomName: name, nickname: nick });
    // room:joined or room:error will be handled by App
    setTimeout(() => setIsCreating(false), 3000);
  };

  // ── Join Room ───────────────────────────────────────────
  const handleJoin = (roomId: string) => {
    const nick = joinNickname.trim();
    if (!nick) {
      onError('Podaj swój nick.');
      return;
    }
    socket.emit('room:join', { roomId, nickname: nick });
    setJoinRoomId(null);
    setJoinNickname('');
  };

  return (
    <div className="min-h-screen flex flex-col animate-fade-in">
      {/* ── Header ─────────────────────────────────────────── */}
      <header className="pt-12 pb-8 px-6 text-center">
        <div className="inline-flex items-center justify-center w-16 h-16 rounded-2xl bg-gradient-to-br from-violet-500 to-fuchsia-500 shadow-2xl shadow-violet-500/30 mb-5 animate-pulse-glow">
          <svg className="w-8 h-8 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              d="m15.75 10.5 4.72-4.72a.75.75 0 0 1 1.28.53v11.38a.75.75 0 0 1-1.28.53l-4.72-4.72M4.5 18.75h9a2.25 2.25 0 0 0 2.25-2.25v-9a2.25 2.25 0 0 0-2.25-2.25h-9A2.25 2.25 0 0 0 2.25 7.5v9a2.25 2.25 0 0 0 2.25 2.25Z"
            />
          </svg>
        </div>
        <h1 className="text-4xl font-extrabold text-white mb-2 tracking-tight">
          <span className="bg-gradient-to-r from-violet-400 via-fuchsia-400 to-pink-400 bg-clip-text text-transparent">
            LAN Video Chat
          </span>
        </h1>
        <p className="text-gray-500 text-sm font-medium max-w-md mx-auto">
          Stwórz pokój i rozmawiaj z innymi w sieci lokalnej. Bez kont, bez limitów.
        </p>
      </header>

      {/* ── Main Content ───────────────────────────────────── */}
      <div className="flex-1 max-w-5xl w-full mx-auto px-6 pb-12 grid grid-cols-1 lg:grid-cols-5 gap-8">
        {/* ── Create Room Form (Left) ──────────────────────── */}
        <div className="lg:col-span-2 animate-slide-up" style={{ animationDelay: '100ms' }}>
          <div className="glass-card rounded-2xl p-6 sticky top-6">
            <h2 className="text-lg font-bold text-white mb-5 flex items-center gap-2">
              <span className="w-2 h-2 rounded-full bg-gradient-to-r from-violet-400 to-fuchsia-400" />
              Nowy pokój
            </h2>

            <div className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-gray-400 uppercase tracking-wider mb-1.5">
                  Nazwa pokoju
                </label>
                <input
                  type="text"
                  value={roomName}
                  onChange={(e) => setRoomName(e.target.value)}
                  placeholder="np. Spotkanie zespołu"
                  maxLength={50}
                  className="
                    w-full px-4 py-3 rounded-xl
                    bg-white/5 border border-white/10
                    text-sm text-white placeholder:text-gray-600
                    focus:outline-none focus:ring-2 focus:ring-violet-500/40 focus:border-violet-500/40
                    transition-all duration-200
                  "
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-gray-400 uppercase tracking-wider mb-1.5">
                  Twój nick
                </label>
                <input
                  type="text"
                  value={nickname}
                  onChange={(e) => setNickname(e.target.value)}
                  placeholder="np. Kamil"
                  maxLength={30}
                  className="
                    w-full px-4 py-3 rounded-xl
                    bg-white/5 border border-white/10
                    text-sm text-white placeholder:text-gray-600
                    focus:outline-none focus:ring-2 focus:ring-violet-500/40 focus:border-violet-500/40
                    transition-all duration-200
                  "
                />
              </div>

              <button
                onClick={handleCreate}
                disabled={isCreating}
                className="
                  w-full py-3 rounded-xl font-semibold text-sm
                  bg-gradient-to-r from-violet-500 to-fuchsia-500 text-white
                  hover:from-violet-400 hover:to-fuchsia-400
                  disabled:opacity-50 disabled:cursor-not-allowed
                  transition-all duration-300
                  hover:shadow-xl hover:shadow-violet-500/20
                  active:scale-[0.98]
                "
              >
                {isCreating ? (
                  <span className="flex items-center justify-center gap-2">
                    <svg className="w-4 h-4 animate-spin" fill="none" viewBox="0 0 24 24">
                      <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                      <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
                    </svg>
                    Tworzenie…
                  </span>
                ) : (
                  'Stwórz pokój'
                )}
              </button>
            </div>
          </div>
        </div>

        {/* ── Room List (Right) ────────────────────────────── */}
        <div className="lg:col-span-3 animate-slide-up" style={{ animationDelay: '200ms' }}>
          <h2 className="text-lg font-bold text-white mb-5 flex items-center gap-2">
            <span className="w-2 h-2 rounded-full bg-emerald-400" />
            Dostępne pokoje
            {rooms.length > 0 && (
              <span className="text-xs font-medium text-gray-500 ml-auto">
                {rooms.length} {rooms.length === 1 ? 'pokój' : 'pokoi'}
              </span>
            )}
          </h2>

          {rooms.length === 0 ? (
            /* Empty state */
            <div className="glass-card rounded-2xl p-12 text-center">
              <div className="w-16 h-16 rounded-2xl bg-white/5 border border-white/10 flex items-center justify-center mx-auto mb-4">
                <svg className="w-8 h-8 text-gray-600" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    d="M2.25 12l8.954-8.955c.44-.439 1.152-.439 1.591 0L21.75 12M4.5 9.75v10.125c0 .621.504 1.125 1.125 1.125H9.75v-4.875c0-.621.504-1.125 1.125-1.125h2.25c.621 0 1.125.504 1.125 1.125V21h4.125c.621 0 1.125-.504 1.125-1.125V9.75M8.25 21h8.25"
                  />
                </svg>
              </div>
              <p className="text-gray-400 font-medium text-sm">Brak dostępnych pokoi</p>
              <p className="text-gray-600 text-xs mt-1">Stwórz pierwszy pokój, aby rozpocząć!</p>
            </div>
          ) : (
            <div className="space-y-3">
              {rooms.map((room, index) => (
                <div
                  key={room.id}
                  className="glass-card glass-card-hover rounded-2xl p-5 animate-fade-in"
                  style={{ animationDelay: `${index * 80}ms` }}
                >
                  <div className="flex items-center justify-between gap-4">
                    <div className="flex-1 min-w-0">
                      <h3 className="text-base font-semibold text-white truncate">
                        {room.name}
                      </h3>
                      <div className="flex items-center gap-3 mt-1.5">
                        <span className="text-xs text-gray-500 flex items-center gap-1">
                          <svg className="w-3 h-3 text-amber-400" fill="currentColor" viewBox="0 0 20 20">
                            <path d="M9.049 2.927c.3-.921 1.603-.921 1.902 0l1.07 3.292a1 1 0 00.95.69h3.462c.969 0 1.371 1.24.588 1.81l-2.8 2.034a1 1 0 00-.364 1.118l1.07 3.292c.3.921-.755 1.688-1.54 1.118l-2.8-2.034a1 1 0 00-1.175 0l-2.8 2.034c-.784.57-1.838-.197-1.539-1.118l1.07-3.292a1 1 0 00-.364-1.118L2.98 8.72c-.783-.57-.38-1.81.588-1.81h3.461a1 1 0 00.951-.69l1.07-3.292z" />
                          </svg>
                          {room.ownerNickname}
                        </span>
                        <span className="text-xs text-gray-500 flex items-center gap-1">
                          <svg className="w-3 h-3" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                            <path strokeLinecap="round" strokeLinejoin="round" d="M15.75 6a3.75 3.75 0 1 1-7.5 0 3.75 3.75 0 0 1 7.5 0ZM4.501 20.118a7.5 7.5 0 0 1 14.998 0" />
                          </svg>
                          {room.userCount}
                        </span>
                      </div>
                    </div>

                    {joinRoomId === room.id ? (
                      /* Inline nickname input */
                      <div className="flex items-center gap-2 animate-fade-in">
                        <input
                          type="text"
                          value={joinNickname}
                          onChange={(e) => setJoinNickname(e.target.value)}
                          onKeyDown={(e) => e.key === 'Enter' && handleJoin(room.id)}
                          placeholder="Twój nick"
                          autoFocus
                          maxLength={30}
                          className="
                            w-32 px-3 py-2 rounded-lg text-xs
                            bg-white/5 border border-white/10
                            text-white placeholder:text-gray-600
                            focus:outline-none focus:ring-2 focus:ring-violet-500/40
                            transition-all duration-200
                          "
                        />
                        <button
                          onClick={() => handleJoin(room.id)}
                          className="
                            px-3 py-2 rounded-lg text-xs font-semibold
                            bg-gradient-to-r from-violet-500 to-fuchsia-500 text-white
                            hover:from-violet-400 hover:to-fuchsia-400
                            transition-all duration-200 active:scale-95
                          "
                        >
                          Dołącz
                        </button>
                        <button
                          onClick={() => { setJoinRoomId(null); setJoinNickname(''); }}
                          className="p-2 rounded-lg text-gray-500 hover:text-white hover:bg-white/5 transition-all duration-200"
                        >
                          <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                            <path strokeLinecap="round" strokeLinejoin="round" d="M6 18 18 6M6 6l12 12" />
                          </svg>
                        </button>
                      </div>
                    ) : (
                      <button
                        onClick={() => setJoinRoomId(room.id)}
                        className="
                          px-5 py-2.5 rounded-xl text-sm font-semibold
                          bg-white/5 border border-white/10 text-white
                          hover:bg-white/10 hover:border-white/20
                          transition-all duration-200
                          hover:shadow-lg active:scale-95
                        "
                      >
                        Dołącz
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* ── Footer ─────────────────────────────────────────── */}
      <footer className="py-6 text-center">
        <p className="text-xs text-gray-700">
          LAN Video Chat • Połączenie lokalne • Brak danych w chmurze
        </p>
      </footer>
    </div>
  );
}
