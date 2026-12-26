import type { PuntoDiInteresse } from '@herithunt/regole';

export const ID_ITINERARIO_DEMO = 'roma-barocca-e-antica';
export const TITOLO_DEMO = 'Roma barocca e antica';
export const DESCRIZIONE_DEMO = 'Sei tappe a piedi da Piazza Navona a Fontana di Trevi, tra l’età imperiale e il Barocco.';

const opzioni = (...testi: string[]) => testi.map((testo, i) => ({ id: 'ABCDEF'[i], testo }));

type Tappa = Omit<PuntoDiInteresse, 'ordine' | 'attivo' | 'immagine'>;

const TAPPE: Tappa[] = [
  {
    id: 'quattro-fiumi',
    nome: 'Fontana dei Quattro Fiumi',
    descrizione: 'Al centro di Piazza Navona, sull’antico stadio di Domiziano.',
    storia:
      'Piazza Navona conserva la forma allungata dello stadio di Domiziano, costruito alla fine del I secolo. '
      + 'Al centro, Gian Lorenzo Bernini realizzò per papa Innocenzo X la fontana inaugurata nel 1651: quattro giganti '
      + 'rappresentano il Danubio, il Gange, il Nilo e il Rio della Plata, uno per ogni continente allora noto. '
      + 'Osserva le quattro figure: una di loro nasconde il volto.',
    geofence: { lat: 41.89896, lng: 12.47309, raggioMetri: 35 },
    quiz: {
      domanda: 'Quale fiume è raffigurato con il capo coperto da un velo?',
      opzioni: opzioni('Danubio', 'Gange', 'Nilo', 'Rio della Plata'),
      idOpzioneCorretta: 'C',
      spiegazione: 'Il velo del Nilo allude alle sue sorgenti, che nel Seicento erano ancora sconosciute agli europei.',
      punti: 50,
    },
  },
  {
    id: 'pantheon',
    nome: 'Pantheon',
    descrizione: 'Il tempio con la grande cupola in calcestruzzo, affacciato su Piazza della Rotonda.',
    storia:
      'L’edificio che vedi risale all’età di Adriano, nella prima metà del II secolo, e sostituì un tempio precedente '
      + 'danneggiato dagli incendi. L’imperatore lasciò però sul frontone il nome del primo costruttore. '
      + 'La cupola, larga circa 43 metri, riceve luce dal solo oculo centrale. Dal 609 il Pantheon è una chiesa, '
      + 'e questo lo ha protetto dalla rovina. All’interno si trova la tomba di Raffaello.',
    geofence: { lat: 41.89915, lng: 12.47685, raggioMetri: 35 },
    quiz: {
      domanda: 'Di chi è il nome scolpito sul frontone?',
      opzioni: opzioni('Adriano', 'Marco Agrippa', 'Augusto', 'Traiano'),
      idOpzioneCorretta: 'B',
      spiegazione: 'L’iscrizione ricorda Marco Agrippa, che fece costruire il primo Pantheon in età augustea.',
      punti: 50,
    },
  },
  {
    id: 'elefantino-minerva',
    nome: 'Elefantino della Minerva',
    descrizione: 'Un piccolo elefante che porta un obelisco egizio, in Piazza della Minerva.',
    storia:
      'L’obelisco fu ritrovato nel 1665 nel giardino del convento domenicano di Santa Maria sopra Minerva. '
      + 'Papa Alessandro VII affidò il monumento a Bernini, che ideò un elefante come simbolo di forza e sapienza. '
      + 'L’opera fu completata nel 1667. I romani la chiamarono «Porcin della Minerva», poi diventato «Pulcin».',
    geofence: { lat: 41.89797, lng: 12.47756, raggioMetri: 25 },
    quiz: {
      domanda: 'Chi scolpì l’elefante, su disegno di Bernini?',
      opzioni: opzioni('Francesco Borromini', 'Ercole Ferrata', 'Pietro da Cortona', 'Alessandro Algardi'),
      idOpzioneCorretta: 'B',
      spiegazione: 'Bernini ideò il monumento, ma la scultura è del suo collaboratore Ercole Ferrata.',
      punti: 60,
    },
  },
  {
    id: 'sant-ignazio',
    nome: 'Piazza di Sant’Ignazio',
    descrizione: 'Una piazza settecentesca simile a una scena teatrale, davanti alla chiesa dei Gesuiti.',
    storia:
      'Filippo Raguzzini disegnò la piazza nel Settecento come una quinta teatrale, con palazzi dalle facciate curve. '
      + 'La chiesa di Sant’Ignazio di Loyola è celebre per le prospettive dipinte dal gesuita Andrea Pozzo. '
      + 'Entrando, un disco nel pavimento indica il punto esatto da cui guardare verso l’alto.',
    geofence: { lat: 41.89934, lng: 12.47985, raggioMetri: 25 },
    quiz: {
      domanda: 'Che cosa ha di particolare la cupola della chiesa?',
      opzioni: opzioni('È interamente in vetro', 'È dipinta su una superficie piana', 'È la più alta di Roma', 'Proviene da un tempio romano'),
      idOpzioneCorretta: 'B',
      spiegazione: 'La cupola non fu mai costruita: Andrea Pozzo la dipinse in prospettiva su una grande tela.',
      punti: 60,
    },
  },
  {
    id: 'colonna-marco-aurelio',
    nome: 'Colonna di Marco Aurelio',
    descrizione: 'La colonna istoriata che dà il nome a Piazza Colonna.',
    storia:
      'Un fregio a spirale racconta le guerre di Marco Aurelio contro le popolazioni germaniche e sarmatiche lungo '
      + 'il Danubio. Fu innalzata dopo la morte dell’imperatore, sul modello della Colonna Traiana, ma con un rilievo '
      + 'più profondo e drammatico. Alla fine del Cinquecento papa Sisto V fece restaurare il monumento e collocare '
      + 'in cima una nuova statua.',
    geofence: { lat: 41.90085, lng: 12.47999, raggioMetri: 30 },
    quiz: {
      domanda: 'Quale statua si trova oggi in cima alla colonna?',
      opzioni: opzioni('San Pietro', 'Marco Aurelio', 'San Paolo', 'Minerva'),
      idOpzioneCorretta: 'C',
      spiegazione: 'La statua di San Paolo fu collocata nel 1589. San Pietro si trova invece sulla Colonna Traiana.',
      punti: 50,
    },
  },
  {
    id: 'fontana-di-trevi',
    nome: 'Fontana di Trevi',
    descrizione: 'La fontana più grande di Roma, mostra monumentale di un acquedotto antico.',
    storia:
      'Nicola Salvi vinse l’incarico e avviò i lavori nel 1732, ma morì prima di vederli conclusi: la fontana fu '
      + 'inaugurata nel 1762. Al centro domina Oceano, su un carro a forma di conchiglia trainato da cavalli marini. '
      + 'L’acqua arriva da un acquedotto voluto da Agrippa nel 19 a.C. e ancora in funzione.',
    geofence: { lat: 41.90093, lng: 12.48327, raggioMetri: 35 },
    quiz: {
      domanda: 'Quale acquedotto alimenta la fontana?',
      opzioni: opzioni('Acqua Claudia', 'Acqua Vergine', 'Acqua Marcia', 'Acqua Felice'),
      idOpzioneCorretta: 'B',
      spiegazione: 'L’Acqua Vergine deve il nome, secondo la leggenda, a una fanciulla che indicò la sorgente ai soldati.',
      punti: 50,
    },
  },
];

export const PUNTI_DEMO: PuntoDiInteresse[] = TAPPE.map((tappa, i) => ({
  ...tappa,
  ordine: i + 1,
  attivo: true,
  immagine: `/contenuti/immagini/${tappa.id}.svg`,
}));
