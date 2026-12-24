'use strict';
// Versteht deutsche Befehle. Reine Funktionen ohne Seiteneffekte, damit sie testbar bleiben.
const { norm, sim, wordSim, best } = require('./fuzzy');

const NUM = { null: 0, ein: 1, eine: 1, einen: 1, einer: 1, eins: 1, zwei: 2, drei: 3, vier: 4, 'fünf': 5, sechs: 6, sieben: 7, acht: 8, neun: 9, zehn: 10, elf: 11, 'zwölf': 12, 'fünfzehn': 15, zwanzig: 20, 'fünfundzwanzig': 25, 'dreißig': 30, vierzig: 40, 'fünfundvierzig': 45, 'fünfzig': 50, sechzig: 60, siebzig: 70, achtzig: 80, neunzig: 90, hundert: 100 };
const num = (s) => { if (s == null) return null; const t = String(s).toLowerCase().replace(',', '.'); if (/^\d/.test(t)) return parseFloat(t); return NUM[t] ?? null; };
const NUMRE = '\\d+(?:[.,]\\d+)?|' + Object.keys(NUM).sort((a, b) => b.length - a.length).join('|');

const SITES = { youtube: 'https://www.youtube.com', google: 'https://www.google.com', twitch: 'https://www.twitch.tv', netflix: 'https://www.netflix.com', amazon: 'https://www.amazon.de', reddit: 'https://www.reddit.com', wikipedia: 'https://de.wikipedia.org', github: 'https://github.com', instagram: 'https://www.instagram.com', tiktok: 'https://www.tiktok.com', twitter: 'https://x.com', x: 'https://x.com', gmail: 'https://mail.google.com', 'google maps': 'https://maps.google.com', maps: 'https://maps.google.com', ebay: 'https://www.ebay.de', chatgpt: 'https://chatgpt.com', claude: 'https://claude.ai', disney: 'https://www.disneyplus.com', 'disney plus': 'https://www.disneyplus.com', 'prime video': 'https://www.primevideo.com', crunchyroll: 'https://www.crunchyroll.com', 'übersetzer': 'https://translate.google.com', soundcloud: 'https://soundcloud.com', facebook: 'https://www.facebook.com', pinterest: 'https://www.pinterest.de', 'creator hub': 'https://create.roblox.com', kick: 'https://kick.com' };
const SEARCH = { google: 'https://www.google.com/search?q=', youtube: 'https://www.youtube.com/results?search_query=', amazon: 'https://www.amazon.de/s?k=', wikipedia: 'https://de.wikipedia.org/w/index.php?search=', ebay: 'https://www.ebay.de/sch/i.html?_nkw=', twitch: 'https://www.twitch.tv/search?term=', reddit: 'https://www.reddit.com/search/?q=', github: 'https://github.com/search?q=', duckduckgo: 'https://duckduckgo.com/?q=', brave: 'https://search.brave.com/search?q=', bing: 'https://www.bing.com/search?q=', 'google maps': 'https://www.google.com/maps/search/', maps: 'https://www.google.com/maps/search/', bilder: 'https://www.google.com/search?udm=2&q=', netflix: 'https://www.netflix.com/search?q=', spotify: 'spotify:search:', tiktok: 'https://www.tiktok.com/search?q=', roblox: 'https://www.roblox.com/discover/?Keyword=' };
const FOLDERS = { downloads: 'downloads', download: 'downloads', dokumente: 'documents', bilder: 'pictures', videos: 'videos', desktop: 'desktop', schreibtisch: 'desktop', musikordner: 'music', papierkorb: 'trash' };

