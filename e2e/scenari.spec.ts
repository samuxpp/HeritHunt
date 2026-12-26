import { expect, type Page, test } from '@playwright/test';

const ITINERARIO = '/?itinerario=roma-barocca-e-antica';
const NAVONA = { latitude: 41.89896, longitude: 12.47309, accuracy: 10 };
const nomeUnico = (base: string) => `${base} ${Date.now() % 1_000_000}`;

async function creaSquadra(pagina: Page, nome: string, indirizzo = ITINERARIO) {
  await pagina.goto(indirizzo);
  await pagina.getByLabel('Nome della squadra').fill(nome);
  await pagina.getByLabel('Il tuo nickname').fill('anna');
  await pagina.getByRole('button', { name: 'Crea e inizia' }).click();
}

async function rispondi(pagina: Page, risposta: string) {
  await pagina.getByRole('button', { name: 'Apri la missione' }).click();
  await pagina.getByRole('button', { name: /Inizia il quiz/ }).click();
  await pagina.getByLabel(risposta).check();
  await pagina.getByRole('button', { name: 'Conferma la risposta' }).click();
}

test('S1 e S2: partita offline, riapertura, sincronizzazione e punti di squadra contati una volta', async ({ page, context, browser }) => {
  const squadra = nomeUnico('Offline');
  await creaSquadra(page, squadra);
  await expect(page.getByText('Itinerario disponibile offline')).toBeVisible();
  await page.getByRole('button', { name: 'Squadra' }).click();
  const codice = await page.getByTestId('codice').innerText();
  await page.getByRole('button', { name: 'Percorso' }).click();

  await context.setOffline(true);
  await page.goto(`${ITINERARIO}&demo=1`); // l'app si apre dalla cache
  await rispondi(page, 'Nilo');
  await expect(page.getByRole('heading', { name: 'Risposta corretta' })).toBeVisible();
  await page.getByRole('button', { name: 'Torna al percorso' }).click();
  await expect(page.getByTestId('punti')).toHaveText('60');
  await expect(page.getByText('provvisori')).toBeVisible();

  await page.goto(ITINERARIO); // riapertura senza rete: i progressi ci sono ancora
  await expect(page.getByText('Risposta salvata, in attesa di invio, risposta corretta')).toBeVisible();

  // Un compagno risponde alla stessa tappa, con la posizione del browser, e sincronizza per primo.
  const compagno = await browser.newContext({ geolocation: NAVONA, permissions: ['geolocation'], baseURL: test.info().project.use.baseURL });
  const pagina2 = await compagno.newPage();
  await pagina2.goto(ITINERARIO);
  await pagina2.getByLabel('Ho un codice di invito').check();
  await pagina2.getByLabel('Codice di invito', { exact: true }).fill(codice);
  await pagina2.getByLabel('Il tuo nickname').fill('bruno');
  await pagina2.getByRole('button', { name: 'Entra e inizia' }).click();
  await rispondi(pagina2, 'Nilo');
  await expect(pagina2.getByText('Ricevuta dal server.')).toBeVisible();

  await context.setOffline(false);
  await expect(page.getByText('Progressi sincronizzati')).toBeVisible();
  await expect(page.getByText('provvisori')).toBeHidden();
  await page.getByRole('button', { name: 'Classifica' }).click();
  await expect(page.getByRole('listitem').filter({ hasText: squadra })).toContainText('60 punti');
  await compagno.close();
});

test('S5: senza permesso di posizione l’app spiega come riattivarlo e resta consultabile', async ({ page }) => {
  await creaSquadra(page, nomeUnico('Negato'));
  await page.getByRole('button', { name: 'Attiva la posizione' }).click();
  await expect(page.getByRole('heading', { name: 'La posizione è disattivata' })).toBeVisible();
  await expect(page.getByRole('button', { name: /Pantheon.*Raggiungi il luogo/ })).toBeDisabled();
});

test('S6: una correzione pubblicata dal curatore arriva a chi sta giocando', async ({ page, browser }) => {
  const password = process.env.PASSWORD_DEMO;
  test.skip(!password, 'Imposta PASSWORD_DEMO per provare il back-office');
  await creaSquadra(page, nomeUnico('Contenuti'));
  await expect(page.getByText('Progressi sincronizzati')).toBeVisible();

  const curatore = await (await browser.newContext({ baseURL: test.info().project.use.baseURL })).newPage();
  await curatore.goto('/backoffice/');
  await curatore.getByLabel('Email').fill('curatore@herithunt.local');
  await curatore.getByLabel('Password').fill(password!);
  await curatore.getByRole('button', { name: 'Accedi' }).click();
  await curatore.getByRole('button', { name: 'Modifica Roma barocca e antica' }).click();
  await curatore.getByRole('button', { name: 'Modifica Fontana di Trevi' }).click();
  const testo = nomeUnico('Descrizione corretta');
  await curatore.getByLabel('Descrizione breve').fill(testo);
  await curatore.getByRole('button', { name: 'Salva bozza' }).click();
  await curatore.getByRole('button', { name: 'Pubblica' }).click();
  await expect(curatore.getByText(/Versione \d+ pubblicata/)).toBeVisible();

  await page.getByRole('button', { name: 'Squadra' }).click();
  await page.getByRole('button', { name: 'Sincronizza ora' }).click();
  await page.getByRole('button', { name: 'Percorso' }).click();
  await expect(page.getByText(testo)).toBeVisible();
});
