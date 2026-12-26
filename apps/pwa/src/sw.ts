import { clientsClaim } from 'workbox-core';
import { ExpirationPlugin } from 'workbox-expiration';
import { createHandlerBoundToURL, precacheAndRoute } from 'workbox-precaching';
import { NavigationRoute, registerRoute } from 'workbox-routing';
import { CacheFirst, StaleWhileRevalidate } from 'workbox-strategies';
import { BusEventi } from './logica/bus-eventi';
import { RepositoryIndexedDB } from './persistenza/repository-indexeddb';
import { GestoreSync, TrasportoHttp } from './servizi/gestore-sync';

declare let self: ServiceWorkerGlobalScope;

// Al primo accesso controlla subito la pagina. Senza skipWaiting una nuova versione
// si attiva solo al successivo avvio dell'app, mai durante una partita.
clientsClaim();

// A. Cache-First: codice dell'app (con revisione per file) e tile della mappa.
precacheAndRoute(self.__WB_MANIFEST);
registerRoute(new NavigationRoute(createHandlerBoundToURL('/index.html'), { denylist: [/^\/(api|contenuti|backoffice)/] }));
registerRoute(
  ({ url }) => url.pathname.startsWith('/tile/'),
  new CacheFirst({ cacheName: 'mappa-bari', plugins: [new ExpirationPlugin({ maxEntries: 1500, purgeOnQuotaError: true })] }),
);

// B. Stale-While-Revalidate: storie, quiz e immagini.
// Le richieste con ?v= servono a ottenere una versione precisa e vanno direttamente in rete.
registerRoute(
  ({ url }) => url.pathname.startsWith('/contenuti/') && !url.searchParams.has('v'),
  new StaleWhileRevalidate({ cacheName: 'contenuti-2' }),
);

// Background Sync: completa l'invio anche ad app chiusa, dove il browser lo permette (non su iOS).
self.addEventListener('sync', ((evento: ExtendableEvent) => evento.waitUntil(svuotaOutbox())) as EventListener);

async function svuotaOutbox(): Promise<void> {
  const repository = new RepositoryIndexedDB();
  if ((await repository.getEventiOutbox()).length === 0) return;
  const gestore = new GestoreSync(repository, new TrasportoHttp(), new BusEventi(), () => '', false);
  // L'errore dice al browser di riprovare più tardi.
  if (!(await gestore.sincronizzaEventiOutbox())) throw new Error('Outbox non ancora svuotata');
  for (const client of await self.clients.matchAll()) client.postMessage('OUTBOX_SVUOTATA');
}
