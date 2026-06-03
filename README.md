# BlueFocus — Pomodori Studio

Questa è la versione **app/PWA** di Pomodori Studio.

## Cosa cambia rispetto allo ZIP locale

- Può essere pubblicata online.
- Può essere installata come app su Mac, iPhone, iPad e Android.
- Ha `manifest.webmanifest`, `service-worker.js`, icone e file di versione.
- Resta compatibile con il salvataggio locale già esistente tramite `localStorage`.

## File principali

```text
index.html
styles.css
app.js
manifest.webmanifest
service-worker.js
app-config.json
version.json
package.json
vercel.json
icons/
scripts/
```

## Come provarla in locale

Aprire direttamente `index.html` funziona ancora, ma la PWA vera richiede un piccolo server locale.

Metodo semplice:

```bash
npm install
npm run dev
```

Poi apri l'indirizzo che compare nel terminale.

## Come pubblicarla online con GitHub + Vercel

1. Crea un repository GitHub chiamato `bluefocus`.
2. Carica tutti questi file nel repository.
3. Vai su Vercel.
4. Importa il repository.
5. Framework: `Other`.
6. Build command: lascia vuoto.
7. Output directory: lascia vuoto oppure `.`.
8. Deploy.

Dopo il deploy avrai un link tipo:

```text
https://bluefocus.vercel.app
```

## Come installarla come app

Dopo averla aperta online:

- su Chrome/Edge: icona installa nella barra indirizzi
- su iPhone/Safari: Condividi → Aggiungi alla schermata Home
- su Mac/Safari: File → Aggiungi al Dock

## Come gestire versioni future

Modifica i file, poi aggiorna `version.json` e `app-config.json`.

Oppure da terminale:

```bash
node scripts/bump-version.js 34.0.0
```

## Cosa controlla app-config.json

`app-config.json` serve a gestire impostazioni globali dell'app senza toccare subito tutto `app.js`.

Esempio:

```json
{
  "features": {
    "supabase": false,
    "pwaInstall": true,
    "winTheDay": true
  }
}
```

Per ora è una base. Nelle prossime versioni si può collegare sempre più logica dell'app a questo file.

## Prossimo step consigliato

1. Pubblicarla su GitHub + Vercel.
2. Usarla per qualche giorno.
3. Poi aggiungere Supabase per account veri, sync cloud e amici veri.
