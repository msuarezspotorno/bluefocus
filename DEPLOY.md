# Deploy rapido — BlueFocus

## Metodo Vercel

1. Vai su GitHub.
2. Crea un nuovo repository.
3. Carica tutti i file della cartella.
4. Vai su Vercel.
5. New Project → importa il repository.
6. Deploy.

## Aggiornare l'app

Ogni volta che modifichi:

```bash
git add .
git commit -m "Update BlueFocus"
git push
```

Vercel aggiorna automaticamente il sito.

## Tornare indietro

Su GitHub puoi vedere tutti i commit precedenti.
Su Vercel puoi fare rollback a un deploy precedente.

## Nota dati

I dati utente sono ancora in `localStorage`.
Questo significa:

- restano nel browser
- non sono sincronizzati tra dispositivi
- non serve account

Per sync tra dispositivi servirà Supabase.
