import { expect, type Page, test } from '@playwright/test';

const ITINERARIO = '/?itinerario=bari-tra-mare-e-pietra';
const CASTELLO = { latitude: 41.12735, longitude: 16.8659, accuracy: 10 };
const RISPOSTE_CASTELLO = ['Federico II di Svevia', 'Polonia', 'Per resistere ai cannoni', 'San Francesco d’Assisi'];
const nomeUnico = (base: string) => `${base} ${Date.now() % 1_000_000}`;

async function creaSquadra(pagina: Page, nome: string, indirizzo = ITINERARIO) {
  await pagina.goto(indirizzo);
  await pagina.getByLabel('Nome della squadra').fill(nome);
  await pagina.getByLabel('Il tuo nickname').fill('anna');
  await pagina.getByRole('button', { name: 'Crea e inizia' }).click();
}

const apriScheda = (pagina: Page, nome: string) => pagina.getByRole('navigation').getByRole('button', { name: nome }).click();

async function completaCastello(pagina: Page, risposte = RISPOSTE_CASTELLO) {
  await pagina.getByRole('button', { name: 'Apri la missione' }).click();
  await pagina.getByRole('button', { name: /Inizia le domande/ }).click();
  for (const [i, risposta] of risposte.entries()) {
    await pagina.getByLabel(risposta).check();
    await pagina.getByRole('button', { name: 'Conferma la risposta' }).click();
    await pagina.getByRole('button', { name: i < risposte.length - 1 ? 'Prossima domanda' : 'Vedi il risultato' }).click();
  }
}

test('S1 e S2: partita offline, riapertura, sincronizzazione e punti di squadra contati una volta', async ({ page, context, browser }) => {
  const squadra = nomeUnico('Offline');
  await creaSquadra(page, squadra);
  await apriScheda(page, 'Squadra');
  await expect(page.getByText('Itinerario disponibile offline')).toBeVisible();
  const codice = await page.getByTestId('codice').innerText();

  await context.setOffline(true);
  await page.goto(`${ITINERARIO}&demo=1`); // l'app si apre dalla cache
  await completaCastello(page);
  await expect(page.getByRole('heading', { name: 'Missione completata: 4 su 4' })).toBeVisible();
  await page.getByRole('button', { name: 'Torna alla mappa' }).click();

  // I premi della tappa arrivano subito, anche senza rete.
  const annuncio = page.getByRole('dialog', { name: 'Premi ottenuti' });
  await expect(annuncio).toContainText('Corona di Federico');
  await expect(annuncio).toContainText('Viandante');
  await annuncio.getByRole('button', { name: 'Continua' }).click();
  await expect(page.getByTestId('punti')).toHaveText('110');
  await expect(page.getByText('provvisori')).toBeVisible();

  await page.goto(ITINERARIO); // riapertura senza rete: i progressi ci sono ancora e i premi non si ripetono
  await apriScheda(page, 'Tappe');
  await expect(page.getByText('Completata, in attesa di invio: 4 su 4 corrette')).toBeVisible();
  await expect(annuncio).toBeHidden();

  // Un compagno risponde alle stesse domande, con la posizione del browser, e sincronizza per primo.
  const compagno = await browser.newContext({ geolocation: CASTELLO, permissions: ['geolocation'], baseURL: test.info().project.use.baseURL });
  const pagina2 = await compagno.newPage();
  await pagina2.goto(ITINERARIO);
  await pagina2.getByLabel('Ho un codice di invito').check();
  await pagina2.getByLabel('Codice di invito', { exact: true }).fill(codice);
  await pagina2.getByLabel('Il tuo nickname').fill('bruno');
  await pagina2.getByRole('button', { name: 'Entra e inizia' }).click();
  await completaCastello(pagina2);
  await expect(pagina2.getByText('Ricevuta dal server.')).toBeVisible();

  await context.setOffline(false);
  await expect(page.getByText('Progressi sincronizzati')).toBeVisible();
  await expect(page.getByText('provvisori')).toBeHidden();
  await expect(annuncio).toContainText('Occhio di falco'); // questo badge dipende anche dai compagni: lo assegna il server
  await annuncio.getByRole('button', { name: 'Continua' }).click();
  await apriScheda(page, 'Classifica');
  await expect(page.getByRole('listitem').filter({ hasText: squadra })).toContainText('110 punti');

  // Anna aveva giocato prima, anche se ha sincronizzato dopo: i punti sono tutti suoi, e la somma è quella della squadra.
  await apriScheda(page, 'Squadra');
  const contributi = page.locator('.contributi').getByRole('listitem');
  await expect(contributi).toHaveText(['anna (tu)110 punti', 'bruno0 punti']);
  await compagno.close();
});

