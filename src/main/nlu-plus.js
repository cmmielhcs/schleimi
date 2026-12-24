'use strict';
// Befehle ab 1.2: eigene Webseite, Freunde-Party, Twitch, YouTube, Beibringen, Minispiele, Zocker-Modus.
// Reine Funktionen; werden von nlu.js und nlu-en.js vor den übrigen Regeln gefragt.
const { best, norm } = require('./fuzzy');
const cap = (s) => s && s[0].toUpperCase() + s.slice(1);
const ALL = /^(?:all\S*|alle meine freunde|(?:der|die|meiner?) (?:ganzen? )?(?:party|gruppe)|(?:meine\S* |einem |my |a |some |the )?(?:freund\S*|friends?|party|group)|jemand\S*|euch|uns|everyone|everybody|someone|him|her|them|ihm|ihr)$/i;
const strip = (w) => String(w || '').trim().replace(/^(?:dem|der|den|die|das|an|zu|mein\S*|my|to|the)\s+/i, '').replace(/[,:;]+$/, '').trim();
// Person: bekannte Party-Mitglieder zuerst, dann Kontakte
const inParty = (w, ctx) => { const b = ctx.party?.length ? best(strip(w), ctx.party) : null; return b && b.score > 0.74 ? b.item : null; };
const known = (w, ctx) => inParty(w, ctx) || (() => { const b = ctx.contacts?.length ? best(strip(w), ctx.contacts, (c) => c.names || c) : null; return b && b.score > 0.74 ? strip(w) : null; })();
// Name am Satzanfang, 1–3 Wörter; gibt {who, rest} zurück
function lead(s, look) { const w = s.trim().split(/\s+/); let r = null; for (const n of [1, 2, 3]) { if (w.length < n) break; const c = w.slice(0, n).join(' ').replace(/[,:]$/, ''), k = look(c); if (k) { const sc = best(strip(c), [k]).score; if (!r || sc > r.sc + 0.03) r = { who: k, rest: w.slice(n).join(' ').replace(/^[,:]\s*/, ''), sc }; } } return r; }
const chan = (s) => String(s || '').trim().replace(/^(?:(?:auf|zu|zum|bei|von|vom|dem|den|der|die|das|kanal|stream|channel|the|to|of|by|from|and|und|dann|then)\s+)+/i, '').replace(/\s+(?:an|auf|auf twitch|on twitch|auf youtube|on youtube|rein|vorbei|stream|kanal|channel)$/i, '').replace(/^[,:\s]+|[,:.\s]+$/g, '');
const fixSite = (t) => t.replace(/\b(?:twitsch|twich|tuitsch|twitche?|tvitch)\b/gi, 'Twitch').replace(/\b(?:you tube|jutub|juhtub)\b/gi, 'YouTube');
const ITEMS = [['cookie', /keks|cookie/], ['cake', /kuchen|torte|cake/], ['candy', /bonbon|süßigkeit|candy|sweets?/], ['flower', /blume|rose|flower/], ['heart', /herz|kuss|heart|kiss/], ['snowball', /schneeball|snowball/],
  ['hat:crown', /krone|crown/], ['hat:tophat', /zylinder|top ?hat/], ['hat:party', /party ?h[au]t/], ['hat:santa', /weihnachtsmütze|santa/], ['hat:cat', /katzenohren|cat ears/], ['hat:bunny', /hasenohren|bunny ears/], ['hat:bow', /schleife|\bbow\b/], ['hat:wizard', /zauberhut|wizard/], ['hat:halo', /heiligenschein|halo/], ['hat:phones', /kopfhörer|headphones/], ['hat:cap', /käppi|kappe|\bcap\b/], ['hat:pirate', /pirat/], ['hat:viking', /wikinger|viking/],
  ['gift', /geschenk|überraschung|gift|present|surprise/], ['hat:random', /\bhut\b|mütze|\bhat\b/]];
const item = (l) => ITEMS.find((x) => x[1].test(l))?.[0];
const wantsParty = (w, ctx) => !w || ALL.test(w.trim()) || !!known(w, ctx);
const whoOf = (w, ctx) => (!w || ALL.test(w.trim()) ? null : inParty(w, ctx) || strip(w));

