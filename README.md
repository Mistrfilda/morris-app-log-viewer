# Morris App Log Viewer

Interní read-only aplikace pro procházení PHP aplikačních logů a Tracy HTML snapshotů uložených ve sdílené složce, typicky na Kubernetes PVC.

## Co aplikace řeší

- zobrazí dostupné `.log` soubory z konfigurované složky,
- umožní otevřít detail logu, parsovat Monolog-like řádky a filtrovat podle textu, času a úrovně,
- zobrazí dostupné Tracy `.html` snapshoty včetně titulku chyby z `<title>`,
- umožní bezpečný preview Tracy HTML přes omezený Nuxt endpoint,
- best-effort propojí log záznamy na Tracy HTML soubory, pokud log obsahuje explicitní odkaz nebo podle souvisejícího data.

Aplikace je určena jako interní nástroj. Logy i Tracy snapshoty mohou obsahovat citlivá data, tokeny, konfiguraci nebo osobní údaje.

## Technologický stack

- `Node.js LTS` jako runtime.
- `Nuxt` (`Vue 3`, `TypeScript`, `Nitro`) pro stránky i serverové API v jednom projektu.
- `Tailwind CSS` pro styling.
- `@headlessui/vue` a `@heroicons/vue` kvůli kompatibilitě s Tailwind Plus komponentami.
- Lokální Tailwind Plus příklady v `.twui/` jako zdroj UI patternů.

## Očekávané obrazovky

- `/logs` — tabulka log souborů se jménem, velikostí, poslední modifikací a počty úrovní.
- `/logs/:file` — detail logu s fulltextovým filtrem, filtrem času od/do, filtrem úrovně a parsovanými položkami.
- `/tracy` — tabulka Tracy HTML snapshotů se jménem, odvozeným časem, velikostí, modifikací a titulkem chyby.
- `/tracy/:file` — detail Tracy snapshotu se sandboxovaným iframe preview a fallback odkazem na raw HTML.

## Lokální spuštění

Projekt bude inicializovaný jako Nuxt aplikace. Po implementaci aplikační kostry bude lokální workflow:

```bash
cp .env.example .env
npm install
npm run dev
```

Výchozí ukázková data jsou v `./files`.

## Konfigurace

Konfigurace se čte z `.env`:

```dotenv
LOG_DIRECTORY=./files
PORT=3000
LOG_FILE_PATTERN=*.log
TRACY_FILE_PATTERN=*.html
MAX_LOG_ENTRIES=500
```

### `LOG_DIRECTORY`

`LOG_DIRECTORY` je jediný povolený kořen pro čtení souborů. Serverová vrstva musí každou cestu normalizovat a ověřit, že výsledný soubor stále leží uvnitř této složky. Aplikace nesmí vystavit adresář staticky ani umožnit path traversal typu `../README.md`.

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
- Preview má být sandboxovaný iframe. Pokud sandbox omezí interaktivitu Tracy, detail nabídne fallback odkaz na raw endpoint.
- MVP neobsahuje autentizaci; aplikace má běžet pouze v důvěryhodné interní síti nebo za externí autentizací.

## Troubleshooting

- Pokud seznam souborů nic nevrací, zkontroluj `LOG_DIRECTORY` a práva procesu pro čtení složky.
- Pokud nejdou otevřít Tracy soubory, ověř příponu `.html` a že soubor neleží mimo povolenou složku.
- Pokud filtr vrací méně položek, zkontroluj `MAX_LOG_ENTRIES` a query parametry detailu logu.