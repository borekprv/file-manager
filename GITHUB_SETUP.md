# Instrukcja zapisania projektu w GitHubie

## Krok 1: Zainstaluj Git

1. Pobierz Git dla Windows: https://git-scm.com/download/win
2. Zainstaluj z domyślnymi ustawieniami
3. Zrestartuj terminal/PowerShell

## Krok 2: Skonfiguruj Git (pierwszy raz)

```powershell
git config --global user.name "Twoje Imię"
git config --global user.email "twoj@email.com"
```

## Krok 3: Utwórz repozytorium na GitHubie

1. Zaloguj się na https://github.com
2. Kliknij przycisk **"+"** w prawym górnym rogu → **"New repository"**
3. Wpisz nazwę: `file_manager` (lub inną)
4. Wybierz **Public** lub **Private**
5. **NIE zaznaczaj** "Initialize this repository with a README"
6. Kliknij **"Create repository"**

## Krok 4: Zainicjalizuj Git w projekcie

W folderze projektu (`C:\Users\Borek\Desktop\file_manager`) uruchom:

```powershell
# Inicjalizuj repozytorium
git init

# Dodaj wszystkie pliki (oprócz tych w .gitignore)
git add .

# Utwórz pierwszy commit
git commit -m "Initial commit: File Manager with Node.js, React, TypeScript, Socket.io, PostgreSQL, Redis"
```

## Krok 5: Połącz z GitHubem i wyślij

```powershell
# Dodaj remote (zamień YOUR_USERNAME na swoją nazwę użytkownika GitHub)
git remote add origin https://github.com/YOUR_USERNAME/file_manager.git

# Wyślij kod na GitHub
git branch -M main
git push -u origin main
```

## Alternatywnie: Użyj GitHub Desktop

Jeśli wolisz graficzny interfejs:

1. Pobierz GitHub Desktop: https://desktop.github.com/
2. Zaloguj się
3. File → Add Local Repository
4. Wybierz folder `C:\Users\Borek\Desktop\file_manager`
5. Kliknij "Publish repository" i wybierz nazwę

## Ważne pliki w .gitignore

Następujące pliki/foldery **NIE** będą zapisane w GitHubie (to dobrze):
- `node_modules/` - zależności (można zainstalować przez npm)
- `dist/`, `build/` - skompilowane pliki
- `.env` - plik z hasłami i konfiguracją (bezpieczeństwo!)
- `*.log` - logi

## Po zapisaniu w GitHubie

Inni użytkownicy mogą sklonować projekt:

```bash
git clone https://github.com/YOUR_USERNAME/file_manager.git
cd file_manager
npm run install:all
```

## Aktualizacja projektu w przyszłości

Gdy wprowadzisz zmiany:

```powershell
git add .
git commit -m "Opis zmian"
git push
```


