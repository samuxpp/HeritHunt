/**
 * UUID casuale (versione 4) per gli eventi di gioco.
 * crypto.randomUUID esiste solo in HTTPS o su localhost: aprendo l'app da un telefono con http://INDIRIZZO:8080 manca,
 * mentre crypto.getRandomValues c'è sempre.
 */
export function nuovoId(): string {
  if ('randomUUID' in crypto) return crypto.randomUUID();
  const byte = (crypto as Crypto).getRandomValues(new Uint8Array(16));
  byte[6] = (byte[6] & 0x0f) | 0x40; // versione 4
  byte[8] = (byte[8] & 0x3f) | 0x80; // variante prevista dallo standard
  const cifre = Array.from(byte, (b) => b.toString(16).padStart(2, '0')).join('');
  return cifre.replace(/^(.{8})(.{4})(.{4})(.{4})(.{12})$/, '$1-$2-$3-$4-$5');
}