// ---------- Deutsch ----------
// „schau mit Mina das neueste Video“: der Name steht vorn und muss jemand aus der Party sein
function withFirst(t, ctx, head, verb) { const m = t.match(head); if (!m || !verb.test(t)) return null; const w = t.slice(m[0].length).split(/\s+/); for (let n = Math.min(3, w.length); n > 0; n--) { const who = w.slice(0, n).join(' ').replace(/,$/, ''), b = best(who, ctx.party || []); if (b && b.score > 0.8) return { who: b.item, rest: w.slice(n).join(' ') }; } return null; }
function de(raw, ctx, h) {
  const t = fixSite(raw), l = t.toLowerCase(); let m; const R = (re) => (m = t.match(re));
  // Eigene Webseite
  const SITE = /(?:\bdein\S*|\beur\S*|schleimis?)\s+(?:eigene\S*\s+)?(?:(?:internet|web|home|download)[- ]?)?(?:seite|site|page|link|download)\b|link zu (?:dir|schleimi)|(?:wo|womit) man dich (?:\S+ )?(?:herunter|runter|down)?(?:laden|loaden|bekommt|bekommen)/i;
  if (SITE.test(t)) {
    if (/^(?:schick|send|schreib|teil|gib|zeig|leit)/i.test(t) && !/^(?:zeig|gib)\S*\s+(?:mir|uns)\b/i.test(t)) {
      let w = t.replace(/^\S+\s+/, '').replace(/\s+(?:weiter|rüber|zu)$/i, '').replace(/\s*(?:,?\s*(?:und zwar|wo man (?:dich|ihn|schleimi).*|zum (?:runter|herunter|down)\S*))$/i, '').replace(/(?:auf|über|bei|in|per|via)\s+dis[ck]ord/gi, ' ').replace(/(?:mal|bitte|doch|kurz|jetzt)\s+/gi, '')
        .replace(/(?:den |einen )?(?:download-?)?link (?:zu|von|für)\s+/gi, ' ').replace(/(?:den\s+|die\s+)?(?:dein\S*|eur\S*|schleimis?)\s+(?:eigene\S*\s+)?(?:(?:internet|web|home|download)[- ]?)?(?:seite|site|page|link|download)|link zu (?:dir|schleimi)|(?:zu |von )?dir\b/gi, ' ').replace(/\b(?:den|die|das|dem|der|an|link|eine nachricht mit|mit)\b/gi, ' ').replace(/[,:]/g, ' ').replace(/\s+/g, ' ').trim();
      if (w) return { i: 'site.send', who: w }; return { i: 'site.copy' };
    }
    if (/^(?:kopier|gib|teil|schick)/i.test(t)) return { i: 'site.copy' };
    if (/^(?:öffne|zeig|geh|mach|start|ruf)/i.test(t)) return { i: 'site.open' };
    if (/^(?:was|wie|wo|hast|kennst|gibt|sag|nenn|welche)/i.test(t)) return { i: 'site.tell' };
  }

  // Beibringen
  if (/^(?:lerne? (?:mal )?(?:was|etwas|einen|ne|eine)(?: \S+)? ?(?:neue\S*|befehl)|schau (?:mir )?(?:mal |jetzt |genau )*zu(?: und lern\S*)?|(?:ich )?(?:zeig|bring)e?(?: ich)? dir (?:jetzt |mal )?(?:was|etwas|einen|wie|bei)|neue[rn]? befehl|(?:nimm|zeichne) (?:das |mich )?auf$)/.test(l) && !/screenshot|video/.test(l)) return { i: 'teach.start' };
  if (ctx.teaching && /^(?:(?:ich bin |bin |so )?fertig|das war'?s|das wars(?: schon)?|ende|stopp?|speicher\S*(?: das)?)$/.test(l)) return { i: 'teach.done' };

  // Zocker-Modus und Anfeuern
  if (/(?:zocker|gaming|gamer|game|spiele?)[- ]?modus|zocker ?mode/.test(l) || /^ich (?:geh|will|möchte|werde)\S* (?:jetzt |mal |gleich )*(?:zocken|gamen)/.test(l) || /^(?:ich bin )?fertig (?:mit (?:dem )?)?(?:gezockt|zocken)/.test(l)) return { i: 'gaming', on: !/\baus\b|beend|\bab\b|stopp|deaktiv|fertig|verlass|raus/.test(l) };
  if (/^(?:jubel\S*|feuer\S* mich an|(?:wir|ich) hab\S* (?:das spiel |die runde )?gewonnen|gewonnen|sieg|victory|gg|good game|ace|clutch|epischer sieg|erster platz)(?: mal| mit)?$/.test(l)) return { i: 'cheer', win: true };
  if (/^(?:tröste? mich|(?:wir|ich) hab\S* (?:das spiel |die runde )?verloren|verloren|ich bin (?:schon wieder )?(?:tot|gestorben)|niederlage)$/.test(l)) return { i: 'cheer', win: false };

  // Level und Jahreszeiten
  if (/(?:welche[sn]?|dein|was für ein|zeig\S*).*\blevel\b|wie ?viele? (?:xp|erfahrung)|(?:was|welche).*(?:freigeschaltet|freischalten|belohnung)/.test(l)) return { i: 'level' };
  if (/(?:lass|mach|soll|kannst)\S*.*(?:schnei|schnee)|^schnee(?:fall)?$/.test(l)) return { i: 'sky', k: 'snow' }; if (/feuerwerk|rakete[n]? (?:los|steigen)/.test(l) && !/such|spiel|video/.test(l)) return { i: 'sky', k: 'firework' };
  if (/moon ?walk|mondgang/.test(l) && !/^spiel/.test(l)) return { i: 'trick', a: 'moonwalk' }; if (/^(?:mach\S* )?(?:(?:eine|ne|die) )?dis[ck]o(?:kugel)?(?: an)?$/.test(l)) return { i: 'trick', a: 'disco' };

  // Party
  if (R(/^(?:lade?|laden sie)\s+(.+?)\s+ein$/i) || R(/^(.+?)\s+einladen$/i) || R(/^(?:schick|send)\S*\s+(.+?)\s+(?:auf discord )?(?:eine |ne )?(?:party-?)?einladung(?: .*)?$/i)) { const w = m[1].replace(/\s*(?:(?:auf|über|per) dis[ck]ord|(?:zu|in|zur)\s+(?:mir|dir|(?:mein\S*|dein\S*|unser\S*|der|die|einer?|schleimi)?\s*(?:schleimi-?)?(?:party|gruppe|schleimi)))\s*/gi, ' ').trim(); return { i: 'party.invite', who: !w || ALL.test(w) ? null : strip(w) }; }
  if (/^(?:start|mach|erstell|eröffne|gründe|öffne|beginn)\S*\s+(?:(?:eine|ne|die|meine|neue)\s+)*(?:schleimi-?)?(?:party|gruppe)(?: auf| an)?$/.test(l)) return { i: 'party.invite', who: null };
  if (/^(?:verlass|beend|schließ|geh\S* aus|raus aus)\S*\s+(?:(?:der|die|meine|diese)\s+)*(?:schleimi-?)?(?:party|gruppe)/.test(l)) return { i: 'party.leave' };
  if (/^(?:tritt|geh|komm)\S*\s+(?:in |der |einer |die |eine )*(?:party|gruppe)(?: (?:von|mit) .+)?(?: bei)?$|^party beitreten$/.test(l)) return { i: 'party.join' };
  if (/^wer (?:ist|sind)(?: \S+)? (?:gerade |jetzt |alles |noch |denn )*(?:online|da|in (?:der|meiner) (?:party|gruppe)|dabei)$|^(?:welche|sind) (?:meine )?freunde.* (?:online|da)$/.test(l)) return { i: 'party.who' };
  if (R(/^was (?:macht|spielt|hört|treibt) (?:gerade |eigentlich )?(.+?)(?: gerade| so| eigentlich)*$/i) && inParty(m[1], ctx)) return { i: 'party.who', who: inParty(m[1], ctx) };
  const P = !!ctx.party?.length;
  if (R(/^(?:spiel\S*|lass\S* uns|wollen wir)\s+(?:(?:mal|eine runde|runde|zusammen)\s+)*(?:fangen|fangis|fange)(?: spielen)?(?:\s+mit\s+(.+?))?(?: spielen)?$/i) || R(/^(?:spiel\S*\s+)?(?:mit\s+(.+?)\s+)(?:fangen)(?: spielen)?$/i) || /^fang (?:den|die) (?:anderen )?schleim/.test(l)) return { i: 'party.duo', k: 'tag', who: whoOf(m?.[1], ctx) };
  if (R(/^(?:spiel\S*|wirf|werf\S*)\s+(?:(?:mal|mit)\s+)*(.*?)\s*(?:den |einen |mit dem |mit einem )?ball(?:\s+(?:mit|zu|an)\s*(.*?))?(?: zu| spielen)?$/i) && wantsParty(m[2] || m[1], ctx)) return { i: 'party.duo', k: 'ball', who: whoOf(m[2] || m[1], ctx) };
  if (R(/^tanz\S*\s+(?:(?:mal|zusammen|gemeinsam)\s+)*mit\s+(.+)$/i)) return { i: 'party.duo', k: 'dance', who: whoOf(m[1], ctx) };
  if (P && R(/^(?:kuschel\S*|knuddel\S*|umarm\S*|drück)\s+(?:mal\s+)?(?:mit\s+)?(.+)$/i) && wantsParty(m[1], ctx)) return { i: 'party.duo', k: 'cuddle', who: whoOf(m[1], ctx) };
  if (P && (R(/^(?:gib|klatsch)\S*\s+(.+?)\s+(?:ein(?:en)?\s+)?(?:high ?five|fünf|ab)$/i) || R(/^(?:high ?five)(?:\s+(?:mit|für)\s+(.+))?$/i))) return { i: 'party.duo', k: 'five', who: whoOf(m[1], ctx) };
  if (R(/^(?:schenk|gib|spendier|schick|wirf|bring)\S*\s+(.+)$/i) && !/nachricht|einladung|dis[ck]ord/i.test(l)) { const it = item(l), p = lead(m[1], (c) => (/^(?:allen|der party|meinen freunden)$/i.test(c) ? c : known(c, ctx))) || (R(/^\S+\s+.*\s+an\s+(.+)$/i) && known(m[1], ctx) ? { who: known(m[1], ctx) } : null); if (it && p && (P || /^schenk/i.test(t))) return { i: 'party.gift', who: ALL.test(p.who) ? null : p.who, item: it }; }
  if (R(/^(?:sag|richt|erzähl|frag)\S*\s+(?:(?:mal|bitte|schnell)\s+)*(.+)$/i) && P && !/dis[ck]ord/i.test(l)) { const p = lead(m[1], (c) => (/^(?:allen|der party|meinen freunden|den anderen)$/i.test(c) ? c : inParty(c, ctx))); if (p?.rest) return { i: 'party.post', who: ALL.test(p.who) || /^den anderen$/i.test(p.who) ? null : p.who, text: youForm(p.rest, h) }; }
  if (R(/^(?:schick|mach|send)\S*\s+(.+?)\s+(?:eine |ne )?(?:sprechblase|blase)\s*[:,]?\s*(?:mit |dass |und zwar )?(.+)$/i)) return { i: 'party.post', who: whoOf(m[1], ctx), text: cap(m[2]) };
  { const w = withFirst(t, ctx, /^(?:(?:ich will|ich möchte|wir wollen|lass uns|komm)\s+)?(?:(?:schau|guck|sieh|kuck)\S*\s+)?(?:zusammen\s+|gemeinsam\s+|mal\s+)*mit\s+/i, /(?:schau|guck|kuck|seh)/i); if (w) { const q = w.rest.replace(/\s+(?:an)?(?:schau|guck|kuck|seh)\S*$/i, '').replace(/^(?:zusammen|gemeinsam)\s+/i, '').replace(/\s+(?:an|zusammen|gemeinsam)$/i, '').trim(); return { i: 'party.watch', who: w.who, q: /^(?:das|dies\S*|den|es|hier)?(?:\s*(?:video|stream|hier))*$/i.test(q) ? null : q }; } }
  if (R(/^(?:schau|guck|sieh|kuck)\S*\s+(?:mir\s+|uns\s+|mal\s+)*(.*?)\s*(?:zusammen\s+|gemeinsam\s+)?mit\s+(.+?)(?:\s+(?:an|zusammen|gemeinsam))?$/i) && wantsParty(m[2], ctx) && !/^(?:nach|auf)\b/i.test(m[1])) return { i: 'party.watch', who: whoOf(m[2], ctx), q: /^(?:das|dies\S*|den|es|hier|zusammen|gemeinsam)?(?:\s+(?:video|stream|hier|zusammen))*$/i.test(m[1].trim()) ? null : m[1].trim() };

  // Minispiele
  if (/schere\b.*papier|schnick ?schnack|stein\b.*papier/.test(l)) return { i: 'mini', k: 'rps', who: (R(/(?:gegen|mit)\s+(?!mir\b|dir\b)(.+?)(?: spielen)?$/i), m ? whoOf(m[1].replace(/\s+schere.*/i, ''), ctx) : undefined) };
  if (/\bquiz\b|^(?:stell|frag)\S* (?:mir |mich )?(?:was|eine frage|ein paar fragen)|^teste mein wissen/.test(l) && !/^(?:such|öffne|google)/.test(l)) return { i: 'mini', k: 'quiz', who: (R(/(?:gegen|mit)\s+(?!mir\b|dir\b)(.+?)(?: spielen)?$/i), m ? whoOf(m[1].replace(/\s+(?:ein )?quiz.*/i, ''), ctx) : undefined) };
  if (R(/^(?:(?:spiel\S*|lass\S* uns|wollen wir|komm)\s+(?:(?:lass\S* uns|wollen wir|mit mir|mal|eine runde|wir spielen)\s+)*)?verstecken?(?: spielen| mit mir)?(?:\s+(?:gegen|mit)\s+(?!mir\b)(.+?))?$/i) || /^ich such(?:e)? dich$/.test(l)) return { i: 'mini', k: 'hide', who: m?.[1] ? whoOf(m[1], ctx) : undefined };

  // Twitch
  if (R(/^(?:sag|gib)\S*\s+(?:mir\s+)?(nicht mehr |keinen? )?(?:bitte |mal )?bescheid,?\s+(?:wenn|sobald|falls)\s+(.+?)\s+(?:auf twitch )?(?:wieder |gerade |mal )*(?:live|online|streamt|anfängt|on)\b/i) || R(/^(?:erinner\S* mich|benachrichtig\S* mich|sag\S* mir|meld\S* dich|weck mich),?\s+(nicht mehr )?(?:wenn|sobald|falls)\s+(.+?)\s+(?:auf twitch )?(?:wieder |gerade |mal )*(?:live|online|streamt|on)\b/i)) return { i: 'tw.watch', ch: chan(m[2]), on: !m[1] };
  if (/^(?:wer|welche streamer)\b.*\b(?:live|streamt|streamen)\b/.test(l)) return { i: 'tw.live' }; if (R(/^(?:ist|streamt)\s+(.+?)\s+(?:(?:gerade|jetzt|schon|heute|auf twitch|noch)\s*)*(?:live|online|am streamen|on|gerade|auf twitch)?$/i) && /live|streamt|twitch|streamen/.test(l)) return { i: 'tw.live', ch: chan(m[1]) };
  const c = chat(t, ctx, DECHAT); if (c) return c;
  if (/twitch/i.test(t) && !/^(?:such|google|find|schließ|beend|minimier|maximier|schreib|erinner)/i.test(t) && !/^\S+ (?:auf |zu )?twitch\s*\.\s*tv$/i.test(t)) {
    if (R(/^(?:geh|öffne|mach|zeig|schau|guck|starte?|spring|ruf|wechsel|lade?)\S*\s+(?:(?:mir|mal|bitte|jetzt)\s+)*(?:auf |zu |in |bei )?twitch(?:\s*(?:punkt|\.)\s*tv)?(?:\s+(?:an|auf))?\s*[,:]?\s*(?:und\s+)?(?:dann\s+)?(.*)$/i)) { const q = chan(m[1]); return q && !/^(?:auf|an)$/i.test(q) ? { i: 'tw.open', ch: q } : { i: 'open', q: 'Twitch', web: true }; }
    if (R(/^(?:geh|öffne|mach|zeig|schau|guck|starte?|spring|spiel)\S*\s+(?:(?:mir|mal|bitte|jetzt)\s+)*(.+?)\s+(?:auf|bei|in)\s+twitch(?:\s+(?:an|auf))?$/i)) return { i: 'tw.open', ch: chan(m[1].replace(/^(?:(?:den|zum|dem|auf den)\s+)?(?:(?:twitch-?)?(?:kanal|stream)\s+)?(?:von\s+)?/i, '')) };
  }
  if (R(/^(?:geh|öffne|mach|zeig|schau|guck|starte?)\S*\s+(?:(?:mir|mal|bitte|jetzt|auf|zu)\s+)*(?:den|dem|zum)\s+(?:twitch-?\s?)?(?:live-?)?(?:stream|twitch-?kanal)\s+(?:von|vom|bei)\s+(.+?)(?:\s+(?:an|auf))?$/i)) return { i: 'tw.open', ch: chan(m[1]) };

  // YouTube
  if (R(/(?:das\s+|dem\s+)?(?:aller)?(?:neue?ste|letzte|aktuelle?|aktuellste|jüngste)[snr]?\s+(?:youtube-?\s?)?(?:video|folge|upload|videos)\s+(?:(?:auf|bei) youtube\s+)?(?:von|vom|bei|auf)\s+(.+?)(?:\s+(?:auf youtube|an|ab|auf))*$/i) && !/^(?:such|google)/i.test(t)) return { i: 'yt.latest', ch: chan(m[1].replace(/\s+(?:mit|zusammen mit)\s+.*$/i, '')) };
  if (R(/^(?:hat|gibt(?:'?s| es))\s+(?:(?:schon|was|etwas|ein|irgendwas)\s+)*(?:neues|neue videos?|neues video)\s*(?:von|vom|bei)\s+(.+?)(?:\s+(?:auf youtube|hochgeladen))*$/i) || R(/^hat\s+(.+?)\s+(?:schon\s+|heute\s+)*(?:was|etwas|ein)\s+(?:neues|neues video)(?:\s+(?:auf youtube|hochgeladen|gemacht))*$/i)) return { i: 'yt.news', ch: chan(m[1]) };
  if (/^(?:überspring|skip|spring)\S*.*\bintro\b/.test(l)) return { i: 'yt.intro' };
  if (/^(?:spring|spul|skip|geh|überspring)\S*\b/.test(l) && /(?:sekunde|minute|\bsek\b|\bmin\b)/.test(l) && /\b(?:vor|vorwärts|weiter|nach vorne?|zurück|rückwärts|nach hinten)\b|überspring/.test(l)) return { i: 'yt.seek', sec: (h.dur(t) || 10) * (/zurück|rückwärts|hinten/.test(l) ? -1 : 1) };
  if (/^spul\S*\s+(?:(?:ein bisschen|etwas|mal|kurz)\s+)*(?:vor|zurück|weiter)$/.test(l)) return { i: 'yt.seek', sec: /zurück/.test(l) ? -10 : 10 };
  if (/geschwindigkeit|tempo/.test(l) && /video|geschwindigkeit/.test(l)) { const n = l.match(/(\d(?:[.,]\d+)?)/), v = /doppelt/.test(l) ? 2 : /anderthalb|eineinhalb/.test(l) ? 1.5 : /normal/.test(l) ? 1 : /halb/.test(l) ? 0.5 : n ? parseFloat(n[1].replace(',', '.')) : 0; if (v) return { i: 'yt.speed', v }; }
  if (/untertitel/.test(l) && /\b(?:an|aus|ein|ab|einschalten|ausschalten)\b/.test(l) && !/^such/.test(l)) return { i: 'yt.cc' };
  if (R(/(?:qualität|auflösung)\D*(\d{3,4}|quelle|source|auto\S*|höchste|beste|maximum|niedrigste|schlechteste)/i) || R(/(höchste|beste|niedrigste|schlechteste)\s+(?:video-?)?(?:qualität|auflösung)/i)) return { i: 'vid.quality', q: m[1].toLowerCase() };
  if (/^(?:mach\S*|schalt\S*|öffne|stell\S*)?\s*(?:das |den )?(?:video|stream)\s*(?:in|auf|im)?\s*(?:den |das |dem )?(?:vollbild\S*|groß)(?: machen| an)?$/.test(l)) return { i: 'vid.full' };
  return null;
}
// „er soll online kommen“ → „Du sollst online kommen“, „dass ich gleich komme“ → „Ich komme gleich“
function youForm(s, h) { let x = s.replace(/^[,:\s]+/, ''); if (/^dass\s+/i.test(x)) x = h.dassSatz(x.replace(/^dass\s+/i, '')); if (/^(?:er|sie) soll\b/i.test(x)) x = x.replace(/^(?:er|sie) soll\b/i, 'Du sollst').replace(/\bsich\b/g, 'dich').replace(/\b(?:seine?)(n|m|r|s)?\b/g, 'deine$1'); return cap(x.trim()); }

const CH = '(?:twitch|stream|live|youtube)?[- ]?chat';
const DECHAT = { verb: '(?:schreib|schick|send|sag|tipp|post|poste)\\S*', into: `(?:in|im|an)\\s+(?:den\\s+|dem\\s+|seinen\\s+|ihren\\s+|deren\\s+)?${CH}`, of: '(?:von|bei|vom)', skip: '(?:mal|bitte|dort|da|jetzt|dann|auf twitch|auf youtube)' };
const ENCHAT = { verb: '(?:write|type|send|say|post|put)', into: `(?:in|into|to)\\s+(?:the\\s+|his\\s+|her\\s+|their\\s+)?${CH}`, of: '(?:of|from|by|at)', skip: '(?:please|there|then|just|on twitch|on youtube)' };
// „schreib in den Chat Hallo“, „schreib Hallo in den Chat von X“, „schreib bei X in den Chat Hallo“
function chat(t, ctx, K) {
  if (/dis[ck]ord/i.test(t)) return null; const V = `^${K.verb}\\s+(?:${K.skip}\\s+)*`, I = new RegExp(`\\b${K.into}\\b`, 'i'); if (!new RegExp(V, 'i').test(t) || !I.test(t)) return null;
  const a = t.replace(new RegExp(V, 'i'), ''), k = a.search(I), len = a.match(I)[0].length; let before = a.slice(0, k).trim(), after = a.slice(k + len).replace(/^(?:\s+(?:auf|on) (?:twitch|youtube))?\s*/i, ''), ch = null, m;
  const chans = (ctx.channels || []), take = (s) => { const c = s.match(/^([^:,]{2,30})\s*[:,]\s*(.+)$/); if (c) return [chan(c[1]), c[2]]; const p = lead(s, (x) => { const b = chans.length ? best(x, chans) : null; return b && b.score > 0.78 ? b.item : null; }); if (p?.rest) return [p.who, p.rest]; const w = s.split(/\s+/); return w.length > 1 ? [w[0], w.slice(1).join(' ')] : [s, '']; };
  if ((m = before.match(new RegExp(`^${K.of}\\s+(.+)$`, 'i')))) { ch = chan(m[1]); before = ''; }
  if (before) { const o = after.match(new RegExp(`^${K.of}\\s+(.+)$`, 'i')); return { i: 'chat', ch: o ? chan(o[1]) : ch, text: before.replace(/[,:]$/, '') }; }
  if ((m = after.match(new RegExp(`^${K.of}\\s+(.+)$`, 'i')))) { const [c, rest] = take(m[1]); ch = c; after = rest; }
  after = after.replace(/^[,:\s]+/, '').replace(/\s+rein$/i, ''); return { i: 'chat', ch, text: after };
}

// ---------- English ----------
function en(raw, ctx, h) {
  const t = fixSite(raw), l = t.toLowerCase(); let m; const R = (re) => (m = t.match(re)), P = !!ctx.party?.length;
  const SITE = /\b(?:your|schleimi'?s?)\s+(?:own\s+)?(?:web ?site|web ?page|home ?page|page|site|link|download(?: link| page)?)\b|\blink to (?:you|schleimi)\b|where (?:you can|to) (?:download|get) (?:you|schleimi)/i;
  if (SITE.test(t)) {
    if (/^(?:send|share|text|message|give|show|dm)\b/i.test(t) && !/^(?:give|show|send)\s+(?:me|us)\b/i.test(t)) { const w = t.replace(/^\S+\s+/, '').replace(/(?:on|via|over|in|through)\s+discord/gi, ' ').replace(/\bthe (?:download )?link to\b/gi, ' ').replace(new RegExp(SITE.source, 'gi'), ' ').replace(/\b(?:to|with|the|a|link|my friend|please|message)\b/gi, ' ').replace(/[,:]/g, ' ').replace(/\s+/g, ' ').trim(); return w ? { i: 'site.send', who: w } : { i: 'site.copy' }; }
    if (/^(?:copy|give|share|send)/i.test(t)) return { i: 'site.copy' }; if (/^(?:open|show|go to|visit)/i.test(t)) return { i: 'site.open' }; if (/^(?:what|where|do|which|tell)/i.test(t)) return { i: 'site.tell' };
  }
  if (/^(?:learn (?:something|a) new(?: command)?|watch (?:me|closely|what i do)|(?:i'll |i will |let me )?(?:teach|show) you (?:something|how|a)|new command|record (?:this|me))/.test(l)) return { i: 'teach.start' }; if (ctx.teaching && /^(?:(?:i'm |i am )?(?:done|finished)|that's it|end|stop|save(?: it| that)?)$/.test(l)) return { i: 'teach.done' };
  if (/(?:gaming|gamer|game) mode/.test(l) || /^i(?:'m| am) (?:going to|gonna) (?:play|game)$/.test(l)) return { i: 'gaming', on: !/\boff\b|stop|end|disable|leave|exit/.test(l) };
  if (/^(?:cheer(?: for me)?|(?:we|i) won(?: the game| the round)?|victory|gg|good game|ace|clutch)$/.test(l)) return { i: 'cheer', win: true }; if (/^(?:(?:we|i) lost(?: the game| the round)?|cheer me up|i(?:'m| am) dead|i died|defeat)$/.test(l)) return { i: 'cheer', win: false };
  if (/(?:what|which|your).*\blevel\b|how much xp|(?:what|which).*(?:unlock\w*|rewards?)/.test(l)) return { i: 'level' };
  if (/^(?:let it|make it) snow|^snow$/.test(l)) return { i: 'sky', k: 'snow' }; if (/fireworks?/.test(l) && !/search|play|video/.test(l)) return { i: 'sky', k: 'firework' }; if (/moon ?walk/.test(l) && !/^play/.test(l)) return { i: 'trick', a: 'moonwalk' }; if (/^(?:start (?:the |a )?)?disco(?: time| ball)?$/.test(l)) return { i: 'trick', a: 'disco' };
  if (R(/^invite\s+(.+)$/i) || R(/^send\s+(.+?)\s+an? (?:party )?invit\w*$/i)) { const w = m[1].replace(/\s*(?:(?:on|via|over) discord|(?:to|into)\s+(?:my |our |the |your )?(?:schleimi )?(?:party|group|schleimi))\s*/gi, ' ').trim(); return { i: 'party.invite', who: !w || ALL.test(w) ? null : strip(w) }; }
  if (/^(?:start|create|open|make) (?:a |the |my |new )*(?:party|group)$/.test(l)) return { i: 'party.invite', who: null }; if (/^(?:leave|end|close|quit) (?:the |my |this )?(?:party|group)/.test(l)) return { i: 'party.leave' }; if (/^join (?:a |the |my )?(?:party|group)/.test(l)) return { i: 'party.join' };
  if (/^who(?:'s| is| are)? (?:\S+ )?(?:online|here|in (?:the|my) (?:party|group))$|^(?:which|are) (?:of )?(?:my )?friends.* online$/.test(l)) return { i: 'party.who' }; if (R(/^what(?:'s| is)\s+(.+?)\s+(?:doing|playing|listening to)(?: right now)?$/i) && inParty(m[1], ctx)) return { i: 'party.who', who: inParty(m[1], ctx) };
  if (R(/^(?:play|let's play)\s+(?:a (?:game|round) of\s+)?(?:tag|catch me)(?:\s+with\s+(.+))?$/i)) return { i: 'party.duo', k: 'tag', who: whoOf(m[1], ctx) }; if (R(/^(?:play|throw)\s+(?:the |a )?(?:ball|catch)(?:\s+(?:with|to)\s+(.+))?$/i)) return { i: 'party.duo', k: 'ball', who: whoOf(m[1], ctx) }; if (R(/^dance with\s+(.+)$/i)) return { i: 'party.duo', k: 'dance', who: whoOf(m[1], ctx) };
  if (P && R(/^(?:cuddle|hug|snuggle)(?: with)?\s+(.+)$/i) && wantsParty(m[1], ctx)) return { i: 'party.duo', k: 'cuddle', who: whoOf(m[1], ctx) }; if (P && (R(/^give\s+(.+?)\s+a high ?five$/i) || R(/^high ?five(?:\s+(.+))?$/i))) return { i: 'party.duo', k: 'five', who: whoOf(m[1], ctx) };
  if (R(/^(?:give|gift|send|throw|bring)\s+(.+)$/i) && !/message|invit|discord/i.test(l)) { const it = item(l), p = lead(m[1], (c) => (/^(?:everyone|everybody)$/i.test(c) ? c : known(c, ctx))) || (R(/^\S+\s+.*\s+to\s+(.+)$/i) && (ALL.test(m[1]) || known(m[1], ctx)) ? { who: m[1] } : null); if (it && p && (P || /^gift/i.test(t))) return { i: 'party.gift', who: whoOf(p.who, ctx), item: it }; }
  if (P && R(/^(?:tell|say to)\s+(.+)$/i) && !/discord/i.test(l)) { const p = lead(m[1], (c) => (/^(?:everyone|everybody|the party|my friends)$/i.test(c) ? c : inParty(c, ctx))); if (p?.rest) return { i: 'party.post', who: ALL.test(p.who) ? null : p.who, text: cap(p.rest.replace(/^(?:that)\s+/i, '').replace(/^to\s+/i, 'You should ').replace(/^(?:he|she|they) should\b/i, 'You should')) }; }
  { const w = withFirst(t, ctx, /^(?:let's\s+)?watch\s+(?:together\s+)?with\s+/i, /watch/i); if (w) return { i: 'party.watch', who: w.who, q: /^(?:this|that|it|the)?(?:\s*(?:video|stream))*$/i.test(w.rest) ? null : w.rest }; }
  if (R(/^(?:watch|let's watch)\s+(.*?)\s*(?:together\s+)?with\s+(.+?)(?: together)?$/i) && wantsParty(m[2], ctx)) return { i: 'party.watch', who: whoOf(m[2], ctx), q: /^(?:this|that|it|the)?(?:\s+(?:video|stream))*$/i.test(m[1].trim()) ? null : m[1].trim() };
  if (/rock.*paper/.test(l)) { R(/(?:against|with)\s+(?!me\b|you\b)(.+)$/i); return { i: 'mini', k: 'rps', who: m ? whoOf(m[1], ctx) : undefined }; } if (/\bquiz\b|^ask me (?:a question|something)|^test my knowledge/.test(l) && !/^(?:search|open|google)/.test(l)) { R(/(?:against|with)\s+(?!me\b|you\b)(.+)$/i); return { i: 'mini', k: 'quiz', who: m ? whoOf(m[1], ctx) : undefined }; }
  if (/^(?:(?:play|let's play) )?hide and seek(?: with me)?$/.test(l)) return { i: 'mini', k: 'hide' };
  if (R(/^(?:tell|let|notify|alert|remind)\s+me\s+(?:know\s+)?when\s+(.+?)\s+(?:is live|goes live|is online|starts streaming|is streaming)/i)) return { i: 'tw.watch', ch: chan(m[1]), on: true }; if (R(/^(?:stop (?:telling|notifying) me|don't (?:tell|notify) me)\s+when\s+(.+?)\s+(?:is live|goes live|is online)/i)) return { i: 'tw.watch', ch: chan(m[1]), on: false };
  if (/^(?:who|which streamers?)\b.*\b(?:live|streaming)\b/.test(l)) return { i: 'tw.live' }; if (R(/^is\s+(.+?)\s+(?:live|streaming)(?: right now| now| on twitch)*$/i)) return { i: 'tw.live', ch: chan(m[1]) };
  const c = chat(t, ctx, ENCHAT); if (c) return c;
  if (/twitch/i.test(t) && !/^(?:search|google|find|close|quit|write|type)/i.test(t)) {
    if (R(/^(?:go to|open|show(?: me)?|visit|start|watch|load)\s+twitch(?:\s*(?:dot|\.)\s*tv)?\s*[,:]?\s*(?:and\s+)?(?:then\s+)?(.*)$/i)) { const q = chan(m[1]); return q ? { i: 'tw.open', ch: q } : { i: 'open', q: 'Twitch', web: true }; }
    if (R(/^(?:go to|open|show(?: me)?|visit|watch|play)\s+(.+?)\s+(?:on|at)\s+twitch$/i)) return { i: 'tw.open', ch: chan(m[1].replace(/'s (?:stream|channel)$/i, '')) };
  }
  if (R(/^(?:open|watch|show(?: me)?|go to)\s+(?:the )?(.+?)'s\s+(?:twitch|stream|livestream)(?: channel| stream)?$/i) || R(/^(?:open|watch|show(?: me)?|go to)\s+the\s+(?:live ?)?stream\s+(?:of|from|by)\s+(.+)$/i)) return { i: 'tw.open', ch: chan(m[1]) };
  if (R(/(?:the\s+)?(?:newest|latest|most recent|last|new)\s+(?:youtube )?(?:video|upload|episode)\s+(?:(?:on youtube\s+)?(?:from|by|of|on)\s+)(.+?)(?:\s+on youtube)?$/i) && !/^(?:search|google)/i.test(t)) return { i: 'yt.latest', ch: chan(m[1]) }; if (R(/^(?:play|watch|open|show me|start)\s+(.+?)'s\s+(?:newest|latest|most recent|last|new)\s+(?:youtube )?(?:video|upload)(?:\s+on youtube)?$/i)) return { i: 'yt.latest', ch: chan(m[1]) };
  if (R(/^(?:is there )?(?:anything|something) new (?:from|by)\s+(.+)$/i) || R(/^did\s+(.+?)\s+(?:upload|post) (?:anything|something|a video)(?: new| today)?$/i)) return { i: 'yt.news', ch: chan(m[1]) };
  if (/^skip\b.*\bintro\b/.test(l)) return { i: 'yt.intro' }; if (/^(?:skip|jump|go|seek|rewind|fast ?forward)\b/.test(l) && /(?:second|minute|\bsec|\bmin)/.test(l)) return { i: 'yt.seek', sec: (h.dur(t) || 10) * (/back|rewind/.test(l) ? -1 : 1) }; if (/^(?:rewind|fast ?forward)$/.test(l)) return { i: 'yt.seek', sec: l === 'rewind' ? -10 : 10 };
  if (/\bspeed\b/.test(l) && !/^(?:search|play|open)/.test(l)) { const n = l.match(/(\d(?:\.\d+)?)/), v = /double/.test(l) ? 2 : /normal/.test(l) ? 1 : /half/.test(l) ? 0.5 : n ? +n[1] : 0; if (v) return { i: 'yt.speed', v }; } if (/(?:subtitles|captions)/.test(l) && /\b(?:on|off)\b/.test(l)) return { i: 'yt.cc' };
  if (R(/(?:quality|resolution)\D*(\d{3,4}|source|auto|highest|best|lowest)/i) || R(/(highest|best|lowest)\s+(?:video )?(?:quality|resolution)/i)) return { i: 'vid.quality', q: m[1].toLowerCase() }; if (/^(?:make |put )?(?:the |this )?(?:video|stream) (?:in |to |on )?full ?screen$/.test(l)) return { i: 'vid.full' };
  return null;
}

// Zusammengehörige Teilbefehle verbinden: „geh auf Twitch, X“ + „schreib in den Chat …“
function merge(list) {
  const out = []; for (const a of list) {
    const p = out[out.length - 1];
    if (p && a.i === 'chat' && p.i === 'tw.open') { out[out.length - 1] = { i: 'chat', ch: a.ch || p.ch, text: a.text, open: true }; continue; }
    if (p && a.i === 'chat' && p.i === 'open' && /twitch/i.test(p.q)) { out[out.length - 1] = { ...a, open: true }; continue; }
    if (p && p.i === 'open' && /you ?tube/i.test(p.q) && /^yt\.(?:latest|news)$/.test(a.i)) { out[out.length - 1] = a; continue; }
    if (p && p.i === 'open' && /twitch/i.test(p.q) && a.i === 'open' && a.q && !a.app) { out[out.length - 1] = { i: 'tw.open', ch: chan(a.q) }; continue; }
    if (p && p.i === 'party.invite' && !p.who && a.i === 'party.invite') { out[out.length - 1] = a; continue; }
    out.push(a);
  } return out;
}
module.exports = { de, en, merge, chan, norm };
