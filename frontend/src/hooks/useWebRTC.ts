import { useEffect, useRef, useState, useCallback } from 'react';
import SimplePeer from 'simple-peer';
import type { Socket } from 'socket.io-client';
import type { ServerToClientEvents, ClientToServerEvents, User } from '../types';

type TypedSocket = Socket<ServerToClientEvents, ClientToServerEvents>;

interface UseWebRTCReturn {
  localStream: MediaStream | null;
  remoteStream: MediaStream | null;
  isStreamReady: boolean;
}

export function useWebRTC(
  socket: TypedSocket,
  roomId: string,
  isOwner: boolean,
  users: User[],
): UseWebRTCReturn {
  const [localStream, setLocalStream] = useState<MediaStream | null>(null);
  const [remoteStream, setRemoteStream] = useState<MediaStream | null>(null);
  const [isStreamReady, setIsStreamReady] = useState(false);

  const peersRef = useRef<Map<string, SimplePeer.Instance>>(new Map());
  const localStreamRef = useRef<MediaStream | null>(null);
  const pendingGuestIdsRef = useRef<Set<string>>(new Set());
  const mountedRef = useRef(true);

  // ── Cleanup helper ──────────────────────────────────────
  const destroyPeer = useCallback((socketId: string) => {
    const peer = peersRef.current.get(socketId);
    if (peer) {
      peer.removeAllListeners();
      peer.destroy();
      peersRef.current.delete(socketId);
    }
  }, []);

  const destroyAllPeers = useCallback(() => {
    peersRef.current.forEach((_peer, socketId) => {
      destroyPeer(socketId);
    });
    peersRef.current.clear();
  }, [destroyPeer]);

  const stopLocalStream = useCallback(() => {
    if (localStreamRef.current) {
      localStreamRef.current.getTracks().forEach((track) => track.stop());
      localStreamRef.current = null;
    }
  }, []);

  const createPeerForGuest = useCallback(
    (guestId: string) => {
      if (!localStream) {
        pendingGuestIdsRef.current.add(guestId);
        return;
      }

      if (peersRef.current.has(guestId)) return;

      console.debug('[WebRTC] Owner creating peer for guest', guestId);
      const peer = new SimplePeer({
        initiator: true,
        trickle: true,
        stream: localStream,
        config: {
          iceServers: [
            { urls: 'stun:stun.l.google.com:19302' },
            { urls: 'stun:stun1.l.google.com:19302' },
          ],
        },
      });

      peer.on('signal', (signal) => {
        console.debug('[WebRTC] Owner signal', guestId, signal);
        const data = signal as Record<string, unknown>;
        if (data.type === 'offer') {
          socket.emit('signal:offer', {
            targetSocketId: guestId,
            signal,
          });
        } else if (data.candidate) {
          socket.emit('signal:ice-candidate', {
            targetSocketId: guestId,
            signal,
          });
        }
      });

      peer.on('error', (err) => {
        console.error(`[WebRTC] Owner peer error (${guestId}):`, err);
        destroyPeer(guestId);
      });

      peer.on('close', () => {
        destroyPeer(guestId);
      });

      peersRef.current.set(guestId, peer);
      pendingGuestIdsRef.current.delete(guestId);
    },
    [destroyPeer, localStream, socket],
  );

  // ── Initialize local stream only for the owner ──────────
  useEffect(() => {
    if (!isOwner) return;

    let cancelled = false;

    const initLocalStream = async () => {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: true,
          audio: true,
        });

        if (cancelled || !mountedRef.current) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }

        localStreamRef.current = stream;
        setLocalStream(stream);
        setIsStreamReady(true);
      } catch (err) {
        console.error('[WebRTC] Failed to get user media:', err);
        setIsStreamReady(false);
      }
    };

    initLocalStream();

    return () => {
      cancelled = true;
    };
  }, [isOwner]);

  // ── OWNER: Create peers for guests ──────────────────────
  useEffect(() => {
    if (!isOwner) return;

    const mySocketId = socket.id;
    const guestUsers = users.filter(
      (u) => !u.isOwner && u.id !== mySocketId,
    );

    // Remove peers for users that left
    peersRef.current.forEach((_peer, socketId) => {
      if (!guestUsers.find((u) => u.id === socketId)) {
        destroyPeer(socketId);
        pendingGuestIdsRef.current.delete(socketId);
      }
    });

    // Create peers for new guests when the owner is ready
    guestUsers.forEach((guest) => {
      if (peersRef.current.has(guest.id)) return;
      createPeerForGuest(guest.id);
    });
  }, [createPeerForGuest, destroyPeer, isOwner, localStream, socket.id, users]);

  // ── OWNER: Handle signal:answer from guests ─────────────
  useEffect(() => {
    if (!isOwner) return;

    const handleAnswer = (payload: {
      fromSocketId: string;
      signal: unknown;
    }) => {
      const peer = peersRef.current.get(payload.fromSocketId);
      if (peer && !peer.destroyed) {
        peer.signal(payload.signal as SimplePeer.SignalData);
      }
    };

    const handleIceCandidate = (payload: {
      fromSocketId: string;
      signal: unknown;
    }) => {
      const peer = peersRef.current.get(payload.fromSocketId);
      if (peer && !peer.destroyed) {
        peer.signal(payload.signal as SimplePeer.SignalData);
      }
    };

    socket.on('signal:answer', handleAnswer);
    socket.on('signal:ice-candidate', handleIceCandidate);

    return () => {
      socket.off('signal:answer', handleAnswer);
      socket.off('signal:ice-candidate', handleIceCandidate);
    };
  }, [isOwner, socket]);

  // ── GUEST LOGIC ─────────────────────────────────────────
  useEffect(() => {
    if (isOwner) return;

    const handleOffer = (payload: {
      fromSocketId: string;
      signal: unknown;
    }) => {
      console.debug('[WebRTC] Guest received offer from', payload.fromSocketId);
      // Destroy existing peer if any (reconnect scenario)
      destroyPeer(payload.fromSocketId);

      const peer = new SimplePeer({
        initiator: false,
        trickle: true,
        stream: localStreamRef.current || undefined,
        config: {
          iceServers: [
            { urls: 'stun:stun.l.google.com:19302' },
            { urls: 'stun:stun1.l.google.com:19302' },
          ],
        },
      });

      peer.on('signal', (signal) => {
        const data = signal as Record<string, unknown>;
        if (data.type === 'answer') {
          socket.emit('signal:answer', {
            targetSocketId: payload.fromSocketId,
            signal,
          });
        } else if (data.candidate) {
          socket.emit('signal:ice-candidate', {
            targetSocketId: payload.fromSocketId,
            signal,
          });
        }
      });

      peer.on('stream', (stream) => {
        console.debug('[WebRTC] Guest got remote stream from', payload.fromSocketId, stream);
        if (mountedRef.current) {
          setRemoteStream(stream);
          setIsStreamReady(true);
        }
      });

      peer.on('error', (err) => {
        console.error('[WebRTC] Guest peer error:', err);
        destroyPeer(payload.fromSocketId);
      });

      peer.on('close', () => {
        if (mountedRef.current) {
          setRemoteStream(null);
          setIsStreamReady(false);
        }
        destroyPeer(payload.fromSocketId);
      });

      // Signal the offer into the peer
      peer.signal(payload.signal as SimplePeer.SignalData);
      peersRef.current.set(payload.fromSocketId, peer);
    };

    const handleIceCandidate = (payload: {
      fromSocketId: string;
      signal: unknown;
    }) => {
      const peer = peersRef.current.get(payload.fromSocketId);
      if (peer && !peer.destroyed) {
        peer.signal(payload.signal as SimplePeer.SignalData);
      }
    };

    socket.on('signal:offer', handleOffer);
    socket.on('signal:ice-candidate', handleIceCandidate);

    return () => {
      socket.off('signal:offer', handleOffer);
      socket.off('signal:ice-candidate', handleIceCandidate);
    };
  }, [isOwner, socket, destroyPeer]);


  // ── Global cleanup on unmount ───────────────────────────
  useEffect(() => {
    mountedRef.current = true;

    return () => {
      mountedRef.current = false;
      destroyAllPeers();
      stopLocalStream();
      setLocalStream(null);
      setRemoteStream(null);
      setIsStreamReady(false);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [roomId]);

  return { localStream, remoteStream, isStreamReady };
}
