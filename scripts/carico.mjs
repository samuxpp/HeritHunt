// Prova di carico per RNF-12: molti giocatori tornano online nello stesso momento.
// Uso: node scripts/carico.mjs [giocatori=500] [indirizzo=http://localhost:8080]
// Crea squadre vere: usarlo solo su un database di prova.
const giocatori = Number(process.argv[2] ?? 500);
const indirizzo = process.argv[3] ?? 'http://localhost:8080';
const idItinerario = 'bari-tra-mare-e-pietra';

async function invia(percorso, corpo, token) {
  const risposta = await fetch(`${indirizzo}/api/${percorso}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...(token && { Authorization: `Bearer ${token}` }) },
    body: JSON.stringify(corpo),
  });
  if (!risposta.ok) throw new Error(`${percorso}: HTTP ${risposta.status}`);
  return risposta.json();
}

// Squadre da cinque giocatori, create a gruppi per non misurare anche questa fase.
const sessioni = [];
while (sessioni.length < giocatori) {
  const gruppo = await Promise.all(Array.from({ length: 10 }, async () => {
    const prima = await invia('squadre', { nomeSquadra: `Carico ${crypto.randomUUID().slice(0, 8)}`, nickname: 'g0' });
    const altri = await Promise.all([1, 2, 3, 4].map((n) => invia('squadre/ingresso', { codiceInvito: prima.codiceInvito, nickname: `g${n}` })));
    return [prima, ...altri];
  }));
  sessioni.push(...gruppo.flat());
}

const tempi = await Promise.all(sessioni.slice(0, giocatori).map(async ({ token, idGiocatore, idSquadra }) => {
  const base = { idGiocatore, idSquadra, idItinerario, idPoi: 'castello-svevo' };
  const eventi = [
    { ...base, id: crypto.randomUUID(), tipo: 'POI_RAGGIUNTO', orario: new Date(Date.now() - 60_000).toISOString() },
    { ...base, id: crypto.randomUUID(), tipo: 'RISPOSTA_DATA', idDomanda: 'd1', idOpzione: 'B', orario: new Date().toISOString() },
  ];
  const inizio = performance.now();
  const { confermati } = await invia('sync', { idItinerario, eventi }, token);
  if (confermati.length !== 2) throw new Error('Eventi non confermati');
  return performance.now() - inizio;
}));

tempi.sort((a, b) => a - b);
const percentile = (p) => Math.round(tempi[Math.ceil(tempi.length * p) - 1]);
console.log(`${giocatori} sincronizzazioni contemporanee: mediana ${percentile(0.5)} ms, 95° percentile ${percentile(0.95)} ms, massimo ${percentile(1)} ms`);

// Ogni squadra deve avere 35 punti: un arrivo e una risposta corretta, contati una volta sola.
const squadre = [...new Set(sessioni.map((s) => s.idSquadra))];
const voci = await Promise.all(squadre.map(async (id) => {
  const classifica = await (await fetch(`${indirizzo}/api/classifiche/${idItinerario}?squadra=${id}`)).json();
  return classifica.find((v) => v.idSquadra === id);
}));
const errate = voci.filter((v) => v?.punti !== 35);
console.log(errate.length === 0 ? 'Punteggi corretti per tutte le squadre' : `Punteggi errati: ${errate.length}`);
process.exitCode = errate.length === 0 ? 0 : 1;