// Höflichkeit und Füllwörter weg
function clean(text) {
  let t = String(text).trim().replace(/[„“”"»«]/g, '').replace(/\s+/g, ' ').replace(/[.!?…\s]+$/g, '').replace(/^[,.\-–:;!?\s]+/, '');
  let p; do { p = t;
    t = t.replace(/^(?:hey|hallo|hi|okay|ok|also|ja|ähm?|äh|so|gut|dann|und|jetzt)[,\s]+(?=\S+\s)/i, '')
      .replace(/^(?:kannst|könntest|würdest|magst|willst) du (?:bitte |mir |mal |uns |für mich )*(?:bitte )?/i, '').replace(/^(?:ich (?:möchte|will|würde gerne?|hätte gerne?)|du sollst|bitte|mal)[,\s]+(?:dass du )?/i, '');
  } while (t !== p);
  return t.replace(/\s+(?:bitte|danke|für mich)$/i, '').replace(/^(\S+)\s+(?:(?:mir|uns)\s+)?(?:doch\s+)?(?:bitte\s+)?(?:mal\s+|jetzt\s+|kurz\s+|schnell\s+|bitte\s+)+/i, '$1 ');
}
// Infinitiv am Ende („Spotify öffnen“) nach vorn holen
const INF = { 'öffnen': 'öffne', aufmachen: 'öffne', starten: 'starte', spielen: 'spiele', abspielen: 'spiele', 'schließen': 'schließe', zumachen: 'schließe', beenden: 'schließe', anrufen: 'rufe', suchen: 'suche', googeln: 'google', schreiben: 'schreibe', schicken: 'schicke', senden: 'sende', klicken: 'klicke', tippen: 'tippe' };
function verbFirst(t) {
  const m = t.match(/^(.+?)\s+([\p{L}]+)$/u), v = m && INF[m[2].toLowerCase()]; if (!v || /^(?:was|wie|wer|wo)\b/i.test(t) || START.test(t)) return t;
  return v === 'rufe' ? `rufe ${m[1]} an` : `${v} ${m[1]}`;
}
const VERBS = ['öffne', 'starte', 'spiele', 'schließe', 'suche', 'google', 'rufe', 'schreibe', 'schicke', 'sende', 'klicke', 'tippe', 'scrolle', 'beende', 'erinnere', 'stelle', 'mache', 'zeige', 'pausiere'];
const V = { open: '(?:öffne|öffner|mach|starte?|start|führ|zeig(?:e)?|geh(?:e)? (?:auf|zu|in)|lade?|ruf(?:e)?)', play: '(?:spiele?|spiel|play|höre?|hör)' };

function dur(s) {
  let sec = 0, hit = false; s = s.replace(/(?:einer? )?halben? stunde/gi, '30 minuten').replace(/(?:einer? )?dreiviertelstunde/gi, '45 minuten').replace(/(?:einer? )?viertelstunde/gi, '15 minuten').replace(/anderthalb stunden/gi, '90 minuten');
  for (const m of s.matchAll(new RegExp(`(${NUMRE})\\s*-?(sekunden?|sek|s|minuten?|min|m|stunden?|std|h)(?![\\p{L}])`, 'giu'))) { hit = true; const u = m[2][0].toLowerCase(), l = m[2].toLowerCase(); sec += num(m[1]) * (l.startsWith('st') || u === 'h' ? 3600 : u === 'm' ? 60 : 1); }
  return hit ? Math.round(sec) : null;
}
function clock(s, now = new Date()) {
  const m = s.match(new RegExp(`(?:um|für|auf)\\s+(halb\\s+)?(${NUMRE})(?:[:.](\\d\\d))?(?:\\s*uhr(?:\\s+(${NUMRE}))?)?`, 'i')); if (!m) return null;
  const t = m[2].match(/^(\d+)[.,](\d\d)$/); let h = t ? +t[1] : num(m[2]), mi = m[3] ? +m[3] : t ? +t[2] : m[4] ? num(m[4]) : 0; if (m[1]) { h -= 1; mi = 30; } if (h > 24 || mi > 59) return null;
  const d = new Date(now); d.setHours(h, mi, 0, 0); const mo = /\bmorgen\b/i.test(s); if (mo) d.setDate(d.getDate() + 1); else if (d <= now) { if (h < 12) { d.setHours(h + 12); if (d <= now) { d.setHours(h); d.setDate(d.getDate() + 1); } } else d.setDate(d.getDate() + 1); } return d.getTime();
}
// „dass ich gleich komme“ → „ich komme gleich“
function dassSatz(s) {
  const w = s.replace(/[.!?]+$/, '').split(/\s+/); if (w.length < 3 || !/^(ich|du|er|sie|es|wir|ihr|man|das|die|der)$/i.test(w[0])) return s;
  let n = 1; if (/^(das|die|der)$/i.test(w[0]) && /^[A-ZÄÖÜ]/.test(w[1])) n = 2;
  if (/[,;]| und | weil | wenn /.test(s)) { const c = s.search(/,| und | weil | wenn /); return dassSatz(s.slice(0, c)) + s.slice(c); }
  const v = w.pop(); return [...w.slice(0, n), v, ...w.slice(n)].join(' ');
}
const cap = (s) => s && s[0].toUpperCase() + s.slice(1);

const plus = require('./nlu-plus');
// Ein einzelner Befehl. ctx: {apps, contacts, custom, now}
function one(raw, ctx) {
  let t = verbFirst(clean(raw)), m; const l = t.toLowerCase(); if (!t) return null;
  const R = (re) => (m = t.match(re));

  // Eigene Befehle haben Vorrang
  if (ctx.custom?.length) { const b = best(t, ctx.custom, (c) => c.phrase.split('|')); if (b && b.score >= 0.84) return { i: 'custom', cmd: b.item }; }
  { const p = plus.de(t, ctx, { dur, dassSatz }); if (p) return p; }

  // ---- Schleim selbst ----
  if (/^(?:halt|stopp?|abbrechen|abbruch|vergiss es|egal|lass (?:es|das)|nichts|schon gut)$/.test(l)) return { i: 'cancel' };
  if (/^(?:hallo|hi|hey|moin|servus|guten (?:morgen|tag|abend)|na)$/.test(l)) return { i: 'hello' };
  if (/^(?:danke|vielen dank|dankeschön|danke dir|dankeschoen)\b/.test(l)) return { i: 'thanks' };
  if (/(?:was kannst du|welche befehle|hilfe$|^hilfe)/.test(l)) return { i: 'help' };
  if (/wer bist du|wie heißt du|wie ist dein name/.test(l)) return { i: 'who' };
  if (/^(?:und |na |hey )?wie geht(?:'?s|(?: es)?) dir|wie geht'?s|alles gut bei dir/.test(l)) return { i: 'howare' };
  if (/ich (?:hab|habe) dich lieb|ich liebe dich|^(?:du bist|bist du) (?:so |sehr |echt |voll )?(?:süß|toll|cool|lieb|niedlich|der beste)|braver? |gut gemacht|kuscheln/.test(l)) return { i: 'love' };
  if (/(?:such\S*|prüf\S*|schau\S*|gibt es|gibts|lad\S*|installier\S*|mach\S*|hol\S*).*\bupdates?\b|^updates?$|^(?:update|aktualisiere?) dich/.test(l) && !/windows|discord|spotify/.test(l)) return { i: 'update' };
  if (/(?:sprich|rede|sprache|stell\S*|wechsel\S*|schalt\S*)\b.*\b(?:englisch|english)/.test(l)) return { i: 'lang', l: 'en' }; if (/(?:sprich|rede|sprache|wechsel\S*)\b.*\bdeutsch/.test(l)) return { i: 'lang', l: 'de' };
  if (/^(?:gute nacht|(?:geh |leg dich )?schlaf(?:en|e)?(?: gehen)?|geh ins bett)$/.test(l)) return { i: 'slime', a: 'sleep' };
  if (/^(?:wach auf|aufwachen|aufstehen|steh auf)/.test(l)) return { i: 'slime', a: 'wake' };
  if (/^(?:tanz|tanze|tanzen)\b/.test(l)) return { i: 'slime', a: 'dance' };
  if (/salto|dreh dich|rückwärtsrolle|^roll/.test(l)) return { i: 'slime', a: 'flip' };
  if (/^(?:spring|springe|hüpf|hüpfe|hopp)\b/.test(l)) return { i: 'slime', a: 'hop' };
  if (/versteck(?:e)? dich|^(?:geh|ab) (?:in dein |ins )?versteck|mach dich unsichtbar|^verschwinde/.test(l)) return { i: 'slime', a: 'hide' };
  if (/^komm\S*(?: \S+){0,3} (?:raus|heraus|hervor|rauskommen)\b|zeig(?:e)? dich|^wo bist du|(?:raus|heraus) aus (?:deinem|dem) versteck|mach dich (?:wieder )?sichtbar|^rauskommen/.test(l)) return { i: 'slime', a: 'show' };
  if (/^wink/.test(l)) return { i: 'slime', a: 'wave' };
  if (/teil(?:e)? dich/.test(l)) return { i: 'slime', a: 'mitosis' };
  if (/jonglier/.test(l)) return { i: 'slime', a: 'juggle' };
  if (/seifenblasen/.test(l)) return { i: 'slime', a: 'soap' };
  if (/^(?:zeig|mach) (?:mir )?(?:einen|ein|was|etwas)? ?(?:trick|cooles|lustiges|kunststück)/.test(l)) return { i: 'slime', a: 'random' };
  if (/^(?:komm (?:her|zu mir|mal her|hierher)|hierher)/.test(l)) return { i: 'slime', a: 'come' };
  if (/^(?:folge?|verfolge?) (?:mir|der maus)/.test(l)) return { i: 'slime', a: 'follow' };
  if (/^(?:bleib|sitz|warte|bleib (?:da|hier|stehen))\b/.test(l) || /hör auf (?:mir )?zu folgen|folge mir nicht/.test(l)) return { i: 'slime', a: 'stay' };
  if (/^(?:lauf (?:rum|herum)|beweg dich|du darfst (?:dich )?wieder|lauf frei|geh spielen)/.test(l)) return { i: 'slime', a: 'free' };
  if (/(?:geh|spring|hüpf|wechsel|lauf|komm).*(?:bildschirm|monitor)/.test(l)) return { i: 'slime', a: 'display', dir: /link/.test(l) ? -1 : /recht/.test(l) ? 1 : 0 };
  if (/(?:geh|spring|kletter|setz dich).*(?:fenster)/.test(l)) return { i: 'slime', a: 'window' };
  if (/^(?:fütter|füttern|iss|friss|hast du hunger|hier (?:ist|hast du) (?:ein|was))|(?:gib|geb) (?:ihm|dir) .*(?:essen|keks|kuchen|bonbon)/.test(l)) return { i: 'slime', a: 'eat', food: /keks/.test(l) ? 'cookie' : /kuchen|torte/.test(l) ? 'cake' : /bonbon|süß/.test(l) ? 'candy' : null };
  if (/(?:werd|werde|mach dich|sei) (?:etwas |ein bisschen )?(?:größer|grösser)/.test(l)) return { i: 'look', size: 1.2 };
  if (/(?:werd|werde|mach dich|sei) (?:etwas |ein bisschen )?kleiner/.test(l)) return { i: 'look', size: 1 / 1.2 };
  { const COL = { 'grün|apfel': 'green', 'blau|blaubeere': 'blue', 'rosa|pink|rot|erdbeere': 'pink', 'lila|violett|traube': 'purple', 'gelb|zitrone': 'lemon', 'orange|pfirsich': 'orange', 'weiß|milch': 'milk', 'schwarz|schatten|dunkel': 'shadow', 'galaxie|galaxy|weltraum': 'galaxy', 'gold|golden': 'gold', 'regenbogen|bunt': 'rainbow', 'minze|mint|türkis': 'mint' };
    if (/(?:werd|werde|farbe|färb|mach dich|sei|verwandel)/.test(l)) for (const k in COL) if (new RegExp(`(?:^|\\s)(?:${k})(?:$|\\s|er|e)`).test(l)) return { i: 'look', skin: COL[k] };
    const HAT = { krone: 'crown', zylinder: 'tophat', partyhut: 'party', 'weihnachtsmütze|nikolausmütze|santa': 'santa', katzenohren: 'cat', hasenohren: 'bunny', schleife: 'bow', 'zauberhut|hexenhut': 'wizard', heiligenschein: 'halo', 'kopfhörer': 'phones', blume: 'flower', 'käppi|kappe|cap': 'cap', 'blättchen|blatt': 'sprout' };
    if (/(?:setz|trag|zieh|aufsetzen|anziehen|nimm|leg)/.test(l)) { for (const k in HAT) if (new RegExp(k).test(l)) return { i: 'look', hat: /\bab$/.test(l) ? 'none' : HAT[k] }; if (/(?:hut|mütze|ab)$/.test(l)) return { i: 'look', hat: /\bab$/.test(l) ? 'none' : 'random' }; } }
  if (/^(?:sei (?:leise|still|ruhig)|ruhe|halt (?:den|die|deinen) (?:mund|klappe|schnauze)|psst|nicht reden)/.test(l)) return { i: 'voice', on: false };
  if (/^(?:du darfst (?:wieder )?(?:reden|sprechen)|sprich wieder|rede wieder)/.test(l)) return { i: 'voice', on: true };
  if (/(?:öffne|zeig\S*|mach).*(?:deine |die )einstellungen(?: auf)?$/.test(l) && !/windows|system|discord|spotify/.test(l)) return { i: 'settings' };
  if (/hör (?:mir )?(?:auf|nicht mehr) zu(?:zuhören)?|mikro(?:fon)? aus|hör auf zuzuhören/.test(l)) return { i: 'mic', on: false };

  // ---- Discord ----
  const DC = '(?:\\s+(?:auf|über|bei|in|per|via)\\s+(?:dis[ck]ord|discord))';
  if (R(new RegExp(`^(?:ruf\\S*|call|kontaktier\\S*)\\s+(?:bitte\\s+|mal\\s+)*(?:den |die |das |meinen |meine )?(.+?)${DC}?\\s*(?:\\s(?:per |mit )?(video|kamera)\\s*)?(?:\\s+an|ein)?${DC}?$`, 'i')) && !/^(?:die |eine )?(?:website|seite|webseite)/i.test(m[1])) return { i: 'dc.call', who: m[1].replace(/\s+an$/i, '').replace(/^(?:per|mit) (?:video|kamera) /i, ''), video: /video|kamera/i.test(l) };
  if (R(/^(?:start\S*|mach\S*|beginn\S*)\s+(?:einen?\s+)?(video)?-?\s*(?:sprach)?(?:anruf|call|telefonat)\s+(?:mit|zu|bei)\s+(.+)$/i)) return { i: 'dc.call', who: m[2], video: !!m[1] };
  if (/^(?:leg\S* auf|auflegen|beende? (?:den |das )?(?:anruf|call|gespräch)|(?:schließe|verlass\S*) (?:den |das )?(?:anruf|call|sprachkanal|voice ?(?:chat|channel)?|channel))/.test(l)) return { i: 'dc.hangup' };
  if (/^(?:mach |schalt\S* |stell\S* )?(?:mich |mein (?:mikro(?:fon)?|mic) )(?:in discord |auf discord )?(?:stumm|aus|mute|wieder an|laut|an|entstumm\S*)|^mute mich|^unmute mich/.test(l)) return { i: 'dc.mute', deaf: false };
  if (/(?:deafen|taub|ton (?:in|von) discord (?:aus|an))/.test(l)) return { i: 'dc.mute', deaf: true };
  { const S = '(?:schreib\\S*|schick\\S*|send\\S*|sag\\S*|antwort\\S*|texte?)', N = '(?:\\s+(?:eine?|die|folgende)?\\s*(?:nachricht|dm|pn|message))?', P = '(?:\\s+(?:an|zu))?';
    const known = (w) => { const b = ctx.contacts?.length ? best(w, ctx.contacts, (c) => c.names || c) : null; return b && b.score > 0.74 ? b : null; };
    const fix = (who, msg, dass) => { who = who.replace(/^(?:dem|der|den|die|an)\s+/i, '').replace(/\s+(?:(?:eine?|ne) (?:nachricht|dm)|bescheid|bitte|mal|auf discord)$/i, '').trim(); msg = (msg || '').trim().replace(/^(?:mit dem inhalt|und zwar|folgendes)[:,\s]+/i, ''); return { i: 'dc.msg', who, text: cap(dass ? dassSatz(msg) : msg) }; };
    // Namen werden vor „dass“ leicht verhört, dort steht immer eine Person
    if ((m = t.match(/^(?:schreib|schick|sag)\S*\s+(\S+(?:\s\S+){0,2}?),?\s+dass\s+(.+)$/i)) && !/^(?:mir|hier|auf)$/i.test(m[1])) { const k = known(m[1]); if (k) return fix(k.item.names?.[0] || k.item, m[2], true); }
    if (/^(?:schreib|schick|send|sag|antwort|texte?)/.test(l) && !/^(?:schreib|sag)\S*\s+(?:mir|auf|das|den text|hier|in die|ins)\b/.test(l)) {
      if (R(new RegExp(`^${S}${DC}?${N}${DC}?${P}\\s+(.+?)${DC}?,?\\s+(dass)\\s+(.+)$`, 'i'))) return fix(m[1], m[3], true);
      if (R(new RegExp(`^${S}${DC}?${N}${DC}?${P}\\s+([^:]{2,40}?)${DC}?(?:\\s*(?:eine? nachricht))?\\s*[:]\\s*(.+)$`, 'i'))) return fix(m[1], m[2]);
      if (R(new RegExp(`^${S}\\s+(.+?)\\s+an\\s+([\\p{L}\\d_.\\-]+(?:\\s[\\p{L}\\d_.\\-]+)?)${DC}?$`, 'iu')) && !/nachricht|^dm|^pn/i.test(m[1]) && (known(m[2]) || /\s/.test(m[1]))) return fix(m[2], m[1]);
      if (R(new RegExp(`^${S}${DC}?${N}${DC}?${P}\\s+(.+)$`, 'i'))) { // Name am Anfang: bekannten Kontakt mit 3, 2 oder 1 Wörtern suchen
        const w = m[1].replace(new RegExp(`^(?:(?:dem|der|den|an)\\s+)`, 'i'), '').split(/\s+/); let bst = null; for (const n of [1, 2, 3]) { if (w.length < n) break; const k = known(w.slice(0, n).join(' ').replace(/,$/, '')); if (k && (!bst || k.score > bst.score + 0.03)) bst = { n, score: k.score }; }
        const n = bst ? bst.n : 1; let rest = w.slice(n).join(' '); rest = rest.replace(/^(?:(?:auf|über|bei|in|per) discord\s*)/i, '').replace(/^(?:eine? nachricht|ne nachricht)\s*/i, '').replace(/^[,:]\s*/, ''); const d = /^dass\s+/i.test(rest);
        if (bst || n === 1) return fix(w.slice(0, n).join(' ').replace(/,$/, ''), rest.replace(/^dass\s+/i, ''), d);
      }
    } }
  if (R(/^(?:öffne|zeig\S*|geh\S* (?:in|zu))\s+(?:den |dem |die )?(?:chat|dm|dms|unterhaltung|discord-?chat)\s+(?:mit|von|zu)\s+(.+)$/i)) return { i: 'dc.open', who: m[1] };

  // ---- Zeit, Timer, Notizen ----
  if (/(?:stopp?e?|lösch\S*|beende?|brich|abbrech\S*).*(?:timer|wecker|erinnerung)/.test(l)) return { i: 'timer.clear' };
  if (/(?:wie lange|welche|zeig).*(?:timer|wecker|erinnerung)/.test(l)) return { i: 'timer.list' };
  if (/erinner/.test(l)) { const d = dur(t), at = d ? null : clock(t, ctx.now); let x = t.replace(/^erinner\S*\s+(?:mich\s+)?/i, '').replace(new RegExp(`(?:in|nach)\\s+(?:einer?\\s+)?(?:(?:${NUMRE}|halben|dreiviertel|viertel)\\s*-?(?:sekunden?|minuten?|min|stunden?|std|h)?(?:\\s+und\\s+)?)+(?:stunde|minuten?)?\\s*`, 'iu'), '').replace(new RegExp(`(?:morgen |heute )?um\\s+(?:halb\\s+)?(?:${NUMRE})(?:[:.]\\d\\d)?(?:\\s*uhr(?:\\s+(?:${NUMRE})(?![\\p{L}]))?)?\\s*`, 'iu'), '').replace(/^(?:morgen|heute)\s+/i, '').replace(/^(?:daran|an|ans)[,\s]+/i, '').replace(/^dass\s+/i, '').trim(); if (d || at) return { i: 'timer.set', sec: d, at, text: cap(x) || 'Erinnerung' }; return { i: 'ask', q: 'Wann soll ich dich erinnern?', then: raw }; }
  if (/timer|countdown|wecker|weck/.test(l)) { const d = dur(t), at = d ? null : clock(t, ctx.now); if (d || at) { const n = t.match(/(?:namens|für (?:die |den |das )?)(?!\d)(\p{L}{3,}.*)$/iu); return { i: 'timer.set', sec: d, at, text: n && !dur(n[1]) && !new RegExp(`^(?:${NUMRE})`, 'i').test(n[1]) ? cap(n[1]) : /weck/.test(l) ? 'Aufwachen!' : 'Timer' }; } }
  if (/wie (?:spät|viel uhr)|welche uhrzeit|uhrzeit$/.test(l)) return { i: 'time' };
  if (/(?:welche[rsn]?|was für ein(?:en)?) (?:tag|datum|wochentag)|^datum$|den wievielten/.test(l)) return { i: 'date' };
  if (/wetter|regnet|wie (?:warm|kalt)|temperatur|regenschirm/.test(l)) { const c = t.match(/\b(?:in|für)\s+(?!den\b|der\b|die\b)([\p{Lu}][\p{L}\-]+(?:\s[\p{Lu}][\p{L}\-]+)*)/u); return { i: 'weather', city: c ? c[1] : null, day: /übermorgen/.test(l) ? 2 : /\bmorgen\b/.test(l) ? 1 : 0 }; }
  if (R(/^(?:notier\S*|merk\S* dir|notiz|schreib\S* (?:dir )?auf|neue notiz|mach\S* (?:eine|ne) notiz)[:,\s]+(?:dass\s+)?(.+)$/i)) return { i: 'note.add', text: cap(m[1]) };
  if (/(?:meine|die|zeig\S*|lies).*notizen/.test(l)) return { i: 'note.list' };

  // ---- Spaß und Rechnen ----
  if (/witz/.test(l)) return { i: 'joke' };
  if (/münze|kopf oder zahl/.test(l)) return { i: 'coin' };
  if (/würfel|würfle/.test(l)) { const n = l.match(/(\d+)/); return { i: 'dice', n: n ? +n[1] : 6 }; }
  if (R(/^(?:entscheide?|was soll ich).*?[:,\s](?:zwischen\s+)?(\S.*?)\s+(?:oder|und)\s+(.+)$/i) && /entscheid/i.test(l)) return { i: 'choose', a: m[1], b: m[2] };
  { const c = l.replace(/^(?:was (?:ist|sind|ergibt|macht)|wie ?viel (?:ist|sind|ergibt|macht)|rechne?(?: mir)?(?: aus)?|berechne)\s+/, ''); if (c !== l || /^[\d\s.,()+\-*/x]+$/.test(l)) { let e = c.replace(/(\d+(?:[.,]\d+)?)\s*(?:prozent|%) von\s*(\d+(?:[.,]\d+)?)/, '($1/100*$2)').replace(/wurzel (?:aus|von) (\d+(?:[.,]\d+)?)/, '($1**0.5)').replace(/\bplus\b/g, '+').replace(/\bminus\b/g, '-').replace(/\b(?:mal|x)\b|×/g, '*').replace(/geteilt durch|durch|:|÷/g, '/').replace(/hoch/g, '**').replace(/,/g, '.'); e = e.replace(/\p{L}+/gu, (w) => (NUM[w] !== undefined ? NUM[w] : w)); if (/^[\d\s.+\-*/()]+$/.test(e) && /\d\s*[-+*/]+\s*\(?\d/.test(e)) return { i: 'calc', e }; } }

  // ---- Musik und Lautstärke ----
  if (/^(?:zeig\S*|öffne|was (?:ist|steht|kommt)).*(?:warteschlange|queue)/.test(l)) return { i: 'media', a: 'showqueue' };
  { const Q = '(?:warteschlange|warte ?liste|playlist-?schlange|queue|schlange)'; // „Wartenschlange“ und Ähnliches abfangen
    const s = t.replace(/\bwarten? ?schlangen?\b/gi, 'Warteschlange').replace(/\b(?:kju|q|cue)\b$/i, 'Queue'); let x;
    if ((x = s.match(new RegExp(`^(?:(?:füge?|pack\\S*|mach\\S*|setz\\S*|tu\\S*|leg\\S*|stell\\S*|nimm|schmeiß\\S*|hau\\S*|spiele?|pack|reih\\S*)\\s+)?(.+?)\\s+(?:(?:mit\\s+)?in|auf|zu|zur|an)\\s*(?:die|der|meine|meiner|das)?\\s*(?:spotify[- ]?)?${Q}(?:\\s+(?:hinzu|rein|ein|dazu|hinzufügen|packen|setzen|machen|von spotify|(?:bei|auf|in) spotify))*$`, 'i'))) || (x = s.match(/^(?:spiele?|play|mach|hör\S*)\s+(?:(?:als nächstes|danach|gleich danach)\s+)(.+?)(?:\s+ab)?$/i)) || (x = s.match(/^(?:spiele?|play|mach)\s+(.+?)\s+(?:als nächstes|danach|als nächsten (?:song|titel))(?:\s+(?:ab|an))?$/i))) {
      const q = x[1].replace(/^(?:(?:mal|mir|bitte|noch|den|das|die|der)\s+)*(?:(?:song|lied|titel|track)\s+)?/i, '').replace(/\s+(?:(?:bei|auf|in) spotify|mit|noch)$/i, ''), a = q.match(/^(.+)\s+(?:von|by|vom)\s+(.+)$/i); if (q) return a ? { i: 'queue', title: a[1].trim(), artist: a[2].trim() } : { i: 'queue', title: q }; } }
  { const off = /\b(?:aus|ab|deaktivier\S*|ausschalten|ausmachen|nicht mehr|stopp\S*|beende\S*|weg|kein\S*)\b/.test(l), SH = /shuffle|schaffel|schuffel|shuffel|zufallswiedergabe|zufällige (?:wiedergabe|reihenfolge)|zufallsmodus|durchmisch/;
    if (SH.test(l) && !/playlist|^spiele? /.test(l)) return { i: 'media', a: 'shuffle', on: off ? false : /umschalt|wechsel/.test(l) ? null : true };
    if (/^wiederhol\S*|\b(?:wiederholen|wiederholung|wiederholmodus|dauerschleife|endlosschleife|schleife|loop\S*|repeat|repeat-?modus)\b/.test(l) && !/^(?:such|google|schreib|öffne)/.test(l)) return { i: 'media', a: 'repeat', mode: off ? 'off' : /(?:song|lied|titel|track|\bein(?:en|s)?\b|dauerschleife|dies\S*|\bone\b)/.test(l) && !/playlist|alle|album/.test(l) ? 'one' : 'all' }; }
  if (/(?:welche|was für|zeig\S*|nenn\S*|lies).*playlists?/.test(l)) return { i: 'media', a: 'playlists' };
  if (/was läuft(?: gerade| da)?|welche[rs]? (?:song|lied|titel) (?:ist|läuft)|wie heißt (?:der|das|dieser|dieses) (?:song|lied)/.test(l)) return { i: 'media', a: 'now' };
  if (/(?:lautstärke|volume|ton|lauter|leiser|laut)\D*(\d+|hundert|fünfzig)\s*(?:%|prozent)?$/.test(l) && !/um \S+/.test(l)) { const n = l.match(/(\d+|hundert|fünfzig)\s*(?:%|prozent)?$/); return { i: 'vol', set: num(n[1]) }; }
  if (/\blauter\b|lautstärke (?:hoch|höher|rauf)/.test(l)) { const n = l.match(/um (\S+)/); return { i: 'vol', add: (n && num(n[1])) || (/viel/.test(l) ? 25 : 10) }; }
  if (/\bleiser\b|lautstärke (?:runter|niedriger)/.test(l)) { const n = l.match(/um (\S+)/); return { i: 'vol', add: -((n && num(n[1])) || (/viel/.test(l) ? 25 : 10)) }; }
  if (/^(?:(?:mach|schalt\S*|stell\S*) )?(?:(?:den |alles |pc |den pc )?(?:ton|sound|alles|pc) )?(?:stumm|ton aus|mute|aus den ton)$|^ton aus$/.test(l)) return { i: 'vol', mute: true };
  if (/^(?:mach |schalt\S* )?(?:den )?ton (?:wieder )?an$|stummschaltung auf|unmute$/.test(l)) return { i: 'vol', mute: false };
  if (/(?:nächste[rsn]?|skip|überspring\S*|weiter ?schalten).*(?:song|lied|titel|track)?$/.test(l) && !/tab|bildschirm|video|seite/.test(l) && l.split(' ').length < 6) return { i: 'media', a: 'next' };
  if (/(?:vorherige[rsn]?|letzte[rsn]?|voriger?).*(?:song|lied|titel|track)|(?:song|lied) zurück/.test(l)) return { i: 'media', a: 'prev' };
  if (/^(?:pause|pausiere?|stopp?e?|halt\S*|beende?|schließe|mach\S*)(?: (?:die|den|das))?(?: (?:musik|song|lied|spotify|wiedergabe|video))?(?: (?:an|aus|pause))?$/.test(l) && /pause|musik|song|lied|wiedergabe|video/.test(l) && !/an$/.test(l)) return { i: 'media', a: 'pause' };
  if (/^(?:weiter|weiterspielen|spiele? weiter|fortsetzen|(?:spiele?|mach|starte?) (?:die |ein bisschen |etwas )?musik(?: an| weiter| ab)?)$/.test(l)) return { i: 'media', a: 'play' };

  if (R(new RegExp(`^${V.play}\\s+(.+)$`, 'i')) || R(/^(?:mach|starte?|leg)\s+((?:den song|das lied|die playlist|den track|das album|musik von)\s+.+?)(?:\s+an|\s+auf)?$/i)) {
    let q = m[1], app = null, x; q = q.replace(/\s+(?:ab|an)$/i, '');
    if ((x = q.match(/\s+(?:auf|bei|in|über|mit)\s+(spotify|youtube|you tube|yt)(?:\s+ab)?$/i))) { app = /spot/i.test(x[1]) ? 'spotify' : 'youtube'; q = q.slice(0, x.index); }
    if ((x = q.match(/^(?:auf|bei|in)\s+(spotify|youtube)\s+/i))) { app = x[1].toLowerCase(); q = q.slice(x[0].length); }
    q = q.replace(/\s+(?:ab|an)$/i, ''); let shuffle; if ((x = q.match(/\s*(?:(?:auf|mit|im|in|per)\s+)?(?:shuffle|schaffel|shuffel|zufällig(?:er reihenfolge)?|gemischt|zufallswiedergabe|zufallsmodus)(?:[- ]?modus)?(?:\s+ab)?$/i))) { shuffle = true; q = q.slice(0, x.index); }
    if (/^(?:(?:mal|mir|bitte)\s+)*(?:irgend)?(?:eine|ne|irgendeine|eine zufällige)\s+(?:zufällige\s+)?(?:(?:von )?mein\S*\s+)?playlists?(?: von mir| an)?$|^(?:eine |irgendeine )?(?:von )?mein\S* playlists?$/i.test(q)) return { i: 'play', kind: 'playlist', title: '', app: 'spotify', shuffle };
    if ((x = q.match(/^(?:(?:mal|mir|bitte)\s+)*(?:meine?\s+|die\s+|den\s+)?(.+?)[- ]playlist$/i)) && !/^(?:die|eine?|meine)$/i.test(x[1])) return { i: 'play', kind: 'playlist', title: x[1], app: 'spotify', shuffle };
    const kind = q.match(/^(?:(?:mal|mir|bitte|uns)\s+)*(?:(?:den|das|die|der|meine|ein|eine|mein|einen)\s+)?(song|lied|titel|track|playlist|album|video|musik von|musik|etwas von|was von|lieder von|songs von|lieblingssongs)\b\s*/i);
    const k = kind ? kind[1].toLowerCase() : null; if (kind && k !== 'lieblingssongs') q = q.slice(kind[0].length); else q = q.replace(/^(?:(?:mal|mir|bitte)\s+)+/i, '');
    if (!k && !app && ctx.apps?.length) { const g = best(q.replace(/^(?:das spiel|das game|eine runde|ne runde)\s+/i, ''), ctx.apps, (a) => a.names); if (g && (g.score > 0.9 || (g.item.game && g.score > 0.78))) return { i: 'open', q, app: g.item, score: g.score }; }
    if (k === 'lieblingssongs' || k === 'playlist') return { i: 'play', kind: 'playlist', title: k === 'playlist' ? q.replace(/^(?:namens|mit dem namen)\s+/i, '').replace(/\s+(?:von mir|aus meiner bibliothek)$/i, '') : 'Lieblingssongs', app: 'spotify', shuffle };
    if (!k && app !== 'youtube' && ctx.playlists?.length && !/\s(?:von|by)\s/i.test(q)) { const p = best(q.replace(/^meine?\s+/i, ''), ctx.playlists); if (p && p.score > 0.93) return { i: 'play', kind: 'playlist', title: p.item, app: 'spotify', shuffle }; }
    if (k === 'video') app = app || 'youtube';
    if (/\bvon$/.test(k || '')) return { i: 'play', kind: 'artist', artist: q, app };
    const a = q.match(/^(.+)\s+(?:von|by|vom)\s+(.+)$/i); if (a) return { i: 'play', kind: k === 'album' ? 'album' : 'song', title: a[1].trim(), artist: a[2].trim(), app };
    if (q.trim()) return { i: 'play', kind: k === 'album' ? 'album' : 'song', title: q.trim(), app };
  }

  // ---- Browser ----
  if (R(/^(?:öffne |mach\S* )?(?:einen? )?neuen? tab(?: (?:auf|öffnen))?(?: mit (.+))?$/i)) return m[1] ? { i: 'open', q: m[1] } : { i: 'web', a: 'newtab' };
  if (/^(?:schließe?|mach\S*|schliess\S*) (?:den |diesen |das )?tab(?: zu)?$|^tab (?:zu|schließen)/.test(l)) return { i: 'web', a: 'closetab' };
  if (/(?:letzten|geschlossenen) tab (?:wieder|zurück|öffnen)|tab wiederherstellen/.test(l)) return { i: 'web', a: 'reopentab' };
  if (/nächster tab|tab weiter|wechsel\S* (?:den )?tab/.test(l)) return { i: 'web', a: 'nexttab' };
  if (/(?:vorheriger|letzter) tab|tab zurück/.test(l)) return { i: 'web', a: 'prevtab' };
  if (/^(?:geh\S* |seite )?zurück$|(?:vorherige|letzte) seite/.test(l)) return { i: 'web', a: 'back' };
  if (/^(?:geh\S* |seite )?(?:vor|vorwärts)$/.test(l)) return { i: 'web', a: 'forward' };
  if (/(?:lad\S*|aktualisier\S*).*(?:neu|seite)|^neu laden|^refresh|^aktualisieren$/.test(l)) return { i: 'web', a: 'reload' };
  if (/ganz (?:nach )?(?:unten|runter)|ans ende/.test(l)) return { i: 'web', a: 'bottom' };
  if (/ganz (?:nach )?(?:oben|hoch)|an den anfang/.test(l)) return { i: 'web', a: 'top' };
  if (/(?:scroll\S*|geh\S*|blätter\S*)(?: \S+){0,3} (?:runter|unten|weiter|nach unten)|^runter$|^scroll\S*$/.test(l)) return { i: 'web', a: 'down', n: /viel|weit/.test(l) ? 3 : /bisschen|etwas/.test(l) ? 0.4 : 1 };
  if (/(?:scroll\S*|geh\S*|blätter\S*)(?: \S+){0,3} (?:hoch|oben|rauf)|^hoch$/.test(l)) return { i: 'web', a: 'up', n: /viel|weit/.test(l) ? 3 : /bisschen|etwas/.test(l) ? 0.4 : 1 };
  if (/vollbild/.test(l)) return { i: 'web', a: 'full' };
  if (/(?:größer|vergrößer|zoom\S* (?:rein|ran))/.test(l)) return { i: 'web', a: 'zoomin' }; if (/(?:verkleiner|zoom\S* raus)/.test(l)) return { i: 'web', a: 'zoomout' };
  if (/^(?:drück\S* (?:auf )?)?(?:enter|eingabe|bestätig\S*|absenden)$/.test(l)) return { i: 'keys', vks: [13], label: 'Enter' };
  if (/^(?:drück\S* )?(?:escape|esc)$/.test(l)) return { i: 'keys', vks: [27], label: 'Escape' };
  if (/^(?:rückgängig|mach\S* (?:das )?rückgängig)/.test(l)) return { i: 'keys', vks: [17, 90], label: 'Rückgängig' };
  if (/^kopier\S*(?: das)?$/.test(l)) return { i: 'keys', vks: [17, 67], label: 'Kopiert' }; if (/^(?:einfügen|füg\S* (?:das |es )?ein)$/.test(l)) return { i: 'keys', vks: [17, 86], label: 'Eingefügt' }; if (/^(?:alles markieren|markier\S* alles)$/.test(l)) return { i: 'keys', vks: [17, 65], label: 'Alles markiert' }; if (/^(?:speicher\S*(?: das)?)$/.test(l)) return { i: 'keys', vks: [17, 83], label: 'Gespeichert' };
  if (R(/^(?:klick\S*|drück\S*|tipp\S* auf|wähl\S*)\s+(?:mal\s+)?(?:auf\s+)?(?:den |die |das |dem )?(?:(button|knopf|link|taste|feld|tab)\s+)?(.+?)(?:\s+(?:aus|an|button|knopf|link))?$/i)) { const n = m[2].match(/^(erste|zweite|dritte|vierte|fünfte)[rsn]?\s*(video|ergebnis|link|treffer|bild)?s?$/i); return n ? { i: 'web', a: 'nth', n: ['erste', 'zweite', 'dritte', 'vierte', 'fünfte'].indexOf(n[1].toLowerCase()) } : { i: 'web', a: 'click', q: m[2] }; }
  if (R(/^(?:gib|gebe|tipp\S*|schreib\S*|füll\S*|trag\S*)\s+(.+?)\s+(?:in|ins|bei)\s+(?:das |die |den |dem )?(?:feld |eingabefeld |textfeld )?(.+?)(?:\s+ein)?$/i) && /feld|leiste|suche|eingabe|box|chat|ein$/i.test(l)) return { i: 'web', a: 'fill', text: m[1], q: m[2].replace(/\s+ein$/, '') };
  if (R(/^(?:tipp\S*|schreib\S* (?:hier|mir|den text|auf|folgendes)|diktier\S*|gib)[:,]?\s+(?:folgendes[:,]?\s+)?(.+?)(?:\s+ein)?$/i)) return { i: 'type', text: m[1] };
  if (/(?:lies|lese?)(?: \S+){0,3} (?:vor|seite|text)|fass\S* .*(?:seite|zusammen)/.test(l)) return { i: 'web', a: 'read' };

  // ---- Suchen ----
  if (R(/^(?:suche?|such|google|googel|googl\S*|finde?|schau\S*|recherchier\S*|schlag\S*)\s+(.+)$/i)) {
    let q = m[1].replace(/\s+nach$/i, ''), e = /^(?:goog)/i.test(l) ? 'google' : null, x; const eng = Object.keys(SEARCH).filter((k) => k !== 'bilder').sort((a, b) => b.length - a.length).join('|');
    q = q.replace(/^(?:(?:mal|bitte|mir|kurz)\s+)+/i, '').replace(/^(?:im|in|mit dem|auf dem|über den)\s+(?:internet|browser|netz|web)\s+/i, '');
    if ((x = q.match(new RegExp(`^(?:auf|bei|in|mit|über)\\s+(${eng})\\s+`, 'i')))) { e = x[1].toLowerCase(); q = q.slice(x[0].length); }
    if ((x = q.match(new RegExp(`\\s+(?:auf|bei|in|mit|über)\\s+(${eng})$`, 'i')))) { e = x[1].toLowerCase(); q = q.slice(0, x.index); }
    if (/^bilder?n? (?:von|nach|zu)\s+/i.test(q)) { e = 'bilder'; q = q.replace(/^bilder?n? (?:von|nach|zu)\s+/i, ''); }
    q = q.replace(/^(?:nach|dem|den|das|die|der)\s+(?=\S)/i, '').replace(/\s+(?:im|in)\s+(?:internet|browser|netz|web)$/i, '').replace(/\s+(?:raus|heraus|nach|auf)$/i, ''); if (q) return { i: 'search', q, e };
  }

  // ---- Fenster und System ----
  if (/(?:minimier\S*|schließe?|mach\S*) (?:alle|alles)(?: fenster)?(?: (?:klein|runter|weg))?$|zeig\S* (?:mir )?den desktop|desktop (?:an)?zeigen/.test(l) && !/schließ/.test(l)) return { i: 'win', a: 'desktop' };
  if (R(/^minimier\S*\s*(?:das |dieses )?(?:fenster)?\s*(?:von )?(.*)$/i)) return { i: 'win', a: 'min', q: m[1] }; if (R(/^maximier\S*\s*(?:das |dieses )?(?:fenster)?\s*(?:von )?(.*)$/i)) return { i: 'win', a: 'max', q: m[1] };
  if (/screenshot|bildschirmfoto|foto vom bildschirm/.test(l)) return { i: 'shot' };
  if (/(?:sperr\S*|lock).*(?:pc|computer|bildschirm|rechner)|^sperren$/.test(l)) return { i: 'power', a: 'lock' };
  if (/herunterfahren.*(?:abbrech|stopp)|(?:brich|stopp).*(?:herunterfahren|ausschalten|neustart)/.test(l)) return { i: 'power', a: 'abort' };
  if (/(?:pc|computer|rechner|windows).*(?:neu ?start|neustarten)|(?:starte?|neustart).*(?:pc|computer|rechner|windows)(?: neu)?$/.test(l)) return { i: 'power', a: 'restart' };
  if (/(?:fahr\S*|schalt\S*|mach\S*).*(?:pc|computer|rechner|windows).*(?:runter|herunter|aus)|(?:pc|computer|rechner) (?:aus|runter|herunter)/.test(l)) return { i: 'power', a: 'shutdown' };
  if (/(?:pc|computer|rechner).*(?:schlaf|energie|standby|ruhezustand)|^(?:standby|energiesparmodus)/.test(l)) return { i: 'power', a: 'sleep' };
  if (/(?:akku|cpu|ram|arbeitsspeicher|auslastung|speicherplatz)/.test(l) && !/öffne/.test(l)) return { i: 'sys' };
  if (R(/^(?:schließe?|schliess\S*|beende?|mach|kill)\s+(?:das |den |die )?(?:programm |app |spiel |fenster )?(.+?)(?:\s+(?:zu|aus|ab))?$/i) && (!/^mach/i.test(t) || /\s(?:zu|aus)$/i.test(t))) return { i: 'close', q: m[1] };

  // ---- Öffnen ----
  if (R(new RegExp(`^${V.open}\\s+(.+?)(?:\\s+(?:auf|an|aus|hoch))?$`, 'i'))) {
    let q = m[1].replace(/^(?:mir |mal |bitte )+/i, '').replace(/^(?:das spiel|das game|das programm|die app|den ordner|die website|die webseite|die seite|den|die|das|meinen|meine|mein)\s+/i, '');
    const f = q.toLowerCase().replace(/(?:[- ]?ordner)$/, ''); if (FOLDERS[f]) return { i: 'folder', f: FOLDERS[f] };
    const w = q.toLowerCase().replace(/\s*(?:punkt|\.)\s*/g, '.').replace(/\s+/g, ''); if (/^(?:https?:\/\/)?(?:[a-z0-9-]+\.)+(?:de|com|net|org|tv|io|gg|at|ch|eu|dev|app|info|me|co|ai|xyz|fm|to)(?:\/\S*)?$/.test(w)) return { i: 'url', url: w.startsWith('http') ? w : 'https://' + w };
    const x = q.match(/^(.+?)\s+(?:im browser|als website|als webseite)$/i); return { i: 'open', q: x ? x[1] : q, web: !!x };
  }
  return null;
}

const START = /^(?:öffne|starte?|spiele?|schließe?|suche?|google|ruf|schreib|schick|send|klick|tipp|scroll|beende|erinner|stell|mach|zeig|pausier|geh|gib|lies|merk|notier|minimier|setz|tanz|werd|spring|lad|drück|sag|leg|schalt|fahr|wechsel|komm|dreh|füg|pack|wiederhol|aktivier|deaktivier|versteck|shuffle|reih|tu |schau|guck|lade?\b|sieh|tritt|verlass|start|hör|frag|schenk|wirf|jubel|spul|überspring|überprüf)/i;
const REST = new Set(['chat', 'party.post', 'dc.msg', 'type', 'note.add', 'timer.set', 'custom']);
// Ganzer Satz, auch mehrere Befehle: „öffne Spotify und spiele …“
function parse(text, ctx = {}) {
  const { one, clean, START, fallback, SPLIT } = ctx.lang === 'en' ? EN : DE; const t = clean(text); if (!t) return [];
  const whole = one(t, ctx); const parts = []; const re = new RegExp(SPLIT.source, 'gi'); let last = 0, m;
  while ((m = re.exec(t))) if (START.test(t.slice(re.lastIndex))) { parts.push(t.slice(last, m.index)); last = re.lastIndex; }
  parts.push(t.slice(last)); if (parts.length === 1) { const c = !/^(?:chat|party\.post|dc\.msg)$/.test(whole?.i || '') && t.match(/^(.*twitch.*?|.*youtube.*?)[,;]?\s+((?:schreib|write|type|send|schick)\S*\s.*\bchat\b.*)$/i); if (c) { const l = plus.merge([one(c[1], ctx), one(c[2], ctx)].filter(Boolean)); if (l.some((x) => x.i === 'chat')) return l; } return whole ? [whole] : fallback(t, ctx); }
  const out = []; for (let k = 0; k < parts.length; k++) { const a = one(parts[k], ctx); if (a && REST.has(a.i) && a.i !== 'timer.set') { out.push(one(parts.slice(k).join(ctx.lang === 'en' ? ' and ' : ' und '), ctx) || a); break; } if (a) out.push(a); else return whole ? [whole] : fallback(t, ctx); }
  // „öffne Spotify und spiele X“ ist nur ein Vorgang
  return plus.merge(out).filter((a, k, out) => { const n = out[k + 1]; if (a.i === 'open' && n?.i === 'play' && /spot|youtube/i.test(a.q)) { n.app = /spot/i.test(a.q) || sim(a.q, 'spotify') > 0.7 ? 'spotify' : 'youtube'; return false; } if (a.i === 'open' && n?.i === 'play' && sim(a.q, 'spotify') > 0.65) { n.app = 'spotify'; return false; } if (a.i === 'open' && /^(?:den |einen )?browser$|brave|chrome/i.test(a.q) && (n?.i === 'search' || n?.i === 'url')) return false; if (a.i === 'open' && sim(a.q, 'discord') > 0.8 && n?.i?.startsWith('dc.')) return false; if (a.i === 'open' && n?.i === 'search' && !n.e && SEARCH[a.q.toLowerCase()]) { n.e = a.q.toLowerCase(); return false; } return true; });
}
// Nichts erkannt: das Nächstliegende nehmen
function fallback(t, ctx) {
  const w = t.split(/\s+/);
  if (w.length > 1) { // verhörtes Verb am Anfang
    const b = best(w[0], VERBS); if (b && b.score > 0.6 && norm(w[0]) !== norm(b.item)) { const r = one([b.item, ...w.slice(1)].join(' '), ctx); if (r) return [{ ...r, guess: b.score }]; }
    if (/^an$/i.test(w[w.length - 1]) && ctx.contacts?.length) { const c = best(w.slice(0, -1).join(' ').replace(/^\S*uf\S*\s+/i, ''), ctx.contacts, (x) => x.names || x); if (c && c.score > 0.7) return [{ i: 'dc.call', who: w.slice(0, -1).join(' ').replace(/^\S*uf\S*\s+/i, ''), guess: c.score }]; }
  }
  if (ctx.apps?.length && w.length < 5) { const a = best(t, ctx.apps, (x) => x.names); if (a && a.score > 0.76) return [{ i: 'open', q: t, app: a.item, score: a.score, guess: a.score }]; }
  if (w.length < 4) { const s = best(t, Object.keys(SITES)); if (s && s.score > 0.82) return [{ i: 'url', url: SITES[s.item], guess: s.score }]; }
  if (/^(?:wer|was|wie|wo|wann|warum|wieso|welche|wieviel|woher|wohin|kann|ist|sind|gibt|hat)\b/i.test(t)) return [{ i: 'question', q: t }];
  return [{ i: 'unknown', q: t }];
}

const COMMON = new Set('mach machs macht mal man mags mag max imal mit muss mich mir mein das was weil weiss welche wenn aber alles alle auch auf aus bei bin bist dann denn der die doch du ein eine er es fuer ganz geht gut hab habe hast hat hier ich ist kann kein mehr meine nein nicht noch nur oder schon sein sich sie sind so und uns vom von vor war warum wie wir wird wo zu zum'.split(' '));
// Name suchen: am Anfang (auch nach „hey“) oder ganz am Ende
function wake(text, name, sens = 0.5, lang = 'de') {
  const T = text.trim(), tok = [...T.matchAll(/[\p{L}\d'’]+/gu)].map((m) => ({ w: m[0], s: m.index, e: m.index + m[0].length })); if (!tok.length || !name) return null;
  const n = norm(name).split(' ').length, min = 0.93 - 0.32 * sens, greet = /^(?:hey|hei|hi|hallo|ok|okay|ey|yo|he|na|so|also|ja|und|bitte)$/i;
  const test = (i) => { const g = tok.slice(i, i + n); if (g.length < n) return 0; const w = g.map((x) => x.w).join(' '); if (norm(w).replace(/ /g, '').length < 2 || (COMMON.has(norm(w)) && norm(w) !== norm(name))) return 0; return sim(w, name); };
  let k = 0; while (k < Math.min(tok.length - 1, 3) && greet.test(tok[k].w) && test(k) < min) k++;
  const OVER = /^\s+(?:hat|hatte|ist|war|wird|wurde|kommt|kam|geht|ging|will|wollte|sagt|sagte|meint|meinte|macht|spielt|kann|konnte|muss|soll|und ich|und wir|der|auch)\b/i; // über ihn geredet, nicht mit ihm
  const OVER2 = /^\s+(?:has|had|is|was|were|will|would|went|goes|said|says|does|did|came|comes|and i|and we|also)\b/i;
  for (const i of [k, k + 1]) { const s = test(i), after = T.slice(tok[Math.min(tok.length - 1, i + n - 1)].e); if ((lang === 'en' ? OVER2 : OVER).test(after) || (i > k && (!/^\s*[,.!?:]/.test(after) || /^(?:der|die|das|den|dem|vom|von|mit|für|bei|zu|zum|an|wie|unser|mein|dein|sein|the|with|from|for|to|my|our|like|about)$/i.test(tok[k].w)))) continue; if (s >= (i === k ? min : Math.max(min, 0.9))) return { rest: T.slice(tok[i + n - 1].e).replace(/^[\s,.!?:;\-–]+/, ''), score: s }; }
  const li = tok.length - n; if (li > 1) { const s = test(li); if (s >= Math.max(min, 0.9) && /[,]\s*$/.test(T.slice(0, tok[li].s))) return { rest: T.slice(0, tok[li].s).replace(/[\s,]+$/, ''), score: s }; }
  return null;
}
// Ja und Nein, auch umgangssprachlich, auf Deutsch und Englisch
const short = (t) => String(t).toLowerCase().replace(/’/g, "'").replace(/[^\p{L}\p{N}' ]+/gu, ' ').replace(/\s+/g, ' ').trim().replace(/^(?:(?:äh+m?|ähm|hm+|öh+|ach|oh|also|na|aber|und|um|uh|well|oh)\s+)+(?=\S)/, '');
const E = '(?![\\p{L}\\p{N}])', NO = new RegExp(`^(?:nein+|nee+|ne|nö+|nicht|noch nicht|no|nope|nah|stopp?|halt|abbrech\\p{L}*|abbruch|falsch|lass|vergiss|niemals|nie|bloß nicht|cancel|don't|do not|never|wrong|nain|später|later|not now)${E}|(?:^| )(?:nein|auf keinen fall|lieber nicht|doch nicht|mach(?: das| es)? nicht|no way|don't)${E}`, 'u'), YES = new RegExp(`^(?:ja+|jaja|jap|jau|ya|jo+|jup+|jep+|jawohl|yes+|yeah|yep|yup|yo|sure|klar|okay|ok|okey|genau|richtig|gern|gerne|bitte|los|sicher|natürlich|passt|stimmt|send\\p{L}*|schick\\p{L}*|abschicken|korrekt|unbedingt|auf jeden|einverstanden|gut|von mir aus|of course|go ahead|do it|correct|right|please|definitely|absolutely|fine|sounds good)${E}`, 'u');
const no = (t) => NO.test(short(t)); const yes = (t) => { const s = short(t); return !no(t) && s.split(' ').length < 8 && (YES.test(s) || /^(?:mach|tu)(?: (?:das|es|mal|ruhig|schon|bitte|doch))*$/.test(s)); };
const DE = { one, clean, START, fallback, SPLIT: /(?:,\s*|\s+)(?:und dann|und danach|danach|dann|und)\s+/gi }; const EN = require('./nlu-en')({ SITES, SEARCH, cap });
const sites = (l) => (l === 'en' ? EN.SITES : SITES), engines = (l) => (l === 'en' ? EN.SEARCH : SEARCH);
module.exports = { parse, wake, clean, yes, no, short, SITES, SEARCH, sites, engines, dur, clock };
