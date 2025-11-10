# File Manager

Webowy file manager z real-time monitoring, WebRTC streaming i systemem uprawnień.

## Technologie

- **Backend**: Node.js, Express, TypeScript, Socket.io, PostgreSQL, Redis
- **Frontend**: Next.js 14, React, TypeScript, Material UI v5
- **Streaming**: WebRTC dla video/audio

## Funkcjonalności

- Panel logowania z head adminem
- Head admin ma pełny dostęp do całego komputera
- Admini mogą zarządzać użytkownikami i uprawnieniami
- Real-time monitoring zmian plików przez Socket.io
- Streaming video/audio bez pobierania
- System uprawnień (read/write) dla użytkowników

## Instalacja i Uruchomienie

### 1. Zainstaluj zależności

```bash
npm run install:all
```

### 2. Uruchom PostgreSQL i Redis

#### Opcja A: Używając Docker (Zalecane)

Jeśli masz zainstalowany Docker, możesz uruchomić PostgreSQL i Redis jednym poleceniem:

```bash
docker-compose up -d
```

To uruchomi:
- PostgreSQL na porcie `5432`
- Redis na porcie `6379`

Aby zatrzymać:
```bash
docker-compose down
```

#### Opcja B: Ręczna instalacja

**PostgreSQL:**
- Pobierz i zainstaluj PostgreSQL z https://www.postgresql.org/download/
- Utwórz bazę danych:
```sql
CREATE DATABASE file_manager;
```

**Redis:**
- Windows: Pobierz z https://github.com/microsoftarchive/redis/releases lub użyj WSL
- Linux/Mac: `sudo apt-get install redis-server` lub `brew install redis`
- Uruchom: `redis-server`

### 3. Skonfiguruj plik .env

**Plik `.env` musi być w folderze `backend/`**

Skopiuj plik przykładowy:
```bash
# Windows (PowerShell)
Copy-Item backend\.env.example backend\.env

# Linux/Mac
cp backend/.env.example backend/.env
```

Następnie edytuj `backend/.env` i ustaw swoje dane:

```env
PORT=3001
NODE_ENV=development
JWT_SECRET=twoj-sekretny-klucz-zmien-to-w-produkcji
POSTGRES_HOST=localhost
POSTGRES_PORT=5432
POSTGRES_DB=file_manager
POSTGRES_USER=postgres
POSTGRES_PASSWORD=postgres
REDIS_HOST=localhost
REDIS_PORT=6379
REDIS_PASSWORD=
FRONTEND_URL=http://localhost:3000
```

**Ważne:** Jeśli używasz innych danych do PostgreSQL/Redis, zaktualizuj odpowiednie wartości w pliku `.env`.

### 4. Uruchom aplikację

Z głównego folderu projektu uruchom:

```bash
npm run dev
```

To uruchomi jednocześnie:
- **Backend** na `http://localhost:3001`
- **Frontend (Next.js)** na `http://localhost:3000`

Aplikacja automatycznie:
- Połączy się z bazą danych PostgreSQL
- Utworzy potrzebne tabele
- Utworzy konto head admina 
- Połączy się z Redis

### Alternatywnie: Uruchom osobno

Jeśli chcesz uruchomić backend i frontend osobno:

```bash
# Terminal 1 - Backend
npm run dev:backend

# Terminal 2 - Frontend
npm run dev:frontend
```
## Workflow Git

Projekt używa następującej struktury gałęzi:
- **`prod`** - stabilna wersja produkcyjna
- **`dev`** - główna gałąź deweloperska

### Szybki start z Git

1. **Inicjalizacja repozytorium:**
   ```powershell
   .\init-repo.ps1
   ```

2. **Utworzenie nowej gałęzi dla zmiany:**
   ```powershell
   .\create-branch.ps1 "opis-zmiany"
   ```

3. **Scalenie z dev:**
   ```powershell
   .\merge-to-dev.ps1 "nazwa-gałęzi"
   ```

4. **Scalenie dev z prod:**
   ```powershell
   .\merge-to-prod.ps1
   ```

Szczegółowe instrukcje: [.git-workflow.md](.git-workflow.md)

## Struktura projektu

```
file_manager/
├── backend/          # Backend Node.js/Express
│   ├── src/
│   │   ├── db/      # PostgreSQL i Redis
│   │   ├── routes/   # API routes
│   │   ├── socket/   # Socket.io handlers
│   │   └── utils/    # Utilities
│   └── package.json
├── frontend/         # Frontend Next.js
│   ├── app/          # Next.js App Router
│   │   ├── login/    # Strona logowania
│   │   ├── files/    # File Manager
│   │   └── admin/    # Panel administracyjny
│   ├── components/   # Komponenty współdzielone
│   ├── contexts/     # Context API
│   └── package.json
└── package.json
```

## Migracja do Next.js i Material UI

Projekt został zmigrowany z Vite/React do **Next.js 14** z **Material UI v5**. Wszystkie komponenty zostały przepisane z użyciem nowoczesnych komponentów Material UI.

Szczegóły migracji: [MIGRATION_GUIDE.md](MIGRATION_GUIDE.md)

## API Endpoints

### Auth
- `POST /api/auth/login` - Logowanie
- `POST /api/auth/register` - Rejestracja (tylko dla adminów)

### Files
- `GET /api/files/list?path=` - Lista plików
- `GET /api/files/content?path=` - Zawartość pliku tekstowego
- `GET /api/files/download?path=` - Pobierz plik

### Admin
- `GET /api/admin/users` - Lista użytkowników
- `POST /api/admin/users` - Utwórz użytkownika
- `DELETE /api/admin/users/:id` - Usuń użytkownika
- `GET /api/admin/users/:id/permissions` - Uprawnienia użytkownika
- `POST /api/admin/users/:id/permissions` - Ustaw uprawnienie
- `DELETE /api/admin/users/:id/permissions/:permissionId` - Usuń uprawnienie

### Streaming
- `GET /api/stream/stream?path=` - Stream video/audio

## Socket.io Events

### Client → Server
- `watch:directory` - Rozpocznij monitorowanie katalogu
- `unwatch:directory` - Zatrzymaj monitorowanie

### Server → Client
- `file:added` - Nowy plik
- `file:removed` - Usunięty plik
- `file:renamed` - Zmieniona nazwa
- `file:changed` - Zmiana w pliku

