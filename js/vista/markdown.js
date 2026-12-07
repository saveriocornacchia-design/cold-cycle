// Lettore minimo di markdown per i testi approvati in contenuti/.
// Così il sito mostra ESATTAMENTE il testo approvato, senza copie a mano.
// Supporta solo ciò che usano i nostri file: titoli (#, ##), paragrafi, **grassetto**,
// elenchi puntati (con righe di continuazione rientrate), tabelle, link nudi https://...,
// righe "---" (ignorate).

/** Protegge i caratteri speciali dell'HTML. */
const proteggi = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

/** Formattazione dentro una riga: grassetto, codice, link nudi. */
export function inLinea(testo) {
  return proteggi(testo)
    .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
    .replace(/\*(.+?)\*/g, '<em>$1</em>')
    .replace(/`(.+?)`/g, '<code>$1</code>')
    .replace(/(https:\/\/[^\s<]+[^\s<.,;:)])/g, '<a href="$1">$1</a>');
}

/**
 * Divide un file markdown nelle sue sezioni "## Titolo".
 * @returns {Map<string, string>} titolo → testo della sezione (senza la riga del titolo)
 */
export function sezioni(md) {
  const mappa = new Map();
  let titolo = '';
  let righe = [];
  for (const riga of md.replace(/\r\n/g, '\n').split('\n')) {
    const m = riga.match(/^##\s+(.+)$/);
    if (m) {
      mappa.set(titolo, righe.join('\n'));
      titolo = m[1].trim();
      righe = [];
    } else {
      righe.push(riga);
    }
  }
  mappa.set(titolo, righe.join('\n'));
  return mappa;
}

/** Converte un pezzo di markdown in HTML. */
export function inHtml(md) {
  const righe = md.replace(/\r\n/g, '\n').split('\n');
  const out = [];
  let i = 0;
  while (i < righe.length) {
    const riga = righe[i];
    if (!riga.trim() || /^---+$/.test(riga.trim())) {
      i++;
    } else if (/^#\s/.test(riga)) {
      out.push(`<h2>${inLinea(riga.replace(/^#\s+/, ''))}</h2>`);
      i++;
    } else if (/^\|/.test(riga)) {
      // tabella: prima riga intestazione, seconda separatore
      const tab = [];
      while (i < righe.length && /^\|/.test(righe[i])) tab.push(righe[i++]);
      const celle = (r) => r.trim().replace(/^\||\|$/g, '').split('|').map((c) => c.trim());
      const [testa, , ...corpo] = tab;
      out.push('<div class="tabella"><table><thead><tr>'
        + celle(testa).map((c) => `<th scope="col">${inLinea(c)}</th>`).join('')
        + '</tr></thead><tbody>'
        + corpo.map((r) => `<tr>${celle(r).map((c) => `<td>${inLinea(c)}</td>`).join('')}</tr>`).join('')
        + '</tbody></table></div>');
    } else if (/^- /.test(riga)) {
      const voci = [];
      while (i < righe.length && (/^- /.test(righe[i]) || (/^\s+\S/.test(righe[i]) && voci.length))) {
        if (/^- /.test(righe[i])) voci.push(righe[i].slice(2).trim());
        else voci[voci.length - 1] += ` ${righe[i].trim()}`;
        i++;
      }
      out.push(`<ul>${voci.map((v) => `<li>${inLinea(v)}</li>`).join('')}</ul>`);
    } else {
      const par = [];
      while (i < righe.length && righe[i].trim() && !/^(\||- |#|---)/.test(righe[i])) par.push(righe[i++].trim());
      out.push(`<p>${inLinea(par.join(' '))}</p>`);
    }
  }
  return out.join('\n');
}

/**
 * Voci di un elenco "- **termine**: definizione" (glossario), come coppie [termine, definizione].
 */
export function vociGlossario(md) {
  const voci = [];
  for (const riga of md.replace(/\r\n/g, '\n').split('\n')) {
    const m = riga.match(/^- \*\*(.+?)\*\*:\s*(.*)$/);
    if (m) voci.push([m[1], m[2]]);
    else if (/^\s+\S/.test(riga) && voci.length) voci[voci.length - 1][1] += ` ${riga.trim()}`;
  }
  return voci;
}
