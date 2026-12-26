import { useCallback, useEffect, useState } from 'react';
import type { Api, Utente } from './api';
import { Messaggio, useOperazione } from './operazione';

export function GestioneUtenti({ api }: { api: Api }) {
  const [utenti, setUtenti] = useState<Utente[]>([]);
  const { esegui, stato } = useOperazione();
  const carica = useCallback(async () => setUtenti(await api.utenti()), [api]);
  useEffect(() => { void carica(); }, [carica]);

  return (
    <>
      <h1>Utenti del back-office</h1>
      <table>
        <thead><tr><th>Email</th><th>Ruolo</th><th>Stato</th><th><span className="nascosto">Azioni</span></th></tr></thead>
        <tbody>
          {utenti.map((u) => (
            <tr key={u.id}>
              <td>{u.email}</td>
              <td>{u.ruolo}</td>
              <td>{u.attivo ? 'Attivo' : 'Disattivato'}</td>
              <td>
                <button type="button" onClick={() => esegui(async () => { await api.impostaAttivo(u.id, !u.attivo); await carica(); })}>
                  {u.attivo ? 'Disattiva' : 'Riattiva'} {u.email}
                </button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      <h2>Nuovo utente</h2>
      <form className="stretto" onSubmit={(e) => {
        e.preventDefault();
        const modulo = e.currentTarget;
        const dati = new FormData(modulo);
        void esegui(async () => {
          await api.creaUtente({
            email: String(dati.get('email')), password: String(dati.get('password')), ruolo: dati.get('ruolo') as Utente['ruolo'],
          });
          modulo.reset();
          await carica();
          return 'Utente creato.';
        });
      }}>
        <label>Email <input name="email" type="email" required autoComplete="off" /></label>
        <label>Password iniziale <input name="password" type="password" required minLength={10} autoComplete="new-password" /></label>
        <label>Ruolo <select name="ruolo"><option value="curatore">Curatore</option><option value="amministratore">Amministratore</option></select></label>
        <Messaggio stato={stato} />
        <button type="submit">Crea utente</button>
      </form>
    </>
  );
}