test('S5: senza permesso di posizione l’app spiega come riattivarlo e resta consultabile', async ({ page }) => {
  await creaSquadra(page, nomeUnico('Negato'));
  await page.getByRole('button', { name: 'Attiva la posizione' }).click();
  await expect(page.getByRole('heading', { name: 'La posizione è disattivata' })).toBeVisible();
  await apriScheda(page, 'Tappe');
  await page.getByRole('button', { name: /Cattedrale di San Sabino.*Raggiungi il luogo/ }).click();
  await expect(page.getByRole('heading', { name: 'Cattedrale di San Sabino' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Apri la missione' })).toBeHidden();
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
  await curatore.getByRole('button', { name: 'Modifica Bari, tra mare e pietra' }).click();
  await curatore.getByRole('button', { name: 'Modifica Palazzo Ateneo' }).click();
  await expect(curatore.getByRole('group', { name: /^Domanda \d/ })).toHaveCount(4);
  const descrizione = curatore.getByLabel('Descrizione breve');
  const originale = await descrizione.inputValue();

  const salvaEPubblica = async (testo: string) => {
    await descrizione.fill(testo);
    await curatore.getByRole('button', { name: 'Salva bozza' }).click();
    await curatore.getByRole('button', { name: 'Pubblica' }).click();
    await expect(curatore.getByText(/Versione \d+ pubblicata/)).toBeVisible();
  };
  const corretta = nomeUnico('La sede storica dell’Università, versione');
  await salvaEPubblica(corretta);

  await apriScheda(page, 'Squadra');
  await page.getByRole('button', { name: 'Sincronizza ora' }).click();
  await apriScheda(page, 'Tappe');
  await expect(page.getByText(corretta)).toBeVisible();

  await curatore.getByRole('button', { name: 'Modifica Palazzo Ateneo' }).click();
  await salvaEPubblica(originale); // i dati dimostrativi tornano com'erano
});

for (const [formato, viewport] of Object.entries({
  smartphone: { width: 360, height: 640 }, tablet: { width: 820, height: 1180 }, PC: { width: 1440, height: 900 },
})) {
  test(`su ${formato} la mappa occupa tutto lo schermo e i pannelli non escono dai bordi`, async ({ page }) => {
    await page.setViewportSize(viewport);
    await creaSquadra(page, nomeUnico('Schermo'));
    await expect(page.locator('.mappa canvas')).toBeVisible();
    expect(await page.locator('.mappa').boundingBox()).toEqual({ x: 0, y: 0, ...viewport });
    await expect(page.locator('.segnaposto')).toHaveCount(11);
    for (const scheda of ['Tappe', 'Premi', 'Classifica', 'Squadra']) {
      await apriScheda(page, scheda);
      const pannello = (await page.locator('.pannello').boundingBox())!;
      expect(pannello.x).toBeGreaterThanOrEqual(0);
      expect(pannello.x + pannello.width).toBeLessThanOrEqual(viewport.width);
      expect(await page.locator('.pannello').evaluate((p) => p.scrollWidth - p.clientWidth)).toBe(0);
    }
  });
}

test('il giro simulato si avvia da ogni schermata, si mette in pausa, salta alla tappa e si spegne', async ({ browser }) => {
  // Con il permesso già concesso il pulsante deve esserci lo stesso.
  const contesto = await browser.newContext({
    geolocation: { latitude: 41.12, longitude: 16.85, accuracy: 10 }, permissions: ['geolocation'],
    baseURL: test.info().project.use.baseURL, viewport: { width: 390, height: 844 },
  });
  const page = await contesto.newPage();
  await creaSquadra(page, nomeUnico('Giro'));
  const avvia = page.getByRole('button', { name: 'Giro simulato', exact: true });
  for (const scheda of ['Mappa', 'Tappe', 'Premi', 'Classifica', 'Squadra']) {
    await apriScheda(page, scheda);
    await expect(avvia).toBeInViewport();
  }
  await avvia.click();
  await page.getByRole('button', { name: 'Metti in pausa il giro simulato' }).click();
  await expect(page.getByRole('button', { name: 'Riprendi il giro simulato' })).toBeVisible();
  await page.getByRole('button', { name: 'Salta alla tappa' }).click();
  await expect(page.getByText('Sei arrivato')).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Castello Svevo' })).toBeVisible();
  await page.getByRole('button', { name: 'Salta alla tappa' }).click();
  await expect(page.getByRole('heading', { name: 'Strada delle orecchiette' })).toBeVisible();
  await expect(page.getByText('Sei arrivato')).toBeVisible();
  await page.getByRole('button', { name: 'Esci dal giro simulato' }).click();
  await expect(avvia).toBeVisible();
  await contesto.close();
});

test('Indietro chiude missioni e pannelli, e le tappe si sfogliano dalla mappa', async ({ page }) => {
  await creaSquadra(page, nomeUnico('Indietro'));
  await apriScheda(page, 'Premi');
  await apriScheda(page, 'Tappe');
  await page.goBack(); // da un pannello all'altro non si accumulano passi
  await expect(page.locator('.pannello')).toBeHidden();

  await page.goto(`${ITINERARIO}&demo=1`);
  await expect(page.getByText('Sei arrivato')).toBeVisible();
  await page.getByRole('button', { name: 'Metti in pausa il giro simulato' }).click();
  await apriScheda(page, 'Tappe');
  await page.getByRole('button', { name: /Castello Svevo.*Sbloccata/ }).click();
  const missione = page.getByRole('dialog', { name: 'Castello Svevo' });
  await missione.getByRole('button', { name: /Inizia le domande/ }).click();
  await missione.getByRole('button', { name: 'Rileggi la storia' }).click();
  await expect(missione.getByText('Il primo castello')).toBeVisible();
  await page.goBack();
  await expect(missione).toBeHidden();
  await expect(page.getByRole('heading', { name: 'Tappe', exact: true })).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.locator('.pannello')).toBeHidden();

  await page.getByRole('button', { name: 'Tappa successiva' }).click();
  await expect(page.getByRole('heading', { name: 'Strada delle orecchiette' })).toBeVisible();
  await page.getByRole('button', { name: 'Tappa precedente' }).click();
  await expect(page.getByRole('heading', { name: 'Castello Svevo' })).toBeVisible();

  await apriScheda(page, 'Squadra');
  await page.getByRole('button', { name: 'Cambia itinerario' }).click();
  await page.getByRole('button', { name: /Bari, tra mare e pietra/ }).click();
  await expect(page.getByRole('button', { name: 'Giro simulato', exact: true })).toBeVisible(); // la squadra è rimasta
});

test('chi cancella i propri dati sparisce dal telefono e dal server', async ({ page }) => {
  await creaSquadra(page, nomeUnico('Privacy'));
  await apriScheda(page, 'Squadra');
  await page.getByRole('button', { name: 'Informativa privacy' }).click();
  await expect(page.getByRole('dialog', { name: 'Informativa privacy' })).toContainText('Che cosa arriva al server');
  await page.getByRole('button', { name: 'Ho capito' }).click();

  page.on('dialog', (conferma) => void conferma.accept());
  const cancellazione = page.waitForResponse((r) => r.request().method() === 'DELETE');
  await page.getByRole('button', { name: 'Cancella i miei dati' }).click();
  expect((await cancellazione).status()).toBe(204);
  await expect(page.getByLabel('Nome della squadra')).toBeVisible(); // si torna alla scelta della squadra
});
