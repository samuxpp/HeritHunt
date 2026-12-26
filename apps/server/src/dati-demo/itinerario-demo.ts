import type { Domanda, PuntoDiInteresse } from '@herithunt/regole';

export const ID_ITINERARIO_DEMO = 'bari-tra-mare-e-pietra';
export const TITOLO_DEMO = 'Bari, tra mare e pietra';
export const DESCRIZIONE_DEMO =
  'Undici tappe a piedi dal Castello Svevo al borgo murattiano, tra santi, marinai, teatri e orecchiette.';

const PUNTI_DOMANDA = 25;

/** Le risposte ricevono gli identificatori A, B, C, D nell'ordine in cui sono scritte. */
function domanda(id: string, testo: string, risposte: string[], idOpzioneCorretta: string, spiegazione: string): Domanda {
  return {
    id, testo, idOpzioneCorretta, spiegazione, punti: PUNTI_DOMANDA,
    opzioni: risposte.map((risposta, i) => ({ id: 'ABCDEF'[i], testo: risposta })),
  };
}

type Tappa = Omit<PuntoDiInteresse, 'ordine' | 'attivo' | 'immagine'>;

// Le fonti di storie e risposte sono elencate in docs/fonti.md.
const TAPPE: Tappa[] = [
  {
    id: 'castello-svevo',
    nome: 'Castello Svevo',
    descrizione: 'La fortezza normanna e sveva che sorveglia Bari Vecchia da nove secoli.',
    storia:
      'Il primo castello lo volle il normanno Ruggero II, intorno al 1131, sui resti di costruzioni bizantine. '
      + 'Dopo la distruzione della città fu Federico II di Svevia a rimetterlo in piedi, tra il 1233 e il 1240. '
      + 'Nel Cinquecento Isabella d’Aragona e la figlia Bona Sforza ne fecero una corte rinascimentale, '
      + 'chiusa in una nuova cinta di bastioni. Oggi le mura sveve e quelle cinquecentesche si leggono ancora, una dentro l’altra.',
    geofence: { lat: 41.12735, lng: 16.8659, raggioMetri: 35 },
    monumento: { modello: 'castello', lat: 41.12826, lng: 16.86661, direzione: 144 },
    domande: [
      domanda('d1', 'Chi fece ricostruire il castello nel Duecento?',
        ['Ruggero II', 'Federico II di Svevia', 'Carlo V', 'Gioacchino Murat'], 'B',
        'Federico II lo recuperò tra il 1233 e il 1240: per questo si chiama Castello Svevo.'),
      domanda('d2', 'Bona Sforza visse qui da duchessa di Bari. Di quale Paese era stata regina?',
        ['Francia', 'Ungheria', 'Spagna', 'Polonia'], 'D',
        'Bona aveva sposato Sigismondo I di Polonia. Tornata a Bari, morì nel castello nel 1557.'),
      domanda('d3', 'Perché nel Cinquecento il castello fu circondato da bastioni?',
        ['Per resistere ai cannoni', 'Per ospitare un mercato', 'Per contenere le maree', 'Per allevare cavalli'], 'A',
        'Le mura medievali non bastavano più contro l’artiglieria pesante.'),
      domanda('d4', 'Secondo la leggenda, quale santo incontrò Federico II tra queste mura?',
        ['San Sabino', 'San Benedetto', 'San Francesco d’Assisi', 'Sant’Antonio di Padova'], 'C',
        'Il racconto è celebre, ma nessun documento dell’epoca lo conferma.'),
    ],
    sigillo: { nome: 'Corona di Federico', descrizione: 'Per chi ha aperto le porte della fortezza.' },
  },
  {
    id: 'arco-basso',
    nome: 'Strada delle orecchiette',
    descrizione: 'Strada Arco Basso, dove la pasta si fa a mano sull’uscio di casa.',
    storia:
      'Passato l’arco, i tavoli di legno escono sulla strada. Le signore di Bari Vecchia trascinano l’impasto con la punta '
      + 'di un coltello, lo rovesciano sul pollice e lasciano le orecchiette ad asciugare sui telai. '
      + 'È un gesto imparato da bambine e passato di madre in figlia, che oggi mostrano volentieri a chi si ferma. '
      + 'Intorno, i vicoli profumano di focaccia e di fritto.',
    geofence: { lat: 41.12712, lng: 16.86724, raggioMetri: 25 },
    monumento: { modello: 'arco', lat: 41.12742, lng: 16.86706, direzione: 190 },
    domande: [
      domanda('d1', 'Con quali ingredienti si impastano le orecchiette fatte a mano?',
        ['Farina e uova', 'Semola di grano duro e acqua', 'Farina, latte e strutto', 'Patate e farina'], 'B',
        'Solo semola di grano duro e acqua: niente uova.'),
      domanda('d2', 'Qual è il loro condimento più famoso a Bari?',
        ['Pesto', 'Tartufo', 'Cime di rapa', 'Burro e salvia'], 'C',
        'Le cime di rapa sono una verdura invernale: il periodo migliore va da novembre ad aprile.'),
      domanda('d3', 'Che cosa sono le «sgagliozze» vendute nei vicoli?',
        ['Fette di polenta fritta', 'Dolci di mandorla', 'Olive ripiene', 'Ricci di mare'], 'A',
        'Sono quadrati di polenta fritti e salati, da mangiare caldi per strada.'),
      domanda('d4', 'Che cosa si aggiunge spesso all’impasto della focaccia barese per renderlo morbido?',
        ['Ricotta', 'Miele', 'Vino', 'Patate lesse'], 'D',
        'Sopra vanno pomodorini schiacciati, olive baresane e origano.'),
    ],
    sigillo: { nome: 'Orecchietta d’oro', descrizione: 'Per chi conosce i segreti della semola.' },
  },
  {
    id: 'cattedrale-san-sabino',
    nome: 'Cattedrale di San Sabino',
    descrizione: 'Il duomo romanico in pietra chiara, con un segreto di luce nel pavimento.',
    storia:
      'Nel 1156 Guglielmo I distrusse Bari per punirne la rivolta, e con la città cadde il duomo bizantino. '
      + 'Sulle sue rovine, tra la fine del XII e la fine del XIII secolo, nacque la cattedrale che vedi: '
      + 'pietra nuda, un grande rosone e una cripta con le reliquie di San Sabino e l’icona della Madonna Odegitria. '
      + 'Sotto i tuoi piedi la chiesa antica esiste ancora.',
    geofence: { lat: 41.12851, lng: 16.8685, raggioMetri: 30 },
    monumento: { modello: 'cattedrale', lat: 41.12857, lng: 16.86908, direzione: 276 },
    domande: [
      domanda('d1', 'Chi distrusse la cattedrale precedente, insieme alla città, nel 1156?',
        ['I Saraceni', 'Guglielmo I di Sicilia, detto il Malo', 'I Veneziani', 'Federico Barbarossa'], 'B',
        'Il re volle punire la ribellione dei baresi. Fu risparmiata la Basilica di San Nicola.'),
      domanda('d2', 'Che cosa succede nel pomeriggio intorno al 21 giugno?',
        ['L’acqua sale nella cripta', 'Le campane suonano da sole', 'La luce del rosone coincide con la rosa del pavimento', 'Il campanile proietta l’ombra sul mare'], 'C',
        'Per pochi istanti, al solstizio d’estate, il disegno di luce si sovrappone al mosaico.'),
      domanda('d3', 'Che cosa si visita nel succorpo, sotto la navata?',
        ['Una prigione', 'Un porto romano', 'Una cisterna araba', 'I resti dell’antico duomo bizantino'], 'D',
        'Tra i resti c’è anche il mosaico di Timoteo, che faceva parte del pavimento più antico.'),
      domanda('d4', 'Quale icona è venerata nella cripta?',
        ['La Madonna Odegitria', 'Il Volto Santo', 'San Giorgio e il drago', 'La Madonna Nera di Loreto'], 'A',
        'Odegitria significa «colei che indica la via»: dà il nome anche alla piazza.'),
    ],
    sigillo: { nome: 'Rosa di luce', descrizione: 'Per chi ha visto il sole entrare nella pietra.' },
  },
  {
    id: 'basilica-san-nicola',
    nome: 'Basilica di San Nicola',
    descrizione: 'Il santuario del patrono, meta di pellegrini cattolici e ortodossi.',
    storia:
      'Nella primavera del 1087 un gruppo di marinai baresi tornò dall’Oriente con un carico prezioso: '
      + 'le ossa di San Nicola, prese a Myra. L’abate Elia le custodì e fece costruire per loro questa basilica, '
      + 'dove prima sorgeva il palazzo del governatore bizantino. La cattedra di marmo dell’abate, scolpita in un solo blocco, '
      + 'è uno dei capolavori del romanico pugliese. Qui riposa anche Bona Sforza.',
    geofence: { lat: 41.13033, lng: 16.8696, raggioMetri: 30 },
    monumento: { modello: 'basilica', lat: 41.13033, lng: 16.87017, direzione: 270 },
    domande: [
      domanda('d1', 'Da quale città arrivarono le reliquie di San Nicola?',
        ['Costantinopoli', 'Alessandria d’Egitto', 'Gerusalemme', 'Myra'], 'D',
        'Myra si trova nell’odierna Turchia. Le reliquie giunsero a Bari il 9 maggio 1087.'),
      domanda('d2', 'Quanti furono, secondo la tradizione, i marinai dell’impresa?',
        ['Dodici', 'Sessantadue', 'Trecento', 'Quaranta'], 'B',
        'Sessantadue marinai, su tre navi: a Bari sono ricordati ancora oggi.'),
      domanda('d3', 'Come si chiama il liquido che si raccoglie ogni anno nella tomba del santo?',
        ['Manna', 'Mirra', 'Ambrosia', 'Crisma'], 'A',
        'È un liquido limpido che il rettore della basilica preleva durante la festa di maggio.'),
      domanda('d4', 'Quale papa consacrò la cripta nel 1089?',
        ['Gregorio VII', 'Innocenzo III', 'Urbano II', 'Bonifacio VIII'], 'C',
        'Nella stessa occasione l’abate Elia divenne arcivescovo di Bari.'),
    ],
    sigillo: { nome: 'Ampolla della manna', descrizione: 'Per chi ha navigato con i sessantadue.' },
  },
  {
    id: 'colonna-giustizia',
    nome: 'Colonna della Giustizia',
    descrizione: 'La «colonna infame» di Piazza Mercantile, sorvegliata da un leone di pietra.',
    storia:
      'Piazza Mercantile era il cuore degli affari: qui si pesava, si vendeva e si litigava. In un angolo, '
      + 'una colonna e un leone accovacciato ricordavano a tutti che i patti vanno rispettati. '
      + 'Chi non pagava veniva legato alla colonna davanti alla folla. '
      + 'Di fronte, il Palazzo del Sedile con il suo orologio era la casa della nobiltà cittadina.',
    geofence: { lat: 41.12805, lng: 16.872, raggioMetri: 25 },
    monumento: { modello: 'colonna', lat: 41.12806, lng: 16.8721, direzione: 225 },
    domande: [
      domanda('d1', 'Sul leone è inciso «Custos iusticiae». Che cosa significa?',
        ['Il prezzo della legge', 'Custode della giustizia', 'Qui si paga il dazio', 'La forza del re'], 'B',
        'Il leone è il guardiano che garantisce il rispetto della legge.'),
      domanda('d2', 'Secondo la tradizione, chi veniva legato alla colonna?',
        ['I debitori che non pagavano', 'I pescatori senza licenza', 'I pellegrini', 'I soldati disertori'], 'A',
        'Erano esposti alla derisione pubblica: da qui il nome di «colonna infame».'),
      domanda('d3', 'Che cosa aveva sede nel Palazzo del Sedile, sulla piazza?',
        ['La dogana del porto', 'Il teatro comunale', 'Il convento dei Domenicani', 'Il consiglio dei nobili'], 'D',
        'Il Sedile era il luogo in cui si riuniva la nobiltà della città.'),
      domanda('d4', 'Quale festa, per i baresi, apre il periodo di Natale?',
        ['Santa Lucia, il 13 dicembre', 'L’Immacolata, l’8 dicembre', 'San Nicola, il 6 dicembre', 'San Martino, l’11 novembre'], 'C',
        'Il 6 dicembre si va a messa prima dell’alba e in città si accende l’albero.'),
    ],
    sigillo: { nome: 'Leone di pietra', descrizione: 'Per chi ha sempre pagato i suoi debiti.' },
  },
  {
    id: 'fortino-sant-antonio',
    nome: 'Fortino di Sant’Antonio',
    descrizione: 'Il bastione sul mare, all’estremità della Muraglia.',
    storia:
      'La Muraglia cammina alta tra la città e l’acqua, e qui finisce in un bastione. Il fortino medievale fu distrutto '
      + 'durante i disordini del 1463; Isabella d’Aragona lo fece ricostruire all’inizio del Cinquecento, '
      + 'quando rinforzò tutte le difese della città. All’interno c’è una piccola cappella con la statua di Sant’Antonio Abate, '
      + 'che dà il nome al luogo.',
    geofence: { lat: 41.12822, lng: 16.87345, raggioMetri: 30 },
    monumento: { modello: 'fortino', lat: 41.12826, lng: 16.87376, direzione: 116 },
    domande: [
      domanda('d1', 'Chi fece ricostruire il fortino all’inizio del Cinquecento?',
        ['Isabella d’Aragona', 'L’abate Elia', 'Ruggero II', 'Papa Urbano II'], 'A',
        'La duchessa di Bari rinforzò insieme il fortino e il castello.'),
      domanda('d2', 'In quale giorno dell’anno si apre tradizionalmente la cappella?',
        ['Il 25 aprile', 'Il 15 agosto', 'Il 17 gennaio', 'Il 6 dicembre'], 'C',
        'Il 17 gennaio è la festa di Sant’Antonio Abate.'),
      domanda('d3', 'Di chi è considerato protettore Sant’Antonio Abate?',
        ['Dei naviganti', 'Degli animali', 'Dei musicisti', 'Degli studenti'], 'B',
        'Era invocato anche contro le malattie contagiose.'),
    ],
    sigillo: { nome: 'Campana dell’Abate', descrizione: 'Per chi ha fatto la guardia sulla Muraglia.' },
  },
  {
    id: 'teatro-margherita',
    nome: 'Teatro Margherita',
    descrizione: 'Il teatro rosso costruito sull’acqua del porto vecchio.',
    storia:
      'Un teatro di legno, il Varietà Margherita, aprì qui nel 1910 e bruciò l’anno dopo. '
      + 'Al suo posto, tra il 1912 e il 1914, l’ingegnere Francesco De Giglio alzò un edificio mai visto in città: '
      + 'poggiava su pilastri piantati in mare e si raggiungeva da un pontile. Fu teatro, poi cinema, '
      + 'poi rimase chiuso per decenni. Oggi ospita mostre d’arte contemporanea.',
    geofence: { lat: 41.1259, lng: 16.87278, raggioMetri: 30 },
    monumento: { modello: 'teatro-sul-mare', lat: 41.12638, lng: 16.87284, direzione: 176 },
    domande: [
      domanda('d1', 'Su che cosa poggia il teatro?',
        ['Su un isolotto naturale', 'Su un’antica chiesa', 'Su una nave affondata', 'Su pilastri piantati in mare'], 'D',
        'È considerato un caso unico in Europa per questa costruzione sull’acqua.'),
      domanda('d2', 'Quale primato ebbe a Bari?',
        ['Fu il primo edificio in cemento armato', 'Fu il primo edificio con ascensore', 'Fu il primo museo', 'Fu il primo edificio in vetro'], 'A',
        'Il cemento armato era allora una tecnica nuova e permise di costruire sul mare.'),
      domanda('d3', 'Con quale nome fu inaugurato il 22 agosto 1914?',
        ['Teatro del Levante', 'Politeama Adriatico', 'Kursaal Margherita', 'Teatro Regina Elena'], 'C',
        'Non va confuso con il Kursaal Santalucia, un altro teatro barese degli anni Venti.'),
      domanda('d4', 'Che fine fece il teatro di legno che lo precedeva?',
        ['Fu portato via dal mare', 'Fu distrutto da un incendio', 'Fu trasferito a Brindisi', 'Fu bombardato'], 'B',
        'Il Varietà Margherita, aperto nel 1910, bruciò nel 1911.'),
    ],
    sigillo: { nome: 'Sipario sul mare', descrizione: 'Per chi ha applaudito sopra le onde.' },
  },
  {
    id: 'molo-san-nicola',
    nome: 'N’dèrre a la lanze',
    descrizione: 'Il Molo San Nicola, dove i pescatori vendono il pescato appena sbarcato.',
    storia:
      'La mattina presto le barche rientrano e il molo diventa un mercato. I pescatori battono il polpo sulla pietra e lo '
      + '«arricciano», muovendolo a lungo nell’acqua finché i tentacoli si chiudono a ricciolo. '
      + 'Sulle cassette ci sono ricci, cozze, seppioline: a Bari il crudo di mare è una colazione. '
      + 'Il nome del posto è tutto in dialetto e racconta proprio il ritorno a riva.',
    geofence: { lat: 41.12524, lng: 16.87439, raggioMetri: 35 },
    monumento: { modello: 'barche', lat: 41.1257, lng: 16.87395, direzione: 200 },
    domande: [
      domanda('d1', 'Nel nome dialettale, che cos’è la «lanze»?',
        ['Un’arma', 'Una barca', 'Una bilancia', 'Una lampada'], 'B',
        '«Lanza» è la lancia, la barca dei pescatori: il pesce si vende dove attracca.'),
      domanda('d2', 'Perché i pescatori sbattono e «arricciano» il polpo?',
        ['Per renderlo tenero', 'Per cambiargli colore', 'Per pesarlo meglio', 'Per conservarlo mesi'], 'A',
        'Il lavoro spezza le fibre: così il polpo si può mangiare anche crudo.'),
      domanda('d3', 'Come si mangiano di solito, qui, ricci e frutti di mare?',
        ['Affumicati', 'Fritti nello strutto', 'Crudi', 'Sotto aceto'], 'C',
        'Con pane e limone, in piedi sul molo.'),
      domanda('d4', 'Quale edificio rosso si vede accanto al molo?',
        ['Il Castello Svevo', 'La stazione marittima', 'Il Palazzo dell’Acquedotto', 'Il Teatro Margherita'], 'D',
        'Il teatro e il molo si affacciano sulla stessa insenatura del porto vecchio.'),
    ],
    sigillo: { nome: 'Polpo arricciato', descrizione: 'Per chi si sveglia con i pescatori.' },
  },
  {
    id: 'teatro-petruzzelli',
    nome: 'Teatro Petruzzelli',
    descrizione: 'Il grande teatro d’opera di Corso Cavour, risorto dopo un incendio.',
    storia:
      'I fratelli Petruzzelli, commercianti, sognarono per Bari un teatro all’altezza delle capitali e lo aprirono nel 1903. '
      + 'Nella notte del 27 ottobre 1991 un incendio doloso lo divorò: la cupola crollò e, cadendo, soffocò parte delle fiamme '
      + 'salvando i muri. I baresi attesero diciotto anni. Il 4 ottobre 2009 il Petruzzelli tornò finalmente a suonare.',
    geofence: { lat: 41.12356, lng: 16.87256, raggioMetri: 30 },
    monumento: { modello: 'teatro', lat: 41.12356, lng: 16.87316, direzione: 266 },
    domande: [
      domanda('d1', 'Con quale opera fu inaugurato nel 1903?',
        ['La Traviata di Verdi', 'Gli Ugonotti di Meyerbeer', 'Il Barbiere di Siviglia di Rossini', 'Tosca di Puccini'], 'B',
        'Una grande opera francese per un teatro che voleva misurarsi con l’Europa.'),
      domanda('d2', 'Che cosa accadde nella notte del 27 ottobre 1991?',
        ['Un terremoto', 'Un’alluvione', 'Il crollo della facciata', 'Un incendio doloso'], 'D',
        'Il crollo della cupola limitò le fiamme e salvò la struttura esterna.'),
      domanda('d3', 'Quale musica accompagnò la riapertura del 4 ottobre 2009?',
        ['La Nona Sinfonia di Beethoven', 'Il Requiem di Mozart', 'Le Quattro Stagioni di Vivaldi', 'Il Bolero di Ravel'], 'A',
        'La eseguì l’orchestra della Provincia di Bari.'),
      domanda('d4', 'Chi dipinse gli affreschi originali della sala?',
        ['Duilio Cambellotti', 'Francesco Netti', 'Raffaele Armenise', 'Corrado Giaquinto'], 'C',
        'La sala era anche dorata e, cosa rara per l’epoca, riscaldata e illuminata elettricamente.'),
    ],
    sigillo: { nome: 'Bacchetta del maestro', descrizione: 'Per chi non ha mai smesso di aspettare la musica.' },
  },
  {
    id: 'palazzo-acquedotto',
    nome: 'Palazzo dell’Acquedotto',
    descrizione: 'Lo scrigno di via Cognetti in cui ogni decorazione parla d’acqua.',
    storia:
      'La Puglia ha sempre avuto sete. All’inizio del Novecento un canale scavato tra i monti portò l’acqua '
      + 'delle sorgenti del Sele, in Campania, fino a Bari. Per celebrare l’impresa l’ingegnere Cesare Brunetti progettò '
      + 'questo palazzo, terminato intorno al 1932. Mobili, pavimenti e pitture sono di Duilio Cambellotti: '
      + 'onde, gocce e fontane compaiono ovunque, perfino sulle sedie.',
    geofence: { lat: 41.12325, lng: 16.87425, raggioMetri: 30 },
    monumento: { modello: 'acquedotto', lat: 41.12352, lng: 16.87414, direzione: 176 },
    domande: [
      domanda('d1', 'Quale tema ripetono le decorazioni di Duilio Cambellotti?',
        ['La guerra', 'Il vino', 'L’acqua', 'Le stelle'], 'C',
        'Cambellotti disegnò anche i mobili: tutto il palazzo è un omaggio all’acqua.'),
      domanda('d2', 'Da quali sorgenti parte il canale principale dell’Acquedotto Pugliese?',
        ['Da quelle del Sele, a Caposele', 'Da quelle del Tevere', 'Dal lago di Varano', 'Dal fiume Po'], 'A',
        'Caposele è in Irpinia, in Campania: il nome significa proprio «inizio del Sele».'),
      domanda('d3', 'In quale anno l’acqua del Sele arrivò a Bari?',
        ['1861', '1946', '1899', '1915'], 'D',
        'Il 24 aprile 1915 zampillò la prima fontana, in piazza Umberto.'),
      domanda('d4', 'Che cosa fa scorrere l’acqua lungo il canale principale?',
        ['Pompe a vapore', 'La forza di gravità', 'Mulini a vento', 'Le maree'], 'B',
        'La pendenza è lieve e costante: l’acqua scende da sola fino in Puglia.'),
    ],
    sigillo: { nome: 'Goccia del Sele', descrizione: 'Per chi ha seguito l’acqua fino alla fonte.' },
  },
  {
    id: 'palazzo-ateneo',
    nome: 'Palazzo Ateneo',
    descrizione: 'La sede storica dell’Università, nel borgo voluto da Murat.',
    storia:
      'Fuori dalle mura della città vecchia, all’inizio dell’Ottocento, nacque una Bari nuova, con strade dritte e isolati regolari. '
      + 'Il Palazzo Ateneo ne divenne il simbolo: progettato dall’architetto napoletano Giovanni Castelli '
      + 'e iniziato negli anni Sessanta dell’Ottocento, ospitò scuole e il Museo provinciale. '
      + 'Dal 1925 è la casa dell’Università. Il tuo viaggio finisce qui, dove per molti ne comincia un altro.',
    geofence: { lat: 41.12066, lng: 16.86912, raggioMetri: 35 },
    monumento: { modello: 'ateneo', lat: 41.12056, lng: 16.86848, direzione: 86 },
    domande: [
      domanda('d1', 'Chi pose la prima pietra del «borgo nuovo» il 25 aprile 1813?',
        ['Giuseppe Garibaldi', 'Gioacchino Murat', 'Ferdinando di Borbone', 'Napoleone Bonaparte'], 'B',
        'Il re di Napoli dà ancora oggi il nome al quartiere murattiano.'),
      domanda('d2', 'Che forma hanno le strade del quartiere murattiano?',
        ['A scacchiera', 'A spirale', 'A stella', 'A ventaglio'], 'A',
        'Le vie dritte e perpendicolari sono l’opposto dei vicoli di Bari Vecchia.'),
      domanda('d3', 'Quale architetto progettò il Palazzo Ateneo?',
        ['Cesare Brunetti', 'Francesco De Giglio', 'Giovanni Castelli', 'Luigi Vanvitelli'], 'C',
        'Castelli vinse il concorso pubblico del 1864.'),
      domanda('d4', 'Quando fu inaugurata ufficialmente l’Università di Bari?',
        ['Nel 1789', 'Nel 1861', 'Nel 1968', 'Nel 1925'], 'D',
        'La cerimonia si tenne il 15 gennaio 1925.'),
    ],
    sigillo: { nome: 'Tocco dell’Ateneo', descrizione: 'Per chi ha trasformato la strada in sapere.' },
  },
];

export const PUNTI_DEMO: PuntoDiInteresse[] = TAPPE.map((tappa, i) => ({ ...tappa, ordine: i + 1, attivo: true, immagine: null }));
