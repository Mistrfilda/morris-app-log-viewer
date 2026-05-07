# Implementation Plan

Tento dokument popisuje MVP pro interní Nuxt aplikaci na procházení PHP logů a Tracy HTML snapshotů.

## Fáze 1: Dokumentace a projektová pravidla

### Cíl

Projekt má srozumitelný kontext pro další implementaci.

### Výstupy

- `README.md` popisuje účel, stack, lokální spuštění, `.env` konfiguraci a Kubernetes/PVC provoz.
- `.env.example` obsahuje výchozí konfiguraci pro lokální ukázková data.
- `.junie/skills/log-viewer-domain/SKILL.md` zachycuje doménová a bezpečnostní pravidla.
- `.junie/skills/vue-tailwind-app/SKILL.md` zachycuje Vue/Nuxt/Tailwind konvence.

### Success criteria

- Nový vývojář pochopí, že aplikace je read-only interní nástroj nad `LOG_DIRECTORY`.
- Dokumentace jasně říká, že samostatný backend není potřeba; používá se Nuxt server API.

## Fáze 2: Nuxt aplikační kostra

### Cíl

Projekt jde spustit jako Nuxt aplikace se základními stránkami a serverovou vrstvou.

### Výstupy

- `package.json`, `nuxt.config.ts`, `tsconfig.json` a základní skripty.
- `app.vue`, `components/AppShell.vue` a základní routy pro `/`, `/logs`, `/tracy`.
- Health endpoint pro ověření Nitro server API.

### Success criteria

- `npm run dev` spustí aplikaci.
- `npm run typecheck` a `npm run build` projdou nad prázdnou kostrou.

## Fáze 3: Bezpečné listování souborů

### Cíl

Server umí bezpečně načíst metadata souborů z `LOG_DIRECTORY`.

### Výstupy

- Konfigurace pro `LOG_DIRECTORY`, file patterny a limit položek.
- Path safety utility blokující path traversal.
- File service vracející jméno, typ, velikost, modifikaci a odvozené datum.
- Tracy service pro extrakci `<title>`.
- `GET /api/files?kind=log|tracyHtml|all`.

### Success criteria

- Ukázková složka `./files` vrátí 4 log soubory a 4 Tracy HTML soubory.
- Pokus o `../README.md` je odmítnut a nevrátí obsah souboru.

## Fáze 4: Log detail a filtrování

### Cíl

Uživatel může otevřít log a filtrovat parsované položky.

### Výstupy

- Parser Monolog-like řádků.
- `GET /api/logs/:file` s filtry `q`, `level`, `from`, `to`, `limit`, `offset`.
- `/logs` tabulka souborů podle Tailwind Plus table patternu.
- `/logs/:file` detail se search inputem, časovým filtrem, level filtrem a seznamem položek.

### Success criteria

- `app-log-2026-05-02.log` zobrazí `ERROR` i `INFO` položky.
- Fulltext `Gemini` najde relevantní položky.
- Level a časové filtry zúží výsledky server-side.
- Neparsovatelné řádky jsou zobrazené jako raw fallback místo selhání parseru.

## Fáze 5: Tracy list, preview a propojení z logů

### Cíl

Uživatel může procházet Tracy snapshoty a přecházet na ně z log detailu.

### Výstupy

- `GET /api/tracy`, `GET /api/tracy/:file/meta`, `GET /api/tracy/:file/raw`.
- `/tracy` tabulka snapshotů s titulkem chyby.
- `/tracy/:file` sandboxovaný iframe preview.
- Detekce explicitních `.html` odkazů v log řádcích.
- Related Tracy candidates podle data.

### Success criteria

- Tracy list vytáhne názvy chyb z `<title>` u ukázkových souborů.
- Raw endpoint odmítne cesty mimo `LOG_DIRECTORY` a ne-HTML soubory.
- Log detail zobrazí explicitní i datově související Tracy odkazy, pokud existují.

## Navazující rozšíření mimo MVP

- Autentizace nebo integrace s ingress auth.
- Persistovaný index pro velmi velké logy.
- Pokročilé agregace podle `requestId`, `runId` nebo `jobRequestType`.
- Export filtrovaných výsledků.
- Kubernetes manifesty nebo Helm chart.