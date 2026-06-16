import { useState, useEffect, useRef, useCallback } from 'react';
import socket from '../socket';
import type { ChatMessage, ChatMessagePayload } from '../types';

interface ChatProps {
  roomId: string;
  myNickname: string;
}

export default function Chat({ roomId, myNickname }: ChatProps) {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState('');
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);

  // ── Scroll to bottom ────────────────────────────────────
  const scrollToBottom = useCallback(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, []);

  useEffect(() => {
    scrollToBottom();
  }, [messages, scrollToBottom]);

  // ── Listen for incoming messages ────────────────────────
  useEffect(() => {
    const handleMessage = (message: ChatMessage) => {
      setMessages((prev) => [...prev, message]);
    };

    socket.on('chat:message', handleMessage);

    return () => {
      socket.off('chat:message', handleMessage);
    };
  }, []);

  // ── Send message ────────────────────────────────────────
  const handleSend = () => {
    const text = input.trim();
    if (!text) return;

    const payload: ChatMessagePayload = { roomId, text };
    socket.emit('chat:message', payload);
    setInput('');
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  // ── Format timestamp ────────────────────────────────────
  const formatTime = (ts: number) => {
    const d = new Date(ts);
    return d.toLocaleTimeString('pl-PL', {
      hour: '2-digit',
      minute: '2-digit',
    });
  };

  return (
    <div className="glass-card rounded-2xl flex flex-col h-full overflow-hidden">
      {/* Header */}
      <div className="px-5 py-3.5 border-b border-white/5 flex items-center gap-2">
        <svg className="w-4 h-4 text-gray-400" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            d="M8.625 12a.375.375 0 1 1-.75 0 .375.375 0 0 1 .75 0Zm0 0H8.25m4.125 0a.375.375 0 1 1-.75 0 .375.375 0 0 1 .75 0Zm0 0H12m4.125 0a.375.375 0 1 1-.75 0 .375.375 0 0 1 .75 0Zm0 0h-.375M21 12c0 4.556-4.03 8.25-9 8.25a9.764 9.764 0 0 1-2.555-.337A5.972 5.972 0 0 1 5.41 20.97a5.969 5.969 0 0 1-.474-.065 4.48 4.48 0 0 0 .978-2.025c.09-.457-.133-.901-.467-1.226C3.93 16.178 3 14.189 3 12c0-4.556 4.03-8.25 9-8.25s9 3.694 9 8.25Z"
          />
        </svg>
        <h3 className="text-sm font-bold text-gray-400 uppercase tracking-wider">Czat</h3>
      </div>

      {/* Messages */}
      <div
        ref={containerRef}
        className="flex-1 overflow-y-auto p-4 space-y-3 min-h-0"
      >
        {messages.length === 0 && (
          <div className="flex flex-col items-center justify-center h-full text-center py-8">
            <div className="w-12 h-12 rounded-full bg-white/5 border border-white/10 flex items-center justify-center mb-3">
              <svg className="w-6 h-6 text-gray-600" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  d="M7.5 8.25h9m-9 3H12m-9.75 1.51c0 1.6 1.123 2.994 2.707 3.227 1.129.166 2.27.293 3.423.379.35.026.67.21.865.501L12 21l2.755-4.133a1.14 1.14 0 0 1 .865-.501 48.172 48.172 0 0 0 3.423-.379c1.584-.233 2.707-1.626 2.707-3.228V6.741c0-1.602-1.123-2.995-2.707-3.228A48.394 48.394 0 0 0 12 3c-2.392 0-4.744.175-7.043.513C3.373 3.746 2.25 5.14 2.25 6.741v6.018Z"
                />
              </svg>
            </div>
            <p className="text-xs text-gray-600">Brak wiadomości. Napisz coś!</p>
          </div>
        )}

        {messages.map((msg) => {
          const isMine = msg.nickname === myNickname;

          return (
            <div
              key={msg.id}
              className={`flex ${isMine ? 'justify-end' : 'justify-start'} animate-fade-in`}
            >
              <div
                className={`
                  max-w-[80%] px-3.5 py-2.5 rounded-2xl
                  ${isMine
                    ? 'bg-gradient-to-r from-violet-600/80 to-fuchsia-600/80 rounded-br-md'
                    : 'bg-white/8 border border-white/5 rounded-bl-md'
                  }
                `}
              >
                {!isMine && (
                  <p className="text-[11px] font-semibold text-violet-400 mb-0.5">
                    {msg.nickname}
                  </p>
                )}
                <p className="text-sm text-white leading-relaxed break-words">
                  {msg.text}
                </p>
                <p
                  className={`text-[10px] mt-1 ${
                    isMine ? 'text-white/50' : 'text-gray-500'
                  }`}
                >
                  {formatTime(msg.timestamp)}
                </p>
              </div>
            </div>
          );
        })}
        <div ref={messagesEndRef} />
      </div>

      {/* Input */}
      <div className="p-3 border-t border-white/5">
        <div className="flex items-center gap-2">
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder="Napisz wiadomość…"
            className="
              flex-1 px-4 py-2.5 rounded-xl
              bg-white/5 border border-white/10
              text-sm text-white placeholder:text-gray-500
              focus:outline-none focus:ring-2 focus:ring-violet-500/40 focus:border-violet-500/40
              transition-all duration-200
            "
          />
          <button
            onClick={handleSend}
            disabled={!input.trim()}
            className="
              p-2.5 rounded-xl
              bg-gradient-to-r from-violet-500 to-fuchsia-500
              text-white
              hover:from-violet-400 hover:to-fuchsia-400
              disabled:opacity-30 disabled:cursor-not-allowed
              transition-all duration-200
              hover:shadow-lg hover:shadow-violet-500/25
              active:scale-95
            "
          >
            <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                d="M6 12 3.269 3.125A59.769 59.769 0 0 1 21.485 12 59.768 59.768 0 0 1 3.27 20.875L5.999 12Zm0 0h7.5"
              />
            </svg>
          </button>
        </div>
      </div>
    </div>
  );
}
