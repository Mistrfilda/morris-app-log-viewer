# Morris App Log Viewer

Interní read-only aplikace pro procházení PHP aplikačních logů a Tracy HTML snapshotů uložených ve sdílené složce, typicky na Kubernetes PVC.

## Co aplikace řeší

- zobrazí dostupné `.log` soubory z konfigurované složky,
- umožní otevřít detail logu, parsovat Monolog-like řádky a filtrovat podle textu, času a úrovně,
- zobrazí dostupné Tracy `.html` snapshoty včetně titulku chyby z `<title>`,
- umožní bezpečný preview Tracy HTML přes omezený Nuxt endpoint,
- best-effort propojí log záznamy na Tracy HTML soubory, pokud log obsahuje explicitní odkaz nebo podle souvisejícího data.

Rozhraní je navržené jako tmavý diagnostický workbench. Obsahuje operační Overview, globální navigační hledání, URL filtry, split-view inspector log záznamů a responsive mobilní seznamy.

Aplikace je určena jako interní nástroj. Logy i Tracy snapshoty mohou obsahovat citlivá data, tokeny, konfiguraci nebo osobní údaje.

## Technologický stack

- `Node.js LTS` jako runtime.
- `Nuxt` (`Vue 3`, `TypeScript`, `Nitro`) pro stránky i serverové API v jednom projektu.
- `Tailwind CSS` pro styling.
- `@headlessui/vue` a `@heroicons/vue` kvůli kompatibilitě s Tailwind Plus komponentami.
- Lokální Tailwind Plus příklady v `.twui/` jako zdroj UI patternů.

## Očekávané obrazovky

- `/` — operační souhrn logů, entries, chyb a posledních Tracy snapshotů.
- `/logs` — tabulka log souborů se jménem, velikostí, poslední modifikací a počty úrovní.
- `/logs/:file` — split-view detail logu s fulltextem, časovým a severity filtrem, korelačními metadata a inspector panelem.
- `/tracy` — tabulka Tracy HTML snapshotů se jménem, odvozeným časem, velikostí, modifikací a titulkem chyby.
- `/tracy/:file` — detail Tracy snapshotu se sandboxovaným iframe preview a fallback odkazem na raw HTML.

## Lokální spuštění

Lokální workflow:

```bash
cp .env.example .env
npm install
npm run dev
```

Výchozí ukázková data jsou v `./files`.

## Ovládání workbenche

- `Ctrl+K` nebo `Cmd+K` otevře hledání log a Tracy souborů.
- `/` v detailu logu zaměří fulltext.
- `J` a `K` mění vybraný log záznam na aktuální stránce.
- Korelační hodnoty jako `requestId` a `runId` lze použít jako fulltextový filtr kliknutím.
- Volitelný auto-refresh kontroluje aktivní log každých 10 sekund a načte detail pouze po změně souboru.

Filtry, stránka a vybraný řádek jsou uložené v URL. Nastavení auto-refresh je lokální prohlížečová preference.

## Konfigurace

Konfigurace se čte z `.env`:

```dotenv
LOG_DIRECTORY=./files
PORT=3000
LOG_FILE_PATTERN=*.log
TRACY_FILE_PATTERN=*.html
MAX_LOG_ENTRIES=500
APP_PATH_PREFIXES=/var
```

### `LOG_DIRECTORY`

`LOG_DIRECTORY` je jediný povolený kořen pro čtení souborů. Serverová vrstva musí každou cestu normalizovat a ověřit, že výsledný soubor stále leží uvnitř této složky. Aplikace nesmí vystavit adresář staticky ani umožnit path traversal typu `../README.md`.

Souhrny souborů se cacheují v paměti Node procesu podle velikosti a času poslední změny. Cache se po restartu procesu znovu vytvoří a nikdy nezapisuje do log adresáře.

### `APP_PATH_PREFIXES`

Volitelný, čárkou oddělený seznam absolutních cest (výchozí `/var`), které agentní API ořízne na relativní cesty repozitáře (např. `/var/src/...` → `src/...`). Jako fallback se automaticky zkracují i další absolutní Unix cesty obsahující kořenové složky aplikace (`src/`, `vendor/`, `bin/`, `temp/`, `config/`, `tests/`).

## API pro coding agenty

Morris vystavuje dedikované read-only HTTP rozhraní pro coding agenty oddělené od webového UI:

- `GET /llms.txt` — self-describing dokument v Markdownu s přehledem endpointů, parametrů a doporučeným dvoustupňovým postupem triage.
- `GET /api/agent/incidents` — agregovaný a deduplikovaný přehled posledních chyb (`ERROR`, `CRITICAL`, `ALERT`, `EMERGENCY`) napříč `.log` soubory a Tracy snapshoty (`days`, `maxFiles`, `limit`, `level`, `source`, `q`, `format`).
- `GET /api/agent/tracy/:file` — sanitizovaný detail Tracy dumpu (přijímá `.html` i `.md` alias, výchozí omezení `maxLines=300` s možností `full=1`, při chybějícím `.md` vrací metadata z `.html`).
- `GET /api/agent/logs/:file` — sanitizované a filtrované záznamy jednoho `.log` souboru (`level`, `q`, `from`, `to`, `limit`, `offset`, `format`).

Všechny `/api/agent/*` endpointy vrací výchozím způsobem `text/markdown; charset=utf-8` (volitelně JSON přes `?format=json` nebo `Accept: application/json`), normalizují cesty aplikace a automaticky maskují potenciální tajemství (`apiKey`, `token`, `password`, `secret`, `cookie`, `Authorization`, Bearer tokeny a hesla v DSN).

Příklady použití:

```bash
# 1. Objevení rozhraní
curl -s http://192.168.1.245:30175/llms.txt

# 2. Přehled posledních seskupených chyb (Markdown)
curl -s "http://192.168.1.245:30175/api/agent/incidents?days=7&limit=20"

# 3. Přehled jako JSON
curl -s "http://192.168.1.245:30175/api/agent/incidents?format=json"

# 4. Detail konkrétního Tracy dumpu (prvních 300 řádků / plný výpis)
curl -s "http://192.168.1.245:30175/api/agent/tracy/exception--2026-07-23--14-27--10e7aad62c.html"
curl -s "http://192.168.1.245:30175/api/agent/tracy/exception--2026-07-23--14-27--10e7aad62c.html?full=1"

# 5. Filtrovaný detail log souboru
curl -s "http://192.168.1.245:30175/api/agent/logs/app-log-2026-07-23.log?level=ERROR&limit=20"
```

## Kubernetes / PVC poznámky

Doporučené provozní nastavení:

- připojit PVC read-only do kontejneru, například jako `/logs`,
- nastavit `LOG_DIRECTORY=/logs`,
- nevystavovat aplikaci veřejně bez další ochrany,
- použít interní ingress, VPN nebo ingress autentizaci,
- neumožnit zápis do PVC z této aplikace.

Minimalistický koncept proměnných pro deployment:

```dotenv
NODE_ENV=production
PORT=3000
LOG_DIRECTORY=/logs
MAX_LOG_ENTRIES=500
```

### Deploy do MicroK8s

Deployment používá jeden Docker image pro Nuxt/Nitro aplikaci. Skript zvýší patch verzi v `deploy-versions.txt`, image sestaví a pushne do registry:

```bash
chmod +x deploy.sh
./deploy.sh
```

Výchozí registry je `192.168.1.245:32000`. Pokud se liší, předej ji přes env proměnnou:

```bash
REPO_URL=192.168.1.245:32000 ./deploy.sh
```

Výsledný image má tvar `192.168.1.245:32000/morris-app-log-viewer:<verze>`. Kubernetes manifesty nejsou součástí projektu; při vlastním deploymentu připoj PVC s logy read-only do `/logs` a nastav `LOG_DIRECTORY=/logs`.

## Bezpečnostní upozornění

- Tracy HTML snapshoty často obsahují stack traces, env proměnné, request data a části konfigurace.
- Raw HTML endpoint musí povolit pouze `.html` soubory uvnitř `LOG_DIRECTORY`.
- Preview používá sandboxovaný iframe. Raw fallback navíc posílá CSP `sandbox`, blokuje skripty a externí zdroje a zůstává pouze čitelným diagnostickým náhledem.
- MVP neobsahuje autentizaci; aplikace má běžet pouze v důvěryhodné interní síti nebo za externí autentizací.

## Troubleshooting

- Pokud seznam souborů nic nevrací, zkontroluj `LOG_DIRECTORY` a práva procesu pro čtení složky.
- Pokud nejdou otevřít Tracy soubory, ověř příponu `.html` a že soubor neleží mimo povolenou složku.
- Pokud filtr vrací méně položek, zkontroluj `MAX_LOG_ENTRIES` a query parametry detailu logu.
