'use strict';
// Understands English commands and returns the same intents as the German parser in nlu.js.
module.exports = ({ SITES, SEARCH, cap }) => {
  const { best, sim, norm } = require('./fuzzy'), plus = require('./nlu-plus');
  const W = { zero: 0, a: 1, an: 1, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, eleven: 11, twelve: 12, fifteen: 15, twenty: 20, 'twenty-five': 25, thirty: 30, forty: 40, 'forty-five': 45, fifty: 50, sixty: 60, seventy: 70, eighty: 80, ninety: 90, hundred: 100 };
  const NR = '\\d+(?:\\.\\d+)?|' + Object.keys(W).sort((a, b) => b.length - a.length).join('|'), num = (s) => (s == null ? null : /^\d/.test(s) ? parseFloat(s) : W[s.toLowerCase()] ?? null);
  const FOLD = { downloads: 'downloads', download: 'downloads', documents: 'documents', pictures: 'pictures', videos: 'videos', desktop: 'desktop', 'recycle bin': 'trash', trash: 'trash' };
  const EN_SEARCH = { ...SEARCH, wikipedia: 'https://en.wikipedia.org/w/index.php?search=', images: SEARCH.bilder }; const EN_SITES = { ...SITES, wikipedia: 'https://en.wikipedia.org', translator: 'https://translate.google.com' }; delete EN_SITES['übersetzer'];
  const START = /^(?:open|start|launch|run|play|close|quit|search|google|look|call|ring|write|text|message|send|tell|click|press|type|scroll|remind|set|make|turn|show|pause|stop|go|give|read|note|minimi[sz]e|maximi[sz]e|put|dance|become|jump|reload|say|switch|come|add|queue|skip|enable|disable|shuffle|repeat|loop|hide|mute|unmute|take|find|hang|lock|shut|restart|resume|watch|invite|visit|leave|join|post|gift|throw|let|cheer)\b/i;
  function clean(text) {
    let t = String(text).trim().replace(/[„“”"»«]/g, '').replace(/’/g, "'").replace(/\s+/g, ' ').replace(/[.!?…\s]+$/g, '').replace(/^[,.\-–:;!?\s]+/, ''), p;
    do { p = t; t = t.replace(/^(?:hey|hello|hi|okay|ok|so|well|um+|uh+|and|then|now|yes|yeah|alright)[,\s]+(?=\S+\s)/i, '').replace(/^(?:can|could|would|will) you (?:please |just |maybe |quickly )*/i, '').replace(/^(?:i(?:'d| would) like (?:you )?to|i want (?:you )?to|i need you to|please|just|go ahead and|let's)[,\s]+/i, ''); } while (p !== t);
    return t.replace(/[,\s]+(?:please|thanks|thank you|for me|right now|now)$/i, '');
  }
  function dur(s) { let sec = 0, hit = false; s = s.replace(/half an hour|half hour/gi, '30 minutes').replace(/quarter of an hour|quarter hour/gi, '15 minutes').replace(/an hour and a half|one and a half hours/gi, '90 minutes').replace(/(\d+) and a half (hours|minutes)/gi, '$1.5 $2'); for (const m of s.matchAll(new RegExp(`\\b(${NR})[\\s-]*(seconds?|secs?|minutes?|mins?|hours?|hrs?)\\b`, 'gi'))) { hit = true; sec += num(m[1]) * ({ s: 1, m: 60, h: 3600 }[m[2][0].toLowerCase()]); } return hit ? Math.round(sec) : null; }
  function clock(s, now = new Date()) {
    let m = s.match(new RegExp(`\\b(?:at|for)\\s+(half past |quarter past |quarter to )?(${NR})(?:[:.](\\d\\d))?\\s*(o'?clock)?\\s*(a\\.?m\\.?|p\\.?m\\.?)?(?![\\w%])`, 'i')); if (!m) return null; let h = num(m[2]), mi = m[3] ? +m[3] : 0; const q = (m[1] || '').trim().toLowerCase(); if (q === 'half past') mi = 30; else if (q === 'quarter past') mi = 15; else if (q === 'quarter to') { h -= 1; mi = 45; }
    const ap = (m[5] || '').replace(/\./g, '').toLowerCase(); if (ap === 'pm' && h < 12) h += 12; if (ap === 'am' && h === 12) h = 0; if (h > 24 || mi > 59) return null; const d = new Date(now); d.setHours(h, mi, 0, 0);
    if (/\btomorrow\b/i.test(s)) d.setDate(d.getDate() + 1); else if (d <= now) { if (!ap && h < 12) { d.setHours(h + 12); if (d <= now) { d.setHours(h); d.setDate(d.getDate() + 1); } } else d.setDate(d.getDate() + 1); } return d.getTime();
  }
  function one(raw, ctx) {
    const t = clean(raw), l = t.toLowerCase(); let m; if (!t) return null; const R = (re) => (m = t.match(re));
    if (ctx.custom?.length) { const b = best(t, ctx.custom, (c) => c.phrase.split('|')); if (b && b.score >= 0.84) return { i: 'custom', cmd: b.item }; }
    { const p = plus.en(t, ctx, { dur }); if (p) return p; }
    const S = (a, o) => ({ i: 'slime', a, ...o });
    // ---- Slime ----
    if (/^(?:stop|cancel|never ?mind|forget it|abort|nothing|leave it)$/.test(l)) return { i: 'cancel' };
    if (/^(?:hello|hi|hey|good (?:morning|afternoon|evening)|what's up|yo)$/.test(l)) return { i: 'hello' };
    if (/^(?:thanks|thank you|thx|cheers)\b/.test(l)) return { i: 'thanks' };
    if (/what can you do|which commands|^help$|show me (?:the|your) commands/.test(l)) return { i: 'help' };
    if (/who are you|what(?:'s| is) your name/.test(l)) return { i: 'who' };
    if (/^how are you|how(?:'s| is) it going|how do you feel/.test(l)) return { i: 'howare' };
    if (/i love you|^(?:you are|you're) (?:so |very |really )?(?:cute|sweet|great|cool|awesome|adorable|the best)|good (?:boy|slime|job)|cuddle/.test(l)) return { i: 'love' };
    if (/(?:check|look|search|any|is there|are there|install|download|get).*\bupdates?\b|^update(?: yourself)?$/.test(l)) return { i: 'update' };
    if (/(?:speak|talk|switch to|change (?:the |your )?language to|in)\s+(?:in )?german$/.test(l)) return { i: 'lang', l: 'de' }; if (/(?:speak|talk|switch to)\s+(?:in )?english$/.test(l)) return { i: 'lang', l: 'en' };
    if (/^(?:good ?night|go to (?:sleep|bed)|sleep|take a nap)$/.test(l)) return S('sleep'); if (/^wake up/.test(l)) return S('wake');
    if (/^dance\b/.test(l)) return S('dance'); if (/(?:do a |make a )?(?:back ?flip|flip|somersault)$|^roll over|^spin/.test(l)) return S('flip'); if (/^(?:jump|hop)$/.test(l)) return S('hop');
    if (/^(?:go )?(?:hide|hide yourself|go hide|disappear|make yourself invisible|get lost)$|^hide (?:from|some)/.test(l)) return S('hide');
    if (/^come (?:back )?out|^(?:show yourself|reappear|where are you|come back|you can come out)|out of (?:your|the) hiding/.test(l)) return S('show');
    if (/^wave/.test(l)) return S('wave'); if (/(?:split|divide) (?:yourself|up)/.test(l)) return S('mitosis'); if (/^juggle/.test(l)) return S('juggle'); if (/bubbles/.test(l) && !/play|search/.test(l)) return S('soap');
    if (/^(?:show|do) (?:me )?(?:a |some |your )?(?:trick|something (?:cool|funny))/.test(l)) return S('random');
    if (/^come (?:here|to me|over)/.test(l)) return S('come'); if (/^follow (?:me|the mouse|my mouse)/.test(l)) return S('follow'); if (/^(?:stay|sit|wait)(?: here| there)?$|stop following/.test(l)) return S('stay'); if (/^(?:walk|run|move) around|you(?:'re| are) free|^go play$/.test(l)) return S('free');
    if (/(?:go|jump|hop|switch|move|walk|come).*(?:screen|monitor|display)/.test(l)) return S('display', { dir: /left/.test(l) ? -1 : /right/.test(l) ? 1 : 0 }); if (/(?:jump|hop|climb|sit|go) (?:up )?(?:on|onto|to) (?:a |the |that )?window/.test(l)) return S('window');
    if (/^(?:eat|feed|are you hungry|here(?:'s| is) (?:a|some)|have a)|give (?:him|yourself) .*(?:food|cookie|cake|candy)/.test(l) && !/look|link/.test(l)) return S('eat', { food: /cookie/.test(l) ? 'cookie' : /cake/.test(l) ? 'cake' : /candy|sweet/.test(l) ? 'candy' : null });
    if (/^(?:become|get|grow|make yourself|be) (?:a (?:bit|little) )?(?:bigger|larger)|^grow$/.test(l)) return { i: 'look', size: 1.2 }; if (/^(?:become|get|make yourself|be) (?:a (?:bit|little) )?smaller|^shrink/.test(l)) return { i: 'look', size: 1 / 1.2 };
    { const COL = { 'green|apple': 'green', 'blue|blueberry': 'blue', 'pink|red|strawberry': 'pink', 'purple|violet|grape': 'purple', 'yellow|lemon': 'lemon', 'orange|peach': 'orange', 'white|milk': 'milk', 'black|shadow|dark': 'shadow', galaxy: 'galaxy', 'gold|golden': 'gold', 'rainbow|colou?rful': 'rainbow', 'mint|turquoise|teal': 'mint' };
      if (/^(?:become|turn|be|change|make yourself|go|colou?r)\b/.test(l)) for (const k in COL) if (new RegExp(`\\b(?:${k})$`).test(l)) return { i: 'look', skin: COL[k] };
      const HAT = { crown: 'crown', 'top ?hat': 'tophat', 'party ?hat': 'party', 'santa|christmas': 'santa', 'cat ears': 'cat', 'bunny ears|rabbit ears': 'bunny', 'bow\\b|ribbon': 'bow', 'wizard|witch': 'wizard', halo: 'halo', headphones: 'phones', flower: 'flower', '\\bcap\\b': 'cap', 'sprout|leaf': 'sprout' };
      if (/^(?:put on|wear|put|take off|take|remove)\b/.test(l) && !/queue|playlist/.test(l)) { const off = /take off|off$|remove/.test(l); for (const k in HAT) if (new RegExp(k).test(l)) return { i: 'look', hat: off ? 'none' : HAT[k] }; if (/\bhat\b/.test(l)) return { i: 'look', hat: off ? 'none' : 'random' }; } }
    if (/^(?:be quiet|shut up|silence|hush|shh+|stop talking)/.test(l)) return { i: 'voice', on: false }; if (/^you (?:can|may) (?:talk|speak) again|^(?:talk|speak) again/.test(l)) return { i: 'voice', on: true };
    if (/(?:open|show).*(?:your |the )?settings$/.test(l) && !/windows|system|discord|spotify/.test(l)) return { i: 'settings' }; if (/stop listening|(?:turn off|disable) (?:the |your )?mic(?:rophone)?$/.test(l)) return { i: 'mic', on: false };

    // ---- Music on Spotify ----
    if (/^(?:show|open|what(?:'s| is) (?:in|on)).*\bqueue\b/.test(l)) return { i: 'media', a: 'showqueue' };
    { const Q = '(?:queue|cue|q)'; let x; if ((x = t.match(new RegExp(`^(?:add|put|throw|place|stick|get)\\s+(.+?)\\s+(?:to|in|into|on|onto)\\s+(?:the |my |your )?(?:spotify )?(?:${Q}|waiting list)(?:\\s+(?:on|in) spotify)?$`, 'i'))) || (x = t.match(new RegExp(`^${Q}(?:\\s+up)?\\s+(.+)$`, 'i'))) || (x = t.match(/^play\s+(.+?)\s+(?:next|after this|afterwards)$/i)) || (x = t.match(/^(?:next|after this)[,\s]+play\s+(.+)$/i))) { const q = x[1].replace(/^(?:the )?(?:song|track)\s+/i, ''), a = q.match(/^(.+)\s+(?:by|from)\s+(.+)$/i); return a ? { i: 'queue', title: a[1].trim(), artist: a[2].trim() } : { i: 'queue', title: q }; } }
    { const off = /\b(?:off|disable|stop|don't|no|deactivate|without)\b/.test(l); if (/\bshuffle\b/.test(l) && !/playlist|^play |^shuffle (?!on|off|mode|play)\S/.test(l)) return { i: 'media', a: 'shuffle', on: off ? false : /toggle/.test(l) ? null : true };
      if (/^(?:shuffle)\s+(?:my |the )?(?:playlist )?(.+?)(?: playlist)?$/i.test(t) && !/^shuffle (?:on|off|mode|play)/i.test(t)) { R(/^shuffle\s+(?:my |the )?(?:playlist )?(.+?)(?: playlist)?$/i); return { i: 'play', kind: 'playlist', title: m[1], app: 'spotify', shuffle: true }; }
      if (/\b(?:repeat|loop|looping|repeating)\b/.test(l) && !/^(?:search|google|write|play|open)/.test(l)) return { i: 'media', a: 'repeat', mode: off ? 'off' : /\b(?:song|track|this|it|one)\b/.test(l) && !/playlist|album|all/.test(l) ? 'one' : 'all' }; }
    if (/(?:which|what|show|list|name|read).*playlists\b/.test(l)) return { i: 'media', a: 'playlists' };

    // ---- Discord ----
    const DC = '(?:\\s+(?:on|via|over|in|through)\\s+discord)', known = (w) => { const b = ctx.contacts?.length ? best(w, ctx.contacts) : null; return b && b.score > 0.74 ? b : null; };
    if (/^(?:hang up|end (?:the )?call|leave (?:the )?(?:call|voice(?: channel| chat)?|channel)|disconnect)/.test(l)) return { i: 'dc.hangup' };
    if (/^(?:un)?mute (?:me|my mic(?:rophone)?|myself)|^turn (?:my mic(?:rophone)? (?:on|off)|(?:on|off) my mic(?:rophone)?)/.test(l)) return { i: 'dc.mute', deaf: false }; if (/deafen/.test(l)) return { i: 'dc.mute', deaf: true };
    if (R(new RegExp(`^(?:start|make|begin)\\s+(?:a\\s+)?(video\\s+)?(?:voice\\s+)?call\\s+(?:with|to)\\s+(.+?)${DC}?$`, 'i')) || R(new RegExp(`^(video[- ]?)?(?:call|ring|phone)(?:\\s+up)?\\s+(.+?)${DC}?(?:\\s+(?:with|on) video)?${DC}?$`, 'i'))) return { i: 'dc.call', who: m[2].replace(/^my (?:friend )?/i, ''), video: /video/i.test(l) };
    { const fix = (who, x) => ({ i: 'dc.msg', who: who.replace(/^my (?:friend )?/i, '').replace(/,$/, ''), text: cap((x || '').trim().replace(/^(?:that|saying(?: that)?)[,\s]+/i, '').replace(/^[,:]\s*/, '')) });
      if (R(new RegExp(`^(?:send|write|shoot)\\s+(?:a\\s+)?(?:message|dm|text)\\s+to\\s+(.+?)${DC}?\\s*(?:[:,]|\\s(?=saying|that))\\s*(.+)$`, 'i'))) return fix(m[1], m[2]);
      if (R(new RegExp(`^(?:send|write)\\s+(.+?)\\s+(?:a|the)\\s+(?:message|dm|text)${DC}?\\s*[:,]?\\s*(.*)$`, 'i'))) return fix(m[1], m[2]);
      if (R(new RegExp(`^(?:message|text|dm|tell|write(?: to)?|send(?: a message)?(?: to)?|reply(?: to)?)\\s+(.+)$`, 'i')) && !/^(?:me|here|down)\b/i.test(m[1])) { const w = m[1].replace(new RegExp(DC, 'i'), '').split(/\s+/); let b = null; for (const n of [1, 2, 3]) { if (w.length < n) break; const k = known(w.slice(0, n).join(' ')); if (k && (!b || k.score > b.score + 0.03)) b = { n, score: k.score }; } const n = b ? b.n : 1; return fix(w.slice(0, n).join(' '), w.slice(n).join(' ')); } }
    if (R(/^(?:open|show|go to)\s+(?:the |my )?(?:chat|dms?|conversation)\s+(?:with|from|of)\s+(.+)$/i)) return { i: 'dc.open', who: m[1] };

    // ---- Time ----
    if (/(?:stop|delete|cancel|clear|remove).*(?:timers?|alarms?|reminders?)/.test(l)) return { i: 'timer.clear' }; if (/(?:how long|which|what|show|list).*(?:timers?|alarms?|reminders?)/.test(l)) return { i: 'timer.list' };
    if (/^remind/.test(l)) { const d = dur(t), at = d ? null : clock(t, ctx.now); const x = t.replace(/^remind\s+me\s*/i, '').replace(new RegExp(`\\b(?:in|after)\\s+(?:(?:half an hour|an hour and a half|(?:${NR})(?: and a half)?[\\s-]*(?:seconds?|secs?|minutes?|mins?|hours?|hrs?))(?:\\s+and\\s+)?)+\\s*`, 'i'), '').replace(new RegExp(`\\b(?:tomorrow\\s+)?at\\s+(?:half past |quarter past |quarter to )?(?:${NR})(?:[:.]\\d\\d)?\\s*(?:o'?clock)?\\s*(?:a\\.?m\\.?|p\\.?m\\.?)?(?!\\w)\\s*`, 'i'), '').replace(/\b(?:tomorrow|today)\b\s*/i, '').replace(/^(?:to|about|of|that)\s+/i, '').trim(); return d || at ? { i: 'timer.set', sec: d, at, text: cap(x) || 'Erinnerung' } : { i: 'ask', q: 'Wann soll ich dich erinnern?', then: raw }; }
    if (/timer|countdown|alarm|wake me/.test(l)) { const d = dur(t), at = d ? null : clock(t, ctx.now); if (d || at) return { i: 'timer.set', sec: d, at, text: /alarm|wake/.test(l) ? 'Aufwachen!' : 'Timer' }; }
    if (/what(?:'s| is)? (?:the )?time|what time/.test(l)) return { i: 'time' }; if (/what(?:'s| is)? (?:the |today's )?(?:date|day)|what day/.test(l)) return { i: 'date' };
    if (/weather|rain(?:ing)?\b|how (?:warm|cold|hot)|temperature|umbrella/.test(l) && !/^(?:play|search|google)/.test(l)) { const c = t.match(/\b(?:in|for)\s+(?!the\b)([\p{Lu}][\p{L}-]+(?:\s[\p{Lu}][\p{L}-]+)*)/u); return { i: 'weather', city: c ? c[1] : null, day: /day after tomorrow/.test(l) ? 2 : /tomorrow/.test(l) ? 1 : 0 }; }
    if (R(/^(?:note(?: down)?|take a note|make a note|remember|write down)[:,\s]+(?:that\s+)?(.+)$/i)) return { i: 'note.add', text: cap(m[1]) }; if (/(?:my|the|show|read).*notes$/.test(l)) return { i: 'note.list' };
    // ---- Fun ----
    if (/\bjoke\b/.test(l)) return { i: 'joke' }; if (/(?:flip|toss) a coin|heads or tails/.test(l)) return { i: 'coin' }; if (/roll (?:a|the) dic?e|^roll (?:a )?d\d+/.test(l)) { const n = l.match(/(\d+)/); return { i: 'dice', n: n ? +n[1] : 6 }; }
    if (R(/^(?:decide|choose|pick)(?: between)?[:,\s]+(.+?)\s+(?:or|and)\s+(.+)$/i)) return { i: 'choose', a: m[1], b: m[2] };
    { const c = l.replace(/^(?:what(?:'s| is| are)|how much is|calculate|compute)\s+/, ''); let e = c.replace(/(\d+(?:\.\d+)?)\s*(?:percent|%) of\s*(\d+(?:\.\d+)?)/, '($1/100*$2)').replace(/(?:the )?square root of (\d+(?:\.\d+)?)/, '($1**0.5)').replace(/\bplus\b/g, '+').replace(/\bminus\b/g, '-').replace(/\b(?:times|x|multiplied by)\b|×/g, '*').replace(/divided by|over|÷/g, '/').replace(/to the power of/g, '**').replace(/[a-z-]+/g, (w) => (W[w] !== undefined && w.length > 2 ? W[w] : w)); if (/^[\d\s.+\-*/()]+$/.test(e) && /\d\s*[-+*/]+\s*\(?\d/.test(e)) return { i: 'calc', e }; }
    // ---- Media and volume ----
    if (/what(?:'s| is) (?:playing|this song|this track)|what song is|which song/.test(l)) return { i: 'media', a: 'now' };
    if (/\b(?:volume|sound|louder|quieter)\b\D*(\d+|hundred|fifty)\s*(?:%|percent)?$/.test(l) && !/\bby \S+/.test(l)) return { i: 'vol', set: num(l.match(/(\d+|hundred|fifty)\s*(?:%|percent)?$/)[1]) };
    { const n = l.match(/\bby (\d+|[a-z]+)/), k = (n && num(n[1])) || (/\b(?:a lot|much)\b/.test(l) ? 25 : 10); if (/\blouder\b|(?:turn (?:it |the (?:volume|sound|music) )?up|volume up|(?:raise|increase) the (?:volume|sound))/.test(l)) return { i: 'vol', add: k }; if (/\bquieter\b|(?:turn (?:it |the (?:volume|sound|music) )?down|volume down|(?:lower|decrease) the (?:volume|sound))/.test(l)) return { i: 'vol', add: -k }; }
    if (/^mute(?: (?:the )?(?:sound|pc|computer|everything|audio))?$|(?:turn|switch) (?:off the sound|the sound off)/.test(l)) return { i: 'vol', mute: true }; if (/^unmute|(?:turn|switch) (?:on the sound|the sound (?:back )?on)/.test(l)) return { i: 'vol', mute: false };
    if (/^(?:next|skip|play the next)(?: (?:this|the|a))?(?: (?:song|track|one|it))?$/.test(l)) return { i: 'media', a: 'next' }; if (/(?:previous|last) (?:song|track)|^go back a (?:song|track)/.test(l)) return { i: 'media', a: 'prev' };
    if (/^(?:pause|stop|turn off|close)(?: (?:the|this))?(?: (?:music|song|track|spotify|playback|video|it))?$/.test(l) && /pause|music|song|track|playback|video/.test(l)) return { i: 'media', a: 'pause' }; if (/^(?:resume|continue|unpause|keep playing|play)(?: (?:the |some )?(?:music|song|playback|playing))?$/.test(l)) return { i: 'media', a: 'play' };
    if (R(/^(?:play|put on|listen to|start playing)\s+(.+)$/i)) {
      let q = m[1], app = null, x, shuffle; if ((x = q.match(/\s+(?:on|in|with|from)\s+(spotify|youtube|you tube)$/i))) { app = /spot/i.test(x[1]) ? 'spotify' : 'youtube'; q = q.slice(0, x.index); } if ((x = q.match(/\s+(?:on|in|with)?\s*(?:shuffle(?: mode)?|shuffled|random order)$/i))) { shuffle = true; q = q.slice(0, x.index); }
      if (/^(?:a|any|one of my|some|a random|my) (?:random )?(?:of my )?playlists?(?: of mine)?$/i.test(q)) return { i: 'play', kind: 'playlist', title: '', app: 'spotify', shuffle }; if (/^(?:my )?(?:liked|favou?rite) songs$/i.test(q)) return { i: 'play', kind: 'playlist', title: 'Liked Songs', app: 'spotify', shuffle };
      if ((x = q.match(/^(?:my |the )?playlist (?:called |named )?(.+)$/i)) || (x = q.match(/^(?:my |the )?(.+?) playlist$/i))) return { i: 'play', kind: 'playlist', title: x[1], app: 'spotify', shuffle };
      if ((x = q.match(/^(?:some )?(?:music|songs?|something|anything|stuff) (?:by|from)\s+(.+)$/i))) return { i: 'play', kind: 'artist', artist: x[1], app };
      const kind = q.match(/^(?:the |a |an )?(song|track|album|video|game)\s+/i), k = kind?.[1].toLowerCase(); if (kind) q = q.slice(kind[0].length); if (k === 'video') app = app || 'youtube';
      if ((!k || k === 'game') && !app && ctx.apps?.length) { const g = best(q.replace(/^a round of\s+/i, ''), ctx.apps, (a) => a.names); if (g && (g.score > 0.9 || (g.item.game && g.score > 0.78))) return { i: 'open', q, app: g.item, score: g.score }; }
      if (!k && app !== 'youtube' && ctx.playlists?.length && !/\sby\s/i.test(q)) { const p = best(q.replace(/^my\s+/i, ''), ctx.playlists); if (p && p.score > 0.93) return { i: 'play', kind: 'playlist', title: p.item, app: 'spotify', shuffle }; }
      const a = q.match(/^(.+)\s+by\s+(.+)$/i), K = k === 'album' ? 'album' : 'song'; return a ? { i: 'play', kind: K, title: a[1].trim(), artist: a[2].trim(), app } : { i: 'play', kind: K, title: q.trim(), app };
    }
    // ---- Browser ----
    const B = (a, o) => ({ i: 'web', a, ...o });
    if (R(/^(?:open |make )?(?:a )?new tab(?: with (.+))?$/i)) return m[1] ? { i: 'open', q: m[1] } : B('newtab'); if (/^close (?:the |this )?tab$/.test(l)) return B('closetab'); if (/(?:reopen|restore|bring back).*tab/.test(l)) return B('reopentab'); if (/next tab|switch (?:the )?tabs?/.test(l)) return B('nexttab'); if (/previous tab/.test(l)) return B('prevtab');
    if (/^(?:go )?back$|previous page/.test(l)) return B('back'); if (/^(?:go )?forwards?$/.test(l)) return B('forward'); if (/^(?:reload|refresh)/.test(l)) return B('reload'); if (/(?:to the )?(?:very )?bottom|all the way down/.test(l)) return B('bottom'); if (/to the (?:very )?top|all the way up/.test(l)) return B('top');
    if (/^scroll(?: \S+){0,4}$|^(?:go )?(?:up|down)$/.test(l)) return B(/\bup\b/.test(l) ? 'up' : 'down', { n: /a lot|far/.test(l) ? 3 : /bit|little/.test(l) ? 0.4 : 1 }); if (/full ?screen/.test(l)) return B('full'); if (/zoom in/.test(l)) return B('zoomin'); if (/zoom out/.test(l)) return B('zoomout');
    const K = (vks, label) => ({ i: 'keys', vks, label }); if (/^(?:press )?(?:enter|return)$/.test(l)) return K([13], 'Enter'); if (/^(?:press )?(?:escape|esc)$/.test(l)) return K([27], 'Escape'); if (/^undo/.test(l)) return K([17, 90], 'Undo'); if (/^copy(?: that| this| it)?$/.test(l)) return K([17, 67], 'Copy'); if (/^paste(?: that| this| it)?$/.test(l)) return K([17, 86], 'Paste'); if (/^select all$/.test(l)) return K([17, 65], 'All'); if (/^save(?: that| this| it)?$/.test(l)) return K([17, 83], 'Save');
    if (R(/^(?:type|enter|write|put)\s+(.+?)\s+(?:in|into)\s+(?:the )?(.+?)(?: (?:field|box|bar))?$/i) && /field|box|bar|search|input|chat/i.test(l)) return B('fill', { text: m[1], q: m[2] });
    if (R(/^(?:click|press|tap|select|hit)\s+(?:on\s+)?(?:the )?(?:button |link )?(.+?)(?:\s+(?:button|link))?$/i)) { const n = m[1].match(/^(first|second|third|fourth|fifth)\s*(?:video|result|link|one|image)?$/i); return n ? B('nth', { n: ['first', 'second', 'third', 'fourth', 'fifth'].indexOf(n[1].toLowerCase()) }) : B('click', { q: m[1] }); }
    if (R(/^(?:type|write (?:here|down)|dictate)[:,]?\s+(?:the following[:,]?\s+)?(.+)$/i)) return { i: 'type', text: m[1] }; if (/^read(?: \S+){0,3} (?:page|text|aloud|out)|summari[sz]e/.test(l)) return B('read');
    // ---- Search ----
    if (R(/^(?:search(?: for)?|google|look up|look for|find|look)\s+(.+)$/i)) {
      let q = m[1], e = /^google/i.test(l) ? 'google' : null, x; const eng = Object.keys(EN_SEARCH).sort((a, b) => b.length - a.length).join('|'); q = q.replace(/^(?:in|on) (?:the )?(?:internet|browser|web)\s+/i, '');
      if ((x = q.match(new RegExp(`^(?:(?:on|in)\\s+)?(${eng})\\s+for\\s+`, 'i')))) { e = x[1].toLowerCase(); q = q.slice(x[0].length); } if ((x = q.match(new RegExp(`\\s+(?:on|in)\\s+(${eng})$`, 'i')))) { e = x[1].toLowerCase(); q = q.slice(0, x.index); } if (/^(?:images|pictures) of\s+/i.test(q)) { e = 'images'; q = q.replace(/^\S+ of\s+/i, ''); }
      q = q.replace(/^for\s+/i, '').replace(/\s+(?:on|in) (?:the )?(?:internet|browser|web)$/i, ''); return { i: 'search', q, e };
    }
    // ---- Windows ----
    if (/minimi[sz]e (?:all|everything)|show (?:me )?(?:the |my )?desktop/.test(l)) return { i: 'win', a: 'desktop' }; if (R(/^minimi[sz]e\s*(?:the |this )?(?:window)?\s*(.*)$/i)) return { i: 'win', a: 'min', q: m[1] }; if (R(/^maximi[sz]e\s*(?:the |this )?(?:window)?\s*(.*)$/i)) return { i: 'win', a: 'max', q: m[1] };
    if (/screenshot|screen ?shot/.test(l)) return { i: 'shot' }; if (/^lock(?: (?:the |my )?(?:pc|computer|screen))?$/.test(l)) return { i: 'power', a: 'lock' };
    if (/(?:cancel|stop|abort).*(?:shut ?down|restart|reboot)/.test(l)) return { i: 'power', a: 'abort' }; if (/(?:restart|reboot).*(?:pc|computer|windows)|^reboot$/.test(l)) return { i: 'power', a: 'restart' }; if (/shut ?down|(?:turn|switch) off (?:the |my )?(?:pc|computer)|turn (?:the |my )?(?:pc|computer) off/.test(l)) return { i: 'power', a: 'shutdown' }; if (/(?:pc|computer).*(?:sleep|standby)/.test(l)) return { i: 'power', a: 'sleep' };
    if (/\b(?:cpu|ram|memory|disk space|storage)\b/.test(l) && !/^open/.test(l)) return { i: 'sys' };
    if (R(/^(?:close|quit|exit|kill|end)\s+(?:the )?(?:program |app |game |window )?(.+)$/i)) return { i: 'close', q: m[1] };
    if (R(/^(?:open|start|launch|run|show(?: me)?|go to|load|visit)(?: up)?\s+(.+)$/i)) {
      const q = m[1].replace(/^(?:the |my |a )?(?:game |program |app |folder |website |site |page )?(?=\S)/i, ''), f = q.toLowerCase().replace(/ folder$/, ''); if (FOLD[f]) return { i: 'folder', f: FOLD[f] }; const w = q.toLowerCase().replace(/\s+dot\s+|\s*\.\s*/g, '.').replace(/\s+/g, ''); if (/^(?:https?:\/\/)?(?:[a-z0-9-]+\.)+(?:de|com|net|org|tv|io|gg|at|ch|eu|dev|app|info|me|co|ai|xyz|fm|to|uk|us)(?:\/\S*)?$/.test(w)) return { i: 'url', url: w.startsWith('http') ? w : 'https://' + w };
      return { i: 'open', q, web: /^(?:go to|visit)|website|\bpage\b/i.test(t) };
    }
    return null;
  }
  const VERBS = ['open', 'start', 'launch', 'play', 'close', 'search', 'google', 'call', 'message', 'text', 'send', 'click', 'type', 'scroll', 'remind', 'pause', 'show', 'queue'];
  function fallback(t, ctx) {
    const w = t.split(/\s+/); if (w.length > 1) { const b = best(w[0], VERBS); if (b && b.score > 0.68 && norm(w[0]) !== norm(b.item)) { const r = one([b.item, ...w.slice(1)].join(' '), ctx); if (r) return [{ ...r, guess: b.score }]; } }
    if (ctx.apps?.length && w.length < 5) { const a = best(t, ctx.apps, (x) => x.names); if (a && a.score > 0.76) return [{ i: 'open', q: t, app: a.item, score: a.score, guess: a.score }]; } if (w.length < 4) { const s = best(t, Object.keys(EN_SITES)); if (s && s.score > 0.82) return [{ i: 'url', url: EN_SITES[s.item], guess: s.score }]; }
    return [{ i: /^(?:who|what|how|where|when|why|which|whose|is|are|can|does|do|did|has|was|were)\b/i.test(t) ? 'question' : 'unknown', q: t }];
  }
  return { one, clean, START, fallback, SITES: EN_SITES, SEARCH: EN_SEARCH, SPLIT: /(?:,\s*|\s+)(?:and then|after that|then|and)\s+/gi, sim };
};
