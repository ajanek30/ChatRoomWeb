import { useState, useEffect, useCallback } from 'react';
import socket from '../socket';
import type { RoomDetail, User } from '../types';
import { useWebRTC } from '../hooks/useWebRTC';
import VideoPlayer from './VideoPlayer';
import UserList from './UserList';
import Chat from './Chat';

interface RoomProps {
  room: RoomDetail;
  onLeave: () => void;
}

export default function Room({ room, onLeave }: RoomProps) {
  const [users, setUsers] = useState<User[]>(room.users);

  const myId = socket.id;
  const me = users.find((u) => u.id === myId);
  const isOwner = me?.isOwner ?? false;
  const ownerUser = users.find((u) => u.isOwner);
  // ── WebRTC ──────────────────────────────────────────────
  const { localStream, remoteStream, isStreamReady } = useWebRTC(
    socket,
    room.id,
    isOwner,
    users,
  );

  // ── Room events ─────────────────────────────────────────
  useEffect(() => {
    const handleUserJoined = (user: User) => {
      setUsers((prev) => {
        if (prev.find((u) => u.id === user.id)) return prev;
        return [...prev, user];
      });
    };

    const handleUserLeft = (userId: string) => {
      setUsers((prev) => prev.filter((u) => u.id !== userId));
    };

    const handleRoomClosed = () => {
      onLeave();
    };

    socket.on('room:user-joined', handleUserJoined);
    socket.on('room:user-left', handleUserLeft);
    socket.on('room:closed', handleRoomClosed);

    return () => {
      socket.off('room:user-joined', handleUserJoined);
      socket.off('room:user-left', handleUserLeft);
      socket.off('room:closed', handleRoomClosed);
    };
  }, [onLeave]);

  // ── Leave / End Room ────────────────────────────────────
  const handleLeave = useCallback(() => {
    socket.emit('room:leave');
    onLeave();
  }, [onLeave]);

  // ── Reactions (guest) ───────────────────────────────────
  const handleReact = useCallback(() => {
    // send a '+' as a chat message to the room
    socket.emit('chat:message', { roomId: room.id, text: '+' });
  }, [room.id]);

  // ── Determine video stream & label ──────────────────────
  const videoStream = isOwner ? localStream : remoteStream;
  const videoLabel = isOwner
    ? `${me?.nickname ?? 'Host'} (Host)`
    : ownerUser
    ? `${ownerUser.nickname} (Host)`
    : 'Wideo';

  return (
    <div className="min-h-screen flex flex-col animate-fade-in">
      {/* ── Top Bar ────────────────────────────────────────── */}
      <header className="px-6 py-4 border-b border-white/5 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-violet-500 to-fuchsia-500 flex items-center justify-center shadow-lg shadow-violet-500/20">
            <svg className="w-4.5 h-4.5 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                d="m15.75 10.5 4.72-4.72a.75.75 0 0 1 1.28.53v11.38a.75.75 0 0 1-1.28.53l-4.72-4.72M4.5 18.75h9a2.25 2.25 0 0 0 2.25-2.25v-9a2.25 2.25 0 0 0-2.25-2.25h-9A2.25 2.25 0 0 0 2.25 7.5v9a2.25 2.25 0 0 0 2.25 2.25Z"
              />
            </svg>
          </div>
          <div>
            <h1 className="text-base font-bold text-white">{room.name}</h1>
            <p className="text-xs text-gray-500">
              {users.length} {users.length === 1 ? 'uczestnik' : 'uczestników'}
              {isStreamReady && (
                <span className="ml-2 inline-flex items-center gap-1">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
                  <span className="text-emerald-400">Połączono</span>
                </span>
              )}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {me && (
            <span className="text-xs text-gray-400 mr-2 hidden sm:inline">
              {me.nickname}
            </span>
          )}
        </div>
      </header>

      {/* ── Main Grid ──────────────────────────────────────── */}
      <div className="flex-1 p-4 lg:p-6 grid grid-cols-1 lg:grid-cols-4 gap-4 lg:gap-6 min-h-0 overflow-auto">
        {/* ── Left: Video + Chat ───────────────────────────── */}
        <div className="lg:col-span-3 flex flex-col gap-4 lg:gap-6 min-h-0">
          {/* Video */}
          <div className="animate-slide-up relative">
            <VideoPlayer
              stream={videoStream}
              muted={true}
              label={videoLabel}
            />
            {!isOwner && (
              <button
                onClick={handleReact}
                title="Reakcja +"
                className="absolute bottom-4 right-4 bg-white/10 hover:bg-white/20 text-white rounded-full w-10 h-10 flex items-center justify-center text-xl font-bold shadow-lg"
              >
                +
              </button>
            )}
          </div>

          {/* Chat */}
          <div
            className="flex-1 min-h-[250px] animate-slide-up"
            style={{ animationDelay: '100ms' }}
          >
            <Chat roomId={room.id} myNickname={me?.nickname ?? ''} />
          </div>
        </div>

        {/* ── Right: Sidebar ───────────────────────────────── */}
        <div className="lg:col-span-1 flex flex-col gap-4 lg:gap-6 animate-slide-up" style={{ animationDelay: '200ms' }}>
          {/* User list */}
          <UserList users={users} />

          {/* Leave / End button */}
          <button
            onClick={handleLeave}
            className={`
              w-full py-3 rounded-xl font-semibold text-sm
              transition-all duration-300
              active:scale-[0.97]
              ${isOwner
                ? 'bg-gradient-to-r from-red-600 to-rose-600 text-white hover:from-red-500 hover:to-rose-500 hover:shadow-xl hover:shadow-red-500/20'
                : 'bg-white/5 border border-white/10 text-gray-300 hover:bg-white/10 hover:text-white hover:border-white/20 hover:shadow-lg'
              }
            `}
          >
            <span className="flex items-center justify-center gap-2">
              {isOwner ? (
                <>
                  <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                    <path strokeLinecap="round" strokeLinejoin="round" d="M6 18 18 6M6 6l12 12" />
                  </svg>
                  Zakończ pokój
                </>
              ) : (
                <>
                  <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      d="M15.75 9V5.25A2.25 2.25 0 0 0 13.5 3h-6a2.25 2.25 0 0 0-2.25 2.25v13.5A2.25 2.25 0 0 0 7.5 21h6a2.25 2.25 0 0 0 2.25-2.25V15m3 0 3-3m0 0-3-3m3 3H9"
                    />
                  </svg>
                  Opuść pokój
                </>
              )}
            </span>
          </button>
        </div>
      </div>
    </div>
  );
}
