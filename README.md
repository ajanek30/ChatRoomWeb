# 🎬 LAN Video Chat

Real-time video streaming & text chat for local networks. No accounts, no cloud — everything runs in your LAN.

**Owner** broadcasts video/audio → **Guests** watch and chat.

## Tech Stack

| Layer | Technology |
|-------|-----------|
| Frontend | React 19, TypeScript, Vite 6, Tailwind CSS 4 |
| Backend | Node.js, Express, Socket.IO 4 |
| Video | WebRTC via `simple-peer` |

## 📂 Project Structure

```
lan-video-chat/
├── shared/          # Shared TypeScript types (frontend ↔ backend)
├── backend/         # Express + Socket.IO signaling server
│   └── src/
│       ├── index.ts
│       ├── roomManager.ts
│       └── signaling.ts
└── frontend/        # React + Vite application
    └── src/
        ├── App.tsx
        ├── socket.ts
        ├── hooks/useWebRTC.ts
        └── components/
```

## 🚀 Quick Start

### 1. Klonuj / otwórz projekt

```bash
cd lan-video-chat
```

### 2. Konfiguracja środowiska

**Backend** — skopiuj `.env.example`:
```bash
cd backend
cp .env.example .env
```

**Frontend** — skopiuj `.env.example` i ustaw IP serwera:
```bash
cd frontend
cp .env.example .env
```

Edytuj `frontend/.env` i ustaw adres IP komputera, na którym działa backend:
```
VITE_BACKEND_URL=http://192.168.1.XXX:3001
```

> 💡 Aby sprawdzić swoje IP: `ipconfig` (Windows) lub `ip addr` (Linux).

### 3. Instalacja zależności

W **dwóch osobnych terminalach**:

```bash
# Terminal 1 — Backend
cd backend
npm install

# Terminal 2 — Frontend
cd frontend
npm install
```

### 4. Uruchomienie

```bash
# Terminal 1 — Backend
cd backend
npm run dev
# → Serwer na http://0.0.0.0:3001

# Terminal 2 — Frontend
cd frontend
npm run dev
# → Aplikacja na http://0.0.0.0:5173
```

### 5. Dostęp z sieci LAN

Z dowolnego komputera w sieci lokalnej otwórz przeglądarkę:
```
http://<IP-SERWERA>:5173
```

## 🎯 Jak korzystać

1. **Stwórz pokój** — podaj nazwę pokoju i swój nick. Stajesz się Właścicielem (Host).
2. **Dołącz do pokoju** — wybierz pokój z listy i podaj swój nick.
3. **Czat** — pisz wiadomości w czacie tekstowym na żywo.
4. **Wideo** — Właściciel streamuje kamerę i mikrofon. Goście oglądają.
5. **Zakończ** — Właściciel klika "Zakończ pokój" → pokój znika, goście wracają do Lobby.

## ⚙️ Konfiguracja

| Zmienna | Plik | Domyślnie | Opis |
|---------|------|-----------|------|
| `PORT` | `backend/.env` | `3001` | Port serwera sygnalizacyjnego |
| `VITE_BACKEND_URL` | `frontend/.env` | `http://localhost:3001` | Adres backendu (ustaw IP serwera w LAN) |

## 📝 Uwagi

- Aplikacja działa **tylko w pamięci RAM** — brak bazy danych, brak logowania.
- Pokój istnieje tak długo, jak Właściciel jest połączony.
- Nicknames muszą być unikalne w obrębie pokoju (walidacja case-insensitive).
- WebRTC wymaga HTTPS w sieciach publicznych, ale **w LAN działa po HTTP**.
