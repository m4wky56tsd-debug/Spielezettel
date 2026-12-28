// Oberfläche: Zustand -> HTML. Jede Aktion ändert den Zustand und ruft render() auf.
// Knöpfe tragen data-a="aktion" data-v="wert", Eingabefelder data-i="aktion".

// ---------- Zustand und Speicher ----------
const DEFAULT_SETTINGS = { language: 'system', entryMode: 'throws', sound: 'tone', tone: 'fanfare', fileName: '', chefDepp: false, matGlass: 'mug', matPrint: 'red', matPaper: 'cream', appColor: 'green', halfIcon: 'flagFill' };
const read = (key, fallback, area = 'localStorage') => {
  try { return JSON.parse(window[area].getItem('notizblock.' + key)) ?? fallback; } catch { return fallback; }
};
const write = (key, value, area = 'localStorage') => {
  try { window[area].setItem('notizblock.' + key, JSON.stringify(value)); } catch { /* privater Modus: läuft ohne Speichern */ }
};
const DATA_KEYS = ['settings', 'names', 'flip', 'quando', 'jule', 'highest', 'lowest'];
let db;
function loadData() {
  db = {
    settings: { ...DEFAULT_SETTINGS, ...read('settings', {}) },
    names: read('names', []),
    flip: read('flip', null),
    quando: read('quando', null),
    jule: read('jule', null),
    highest: read('highest', { game: null, evening: null, archive: [] }),
    lowest: read('lowest', { game: null, evening: null, archive: [] }),
  };
}
const save = (...keys) => keys.forEach(k => write(k, db[k]));

const emptyDraft = () => [{ id: uid(), name: '' }, { id: uid(), name: '' }];
// ui: alles Flüchtige. Bleibt in sessionStorage, damit ein Neuladen keine Eingaben verwirft.
let ui = {
  tab: 'home', game: null, nav: {}, sheet: null, edition: 'original', target: 200, quandoTarget: 50, quandoManual: false, variant: 'jule', mats: 15,
  draft: { flip: emptyDraft(), quando: emptyDraft(), jule: emptyDraft(), highest: emptyDraft(), lowest: emptyDraft() },
  ...read('ui', {}, 'sessionStorage'),
};
ui.draft.quando ??= emptyDraft();
const saveUI = () => write('ui', ui, 'sessionStorage');

// ---------- Bausteine ----------
const esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const T = (key, ...args) => esc(t(key, ...args));
const $ = sel => document.querySelector(sel);

const ICONS = {
  cards: '<rect x="9" y="4" width="11" height="15" rx="2" transform="rotate(8 14 11)"/><path d="M7 7 4.500 8a2 2 0 0 0-1.200 2.500l3 8.500"/>',
  dice: '<rect x="4" y="4" width="16" height="16" rx="4"/><path d="M8.500 8.500h0M15.500 15.500h0M12 12h0" stroke-width="3"/>',
  up: '<circle cx="12" cy="12" r="9"/><path d="M12 16V8m-3.500 3.500L12 8l3.500 3.500"/>',
  down: '<circle cx="12" cy="12" r="9"/><path d="M12 8v8m-3.500-3.500L12 16l3.500-3.500"/>',
  gear: '<circle cx="12" cy="12" r="3"/><circle cx="12" cy="12" r="6.500"/><path d="M12 2.500v3M12 18.500v3M2.500 12h3M18.500 12h3M5.300 5.300l2.100 2.100M16.600 16.600l2.100 2.100M5.300 18.700l2.100-2.100M16.600 7.400l2.100-2.100"/>',
  more: '<path d="M6 12h0M12 12h0M18 12h0" stroke-width="3.500"/>',
  plus: '<circle cx="12" cy="12" r="9"/><path d="M12 8v8M8 12h8"/>',
  x: '<path d="M7 7l10 10M17 7 7 17"/>',
  check: '<path d="M5 13l4.500 4.500L19 7"/>',
  left: '<path d="M15 5l-7 7 7 7"/>', right: '<path d="M9 5l7 7-7 7"/>',
  arrowUp: '<path d="M12 19V5m-6 6 6-6 6 6"/>', arrowDown: '<path d="M12 5v14m-6-6 6 6 6-6"/>',
  undo: '<path d="M8 5 4 9l4 4M4 9h10a5.500 5.500 0 0 1 0 11h-3"/>',
  redo: '<path d="M4.500 12a7.500 7.500 0 1 0 2.500-5.600L4.500 9M4.500 4.500V9H9"/>',
  chart: '<path d="M5 20v-7M12 20V5M19 20V9" stroke-width="4"/>',
  flag: '<path d="M6 21V4h12l-2.500 4L18 12H6"/>',
  book: '<path d="M12 6.500C10 5 7 4.500 3.500 5v13c3.500-.500 6.500 0 8.500 1.500 2-1.500 5-2 8.500-1.500V5C17 4.500 14 5 12 6.500zM12 6.500v13"/>',
  moon: '<path d="M20 14.500A8.500 8.500 0 0 1 9.500 4a8.500 8.500 0 1 0 10.500 10.500z"/>',
  trash: '<path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 11v5M14 11v5"/>',
  person: '<circle cx="12" cy="8" r="4"/><path d="M4 20c.800-4 4-6 8-6s7.200 2 8 6"/>',
  personPlus: '<circle cx="10" cy="8" r="4"/><path d="M3 20c.800-4 3.500-6 7-6s6.200 2 7 6M19 5v6M16 8h6"/>',
  chevron: '<circle cx="12" cy="12" r="9"/><path d="M8.500 10.500 12 14l3.500-3.500"/>',
  globe: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c5 5 5 13 0 18-5-5-5-13 0-18z"/>',
  speaker: '<path d="M4 9.500v5h3.500L12 18.500v-13L7.500 9.500zM15.500 9a4 4 0 0 1 0 6M18 6.500a8 8 0 0 1 0 11"/>',
  pencil: '<path d="M4 20l1-4L16 5l3 3L8 19z"/>',
  tap: '<path d="M9 12V5.500a1.500 1.500 0 0 1 3 0V11l5 1a2 2 0 0 1 1.500 2.200L18 18a4 4 0 0 1-4 3h-1.500a4 4 0 0 1-3-1.500L5.500 15A1.500 1.500 0 0 1 8 13.300L9 14"/>',
  bell: '<path d="M6 17V11a6 6 0 0 1 12 0v6l1.500 1.500h-15zM10.500 21h3M2.500 8c.300-2 1.200-3.500 2.500-4.500M21.500 8c-.300-2-1.200-3.500-2.500-4.500"/>',
  gift: '<path d="M4 11h16v9H4zM3 7h18v4H3zM12 7v13M12 7C8 7 7 3 9.500 3S12 7 12 7s0-4 2.500-4S16 7 12 7z"/>',
  note: '<path d="M9 18V5l10-2v13"/><circle cx="6.500" cy="18" r="2.500"/><circle cx="16.500" cy="16" r="2.500"/>',
  mug: '<path d="M5 6h11v14H5zM16 9h2.500a1.500 1.500 0 0 1 1.500 1.500v4a1.500 1.500 0 0 1-1.500 1.500H16"/>',
  chat: '<path d="M4 20l1.300-4A8 8 0 1 1 8.300 18.800zM9 9c0 3.500 2.500 6 6 6"/>',
  grid: '<rect x="4" y="4" width="6.500" height="6.500" rx="1.500"/><rect x="13.500" y="4" width="6.500" height="6.500" rx="1.500"/><rect x="4" y="13.500" width="6.500" height="6.500" rx="1.500"/><rect x="13.500" y="13.500" width="6.500" height="6.500" rx="1.500"/>',
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3.500 2"/>',
  bolt: '<path d="M13 2.5 5 13.500h6l-1 8 8-11.500h-6z"/>',
  heartBroken: '<path d="M12 20.500C5 16 3 12.500 3 9a4.500 4.500 0 0 1 8-2.800L9.500 10l4 2.500-1.500 8zM12 20.500c7-4.500 9-8 9-11.500a4.500 4.500 0 0 0-7.500-3.300"/>',
  skull: '<path d="M8 17.500C5.500 16 4 13.500 4 11a8 8 0 0 1 16 0c0 2.500-1.500 5-4 6.500V21H8zM12 14.500v1.500M10.500 18.500V21M13.500 18.500V21"/><path d="M9 11h0M15 11h0" stroke-width="4"/>',
  star: '<path d="M12 3l2.700 5.800 6.300.8-4.600 4.300 1.200 6.200L12 17l-5.600 3.100 1.200-6.200L3 9.600l6.300-.8z"/>',
  drop: '<path d="M12 3c4 5 6 8 6 11a6 6 0 0 1-12 0c0-3 2-6 6-11z"/>',
  crownLine: '<path d="M4 18 3 7l5 4 4-6 4 6 5-4-1 11z"/>',
  thumbLine: '<path d="M7 4v10H4V4zM7 14l4 7c1.500 0 2.500-1 2.500-2.500V15H19a1.500 1.500 0 0 0 1.500-1.800l-1.500-7.500A2 2 0 0 0 17 4H7"/>',
};
const FILLED = {
  crown: ICONS.crownLine, thumb: ICONS.thumbLine, flagFill: ICONS.flag,
  play: '<path d="M7 4l13 8-13 8z"/>',
  trophy: '<path d="M7 3h10v7a5 5 0 0 1-10 0zM11 15h2v4h-2zM8 19h8v2H8z"/><path fill="none" d="M7 5H3.500c0 4 1.500 6 4 6M17 5h3.500c0 4-1.500 6-4 6"/>',
};
const icon = (name, cls = '') =>
  `<svg class="i ${FILLED[name] ? 'f' : ''} ${cls}" viewBox="0 0 24 24" aria-hidden="true">${FILLED[name] ?? ICONS[name]}</svg>`;

const button = (action, value, cls, html, attrs = '') =>
  `<button type="button" class="${cls}" data-a="${action}" data-v="${esc(value ?? '')}" ${attrs}>${html}</button>`;
const roundBtn = (action, iconName, label, attrs = '', extra = '') =>
  button(action, '', 'round-btn', icon(iconName) + extra, `aria-label="${label}" title="${label}" ${attrs}`);
const pressed = on => `aria-pressed="${!!on}"`;
const group = (title, rows, foot) => `<section class="group">${title ? `<h2>${title}</h2>` : ''}
  <div class="box">${rows}</div>${foot ? `<p class="foot">${foot}</p>` : ''}</section>`;
const seg = (action, options, current) => `<div class="seg">${options.map(([v, label]) =>
  button(action, v, '', label, pressed(v === current))).join('')}</div>`;
const toggle = (action, value, on, label, color) =>
  `<label><span class="grow">${label}</span><input type="checkbox" role="switch" class="sw" ${color ? `style="--c:${color}"` : ''} data-i="${action}" data-v="${value}" ${on ? 'checked' : ''}></label>`;
const stepper = (action, label, value, min, max) => `<div><span class="grow num">${label}</span><span class="stepper">
  ${button(action, -1, '', '−', `aria-label="${T('Less')}" ${value <= min ? 'disabled' : ''}`)}
  ${button(action, 1, '', '+', `aria-label="${T('More')}" ${value >= max ? 'disabled' : ''}`)}</span></div>`;
const choice = (action, options, current) => options.map(o => button(action, o.id, '',
  `<span class="grow">${T(o.title)}<span class="sub">${T(o.subtitle)}</span></span>${o.id === current ? icon('check', 'c-accent') : ''}`, pressed(o.id === current))).join('');
const nameList = players => esc(list(players.map(p => p.name)));
const badge = title => `<span class="badge ${title}">${icon(TITLES[title].icon)}${T(TITLES[title].label)}</span>`;
const place = (n, small) => `<span class="place num p${n} ${small ? 's' : ''}" aria-label="${T('Place %lld', n)}">${n}</span>`;
const fab = (action, iconName, label) => button(action, '', 'main-btn fab', icon(iconName) + label);
/** Leiste unten: zwei Drittel für den nächsten Schritt, daneben unauffällig „Spiel beenden“ */
const duo = (main, side, cls = '') => {
  const [action, iconName, label] = main;
  return `<div class="fab duo ${cls}">${button(action, '', 'main-btn', `${icon(iconName)}<span class="name">${label}</span>`)}${button(side[0], '', 'main-btn quiet', side[1])}</div>`;
};
const footBar = (main, canEnd) => canEnd ? duo(main, ['endGame', T('Finish Game')]) : fab(...main);
const noRounds = () => `<div class="wide-only">${group(T('Rounds'), `<div class="muted">${T('Finished rounds appear here.')}</div>`)}</div>`;
const date = (value, options) => esc(new Date(value).toLocaleString(lang, options));

// aside: zweite Spalte auf iPad und Mac, auf dem Handy steht sie darunter
const page = ({ title, left = '', right = '', body, aside = '', foot = '', cls = '' }) => ({
  html: `<header class="top"><div class="bar">${left || (GAMES[ui.tab] ? roundBtn('home', 'left', T('Games')) : '')}<h1>${title}</h1>${right}</div></header><div class="content ${cls}"><div class="col">${body}</div>${aside ? `<div class="col">${aside}</div>` : ""}</div>${foot}`,
  wide: !!aside || cls === 'home',
  fab: !!foot,
});
const backBtn = () => roundBtn('back', 'left', T('Back'));
const sheetPage = ({ title, left = '<span></span>', right = '', body, foot = '', half }) => ({
  html: `<div class="sheet-bar">${left}<h1>${title}</h1>${right}</div><div class="sheet-body ${foot ? "fit" : ""}">${body}</div>${foot ? `<div class="sheet-foot">${foot}</div>` : ""}`, half,
});
const cancelBtn = () => button('closeSheet', '', '', T('Cancel'));
const doneBtn = () => button('closeSheet', '', 'save', T('Done'));
const saveBtn = (action, ok = true) => button(action, '', 'save', T('Save'), `id="save" ${ok ? '' : 'disabled'}`);

// ---------- Spielernamen ----------
const sameName = (a, b) => a.toLowerCase() === b.toLowerCase();
const validNames = tab => ui.draft[tab].map(e => e.name.trim()).filter(Boolean);
function rememberNames(names) {
  const fresh = names.filter((n, i) => names.findIndex(m => sameName(m, n)) === i);
  db.names = [...fresh, ...db.names.filter(k => !fresh.some(n => sameName(n, k)))].slice(0, 50);
  save('names');
}
// Gespeichert wird nach letzter Verwendung, angezeigt alphabetisch.
const sortedNames = () => [...db.names].sort((a, b) => a.localeCompare(b, lang));
const suggestionsFor = id => sortedNames().filter(n =>
  !ui.draft[ui.tab].some(e => e.id !== id && sameName(e.name.trim(), n)));

function playersSection() {
  const draft = ui.draft[ui.tab];
  return group(T('Players'), draft.map((e, i) => `<div>
      <input class="grow" id="n-${e.id}" data-i="name" data-v="${e.id}" value="${esc(e.name)}" maxlength="40"
        placeholder="${T('Player %lld', i + 1)}" aria-label="${T('Player %lld', i + 1)}" autocapitalize="words" autocomplete="off" autocorrect="off" spellcheck="false" enterkeyhint="${i + 1 < draft.length ? 'next' : 'done'}">
      ${suggestionsFor(e.id).length ? button('pickName', e.id, 'x c-accent', icon('chevron'), `aria-label="${T('Saved players')}"`) : ''}
      ${draft.length > 2 ? button('removePlayer', e.id, 'x', icon('x'), `aria-label="${T('Remove player')}"`) : ''}
    </div>`).join('') + button('addPlayer', '', 'link', icon('personPlus') + T('Add Player')),
    T('At least 2 players. Swipe to remove a player.'));
}
const startBtn = action => button(action, '', 'main-btn', T('Start Game'), `id="start" ${validNames(ui.tab).length < 2 ? 'disabled' : ''}`);

// ---------- Offene Runde (Werten per Tipp auf den Namen) ----------
// game.draft sammelt die Runde, bis alle gewertet sind; dann wandert sie nach game.rounds.
const draftValues = g => g.draft?.entries ?? g.draft?.points ?? {};
const missingPlayers = g => g.players.filter(p => !(p.id in draftValues(g)));
/** Nächster Spieler ohne Wertung, reihum nach dem angegebenen. */
function nextPlayer(g, id) {
  const i = g.players.findIndex(p => p.id === id), rest = [...g.players.slice(i + 1), ...g.players.slice(0, i)];
  return rest.find(p => !(p.id in draftValues(g)));
}
function commitDraft(g) {
  if (!g.draft || missingPlayers(g).length) return;
  g.rounds.push(g.draft);
  g.draft = null;
}
const openChip = (value, isPlace) => value == null
  ? `<span class="chip">${icon('pencil')}</span>`
  : `<span class="chip on num">${icon('check')}${isPlace ? T('Place %lld', value) : (value > 0 ? '+' : '') + value}</span>`;
const tapHint = (round, g) => {
  const done = g.players.length - missingPlayers(g).length;
  return `<p class="hint">${done ? T('Round %lld: %lld of %lld scored', round, done, g.players.length) : T('Tap a name to score round %lld.', round)}</p>`;
};
function roundFoot(g) {
  const n = g.rounds.length;
  return footBar(!g.draft ? ['nextRound', n ? 'right' : 'pencil', n ? T('Next round') : T('Score Round %lld', n + 1)]
    : g.chefDepp ? ['nextRound', 'right', T('Next: %@', missingPlayers(g)[0].name)]
    : ['closeRound', 'check', T('Finish round %lld', n + 1)], n);
}

// ---------- Endstand ----------
/** ranks: [{ player, place, cells, extra }] in Reihenfolge der Plätze; lines: [{ label, values }]; sums: letzte Zeile */
const placed = (players, value, highest) => {
  const all = players.map(p => ({ player: p, total: value(p) }));
  return all.map(x => ({ ...x, cells: [x.total], place: 1 + all.filter(y => highest ? y.total > x.total : y.total < x.total).length }))
    .sort((a, b) => a.place - b.place);
};
function finalTable(ranks, heads, sub) {
  const winners = ranks.filter(r => r.place === 1).map(r => r.player);
  return `<section class="card winner group">${icon('trophy', 'c-yellow')}<p class="big name">${nameList(winners)}</p>
      <p class="muted">${T(winners.length > 1 ? 'share the win!' : 'wins the game!')}</p><p class="small muted">${sub}</p></section>
    <section class="group"><h2>${T('Final table')}</h2><div class="card table"><table class="final"><thead><tr><th></th><th></th>${heads.map(h => `<th>${h}</th>`).join('')}</tr></thead><tbody>
      ${ranks.map(r => `<tr class="${r.place === 1 ? 'first' : ''}"><td>${place(r.place, true)}</td><th scope="row"><span class="name">${esc(r.player.name)}</span>${r.extra ?? ''}</th>${r.cells.map(c => `<td class="num">${c}</td>`).join('')}</tr>`).join('')}
    </tbody></table></div></section>`;
}
const roundsTable = (title, ranks, lines, sumLabel) => `<section class="group"><h2>${title}</h2><div class="card table"><table class="sheet-table">
    <thead><tr><th></th>${ranks.map(r => `<th scope="col"><span class="name">${esc(r.player.name)}</span></th>`).join('')}</tr></thead>
    <tbody>${lines.map(l => `<tr><th scope="row">${l.label}</th>${ranks.map(r => `<td class="num">${l.values[r.player.id] ?? 0}</td>`).join('')}</tr>`).join('')}</tbody>
    <tfoot><tr><th scope="row">${sumLabel}</th>${ranks.map(r => `<td class="num">${r.total}</td>`).join('')}</tr></tfoot></table></div></section>`;
const editLabel = (action, r, i) => button(action, r.id, 'edit-round', `${T('Round %lld', i + 1)}${icon('pencil', 'muted')}`);
const resumeBtn = () => roundBtn('resume', 'undo', T('Continue playing'));
const finalFoot = () => duo(['finalRematch', 'redo', T('Rematch')], ['finalNew', T('New Game')], 'even');
const nextBtn = (action, g, id) => {
  const next = nextPlayer(g, id);
  return button(action, '', 'main-btn', next ? `<span class="name">${T('Next: %@', next.name)}</span>${icon('right')}` : icon('check') + T('Finish round %lld', g.rounds.length + 1), 'id="next"');
};

// ---------- WhatsApp ----------
// Kleines Symbol oben neben der Runde
const shareBtn = text => `<a class="round-btn wa-btn" target="_blank" rel="noopener" href="https://wa.me/?text=${encodeURIComponent(text)}" aria-label="${T('Send via WhatsApp')}" title="${T('Send via WhatsApp')}">${icon('chat')}</a>`;
const day = value => new Date(value).toLocaleDateString(lang, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
const names = players => list(players.map(p => p.name));

function flipShareText(g) {
  const rows = g.players.map(p => ({ p, total: flipTotal(g, p.id) })).sort((a, b) => b.total - a.total);
  return [`🃏 *${t(editionOf(g.edition).title)}* – ${day(Date.now())}`,
    flipFinished(g) ? `🏆 ${names(flipLeaders(g))}` : t('Score after %lld rounds', g.rounds.length), '',
    ...rows.map(x => `${1 + rows.filter(y => y.total > x.total).length}. ${x.p.name}: ${x.total}`)].join('\n');
}
function quandoShareText(g) {
  const rows = g.players.map(p => ({ p, total: quandoTotal(g, p.id) })).sort((a, b) => a.total - b.total);
  return [`🎴 *Quando* – ${day(Date.now())}`,
    quandoFinished(g) ? `🏆 ${names(quandoLeaders(g))}` : t('Score after %lld rounds', g.rounds.length), '',
    ...rows.map(x => `${1 + rows.filter(y => y.total < x.total).length}. ${x.p.name}: ${x.total}`)].join('\n');
}
function scoreShareText(g) {
  return [`🎯 *${t(MODES[g.mode].title)}* – ${day(Date.now())}`, t('Score after %lld rounds', g.rounds.length), '',
    ...standings(g).map(s => `${s.place}. ${s.player.name}: ${s.total}`)].join('\n');
}
function eveningShareText(e) {
  const mode = e.games[0].game.mode, leaders = eveningLeaders(e), wins = p => winsOf(e, p.id);
  return [`🎯 *${t(MODES[mode].title)}* – ${day(e.startedAt)}`,
    `🏆 ${t(leaders.length > 1 ? 'Overall winners of the evening' : 'Overall winner of the evening')}: *${names(leaders)}*`, '',
    `*${t('Games won')}*`, ...eveningPlayers(e).sort((a, b) => wins(b) - wins(a)).map(p => `${p.name}: ${wins(p)}`),
    ...e.games.flatMap((f, i) => ['', `*${t('Game %lld', i + 1)}* (${t('%lld rounds', f.game.rounds.length)})`,
      ...standings(f.game).map(s => `${s.place}. ${s.player.name}: ${s.total}`)])].join('\n');
}
function juleShareText(s) {
  const played = Jule.played(s), lost = p => Jule.lost(s, p.id);
  return [`🎲 *${t(VARIANTS.find(v => v.id === s.variant).title)}* – ${day(s.startedAt ?? Date.now())}`,
    ...(s.ended ? [`🏆 ${names(Jule.leaders(s))}`] : []), `${t('Games played')}: ${played}`, '',
    ...[...s.players].sort((a, b) => lost(a) - lost(b)).map(p => {
      const open = s.beers.filter(b => b.loser === p.id && !b.given).length;
      return `${p.name}: ${t('Won: %lld', played - lost(p))}, ${t('Lost: %lld', lost(p))}${open ? ` ${'🍺'.repeat(Math.min(open, 10))}` : ''}`;
    }), '', `🍺 ${t('Rounds still open')}: ${Jule.openBeers(s)}`].join('\n');
}

// ---------- Flip 7 ----------
// Eigene Karten in den Farben des Originals: jede Zahl hat ihre Farbe.
const CARD_COLORS = ['#D6187F', '#9A8F86', '#CFCB1E', '#D01F4B', '#3BA9CF', '#3E9B4A', '#A02A9C', '#D9706B', '#7DBF6A', '#EE8A22', '#D3202B', '#7286CF', '#8C7F78', '#1F86C8'];
const CARD_WORDS = {
  de: ['Null', 'Eins', 'Zwei', 'Drei', 'Vier', 'Fünf', 'Sechs', 'Sieben', 'Acht', 'Neun', 'Zehn', 'Elf', 'Zwölf', 'Dreizehn'],
  en: ['Zero', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten', 'Eleven', 'Twelve', 'Thirteen'],
};
function flipPage() {
  const g = db.flip;
  if (!g) return page({
    title: T('New Flip 7 Game'), right: rulesBtn(),
    body: group(T('Edition'), choice('edition', EDITIONS, ui.edition))
      + group(T('Winning score'), stepper('target', T('%lld points', ui.target), ui.target, 50, 1000)),
    aside: playersSection() + startBtn('startFlip'),
  });

  const totals = Object.fromEntries(g.players.map(p => [p.id, flipTotal(g, p.id)]));
  const leaders = flipLeaders(g), done = flipFinished(g), n = g.rounds.length;
  const open = g.draft ? flipRoundScores(g, g.draft) : {};
  if (done) {
    const ranks = placed(g.players, p => totals[p.id], true);
    return page({
      title: T('Final score'), right: (g.ended ? resumeBtn() : '') + shareBtn(flipShareText(g)),
      body: finalTable(ranks, [T('Total')], `${T(editionOf(g.edition).title)} · ${T('%lld rounds', n)}`),
      aside: roundsTable(T('All rounds'), ranks, g.rounds.map((r, i) => ({ label: editLabel('editFlip', r, i), values: flipRoundScores(g, r) })), T('Total')),
      foot: finalFoot(),
    });
  }
  const scores = [...g.players].sort((a, b) => totals[b.id] - totals[a.id]).map(p => {
    const total = totals[p.id], width = Math.min(100, Math.max(0, total / g.target * 100));
    const html = `<span class="row">${n && leaders.includes(p) ? icon('crown', 'c-yellow') : ''}<span class="grow b name">${esc(p.name)}</span>
        ${openChip(g.draft?.entries[p.id] ? open[p.id] : null)}<span class="big num">${total}</span></span>
      <span class="progress"><i style="width:${width}%;${total >= g.target ? 'background:var(--green)' : ''}"></i></span>`;
    return button('scoreHand', p.id, 'pad', html, `data-flip="${p.id}"`);
  }).join('');
  const rounds = g.rounds.map((r, i) => {
    const points = flipRoundScores(g, r);
    return button('editFlip', r.id, 'pad', `<span class="row"><span class="grow b">${T('Round %lld', i + 1)}</span>${icon('pencil', 'muted')}</span>` + g.players.map(p => {
      const e = r.entries[p.id], s = points[p.id];
      const label = !e || e.manual !== null ? s : e.hand.busted ? T('Bust · %lld', s) : isFlip7(e.hand) ? T('Flip 7! · %lld', s) : s;
      return `<span class="row small muted"><span class="grow name">${esc(p.name)}</span><span class="num">${label}</span></span>`;
    }).join(''));
  }).join('');
  return page({
    title: T('Round %lld', n + 1),
    left: roundBtn('flipMenu', 'more', T('Game')), right: n ? shareBtn(flipShareText(g)) : '',
    body: tapHint(n + 1, g) + group(T('Scores'), scores, `${T(editionOf(g.edition).title)}<br>${T('First to %lld – the round is always finished.', g.target)}`),
    aside: n ? group(T('Rounds'), rounds) : noRounds(),
    foot: roundFoot(g),
  });
}

function flipSheet(s) {
  const g = db.flip, entryOf = id => s.round.entries[id] ?? newEntry();
  if (s.sub) return handEditor(s, g, g.players.find(p => p.id === s.sub), entryOf(s.sub));
  const points = flipRoundScores(g, s.round), exists = g.rounds.some(r => r.id === s.round.id);
  const summary = e => {
    if (e.manual !== null) return T('Typed score');
    if (e.hand.busted) return T('Busted');
    if (isFlip7(e.hand)) return T('Flip 7!');
    if (!e.hand.numbers.length) return T('No cards entered');
    return [...e.hand.numbers, ...wrappedOf(e.hand)].sort((a, b) => a - b).join(' · ');
  };
  return sheetPage({
    title: T(exists ? 'Edit Round' : 'New Round'), left: cancelBtn(), right: saveBtn('saveFlip'),
    body: group('', g.players.map(p => button('hand', p.id, '',
      `<span class="grow"><span class="b name">${esc(p.name)}</span><span class="sub">${summary(entryOf(p.id))}</span></span><span class="big num" style="font-size:22px">${points[p.id]}</span>${icon('right', 'muted')}`)).join(''),
      T('Tap a player to enter the cards in front of them, or type the score directly.'))
      + (exists ? group('', button('deleteFlip', '', 'del', T('Delete Round'))) : ''),
  });
}

function handEditor(s, g, p, entry) {
  const ed = editionOf(g.edition), h = entry.hand, manual = entry.manual !== null;
  const tile = (set, value, label, on, kind, attrs = '') => button('card', `${set}:${value}`, 'pcard num ' + kind,
    `<span class="fig l${String(label).length}">${label}</span><span class="word">${typeof label === 'number' ? CARD_WORDS[lang][label] : 'Flip 7'}</span>`,
    `${typeof label === 'number' ? `style="--n:${CARD_COLORS[label]}"` : ''} aria-label="${T('Card %@', label)}" ${pressed(on)} ${attrs}`);
  const tiles = (html, cls = '') => `<div class="pad"><div class="cards tight ${cls}">${html}</div></div>`;
  const status = manual ? '' : h.busted ? `<p class="b c-red">${T('BUST')}</p>`
    : isFlip7(h) ? `<p class="b c-green">${T('FLIP 7! +15')}</p>`
    : `<p class="muted">${T('%lld of 7', flip7Count(h))}</p>`;
  let body = group('', `<div class="hand-head"><span class="huge num" id="score">${manual ? entry.manual : handScore(h, ed)}</span><span class="grow small">${status}</span>
    ${seg('manual', [['0', T('Cards')], ['1', T('Points')]], manual ? '1' : '0')}</div>` + (manual ? '' : toggle('busted', '', h.busted, T('Busted'), '#C92A2A')),
    ed.brutal && !manual ? T('Brutal mode: minus cards given to a busted player still count.') : '');
  if (manual) {
    const text = ui.sheet.text ?? String(entry.manual);
    body += group(T('Score'), `<div><input class="points wide num ${parsePoints(text) === null ? 'bad' : ''}" id="manual" data-i="manualText" value="${esc(text)}" inputmode="numeric" autocomplete="off" enterkeyhint="done" aria-label="${T('Points')}">
      ${button('sign', 'manual', 'sign', '±', `aria-label="${T('Change sign')}"`)}</div>`);
  } else {
    const wrapped = wrappedOf(h);
    body += group(T('Number Cards'), tiles(ed.numbers.map(n => tile('numbers', n, n, h.numbers.includes(n), '')).join(''), ed.gifts || ed.vengeance ? '' : 'numbers')
      + (ed.vengeance && h.numbers.includes(13) ? toggle('second13', '', h.secondThirteen, T('Second 13 (with Lucky 13)')) : ''),
      ed.vengeance ? T('The 0 makes the round worth 0 – only a Flip 7 still scores 15.') : '');
    body += group(T('Modifiers'), tiles([2, 4, 6, 8, 10].map(n => ed.vengeance
      ? tile('minus', n, '−' + n, h.minus.includes(n), 'minus') : tile('plus', n, '+' + n, h.plus.includes(n), 'plus')).join('')
      + (ed.vengeance ? tile('divideByTwo', '', '÷2', h.divideByTwo, 'minus') : tile('timesTwo', '', '×2', h.timesTwo, 'plus'))
      // Die Geschenkkarte liegt mit in der Reihe, damit alles auf eine Handyseite passt.
      + (ed.gifts ? button('card', 'giftCard:', 'pcard num plus giftcard', `<span class="fig">${icon('gift')}</span><span class="word">+10</span>`, `aria-label="${T('Gift Card (+10)')}" title="${T('Gift Card (+10)')}" ${pressed(h.giftCard)}`) : ''), 'mods'));
    if (ed.gifts) body += group(T('Gifts'), (h.numbers.length
      ? tiles([...h.numbers].sort((a, b) => a - b).map(n => tile('wrapped', n, n, wrapped.includes(n), 'gift',
        !wrapped.includes(n) && wrapped.length >= MAX_GIFT_WRAPS ? 'disabled' : '')).join(''), 'gifts')
      : `<div class="muted">${T('Choose number cards first.')}</div>`),
      T('Gift Wrap: tap a number you hold a second time under a Gift Wrap – both cards score and count toward Flip 7.'));
    if (ed.brutal && isFlip7(h)) body += group(T('Flip 7 bonus'), `<div><select class="full" data-i="penalty" aria-label="${T('Flip 7 bonus')}">
      <option value="">${T('+15 for %@', p.name)}</option>${g.players.filter(o => o.id !== p.id).map(o =>
        `<option value="${o.id}" ${o.id === h.penaltyTarget ? 'selected' : ''}>${T('−15 for %@', o.name)}</option>`).join('')}</select></div>`,
      T('Brutal mode: keep the 15 points or take them from another player.'));
  }
  return s.quick
    ? sheetPage({ title: esc(p.name), left: cancelBtn(), right: saveBtn('saveHand'), body, foot: nextBtn('nextHand', { ...g, draft: s.round }, p.id) })
    : sheetPage({ title: esc(p.name), left: button('sheetBack', '', 'back', icon('left') + T('Back')), body });
}

// ---------- Höchste / niedrigste Punktzahl ----------
// ---------- Startseite ----------
const leads = players => t(players.length > 1 ? '%@ lead' : '%@ leads', names(players));
const running = (n, leaders) => t('Round %lld', n + 1) + (n ? ' · ' + leads(leaders) : '');
const scoreStatus = s => s.game ? running(s.game.rounds.length, standings(s.game).filter(x => x.place === 1).map(x => x.player))
  : s.evening?.games.length ? t('%lld games this evening', s.evening.games.length) : '';
const flipStatus = (g, finished, leaders) => !g ? '' : finished(g) ? t('Finished: %@ won', names(leaders(g))) : running(g.rounds.length, leaders(g));
/** status: Text zum laufenden Spiel, leer ohne Spiel */
const GAMES = {
  flip: { icon: 'cards', title: 'Flip 7', color: '#0F7788', sub: 'Collect number cards without a duplicate', status: () => flipStatus(db.flip, flipFinished, flipLeaders) },
  quando: { icon: 'clock', title: 'Quando', color: '#DB4A0C', sub: 'Few cards, low numbers – and knock in time', status: () => flipStatus(db.quando, quandoFinished, quandoLeaders) },
  jule: { icon: 'dice', title: 'Jule / Schocken', short: 'Jule', color: '#8A5A2B', sub: 'Dice game with beer mats and rounds of beer', status: () => {
    const s = db.jule;
    return s?.ended ? t('Finished: %@ won', names(Jule.leaders(s))) : s ? t({ firstHalf: 'First Half', secondHalf: 'Second Half', finale: 'Finale', finished: 'Game finished' }[s.game.phase]) + ' · ' + t('%lld games played', Jule.played(s)) : '';
  } },
  highest: { icon: 'up', title: 'Highest Score', short: 'Highest', color: '#23803A', sub: 'The player with the most points is in first place.', status: () => scoreStatus(db.highest) },
  lowest: { icon: 'down', title: 'Lowest Score', short: 'Lowest', color: '#2263BD', sub: 'The player with the fewest points is in first place.', status: () => scoreStatus(db.lowest) },
};
function homePage() {
  return page({
    title: T('What shall we play?'), cls: 'home',
    body: `<div class="games">${Object.entries(GAMES).map(([id, g]) => {
      const status = g.status();
      return button('tab', id, 'card row game', `<span class="game-icon" style="background:${g.color}">${icon(g.icon)}</span>
        <span class="grow"><span class="b game-title">${T(g.title)}</span><span class="sub name">${status ? '' : T(g.sub)}${status ? `<span class="b c-accent">${esc(status)}</span>` : ''}</span></span>${icon('right', 'muted')}`);
    }).join('')}</div>`,
  });
}

// ---------- Quando ----------
// Eigene Zeichnung in den Farbpaaren des Originals: [Zahl, Klecks, Grund]
const QUANDO_COLORS = [['#D8121A', '#8A9FB0', '#C3CCDC'], ['#1590D4', '#F08A1C', '#F9CB7E'], ['#4FA822', '#7355AC', '#AD9AD6'], ['#D8186B', '#12AEC4', '#86DEE6'], ['#F7BC22', '#3F6FC0', '#8FB2E4'],
  ['#6B1E86', '#98C91C', '#CBE892'], ['#1463B8', '#E3B71A', '#F3DF80'], ['#15953F', '#7B35A3', '#BE97D2'], ['#0E8A94', '#DE4C45', '#F29C93'], ['#7A2A9A', '#2A9D9A', '#8BD0CB'], ['#DD3A14', '#1B62C8', '#4BA9E8']];
/** Farbklecks mit unregelmäßigem Rand, als weich verbundener Linienzug */
const SPLAT = (() => {
  const r = [1, .84, 1.08, .88, 1.02, .8, 1.1, .9, 1.04, .82, 1, .87, 1.12, .84, 1.03, .9, 1.08, .81, 1.02, .88, 1.1, .85, 1, .9, 1.06, .83];
  const at = i => { const a = i / r.length * 2 * Math.PI, k = r[i % r.length]; return [50 + 33 * k * Math.cos(a), 70 + 48 * k * Math.sin(a)]; };
  const mid = i => { const [a, b] = [at(i), at(i + 1)]; return [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]; };
  const f = p => p.map(v => v.toFixed(1)).join(' ');
  return 'M' + f(mid(0)) + r.map((_, i) => `Q${f(at(i + 1))} ${f(mid(i + 1))}`).join('') + 'Z';
})();
const CONFETTI = 'M30 14l4 2-2 4-4-2zM52 11l3 3-3 3-3-3zM70 17l4-1 1 4-4 1zM12 38l4 1-1 4-4-1zM87 42l3 3-3 3-3-3zM11 98l4-1 1 4-4 1zM86 95l4 2-2 4-4-2zM30 122l3 3-3 3-3-3zM50 126l4-1 1 4-4 1zM71 121l4 2-2 4-4-2z';
function quandoCardSVG(n) {
  const [ink, splat, field] = QUANDO_COLORS[n], label = n === 6 || n === 9 ? n + '.' : n;
  const corner = (x, y) => `<rect x="${x}" y="${y}" width="25" height="27" rx="7" fill="#fff"/>`;
  const small = `<g fill="${ink}" font-size="19" text-anchor="middle"><text x="15" y="22">${label}</text><text x="85" y="22">${label}</text></g>`;
  return `<svg viewBox="0 0 100 140" aria-hidden="true"><rect width="100" height="140" rx="10" fill="#fff"/><rect x="6" y="6" width="88" height="128" fill="${field}"/>
    <path d="${CONFETTI}${SPLAT}" fill="${splat}"/>${corner(2, 2)}${corner(73, 2)}${corner(2, 111)}${corner(73, 111)}${small}<g transform="rotate(180 50 70)">${small}</g>
    <text x="50" y="98" font-size="80" text-anchor="middle" fill="${ink}" stroke="#FBE9BC" stroke-width="8" stroke-linejoin="round" paint-order="stroke" ${n === 10 ? 'textLength="68" lengthAdjust="spacingAndGlyphs"' : ''}>${n}</text></svg>`;
}
const newQuandoEntry = () => ({ cards: [], manual: ui.quandoManual ? 0 : null });
const parseHand = text => { const n = parsePoints(text); return n === null || n < 0 ? null : n; };
function quandoPage() {
  const g = db.quando;
  if (!g) return page({
    title: T('New Quando Game'), right: rulesBtn(),
    body: group(T('End of game'), stepper('quandoTarget', T('%lld points', ui.quandoTarget), ui.quandoTarget, 20, 200),
      T('The game ends as soon as someone reaches this score. The fewest points win. Tip for two players: 40.'))
      + group(T('Scoring'), `<div class="pad small">${T('Everyone enters the sum of their hand. The lowest sum scores 0. Whoever knocked without having the lowest sum alone gets 5 penalty points on top.')}</div>`),
    aside: playersSection() + startBtn('startQuando'),
  });
  const totals = Object.fromEntries(g.players.map(p => [p.id, quandoTotal(g, p.id)]));
  const leaders = quandoLeaders(g), done = quandoFinished(g), n = g.rounds.length;
  if (done) {
    const ranks = placed(g.players, p => totals[p.id], false);
    return page({
      title: T('Final score'), right: (g.ended ? resumeBtn() : '') + shareBtn(quandoShareText(g)),
      body: finalTable(ranks, [T('Total')], `Quando · ${T('%lld rounds', n)}`),
      aside: roundsTable(T('All rounds'), ranks, g.rounds.map((r, i) => ({ label: editLabel('editQuando', r, i), values: quandoRoundScores(g, r) })), T('Total')),
      foot: finalFoot(),
    });
  }
  const scores = [...g.players].sort((a, b) => totals[a.id] - totals[b.id]).map(p => {
    const total = totals[p.id], e = g.draft?.entries[p.id];
    const html = `<span class="row">${n && leaders.includes(p) ? icon('crown', 'c-yellow') : ''}<span class="grow b name">${esc(p.name)}</span>
        ${e ? `<span class="chip on num">${icon('check')}${T('Hand %lld', quandoHand(e))}</span>` : openChip(null)}<span class="big num">${total}</span></span>
      <span class="progress"><i style="width:${Math.min(100, total / g.target * 100)}%;${total >= g.target ? 'background:var(--red)' : ''}"></i></span>`;
    return button('quandoHand', p.id, 'pad', html, `data-flip="${p.id}"`);
  }).join('');
  const rounds = g.rounds.map((r, i) => {
    const points = quandoRoundScores(g, r);
    return button('editQuando', r.id, 'pad', `<span class="row"><span class="grow b">${T('Round %lld', i + 1)}</span>${icon('pencil', 'muted')}</span>` + g.players.map(p =>
      `<span class="row small muted"><span class="grow name">${esc(p.name)}${p.id === r.knocker ? ` · ${T('knocked')}` : ''}</span><span class="num">${points[p.id]}</span></span>`).join(''));
  }).reverse().join('');
  return page({
    title: 'Quando',
    left: roundBtn('quandoMenu', 'more', T('Game')), right: n ? shareBtn(quandoShareText(g)) : '',
    body: tapHint(n + 1, g) + group(T('Scores'), scores, T('Ends at %lld points – the fewest points win.', g.target)),
    aside: n ? group(T('Rounds'), rounds) : noRounds(),
    foot: footBar(!g.draft ? ['nextRound', n ? 'right' : 'pencil', n ? T('Next round') : T('Score Round %lld', n + 1)]
      : missingPlayers(g).length ? ['nextRound', 'right', T('Next: %@', missingPlayers(g)[0].name)]
      : ['askKnocker', 'check', T('Finish round %lld', n + 1)], n),
  });
}
function quandoSheet(s) {
  const g = db.quando;
  if (s.sub) return quandoEditor(s, g, g.players.find(p => p.id === s.sub));
  const points = quandoRoundScores(g, s.round);
  return sheetPage({
    title: T('Edit Round'), left: cancelBtn(), right: saveBtn('saveQuando'),
    body: group(T('Players'), g.players.map(p => button('hand', p.id, '',
      `<span class="grow"><span class="b name">${esc(p.name)}</span><span class="sub">${T('Hand %lld', quandoHand(s.round.entries[p.id]))}</span></span><span class="big num" style="font-size:22px">${points[p.id]}</span>${icon('right', 'muted')}`)).join(''))
      + group(T('Who knocked?'), [...g.players.map(p => [p.id, esc(p.name)]), ['', T('Nobody (only zeros in hand)')]].map(([id, label]) =>
        button('knocker', id, '', `<span class="grow name">${label}</span>${(s.round.knocker ?? '') === id ? icon('check', 'c-accent') : ''}`, pressed((s.round.knocker ?? '') === id))).join(''))
      + group('', button('deleteQuando', '', 'del', T('Delete Round'))),
  });
}
function quandoEditor(s, g, p) {
  const e = s.round.entries[p.id] ?? newQuandoEntry(), manual = e.manual !== null, bad = manual && parseHand(s.text ?? String(e.manual)) === null;
  let body = group('', `<div class="hand-head"><span class="huge num" id="score">${quandoHand(e)}</span><span class="grow small muted">${T('Sum of the hand')}</span>
    ${seg('quandoManual', [['0', T('Cards')], ['1', T('Points')]], manual ? '1' : '0')}</div>`);
  if (manual) body += group(T('Sum of the hand'), `<div><input class="points wide num ${bad ? 'bad' : ''}" id="hand" data-i="quandoText" value="${esc(s.text ?? (e.manual || ''))}" placeholder="0" inputmode="numeric" autocomplete="off" enterkeyhint="next" aria-label="${T('Sum of the hand')}"></div>`);
  else {
    body += group(T('Cards in hand'), `<div class="pad"><div class="cards six">${range(0, 10).map(n => {
      const count = e.cards.filter(c => c === n).length;
      return button('quandoCard', n, 'pcard q', quandoCardSVG(n), `aria-label="${T('Card %@', n)}, ${count}×" data-n="${count}×" ${pressed(count)} ${count >= 10 ? 'disabled' : ''}`);
    }).join('')}</div></div>`, T('Each tap adds one card. Without cards the hand counts 0.'));
    if (e.cards.length) body += group(T('Chosen – tap to remove'), `<div class="pad"><div class="flow">${[...e.cards].sort((a, b) => a - b).map(n =>
      button('quandoRemove', n, 'chip num qchip', `${n}${icon('x')}`, `style="background:${QUANDO_COLORS[n][1]}" aria-label="${T('Remove %@', n)}"`)).join('')}</div></div>`);
  }
  return s.quick
    ? sheetPage({ title: esc(p.name), left: cancelBtn(), right: saveBtn('saveHandQ', !bad), body, foot: nextBtn('nextHandQ', { ...g, draft: s.round }, p.id) })
    : sheetPage({ title: esc(p.name), left: button('sheetBack', '', 'back', icon('left') + T('Back')), body });
}

const MODES = {
  highest: { title: 'Highest Score', sub: 'The player with the most points is in first place.', icon: 'up' },
  lowest: { title: 'Lowest Score', sub: 'The player with the fewest points is in first place.', icon: 'down' },
};
const store = () => db[ui.tab];
const findEvening = id => [store().evening, ...store().archive].find(e => e?.id === id);

function roundResults(g, r) {
  const titles = roundTitles(g, r);
  return g.chefDepp
    ? `<span class="flow grow small muted">${g.players.map(p => `<span class="name">${esc(p.name)} ${r.points[p.id] ?? 0} ${titles[p.id] ? badge(titles[p.id]) : ''}</span>`).join('')}</span>`
    : `<span class="grow small muted name">${g.players.map(p => `${esc(p.name)} ${r.points[p.id] ?? 0}`).join(' · ')}</span>`;
}

function scorePage(mode) {
  const s = db[mode], info = MODES[mode], nav = ui.nav[mode] ?? [], top = nav.at(-1);
  if (top) {
    const evening = findEvening(top.evening), index = evening?.games.findIndex(g => g.id === top.game) ?? -1;
    if (top.game && index >= 0) return page({ title: T('Game %lld', index + 1), left: backBtn(), body: finishedGame(evening.games[index]) });
    if (evening && !top.game) return page({ title: date(evening.startedAt, { day: 'numeric', month: 'short', year: 'numeric' }), left: backBtn(), right: shareBtn(eveningShareText(evening)), body: eveningStats(evening) });
    ui.nav[mode] = [];
  }
  const menu = roundBtn('scoreMenu', 'more', T('Game'));

  if (s.game) return scoreBoard(s, info, menu);

  if (s.evening?.games.length && !s.setup) {
    const g = s.evening.games.at(-1).game, ranks = standings(g).map(x => ({ ...x, cells: [x.total],
      extra: `<span class="flow small muted">${titleCounts(g, x.player.id).map(c => `<span>${badge(c.title)} ×${c.count}</span>`).join('')}</span>` }));
    return page({
      title: T('Final score'), left: menu, right: resumeBtn() + shareBtn(eveningShareText(s.evening)),
      body: finalTable(ranks, [T('Total')], `${T('Game %lld of the evening', s.evening.games.length)} · ${T('%lld rounds', g.rounds.length)}`),
      aside: roundsTable(T('All rounds'), ranks, g.rounds.map((r, i) => ({ label: T('Round %lld', i + 1), values: r.points })), T('Total'))
        + `<div class="stack"><h2>${T('Evening Statistics')}</h2>${eveningStats(s.evening)}</div>`,
      foot: finalFoot(),
    });
  }

  return page({
    title: T(info.title), left: s.setup ? roundBtn('cancelSetup', 'left', T('Back')) : '',
    body: group('', `<div>${icon(info.icon, 'c-accent')}<span>${T(info.title)}<span class="sub">${T(info.sub)}</span></span></div>`,
      T("Each round, the points are added to every player's total."))
      + (mode === 'lowest' ? group('', toggle('chefDepp', '', db.settings.chefDepp, icon('crownLine') + ' ' + T('Boss & Dunce')),
        T('Each round you only enter the places: 1st place = Boss, 2nd = Vice Boss, last = Dunce, second to last = Vice Dunce. The place counts as points.')) : ''),
    aside: playersSection() + startBtn('startScore')
      + (s.archive.length ? '<br>' + group(T('Past Evenings'), s.archive.map(e => `<div>${button('openEvening', e.id, 'grow',
        `<span class="b">${date(e.startedAt, { weekday: 'long', day: 'numeric', month: 'short', year: 'numeric' })}</span>
         <span class="sub">${T('%lld games', e.games.length)} · ${icon('trophy', 'c-yellow')} ${nameList(eveningLeaders(e))}</span>`)}
        ${button('deleteEvening', e.id, 'x', icon('trash'), `aria-label="${T('Delete evening')}"`)}</div>`).join('')) : ''),
  });
}

const moved = m => m ? `<span class="b ${m > 0 ? 'c-green' : 'c-red'}" role="img" aria-label="${T(m > 0 ? 'Up %lld places' : 'Down %lld places', Math.abs(m))}">${icon(m > 0 ? 'arrowUp' : 'arrowDown')}${Math.abs(m)}</span>` : '';
/** Chef & Depp: oben groß die letzte Runde (wer gibt?), darunter die Summen, dann die einzelnen Runden. */
function titleBoard(g, titles, last) {
  const n = g.rounds.length, points = p => last.points[p.id] ?? 0;
  const latest = [...g.players].sort((a, b) => points(a) - points(b)).map(p => button('scoreOne', p.id, `last-row ${titles[p.id] ?? ''}`,
    `${place(points(p))}<span class="grow name">${esc(p.name)}</span>${titles[p.id] ? badge(titles[p.id]) : ''}`)).join('');
  const totals = standings(g).map(({ player: p, total, place: pl, movement: m }) => button('scoreOne', p.id, '',
    `${place(pl, true)}<span class="grow name b">${esc(p.name)}</span><span class="small muted">${moved(m)}</span>${openChip(g.draft?.points[p.id], true)}<span class="big num total">${total}</span>`, `data-flip="${p.id}"`)).join('');
  return `<section class="card last-round"><div class="row"><h2 class="grow">${T('Last round')}</h2><span class="small muted">${T('Round %lld', n)}</span></div>${latest}</section>
    ${tapHint(n + 1, g)}${group(T('Total points'), totals)}`;
}

function scoreBoard(s, info, menu) {
  const g = s.game, n = g.rounds.length, last = g.rounds.at(-1), titles = last ? roundTitles(g, last) : {};
  const cards = standings(g).map(({ player: p, total, place: pl, movement: m }) => button('scoreOne', p.id, 'card row', `${place(pl)}
    <div class="grow"><div class="flow"><span class="b name">${esc(p.name)}</span>${titles[p.id] ? badge(titles[p.id]) : ''}</div>
      <div class="flow small muted">${last ? `<span>${T(g.chefDepp ? 'Last round: place %lld' : 'Last round: %lld', last.points[p.id] ?? 0)}</span>` : ''}
      ${moved(m)}</div></div>
    ${openChip(g.draft?.points[p.id], g.chefDepp)}<span class="big num">${total}</span>`, `data-flip="${p.id}"`)).join('');
  const rounds = g.rounds.map((r, i) => button('editScore', r.id, 'round-row',
    `<span class="lead">${T('Round %lld', i + 1)}</span>${roundResults(g, r)}${icon('pencil', 'muted')}`)).reverse().join('');
  return page({
    title: T(info.title), left: menu,
    right: (s.evening?.games.length ? roundBtn('scoreStats', 'chart', T('Evening Statistics')) : '') + (g.chefDepp && n ? shareBtn(scoreShareText(g)) : ''),
    body: g.chefDepp && n ? titleBoard(g, titles, last) : `<div class="stack"><div class="card row"><div class="grow"><div class="big">${T('Round %lld', n + 1)}</div>
        <div class="muted small">${T('Game %lld of the evening', (s.evening?.games.length ?? 0) + 1)}</div></div>
        ${g.chefDepp ? `<span class="small b c-yellow">${icon('crown')} ${T('Boss & Dunce')}</span>` : ''}${n ? shareBtn(scoreShareText(g)) : ''}</div>
      ${tapHint(n + 1, g)}${cards}</div>`,
    aside: n ? `<div class="card"><h3>${T('Rounds')}</h3><div class="lines">${rounds}</div></div>` : noRounds(),
    foot: roundFoot(g),
  });
}

function summaryCard(f) {
  const g = f.game;
  return `<div class="card"><div class="row">${icon('crown', 'c-yellow')}<div class="grow"><div class="b name" style="font-size:22px">${nameList(winnersOf(f))}</div>
      <div class="small muted">${T('wins after %lld rounds', g.rounds.length)}</div></div>
      <span class="small muted">${date(f.finishedAt, { hour: '2-digit', minute: '2-digit' })}</span></div>
    <div class="lines" style="margin-top:6px">${standings(g).map(s => {
      const counts = titleCounts(g, s.player.id);
      return `<div><div class="row">${place(s.place, true)}<span class="grow name ${s.place === 1 ? 'b' : ''}">${esc(s.player.name)}</span><span class="b num">${s.total}</span></div>
        ${counts.length ? `<div class="flow small muted" style="padding:5px 0 0 42px">${counts.map(c => `<span>${badge(c.title)} ×${c.count}</span>`).join('')}</div>` : ''}</div>`;
    }).join('')}</div></div>`;
}

const finishedGame = f => `<div class="stack">${summaryCard(f)}<div class="card"><h3>${T('Rounds')}</h3><div class="lines">
  ${f.game.rounds.map((r, i) => `<div class="round-row"><span class="lead">${T('Round %lld', i + 1)}</span>${roundResults(f.game, r)}</div>`).join('')}</div></div></div>`;

function eveningStats(e) {
  const leaders = eveningLeaders(e), wins = p => winsOf(e, p.id);
  return `<div class="stack"><div class="card winner">${icon('trophy', 'c-yellow')}
      <p class="muted">${T(leaders.length > 1 ? 'Overall winners of the evening' : 'Overall winner of the evening')}</p>
      <p class="big name">${nameList(leaders)}</p><p class="muted num">${T('%lld of %lld games won', leaders[0] ? wins(leaders[0]) : 0, e.games.length)}</p></div>
    <div class="card"><h3>${T('Games won')}</h3><div class="lines">${eveningPlayers(e).sort((a, b) => wins(b) - wins(a)).map(p =>
      `<div class="row"><span class="grow name">${esc(p.name)}</span><span style="flex:none">${icon('trophy', 'c-yellow').repeat(Math.min(wins(p), 8))}</span><span class="b num">${wins(p)}</span></div>`).join('')}</div></div>
    <div class="card"><h3>${T('Games')}</h3><div class="lines">${e.games.map((f, i) => button('openGame', `${e.id}:${f.id}`, 'row', `<span class="lead">${T('Game %lld', i + 1)}</span>
      <span class="grow name">${icon('crown', 'c-yellow')} ${nameList(winnersOf(f))}</span><span class="small muted">${T('%lld rounds', f.game.rounds.length)}</span>${icon('right', 'muted')}`, 'style="width:100%"')).reverse().join('')}</div></div></div>`;
}

/** Leeres Feld = 0, ungültig = null */
function parsePoints(text = '') {
  const clean = text.trim().replace(/[−–]/g, '-');
  return clean === '' ? 0 : /^[+-]?\d{1,9}$/.test(clean) ? Number(clean) + 0 : null;
}
const scoreRoundValid = s => store().game.players.every(p =>
  store().game.chefDepp ? s.places[p.id] != null : parsePoints(s.texts[p.id]) !== null);

function scoreSheet(s) {
  const g = store().game, count = g.players.length, valid = scoreRoundValid(s);
  let body;
  if (g.chefDepp) {
    const titles = valid ? roundTitles(g, { points: s.places }) : {};
    body = g.players.map(p => group(`${esc(p.name)} ${titles[p.id] ? badge(titles[p.id]) : ''}`,
      `<div class="pad"><div class="tiles" style="--h:46px;gap:6px;grid-template-columns:repeat(${Math.min(count, 6)},1fr)">${range(1, count).map(n => {
        const mine = s.places[p.id] === n, taken = !mine && Object.values(s.places).includes(n);
        return button('place', `${p.id}:${n}`, 'tile num ' + (taken ? 'taken' : ''), n, `aria-label="${T('Place %lld', n)}" ${pressed(mine)}`);
      }).join('')}</div></div>`)).join('')
      + `<p class="small muted" style="margin:0 16px 22px">${T("Tap each player's place in this round. The place counts as points – the fewest points win.")}</p>`;
  } else {
    body = group('', g.players.map((p, i) => `<div><label class="grow name" for="p-${p.id}">${esc(p.name)}</label>
      ${button('sign', p.id, 'sign', '±', `aria-label="${T('Change sign')}: ${esc(p.name)}"`)}
      <input class="points num ${parsePoints(s.texts[p.id]) === null ? 'bad' : ''}" id="p-${p.id}" data-i="points" data-v="${p.id}" value="${esc(s.texts[p.id] ?? '')}" placeholder="0" inputmode="numeric" autocomplete="off" enterkeyhint="${i + 1 < count ? 'next' : 'done'}"></div>`).join(''),
      T('Points are added to the total. Use a minus sign for negative points.'));
  }
  const exists = g.rounds.some(r => r.id === s.id);
  return sheetPage({
    title: T(exists ? 'Edit Round' : 'New Round'), left: cancelBtn(), right: saveBtn('saveScore', valid),
    body: body + (exists ? group('', button('deleteScore', '', 'del', T('Delete Round'))) : ''),
  });
}

/** Wertung eines einzelnen Spielers in der offenen Runde. */
function oneSheet(s) {
  const g = store().game, p = g.players.find(x => x.id === s.player), points = g.draft?.points ?? {}, round = T('Round %lld', g.rounds.length + 1);
  if (g.chefDepp) return sheetPage({
    half: true, title: esc(p.name), left: cancelBtn(),
    body: `<h3 class="center" style="margin-bottom:12px">${round}</h3><div class="tiles" style="--h:64px;grid-template-columns:repeat(${Math.min(g.players.length, 4)},1fr)">${range(1, g.players.length).map(n => {
      const holder = g.players.find(x => x.id !== p.id && points[x.id] === n);
      return button('setPlace', n, 'tile num ' + (holder ? 'taken' : ''), `${n}${holder ? `<small class="name">${esc(holder.name)}</small>` : ''}`, `aria-label="${T('Place %lld', n)}" ${pressed(points[p.id] === n)}`);
    }).join('')}</div><p class="small muted" style="margin-top:12px">${T('Tap the place. It is saved right away.')}</p>`,
  });
  const valid = parsePoints(s.text) !== null;
  return sheetPage({
    half: true, title: esc(p.name), left: cancelBtn(), right: saveBtn('saveOne', valid),
    body: `<h3 class="center">${round}</h3><div class="row" style="margin:12px 0 18px">${button('sign', 'one', 'sign', '±', `aria-label="${T('Change sign')}"`)}
      <input class="points wide num ${valid ? '' : 'bad'}" style="font-size:30px!important;min-height:60px" id="one" data-i="one" value="${esc(s.text)}" placeholder="0" inputmode="numeric" autocomplete="off" enterkeyhint="next" aria-label="${T('Points')}"></div>${nextBtn('nextOne', g, p.id)}`,
  });
}

function statsSheet(s) {
  const e = store().evening, index = e.games.findIndex(g => g.id === s.sub);
  return index >= 0
    ? sheetPage({ title: T('Game %lld', index + 1), left: button('sheetBack', '', 'back', icon('left') + T('Back')), right: doneBtn(), body: finishedGame(e.games[index]) })
    : sheetPage({ title: T('Evening Statistics'), left: shareBtn(eveningShareText(e)), right: doneBtn(), body: eveningStats(e) });
}

// ---------- Jule ----------
const beerSVG = `<svg viewBox="0 0 34 44" aria-hidden="true"><path d="M26 14h3a4 4 0 0 1 4 4v8a4 4 0 0 1-4 4h-3" fill="none" stroke="#8C8C8C" stroke-width="3"/>
  <path d="M2 5h24v33a4 4 0 0 1-4 4H6a4 4 0 0 1-4-4z" fill="#FFFFFF4D"/><g class="fill"><path d="M3.500 11h21v26a3.500 3.500 0 0 1-3.500 3.500H7A3.500 3.500 0 0 1 3.500 37z" fill="#F2A51B"/><rect x=".5" y="4" width="27" height="10" rx="5" fill="#fff" stroke="#0000001F" stroke-width=".7"/></g>
  <path d="M2 5v33a4 4 0 0 0 4 4h16a4 4 0 0 0 4-4V5" fill="none" stroke="#8C8C8C" stroke-width="1.500"/><path class="cross" d="M4 6l25 33M29 6 4 39"/></svg>`;
const shotSVG = `<svg viewBox="0 0 24 32" aria-hidden="true"><path d="M1 1h22l-3.500 30h-15z" fill="#FFFFFF80"/><path d="M2.300 11.500h19.400L19.500 31h-15z" fill="#EDA02E"/><path d="M4.100 27.500h15.800l-.400 3.500h-15z" fill="#80808080"/><path d="M1 1h22l-3.500 30h-15z" fill="none" stroke="#8C8C8C" stroke-width="1.500" stroke-linejoin="round"/></svg>`;
const plateSVG = `<svg class="plate" viewBox="0 0 74 24" aria-hidden="true"><ellipse cx="37" cy="14" rx="37" ry="10" fill="#734A26"/><ellipse cx="37" cy="10" rx="37" ry="10" fill="#B07A48"/><ellipse cx="37" cy="10" rx="23" ry="6.500" fill="#1C120A" stroke="#734A26" stroke-width="1.500"/></svg>`;

// Gläser in einem 24er-Raster: Bierfläche, Schaum, Umriss
const GLASSES = {
  mug: { name: 'Mug', beer: 'M5 8h10v12H5z', foam: 'M4 8a2.500 2.500 0 0 1 2-4c1-2 4-2 5 0 3-1 5 1 5 4z', line: 'M5 8v12h10V8M15 10h3a1.500 1.500 0 0 1 1.500 1.500v4A1.500 1.500 0 0 1 18 17h-3' },
  pils: { name: 'Pilsner tulip', beer: 'M7 7h10c0 5-1.500 8-4 9h-2c-2.500-1-4-4-4-9z', foam: 'M6.500 7c0-3 2-4 3.500-3.500C11 2 13 2 14 3.500c1.500-.500 3.500.500 3.500 3.500z', line: 'M7 7c0 5 1.500 8 4 9h2c2.500-1 4-4 4-9M12 16v5M8.500 21.500h7' },
  weizen: { name: 'Wheat beer glass', beer: 'M7 7h10c0 4-2.500 5-2.500 9l.5 5H9l.5-5C9.500 12 7 11 7 7z', foam: 'M6.500 7C6 4 8 2.500 10 3c1-1.500 3-1.500 4 0 2-.500 4 1 3.500 4z', line: 'M7 7c0 4 2.500 5 2.500 9L9 21h6l-.5-5c0-4 2.500-5 2.500-9' },
  stange: { name: 'Kölsch glass', beer: 'M8.500 7h7v14h-7z', foam: 'M8 7c0-3 1.500-4 4-4s4 1 4 4z', line: 'M8.500 7v14.200h7V7' },
  willi: { name: 'Tumbler', beer: 'M6 8h12l-1.500 12.500h-9z', foam: 'M5.500 8c0-3 2-4 4-3.500 1.500-1.500 4-1.500 5 0 2-.500 4 .500 4 3.500z', line: 'M6 8l1.500 12.500h9L18 8' },
  bottle: { name: 'Bottle', beer: 'M10 3h4v5c0 1.500 2 2.500 2 5v8.500H8V13c0-2.500 2-3.500 2-5z', foam: 'M8 14h8v4.500H8z', line: 'M10 3h4v5c0 1.500 2 2.500 2 5v8.500H8V13c0-2.500 2-3.500 2-5z' },
};
const PRINTS = { red: '#BD2121', orange: '#C9590B', gold: '#A87400', green: '#1F6B43', blue: '#1D56A8', purple: '#7A2E8E', pink: '#C2307A', black: '#2B2B2B' };
const PAPERS = { cream: '#F5E6C2', white: '#FFFFFF', kraft: '#D9B27C', mint: '#CFE8D8', sky: '#D3E4F5', slate: '#2E3532' };
const glassSVG = id => { const g = GLASSES[id] ?? GLASSES.mug; return `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${g.beer}" fill="#F0A92B"/><path d="${g.foam}" fill="#fff" stroke="currentColor" stroke-width="1"/><path d="${g.line}" fill="none" stroke="currentColor" stroke-width="1.800" stroke-linecap="round" stroke-linejoin="round"/></svg>`; };
function applyMatDesign() {
  const s = db.settings, dark = s.matPaper === 'slate', style = document.documentElement.style;
  style.setProperty('--mat-paper', PAPERS[s.matPaper]);
  // Auf dem dunklen Deckel wird heller gedruckt, damit alles lesbar bleibt.
  style.setProperty('--mat-print', dark ? (s.matPrint === 'black' ? '#F5E6C2' : `color-mix(in srgb, ${PRINTS[s.matPrint]} 55%, white)`) : PRINTS[s.matPrint]);
}
const mat = attrs => `<i class="mat" ${attrs}>${glassSVG(db.settings.matGlass)}</i>`;
// Vor „1. Hälfte“ und „2. Hälfte“ beim Spieler, der sie verloren hat
const HALVES = ['First Half', 'Second Half'];
const HALF_ICONS = { flagFill: 'Flag', thumb: 'Thumbs down', skull: 'Skull', heartBroken: 'Broken heart', bolt: 'Lightning', mug: 'Mug', drop: 'Drop', moon: 'Moon', star: 'Star', bell: 'Bell' };
function halfIconSheet() {
  const current = db.settings.halfIcon;
  return sheetPage({
    half: true, title: T('Symbol for lost halves'), right: doneBtn(),
    body: `<p class="flow c-orange b" style="justify-content:center;gap:18px;margin-bottom:16px">${HALVES.map(h => `<span>${icon(current)} ${T(h)}</span>`).join('')}</p>
      <div class="tiles" style="--w:92px">${Object.entries(HALF_ICONS).map(([id, label]) =>
        button('halfIcon', id, 'tile glass', `${icon(id)}<small>${T(label)}</small>`, pressed(id === current))).join('')}</div>`,
  });
}
function designSheet() {
  const s = db.settings;
  const swatches = (key, colors, labels) => `<div class="pad"><div class="swatches">${Object.entries(colors).map(([id, c]) =>
    button('matDesign', `${key}:${id}`, 'swatch', s[key] === id ? icon('check') : '', `style="background:${c};color:${id === 'slate' || key === 'matPrint' ? '#fff' : '#222'}" aria-label="${T(labels[id])}" title="${T(labels[id])}" ${pressed(s[key] === id)}`)).join('')}</div></div>`;
  return sheetPage({
    title: T('Beer mat design'), right: doneBtn(),
    body: `<div class="center" style="margin-bottom:18px">${mat('style="--s:150px;margin:0 auto"')}</div>`
      + group(T('Glass'), `<div class="pad"><div class="tiles" style="--w:92px;gap:8px">${Object.entries(GLASSES).map(([id, g]) =>
        button('matDesign', `matGlass:${id}`, 'tile glass', `${glassSVG(id)}<small>${T(g.name)}</small>`, pressed(s.matGlass === id))).join('')}</div></div>`)
      + group(T('Print color'), swatches('matPrint', PRINTS, { red: 'Red', orange: 'Orange', gold: 'Gold', green: 'Green', blue: 'Blue', purple: 'Purple', pink: 'Pink', black: 'Black' }))
      + group(T('Mat color'), swatches('matPaper', PAPERS, { cream: 'Cream', white: 'White', kraft: 'Cardboard', mint: 'Mint', sky: 'Light blue', slate: 'Slate' })),
  });
}

let matOwners = [], matRun = 0;
const matsOf = owner => matOwners.flatMap((o, i) => o === owner ? [i] : []);
const matHTML = owner => matsOf(owner).map((m, i) => owner === 'pot'
  ? `<i class="lying" data-flip="m${m}" style="bottom:${8 + i * 4}px"></i>`
  : mat(`data-flip="m${m}"`)).join('');
const towerHeight = () => 38 + Math.max(0, matsOf('pot').length - 1) * 4;

function julePage() {
  const s = db.jule;
  if (!s) return page({
    title: T('New Jule Game'), right: rulesBtn(),
    body: group(T('Rules'), choice('variant', VARIANTS, ui.variant) + stepper('mats', T('Beer mats: %lld', ui.mats), ui.mats, 7, 30)),
    aside: playersSection() + startBtn('startJule'),
  });
  if (s.ended) {
    const n = Jule.played(s), ranks = placed(s.players, p => Jule.lost(s, p.id), false).map(r => ({ ...r,
      cells: [n - r.total, r.total, s.beers.filter(b => b.loser === r.player.id && !b.given).length] }));
    return page({
      title: T('Final score'), right: resumeBtn() + roundBtn('juleStats', 'chart', T('Evening Statistics')) + shareBtn(juleShareText(s)),
      body: finalTable(ranks, [T('Won'), T('Lost'), `<span role="img" aria-label="${T('Rounds still open')}" title="${T('Rounds still open')}">${icon('mug')}</span>`], `${T(VARIANTS.find(v => v.id === s.variant).title)} · ${T('%lld games played', n)}`),
      // Jedes verlorene Spiel hat genau eine Bierrunde, in der Reihenfolge der Spiele.
      aside: roundsTable(T('Games lost'), ranks, s.beers.map((b, i) => ({ label: T('Game %lld', i + 1), values: { [b.loser]: 1 } })), T('Total')),
      foot: finalFoot(),
    });
  }
  const g = s.game, finished = g.phase === 'finished', active = Jule.active(s), open = Jule.openBeers(s);
  const potCard = finished
    ? `<div class="card accent center"><div class="beer" style="margin:6px auto 10px;transform:scale(1.4)">${beerSVG}</div>
        <h2 class="name">${esc(s.players.find(p => p.id === g.loser)?.name ?? '')}</h2><p class="muted">${T('loses the game and gives a round of beer!')}</p>
        ${Jule.durchmarsch(s) ? `<p class="small b c-orange">${T('Durchmarsch – lost both halves')}</p>` : ''}</div>`
    : `<div class="card accent row" style="align-items:flex-start"><div class="grow"><h2>${T({ firstHalf: 'First Half', secondHalf: 'Second Half', finale: 'Finale' }[g.phase])}</h2>
        <p class="b muted num">${T('Pot: %lld', Jule.pot(s))}</p>${g.phase === 'finale' ? `<p class="small muted">${T('%@ play for the whole game.', list(Jule.participants(s).map(p => p.name)))}</p>` : ''}</div>
        <div class="tower" style="height:${towerHeight()}px" aria-hidden="true">${plateSVG}<div data-mats="pot">${matHTML('pot')}</div></div></div>`;
  const cards = s.players.map(p => {
    // Nach dem Spiel zählt nur noch das verlorene Spiel, die Hälften stehen wieder auf 0.
    const can = !finished && active.includes(p), lost = finished ? [] : g.halfLosers.flatMap((id, i) => id === p.id ? [i] : []);
    const name = `<span class="name">${esc(p.name)}</span>`;
    return `<div class="card stack ${finished || can ? '' : 'dim'}" style="gap:8px${can ? ';cursor:pointer' : ''}" ${can ? `data-a="quick" data-v="${p.id}"` : ''}>
      <div class="row">${can ? button('quick', p.id, 'grow b', `${name} ${icon('tap', 'muted')}`, `aria-label="${esc(p.name)}: ${T('Give beer mats')}" style="min-height:36px"`) : `<span class="grow b">${name}</span>`}
        <span class="big num">${Jule.chips(s, p.id)}</span></div>
      <div class="row"><div class="mats" data-mats="${p.id}" aria-hidden="true">${matHTML(p.id)}</div><div class="flow" style="gap:0">
        ${button('drink', p.id, 'shot', shotSVG, `aria-label="${T('Shot glass – tap when drunk')}"`).repeat(Jule.shots(s, p.id))}</div></div>
      <div class="flow small muted">${lost.map(i => `<span class="c-orange b">${icon(db.settings.halfIcon)} ${T(HALVES[i])}</span>`).join('')}<span>${icon('mug')} ${T('Games lost: %lld', Jule.lost(s, p.id))}</span></div></div>`;
  }).join('');
  return page({
    title: T(VARIANTS.find(v => v.id === s.variant).title),
    left: roundBtn('juleMenu', 'more', T('Game')),
    right: (Jule.played(s) ? shareBtn(juleShareText(s)) : '') + roundBtn('juleStats', 'chart', T('Evening Statistics'), '', open ? `<span class="dot num">${open}</span>` : '')
      + roundBtn('juleUndo', 'undo', T('Undo'), s.history.length ? '' : 'disabled'),
    cls: 'jule', body: potCard,
    aside: `<div class="players">${cards}</div><p class="small muted" style="padding:14px 4px 0">${T('Tap the player who receives beer mats – they come from the stack first; once it is empty you choose who gives them. Whoever holds all beer mats loses the half. Tap a shot glass once it has been drunk.')}</p>`,
    foot: footBar(finished ? ['juleNext', 'right', T('Next Game')] : ['juleRound', 'dice', T('Record Throw Round')], Jule.played(s)),
  });
}

/** Lässt die Deckel einzeln zum neuen Besitzer fliegen. */
async function animateMats() {
  const run = ++matRun;
  if (!db.jule) { matOwners = []; return; }
  const target = reassignMats(matOwners, db.jule);
  const changed = target.flatMap((o, i) => o !== matOwners[i] ? [i] : []);
  const drawMats = () => {
    for (const box of document.querySelectorAll('[data-mats]')) box.innerHTML = matHTML(box.dataset.mats);
    const tower = $('.tower');
    if (tower) tower.style.height = towerHeight() + 'px';
  };
  if (matOwners.length !== target.length || ui.tab !== 'jule' || matchMedia('(prefers-reduced-motion:reduce)').matches) {
    matOwners = target;
    return drawMats();
  }
  for (const i of changed) {
    if (run !== matRun) return; // Eine neuere Änderung übernimmt ab hier.
    const before = rects();
    matOwners[i] = target[i];
    drawMats();
    fly(before);
    await new Promise(r => setTimeout(r, changed.length > 8 ? 60 : 140));
  }
}

const juleDecision = s => {
  const entries = Jule.active(db.jule).map(p => ({ id: p.id, ...(s.rolls[p.id] ?? { dice: [0, 0, 0], rolls: 1 }) }));
  return entries.every(e => e.dice.every(Boolean)) ? decideThrows(entries, db.jule.variant) : null;
};
const shotEarners = s => Jule.active(db.jule).filter(p => {
  const r = s.rolls[p.id];
  return r && r.dice.every(Boolean) && earnsShot(r, db.jule.variant);
}).map(p => p.id);
const sourceMax = source => !source ? 0 : source === 'pot' ? Jule.pot(db.jule) : Jule.chips(db.jule, source);
const matsComplete = (s, amount = s.amount) =>
  amount === 'aus' ? !!s.receiver : !!(amount && s.receiver && s.source && Number(amount) <= sourceMax(s.source));
const ausLabel = () => db.jule.variant === 'schocken' ? 'Schock aus' : 'Aus';
const nameOf = id => db.jule.players.find(p => p.id === id)?.name ?? '';
const resultText = (receiver, n, giver) => giver
  ? T('%@ receives %lld from %@', nameOf(receiver), n, nameOf(giver)) : T('%@ receives %lld from the pot', nameOf(receiver), n);
const PIPS = [[], [4], [0, 8], [0, 4, 8], [0, 2, 6, 8], [0, 2, 4, 6, 8], [0, 2, 3, 5, 6, 8]];
const dieSVG = n => n
  ? `<svg viewBox="0 0 44 44" aria-hidden="true"><rect x="2" y="2" width="40" height="40" rx="9" fill="currentColor"/>${PIPS[n].map(i => `<circle cx="${12 + i % 3 * 10}" cy="${12 + Math.floor(i / 3) * 10}" r="3.800" fill="var(--on-accent)"/>`).join('')}</svg>`
  : `<svg viewBox="0 0 44 44" aria-hidden="true"><rect x="3" y="3" width="38" height="38" rx="9" fill="none" stroke="currentColor" stroke-width="2.500" stroke-dasharray="5 4"/><text x="22" y="30" text-anchor="middle" font-size="22" font-weight="700" fill="currentColor">?</text></svg>`;
const who = (action, id, label, n, selected, color) => button(action, id, 'tile who', `<span>${label}</span><small class="num">◉ ${n}</small>`, `style="--c:var(--${color})" ${pressed(selected)}`);

function juleRoundSheet(s) {
  const j = db.jule, throws = db.settings.entryMode === 'throws';
  let body = `<div class="group">${seg('entryMode', [['throws', T('Throws')], ['mats', T('Beer mats only')]], db.settings.entryMode)}</div>`;
  let ok;
  if (throws) {
    const d = juleDecision(s), earners = shotEarners(s);
    ok = !!d;
    body += Jule.active(j).map(p => {
      const r = s.rolls[p.id] ?? { dice: [0, 0, 0], rolls: 1 }, full = r.dice.every(Boolean);
      return group(`<span class="grow name">${esc(p.name)}</span>
        ${earners.includes(p.id) ? `<span class="c-orange">${T('Shot glass!')}</span>` : ''}
        ${d?.winner === p.id ? `<span class="c-green">${icon('crown')} ${T('Best throw')}</span>` : d?.loser === p.id ? `<span class="c-red">${icon('mug')} ${T('Lowest throw')}</span>` : ''}`,
        `<div class="pad"><div class="roll">${r.dice.map((n, i) => button('die', `${p.id}:${i}`, 'die ' + (n ? '' : 'empty'), dieSVG(n), `aria-label="${T('Die %lld', i + 1)}: ${n || T('Not entered')}"`)).join('')}
          <span class="grow b small" style="text-align:right">${full ? T(...judgeThrow(r.dice, j.variant).name) : ''}</span></div>
          <div class="row"><span class="small muted">${T('Rolls')}</span><div class="grow">${seg('rolls', range(1, 3).map(n => [`${p.id}:${n}`, n]), `${p.id}:${r.rolls}`)}</div></div></div>`);
    }).join('');
    let result = `<div class="muted">${T('Enter all dice to see the result.')}</div>`;
    if (d) {
      const aus = d.best.chips === null, pot = Jule.pot(j);
      const n = aus ? j.totalChips - Jule.chips(j, d.loser) : Math.min(d.best.chips, pot > 0 ? pot : Jule.chips(j, d.winner));
      result = `<div class="b">${aus ? T('%@ receives all beer mats and loses the half', nameOf(d.loser)) : resultText(d.loser, n, pot > 0 ? null : d.winner)}</div>`;
    }
    body += group('', result, T('Tap a die to change it. Players are listed in throwing order – on a tie the later throw loses.'));
  } else {
    ok = matsComplete(s);
    const pot = Jule.pot(j), people = Jule.participants(j), max = sourceMax(s.source);
    const amount = (v, label, enabled, color, cls = '') => button('amount', v, 'tile num ' + cls, label, `style="--c:var(--${color})" ${pressed(s.amount === v)} ${enabled ? '' : 'disabled'}`);
    const grid = html => `<div class="pad"><div class="tiles" style="--w:96px;gap:8px">${html}</div></div>`;
    body += group('', `<div>${button('buzzer', '', 'buzzer', icon('bell'), `aria-label="${T('Buzzer')}"`)}<span><span class="b">${T('Buzzer')}</span>
        <span class="sub">${s.shots.length ? `<b class="c-orange">${T('Shot glass for %@', list(s.shots))}</b>` : T('Jule or Aus with the first throw? Press the buzzer and choose who gets the shot glass.')}</span></span></div>`)
      + group(T('Receives'), grid(people.map(p => who('receiver', p.id, esc(p.name), Jule.chips(j, p.id), s.receiver === p.id, 'red')).join('')))
      + (s.amount === 'aus' ? '' : group(T('From'), grid((pot > 0 ? who('source', 'pot', T('Pot'), pot, s.source === 'pot', 'brown') : '')
        + people.filter(p => p.id !== s.receiver && Jule.chips(j, p.id) > 0).map(p => who('source', p.id, esc(p.name), Jule.chips(j, p.id), s.source === p.id, 'blue')).join(''))))
      + group(T('Number of beer mats'), `<div class="pad"><div class="tiles" style="grid-template-columns:repeat(4,1fr)">${range(1, 7).map(n => amount(String(n), n, !s.source || n <= max, 'accent')).join('')}${amount('aus', ausLabel(), true, 'red', 'long')}</div></div>`,
        T('Choose who receives and from whom – tapping a number then saves right away.'))
      + (ok ? group('', `<div class="b">${s.amount === 'aus' ? T('%@ receives all beer mats and loses the half', nameOf(s.receiver)) : resultText(s.receiver, Number(s.amount), s.source === 'pot' ? null : s.source)}</div>`) : '');
  }
  return sheetPage({ title: T(throws ? 'Throw Round' : 'Distribute Beer Mats'), left: cancelBtn(), right: saveBtn('saveJule', ok), body });
}

function quickSheet(s) {
  const j = db.jule, pot = Jule.pot(j), givers = Jule.active(j).filter(p => p.id !== s.receiver && Jule.chips(j, p.id) > 0);
  const receiver = nameOf(s.receiver);
  const hint = pot > 0 ? (pot < 7 ? T('If the stack runs out, only the rest is handed over.') : '') : s.giver ? '' : T('Choose who gives the beer mats first.');
  return sheetPage({
    half: true, title: T('%@ receives', receiver), left: cancelBtn(),
    body: `<div class="stack">${pot > 0
      ? `<div class="card brown row"><span style="position:relative;width:40px;height:14px;flex:none"><i class="lying" style="left:0"></i></span><div><div class="b">${T('From the stack')}</div><div class="muted small num">${T('%lld left in the stack', pot)}</div></div></div>`
      : `<div><h3 style="margin-bottom:10px">${T('The stack is empty – who gives the beer mats?')}</h3><div class="tiles" style="--w:96px;gap:8px">${givers.map(p => who('giver', p.id, esc(p.name), Jule.chips(j, p.id), s.giver === p.id, 'blue')).join('')}</div></div>`}
      <h3>${T('How many beer mats?')}</h3><div class="tiles" style="grid-template-columns:repeat(4,1fr)">${range(1, 7).map(n =>
        button('give', n, 'tile num', n, pot > 0 || (s.giver && n <= Jule.chips(j, s.giver)) ? '' : 'disabled')).join('')}${button('give', 'aus', 'tile long', ausLabel(), 'style="--c:var(--red)"')}</div>
      ${hint ? `<p class="small muted">${hint}</p>` : ''}
      ${button('quickShot', '', 'card orange row', `${shotSVG.replace('<svg', '<svg width="24" height="32" style="flex:none"')}<span class="grow"><span class="b">${T('Shot glass for %@', receiver)}</span><span class="sub">${T('Jule or Aus with the first throw? Plays the sound.')}</span></span>${s.shots ? `<span class="b c-green">${icon('check')}${s.shots}</span>` : ''}`)}</div>`,
  });
}

let justGiven = null; // Bierrunde, deren Glas sich gerade leert
function juleStatsSheet() {
  const s = db.jule, tile = (n, title, i, color) => `<div class="card grow"><span class="${color}">${icon(i)}</span><div class="big num">${n}</div><div class="small muted">${T(title)}</div></div>`;
  return sheetPage({
    title: T('Evening Statistics'), left: shareBtn(juleShareText(s)), right: doneBtn(),
    body: `<div class="stack"><div class="row" style="align-items:stretch">${tile(Jule.played(s), 'Games played', 'dice', 'c-accent')}${tile(Jule.openBeers(s), 'Rounds still open', 'mug', 'c-orange')}</div>
      ${[...s.players].sort((a, b) => Jule.lost(s, a.id) - Jule.lost(s, b.id)).map(p => {
        const lost = Jule.lost(s, p.id), beers = s.beers.filter(b => b.loser === p.id);
        return `<div class="card stack" style="gap:10px"><div class="flow"><span class="b name grow">${esc(p.name)}</span><span class="small b c-green">${icon('trophy')} ${T('Won: %lld', Jule.played(s) - lost)}</span><span class="small b c-red">${icon('flagFill')} ${T('Lost: %lld', lost)}</span></div>
          ${beers.length ? `<div class="flow">${beers.map(b => button('beer', b.id, `beer ${b.given ? 'given' : ''} ${b.id === justGiven ? 'pour' : ''}`, beerSVG, `aria-label="${T(b.given ? 'Round of beer given' : 'Round of beer open')}" title="${T('Tap to change')}"`)).join('')}</div>` : `<p class="small muted">${T('No rounds of beer owed')}</p>`}</div>`;
      }).join('')}
      <p class="small muted" style="padding:0 4px">${T('Every lost game costs a round of beer. Tap a beer glass once the round has been given.')}</p></div>`,
  });
}

// ---------- Einstellungen ----------
// Grundfarbe der App: [Kopf dunkel, Kopf hell, Akzent im hellen, Akzent im dunklen Modus]
const APP_COLORS = {
  green: ['#0B4233', '#17785B', '#0F7355', '#4FD1A5'],
  teal: ['#083F4A', '#0F7788', '#0B6A79', '#5FD3E0'],
  blue: ['#0E2F63', '#2263BD', '#1D5BB5', '#8AB8FF'],
  purple: ['#36165C', '#7A3DB8', '#7434AB', '#D0A3FF'],
  pink: ['#5C1038', '#B8306F', '#AE2467', '#FF9BC6'],
  red: ['#5E1212', '#B53A30', '#AE2A22', '#FF9A92'],
  orange: ['#5F2A05', '#B0580F', '#A34A00', '#FFB066'],
  graphite: ['#1D242B', '#4B5863', '#3F4A54', '#C3CDD6'],
};
const APP_COLOR_NAMES = { green: 'Green', teal: 'Teal', blue: 'Blue', purple: 'Purple', pink: 'Pink', red: 'Red', orange: 'Orange', graphite: 'Graphite' };
function applyAppColor() {
  const [deep, mid, light, dark] = APP_COLORS[db.settings.appColor] ?? APP_COLORS.green, style = document.documentElement.style;
  style.setProperty('--deep', deep);
  style.setProperty('--mid', mid);
  style.setProperty('--accent', `light-dark(${light},${dark})`);
  $('meta[name=theme-color]')?.setAttribute('content', deep);
}

function settingsPage() {
  if (ui.nav.settings?.length) return page({ title: T('Sound'), left: backBtn(), body: soundSettings() });
  const s = db.settings, select = (action, current, options) => `<select data-i="setting" data-v="${action}" id="set-${action}">${options.map(([v, label]) =>
    `<option value="${v}" ${v === current ? 'selected' : ''}>${label}</option>`).join('')}</select>`;
  return page({
    title: T('Settings'),
    body: group(T('General settings'), `<label>${icon('globe', 'c-accent')}<span class="grow">${T('Language')}</span>${select('language', s.language, [['system', T('System Language')], ['en', 'English'], ['de', 'Deutsch']])}</label>`)
      + group(T('App color'), `<div class="pad"><div class="swatches">${Object.entries(APP_COLORS).map(([id, c]) =>
        button('appColor', id, 'swatch', s.appColor === id ? icon('check') : '', `style="background:linear-gradient(135deg,${c[0]},${c[1]});color:#fff" aria-label="${T(APP_COLOR_NAMES[id])}" title="${T(APP_COLOR_NAMES[id])}" ${pressed(s.appColor === id)}`)).join('')}</div></div>`)
      + group('Jule / Schocken', button('soundSettings', '', '', `${icon('speaker', 'c-accent')}<span class="grow">${T('Sound for Jule & Aus')}</span>${icon('right', 'muted')}`)
        + button('openDesign', '', '', `${icon('mug', 'c-accent')}<span class="grow">${T('Beer mat design')}</span>${mat('style="--s:32px;margin:0"')}${icon('right', 'muted')}`)
        + button('openHalfIcon', '', '', `${icon(s.halfIcon, 'c-accent')}<span class="grow">${T('Symbol for lost halves')}</span>${icon('right', 'muted')}`)
        + `<label>${icon('pencil', 'c-accent')}<span class="grow">${T('Round entry')}</span>${select('entryMode', s.entryMode, [['throws', T('Throws')], ['mats', T('Beer mats only')]])}</label>`),
    aside: group(T('Saved players'), db.names.length
        ? sortedNames().map(n => `<div>${icon('person', 'c-accent')}<span class="grow name">${esc(n)}</span>${button('forgetName', n, 'x', icon('x'), `aria-label="${T('Remove %@', n)}"`)}</div>`).join('')
          + button('forgetAll', '', 'del', icon('trash') + T('Forget saved players'))
        : `<div class="muted">${T('Names are remembered as soon as a game starts.')}</div>`)
      + group(T('About'), `<div><span class="about">${icon('dice')}</span><span><span class="b">Spiele Notizblock</span><span class="sub">${T('Version %@', '1.0')} · Web</span></span></div>`),
  });
}

function soundSettings() {
  const s = db.settings;
  return `<div class="group">${seg('sound', [['off', T('Off')], ['tone', T('iPhone tone')], ['file', T('Music library')]], s.sound)}
      <p class="small muted" style="margin:8px 16px 0">${T('Plays when someone throws Jule or Aus with the first throw, and when you press the buzzer.')}</p></div>`
    + (s.sound === 'tone' ? group(T('iPhone tones'), TONES.map(o => button('tone', o.id, '', `<span class="grow">${esc(o.name)}</span>${o.id === s.tone ? icon('check', 'c-accent') : ''}`, pressed(o.id === s.tone))).join('')) : '')
    + (s.sound === 'file' ? group(T('Music library'), button('chooseFile', '', 'link', `${icon('note')}<span class="name">${s.fileName ? esc(s.fileName) : T('Choose song…')}</span>`)
      + (s.fileName ? button('testSound', '', 'link', icon('play') + T('Play')) : ''), T('The first seconds of the song are played. Songs must be downloaded to the iPhone.')) : '');
}

// ---------- Zeichnen ----------
// Startseite, zuletzt geöffnetes Spiel, Einstellungen
const tabs = () => [['home', 'grid', 'Games'], ...(ui.game ? [[ui.game, GAMES[ui.game].icon, GAMES[ui.game].short ?? GAMES[ui.game].title]] : []), ['settings', 'gear', 'Settings']];
const PAGES = { home: homePage, flip: flipPage, quando: quandoPage, jule: julePage, highest: () => scorePage('highest'), lowest: () => scorePage('lowest'), settings: settingsPage };
const SHEETS = { flip: flipSheet, quando: quandoSheet, score: scoreSheet, one: oneSheet, design: designSheet, halfIcon: halfIconSheet, stats: statsSheet, juleRound: juleRoundSheet, quick: quickSheet, juleStats: juleStatsSheet };

// Zeilen einer Liste zählen relativ zu ihrer Liste, damit sie beim Verschieben nicht abgeschnitten werden.
const spot = e => {
  const r = e.getBoundingClientRect(), list = e.closest('.box')?.getBoundingClientRect();
  return { x: r.x - (list?.x ?? 0), y: r.y - (list?.y ?? 0), width: r.width };
};
const rects = () => new Map([...document.querySelectorAll('#page [data-flip]')].map(e => [e.dataset.flip, spot(e)]));
/** Bewegt Elemente von ihrer alten Position zur neuen. */
function fly(before) {
  if (matchMedia('(prefers-reduced-motion:reduce)').matches) return;
  for (const e of document.querySelectorAll('#page [data-flip]')) {
    const a = before.get(e.dataset.flip), b = spot(e);
    if (!a || !b.width) continue;
    const dx = a.x - b.x, dy = a.y - b.y;
    if (Math.abs(dx) + Math.abs(dy) < 1) continue;
    const card = e.closest('.card');
    if (card && card !== e && Math.abs(dy) > 60) {
      card.classList.add('fly');
      setTimeout(() => card.classList.remove('fly'), 600);
    }
    e.animate([{ transform: `translate(${dx}px,${dy}px)` }, { transform: 'none' }], { duration: 550, easing: 'cubic-bezier(.3,1.35,.5,1)' });
  }
}

let shown = ''; // zuletzt gezeigte Seite, für Scrollposition und Animation
const scrolls = {};
function render() {
  setLanguage(db.settings.language);
  applyAppColor();
  applyMatDesign();
  const active = document.activeElement;
  const focus = active?.id ? '#' + CSS.escape(active.id)
    : active?.dataset?.a ? `[data-a="${active.dataset.a}"][data-v="${CSS.escape(active.dataset.v)}"]` : null;
  const caret = active?.matches?.('input[data-i]:not([type=checkbox])') ? active.selectionStart : null;

  if (GAMES[ui.tab]) ui.game = ui.tab;
  const key = ui.tab + JSON.stringify(ui.nav[ui.tab] ?? []), same = key === shown;
  if (!same) scrolls[shown] = scrollY;
  const before = same ? rects() : new Map();
  const p = PAGES[ui.tab](), el = $('#page');
  el.innerHTML = p.html;
  el.classList.toggle('has-fab', p.fab);
  el.classList.toggle('wide', p.wide);
  $('#tabs').innerHTML = `<div class="brand">${icon('dice')}<span>Spiele Notizblock</span></div>` + tabs().map(([id, i, label]) => button('tab', id, '', `${icon(i)}<span>${T(label)}</span>`, id === ui.tab ? 'aria-current="page"' : '')).join('');
  if (same) fly(before); else scrollTo(0, scrolls[key] ?? 0);
  shown = key;

  renderSheet();
  if (focus) {
    const again = document.querySelector(($('#sheet').open ? '#sheet ' : '') + focus);
    if (again && again !== document.activeElement) {
      again.focus({ preventScroll: true });
      if (caret !== null) again.setSelectionRange?.(caret, caret);
    }
  }
  saveUI();
  if (ui.tab === 'jule') animateMats();
}
let sheetShown = '';
function renderSheet() {
  const box = $('#sheet'), s = ui.sheet;
  if (!s) { if (box.open) box.close(); box.innerHTML = ''; sheetShown = ''; return; }
  const key = s.type + (s.sub ?? ''), top = key === sheetShown ? box.querySelector('.sheet-body')?.scrollTop : 0;
  const content = SHEETS[s.type](s);
  box.innerHTML = content.html;
  box.classList.toggle('half', !!content.half);
  if (!box.open) box.showModal();
  box.querySelector('.sheet-body').scrollTop = top ?? 0;
  sheetShown = key;
}
const openSheet = sheet => { ui.sheet = sheet; render(); };

/** Aktionsmenü oder Rückfrage. items: [Beschriftung, Icon, Funktion oder Webadresse, rot?] */
function menu(items, title = '', message = '') {
  const box = $('#menu');
  box.innerHTML = (title ? `<header><b>${esc(title)}</b>${message ? `<p>${esc(message)}</p>` : ''}</header>` : '')
    + items.map(([label, i, action, red]) => {
      const inner = `${i ? icon(i) : ''}<span class="name">${esc(label)}</span>`;
      return typeof action === 'string' ? `<a class="item" href="${esc(action)}" target="_blank" rel="noopener">${inner}</a>` : `<button type="button" class="item ${red ? 'del' : ''}">${inner}</button>`;
    }).join('')
    + `<button type="button" class="cancel">${T('Cancel')}</button>`;
  [...box.querySelectorAll('.item, .cancel')].forEach((b, n) => b.onclick = () => { box.close(); if (typeof items[n]?.[2] === 'function') items[n][2](); });
  box.showModal();
}
const confirmThen = (question, label, action, message) => menu([[label, '', action, true]], question, message);

// ---------- Spielregeln ----------
// Deutsche Anleitungen der Verlage und die meistgesehenen deutschen Regelvideos (Stand Dezember 2026)
const VOLL_FIES = ['https://www.kosmos.de/cdn/shop/files/4002051687595_Flip7_Voll_20fies_Manual_web.pdf', '6LSMGPEgyMs'];
const RULES = {
  original: ['https://fragkosmos.zendesk.com/hc/de/articles/19199172782364-Flip-7-Anleitung-DE-Art-Nr-685430', '9DVJ8saklbQ'],
  flipmas: ['https://www.kosmos.de/cdn/shop/files/4002051688158_Flip7-Flipmas_Anleitung_WEB.pdf', 'w2X6qew2V8s'],
  vengeance: VOLL_FIES, vengeanceBrutal: VOLL_FIES,
  quando: ['https://kendigmbh.de/wp-content/uploads/2024/01/Quando_SA_D.pdf', '3kYBjMhNFlk'],
  jule: ['https://de.wikibooks.org/wiki/W%C3%BCrfelspiele/_Schocken', 'UTr9zeqSe-0'],
};
const ruleItems = () => {
  const [rules, video] = RULES[ui.tab === 'flip' ? db.flip?.edition ?? ui.edition : ui.tab];
  return [[t('Game rules'), 'book', rules], [t('Explainer video on YouTube'), 'play', 'https://www.youtube.com/watch?v=' + video]];
};
const rulesBtn = () => roundBtn('rulesMenu', 'more', T('Game rules'));

// ---------- Aktionen ----------
const changeJule = change => { change(db.jule); save('jule'); render(); };
const closeSheet = () => { ui.sheet = null; render(); };
const upsert = (rounds, round) => {
  const i = rounds.findIndex(r => r.id === round.id);
  if (i < 0) rounds.push(round); else rounds[i] = round;
};
const editEntry = () => ui.sheet.round.entries[ui.sheet.sub] ??= newEntry();
const editQuandoEntry = () => ui.sheet.round.entries[ui.sheet.sub] ??= newQuandoEntry();
const flipIn = (array, value) => { const i = array.indexOf(value); if (i < 0) array.push(value); else array.splice(i, 1); };
/** Bleibt nur ein Spieler ohne Platz übrig, bekommt er den letzten freien. */
function fillLastPlace(players, places) {
  const missing = players.filter(p => places[p.id] == null), free = range(1, players.length).filter(x => !Object.values(places).includes(x));
  if (missing.length === 1 && free.length === 1) places[missing[0].id] = free[0];
}
const finishGame = s => {
  delete s.game.draft; // eine angefangene Runde zählt nicht
  s.evening ??= { id: uid(), startedAt: Date.now(), games: [] };
  s.evening.games.push({ id: uid(), finishedAt: Date.now(), game: s.game });
  s.game = null;
};
const giveShot = id => { Jule.addShot(db.jule, id); save('jule'); };
const setSetting = (key, value) => { db.settings[key] = value; save('settings'); render(); };
const resetDraft = tab => { ui.draft[tab] = emptyDraft(); };

const ACTIONS = {
  tab(v) { if (v === ui.tab) { ui.nav[v] = []; scrollTo({ top: 0, behavior: 'smooth' }); } ui.tab = v; render(); },
  home() { ui.tab = 'home'; render(); },
  back() { ui.nav[ui.tab].pop(); render(); },
  closeSheet,
  sheetBack() { delete ui.sheet.sub; delete ui.sheet.text; render(); },

  // Spielerliste
  addPlayer() {
    const e = { id: uid(), name: '' };
    ui.draft[ui.tab].push(e);
    render();
    document.getElementById('n-' + e.id).focus();
  },
  removePlayer(v) { ui.draft[ui.tab] = ui.draft[ui.tab].filter(e => e.id !== v); render(); },
  pickName(v) {
    menu([...suggestionsFor(v).map(n => [n, 'person', () => { ui.draft[ui.tab].find(e => e.id === v).name = n; render(); }]),
      [t('Forget saved players'), 'trash', ACTIONS.forgetAll, true]], t('Saved players'));
  },
  forgetName(v) { db.names = db.names.filter(n => n !== v); save('names'); render(); },
  forgetAll() {
    confirmThen(t('Forget all saved players?'), t('Forget saved players'), () => { db.names = []; save('names'); render(); });
  },

  // Nächste Runde, Spielende, Revanche – gleich für alle Spiele
  nextRound() {
    const score = { flip: ACTIONS.scoreHand, quando: ACTIONS.quandoHand }[ui.tab] ?? ACTIONS.scoreOne;
    score(missingPlayers(store().game ?? store())[0].id);
  },
  endGame() {
    const tab = ui.tab, s = store(), jule = tab === 'jule', g = s.game && !jule ? s.game : s;
    // Fehlt nur noch, wer geklopft hat, zählt die Runde mit.
    if (tab === 'quando' && g.draft && !missingPlayers(g).length) return ACTIONS.askKnocker('end');
    if (tab === 'quando' && quandoFinished(g)) return;
    const open = jule ? s.game.phase !== 'finished' && s.history.length : g.draft;
    menu([[t('Finish Game'), 'flag', () => {
      if (g === s) { s.ended = true; delete s.draft; } else finishGame(s);
      save(tab); render(); scrollTo(0, 0);
    }]], jule ? t('Finish after %lld games?', Jule.played(s)) : t('Finish this game after %lld rounds?', g.rounds.length),
      t('Everything is added up and shown in a final table.') + (open ? ' ' + t(jule ? 'The game in progress is not counted.' : 'The round in progress is not counted.') : ''));
  },
  /** Alles auf 0 mit denselben Spielern, ohne Eintrag in der Abendstatistik */
  resetGame() {
    const tab = ui.tab, jule = tab === 'jule';
    confirmThen(t('Set all scores to 0?'), t('Reset'), () => {
      if (jule) {
        db.jule = { ...newJuleSession(db.jule.players.map(p => p.name), db.jule.totalChips, db.jule.variant), startedAt: Date.now() };
        matOwners = [];
      } else {
        const g = store().game ?? store();
        g.rounds = []; delete g.draft; delete g.ended;
      }
      save(tab); render(); scrollTo(0, 0);
    }, t(jule ? 'The players stay. Lost games and rounds of beer are deleted too.' : 'The players stay. The rounds so far are deleted and not saved.'));
  },
  resume() {
    const s = store();
    if (s.ended) delete s.ended; else s.game = s.evening.games.pop().game;
    save(ui.tab); render(); scrollTo(0, 0);
  },
  finalRematch() {
    const tab = ui.tab;
    if (tab === 'jule') return ACTIONS.leaveJule(s => ({ ...newJuleSession(s.players.map(p => p.name), s.totalChips, s.variant), startedAt: Date.now() }));
    ({ flip: ACTIONS.flipRematch, quando: ACTIONS.quandoRematch }[tab] ?? ACTIONS.scoreRematch)();
    scrollTo(0, 0);
  },
  finalNew() {
    const tab = ui.tab;
    if (tab === 'jule') return ACTIONS.leaveJule(() => null);
    if (tab === 'flip' || tab === 'quando') db[tab] = null; else store().setup = true;
    save(tab); render(); scrollTo(0, 0);
  },
  leaveJule(next) {
    const open = Jule.openBeers(db.jule), go = () => { db.jule = next(db.jule); matOwners = []; save('jule'); render(); scrollTo(0, 0); };
    if (open) confirmThen(t('%lld rounds of beer are still open. Continue anyway?', open), t('Continue'), go); else go();
  },
  cancelSetup() { delete store().setup; save(ui.tab); render(); },

  // Flip 7
  edition(v) { ui.edition = v; render(); },
  target(v) { ui.target = Math.min(1000, Math.max(50, ui.target + v * 25)); render(); },
  startFlip() {
    const names = validNames('flip');
    if (names.length < 2) return;
    rememberNames(names);
    db.flip = { edition: ui.edition, target: ui.target, players: makePlayers(names), rounds: [] };
    resetDraft('flip'); save('flip'); render(); scrollTo(0, 0);
  },
  rulesMenu() { menu(ruleItems()); },
  flipMenu() {
    menu([...ruleItems(), [t('Reset'), 'undo', ACTIONS.resetGame, true],
      [t('New Game'), 'plus', () => confirmThen(t('Start a new game? The current scores will be lost.'), t('New Game'), () => { db.flip = null; save('flip'); render(); }), true]]);
  },
  flipRematch() { db.flip.rounds = []; db.flip.draft = null; delete db.flip.ended; save('flip'); render(); },
  scoreHand(v) { openSheet({ type: 'flip', quick: true, sub: v, round: clone(db.flip.draft ?? { id: uid(), entries: {} }) }); },
  saveHand(_, next) {
    const s = ui.sheet, g = db.flip, id = s.sub;
    editEntry();
    g.draft = clone(s.round);
    const following = next && nextPlayer(g, id);
    commitDraft(g);
    save('flip');
    if (!following) return closeSheet();
    delete s.text;
    s.sub = following.id;
    render();
  },
  nextHand() { ACTIONS.saveHand('', true); },
  closeRound() {
    const g = ui.tab === 'flip' ? db.flip : store().game, missing = missingPlayers(g);
    menu([[t('Finish round %lld', g.rounds.length + 1), 'check', () => {
      for (const p of missing) if (g.draft.entries) g.draft.entries[p.id] = newEntry(); else g.draft.points[p.id] = 0;
      commitDraft(g); save(ui.tab); render();
    }]], t('%@: not scored yet', names(missing)), t('Missing scores count as 0 points.'));
  },
  editFlip(v) { openSheet({ type: 'flip', round: clone(db.flip.rounds.find(r => r.id === v)) }); },
  saveFlip() { upsert(db.flip.rounds, ui.sheet.round); save('flip'); closeSheet(); },
  deleteFlip() {
    const id = ui.sheet.round.id;
    confirmThen(t('Delete this round?'), t('Delete Round'), () => { db.flip.rounds = db.flip.rounds.filter(r => r.id !== id); if (!db.flip.rounds.length) delete db.flip.ended; save('flip'); closeSheet(); });
  },
  hand(v) { ui.sheet.sub = v; render(); },
  manual(v) {
    const e = editEntry();
    delete ui.sheet.text;
    e.manual = v === '1' ? e.manual ?? handScore(e.hand, editionOf(db.flip.edition)) : null;
    render();
  },
  card(v) {
    const h = editEntry().hand, [set, raw] = v.split(':'), n = Number(raw);
    if (set === 'timesTwo' || set === 'divideByTwo' || set === 'giftCard') h[set] = !h[set];
    else if (set === 'wrapped') { h.wrapped = wrappedOf(h); flipIn(h.wrapped, n); }
    else flipIn(h[set], n);
    if (!h.numbers.includes(13)) h.secondThirteen = false;
    render();
  },

  // Quando
  quandoTarget(v) { ui.quandoTarget = Math.min(200, Math.max(20, ui.quandoTarget + v * 5)); render(); },
  startQuando() {
    const names = validNames('quando');
    if (names.length < 2) return;
    rememberNames(names);
    db.quando = { target: ui.quandoTarget, players: makePlayers(names), rounds: [] };
    resetDraft('quando'); save('quando'); render(); scrollTo(0, 0);
  },
  quandoMenu() {
    menu([...ruleItems(), [t('Reset'), 'undo', ACTIONS.resetGame, true],
      [t('New Game'), 'plus', () => confirmThen(t('Start a new game? The current scores will be lost.'), t('New Game'), () => { db.quando = null; save('quando'); render(); }), true]]);
  },
  quandoRematch() { db.quando.rounds = []; db.quando.draft = null; delete db.quando.ended; save('quando'); render(); },
  quandoHand(v) {
    // Sind alle eingetragen, gehört der Tipp schon zur nächsten Runde.
    if (db.quando.draft && !missingPlayers(db.quando).length) return ACTIONS.askKnocker(v);
    openSheet({ type: 'quando', quick: true, sub: v, round: clone(db.quando.draft ?? { id: uid(), entries: {}, knocker: null }) });
    $('#hand')?.focus();
  },
  editQuando(v) { openSheet({ type: 'quando', round: clone(db.quando.rounds.find(r => r.id === v)) }); },
  knocker(v) { ui.sheet.round.knocker = v || null; render(); },
  quandoManual(v) {
    const e = editQuandoEntry(), on = v === '1';
    delete ui.sheet.text;
    ui.quandoManual = on;
    e.manual = on ? e.manual ?? sum(e.cards) : null;
    render();
    $('#hand')?.focus();
  },
  quandoCard(v) { editQuandoEntry().cards.push(Number(v)); render(); },
  quandoRemove(v) { const c = editQuandoEntry().cards; c.splice(c.indexOf(Number(v)), 1); render(); },
  saveHandQ(_, next) {
    const s = ui.sheet, g = db.quando, id = s.sub;
    if (s.text !== undefined && parseHand(s.text) === null) return;
    editQuandoEntry();
    g.draft = clone(s.round);
    save('quando');
    const following = next && nextPlayer(g, id);
    if (following) return ACTIONS.quandoHand(following.id);
    closeSheet();
    if (!missingPlayers(g).length) ACTIONS.askKnocker();
  },
  nextHandQ() { ACTIONS.saveHandQ('', true); },
  /** Erst mit der Antwort steht die Wertung fest; „Abbrechen“ lässt die Runde offen. */
  askKnocker(next) {
    const g = db.quando, finish = id => {
      g.draft.knocker = id; commitDraft(g); save('quando'); render();
      if (next === 'end') ACTIONS.endGame();
      else if (next && !quandoFinished(g)) ACTIONS.quandoHand(next);
    };
    menu([...g.players.map(p => [`${p.name} (${quandoHand(g.draft.entries[p.id])})`, 'person', () => finish(p.id)]),
      [t('Nobody (only zeros in hand)'), '', () => finish(null)]], t('Who knocked?'), t('5 penalty points if someone else has as few or fewer points.'));
  },
  saveQuando() { upsert(db.quando.rounds, ui.sheet.round); save('quando'); closeSheet(); },
  deleteQuando() {
    const id = ui.sheet.round.id;
    confirmThen(t('Delete this round?'), t('Delete Round'), () => { db.quando.rounds = db.quando.rounds.filter(r => r.id !== id); if (!db.quando.rounds.length) delete db.quando.ended; save('quando'); closeSheet(); });
  },

  // Punktespiele
  startScore() {
    const names = validNames(ui.tab);
    if (names.length < 2) return;
    rememberNames(names);
    // Wer heute schon mitgespielt hat, behält seine Siege in der Abendstatistik.
    const s = store(), known = s.evening ? eveningPlayers(s.evening) : [];
    const players = makePlayers(names).map(p => {
      const i = known.findIndex(k => sameName(k.name, p.name));
      return i < 0 ? p : known.splice(i, 1)[0];
    });
    delete s.setup;
    s.game = { mode: ui.tab, players: clone(players), rounds: [], chefDepp: ui.tab === 'lowest' && db.settings.chefDepp };
    resetDraft(ui.tab); save(ui.tab); render(); scrollTo(0, 0);
  },
  scoreMenu() {
    const s = store(), running = !!s.game;
    const newEvening = [t('New Evening'), 'moon', () => confirmThen(
      t(running ? 'Start a new evening? The running game is discarded; finished games stay saved under past evenings.' : 'End this evening? It stays saved under past evenings.'),
      t('New Evening'), () => {
        if (s.evening?.games.length) s.archive.unshift(s.evening);
        s.evening = s.game = null;
        delete s.setup;
        ui.nav[ui.tab] = [];
        save(ui.tab); render();
      }), true];
    menu(running ? [[t('Rematch (same players)'), 'redo', ACTIONS.scoreRematch], [t('Reset'), 'undo', ACTIONS.resetGame, true], newEvening] : [newEvening]);
  },
  scoreRematch() {
    const s = store(), from = s.game ?? s.evening.games.at(-1).game;
    if (s.game?.rounds.length) finishGame(s);
    s.game = { mode: from.mode, players: clone(from.players), rounds: [], chefDepp: from.chefDepp };
    save(ui.tab); render(); scrollTo(0, 0);
  },
  scoreStats() { openSheet({ type: 'stats' }); },
  openEvening(v) { (ui.nav[ui.tab] ??= []).push({ evening: v }); render(); },
  deleteEvening(v) {
    confirmThen(t('Delete this evening?'), t('Delete evening'), () => { const s = store(); s.archive = s.archive.filter(e => e.id !== v); save(ui.tab); render(); });
  },
  openGame(v) {
    const [evening, game] = v.split(':');
    if (ui.sheet) ui.sheet.sub = game; else (ui.nav[ui.tab] ??= []).push({ evening, game });
    render();
  },
  scoreOne(v) {
    openSheet({ type: 'one', player: v, text: String(store().game.draft?.points[v] ?? '') });
    $('#one')?.focus();
  },
  saveOne(_, next) {
    const s = ui.sheet, g = store().game, n = parsePoints(s.text);
    if (n === null) return;
    g.draft ??= { id: uid(), points: {} };
    g.draft.points[s.player] = n;
    const following = next && nextPlayer(g, s.player);
    commitDraft(g);
    save(ui.tab);
    if (following) ACTIONS.scoreOne(following.id); else closeSheet();
  },
  nextOne() { ACTIONS.saveOne('', true); },
  setPlace(v) {
    const g = store().game, points = (g.draft ??= { id: uid(), points: {} }).points;
    points[ui.sheet.player] = Number(v);
    fillLastPlace(g.players, points);
    commitDraft(g);
    save(ui.tab); closeSheet();
  },
  editScore(v) {
    const r = store().game.rounds.find(x => x.id === v);
    openSheet({ type: 'score', id: v, places: { ...r.points }, texts: Object.fromEntries(Object.entries(r.points).map(([k, n]) => [k, String(n)])) });
  },
  place(v) {
    const [id, n] = v.split(':');
    ui.sheet.places[id] = Number(n);
    fillLastPlace(store().game.players, ui.sheet.places);
    render();
  },
  sign(v) {
    const flip = text => /^\s*[-−–]/.test(text) ? text.replace(/^\s*[-−–]/, '') : '-' + text.trim().replace(/^\+/, '');
    const input = v === 'manual' || v === 'one' ? $('#' + v) : document.getElementById('p-' + v);
    input.value = flip(input.value);
    input.dispatchEvent(new Event('input', { bubbles: true }));
    input.focus();
  },
  saveScore() {
    const s = ui.sheet, g = store().game;
    if (!scoreRoundValid(s)) return;
    upsert(g.rounds, { id: s.id, points: Object.fromEntries(g.players.map(p => [p.id, g.chefDepp ? s.places[p.id] : parsePoints(s.texts[p.id])])) });
    save(ui.tab); closeSheet();
  },
  deleteScore() {
    const id = ui.sheet.id, g = store().game;
    confirmThen(t('Delete this round?'), t('Delete Round'), () => { g.rounds = g.rounds.filter(r => r.id !== id); save(ui.tab); closeSheet(); });
  },

  // Jule
  variant(v) { ui.variant = v; render(); },
  mats(v) { ui.mats = Math.min(30, Math.max(7, ui.mats + Number(v))); render(); },
  startJule() {
    const names = validNames('jule');
    if (names.length < 2) return;
    rememberNames(names);
    matOwners = [];
    db.jule = { ...newJuleSession(names, ui.mats, ui.variant), startedAt: Date.now() };
    resetDraft('jule'); save('jule'); render(); scrollTo(0, 0);
  },
  juleMenu() {
    menu([...ruleItems(), [t('Beer mat design'), 'mug', ACTIONS.openDesign], [t('Symbol for lost halves'), db.settings.halfIcon, ACTIONS.openHalfIcon], [t('Sound'), 'speaker', () => { ui.nav.settings = ['sound']; ui.tab = 'settings'; render(); }],
      [t('Restart current game'), 'redo', () => changeJule(Jule.next)], [t('Reset'), 'undo', ACTIONS.resetGame, true],
      [t('New Evening'), 'moon', () => confirmThen(t('Start a new evening? All games and the statistics will be deleted.'), t('New Evening'),
        () => { db.jule = null; matOwners = []; save('jule'); render(); }), true]]);
  },
  juleStats() { openSheet({ type: 'juleStats' }); },
  juleUndo() { changeJule(Jule.undo); },
  juleNext() { changeJule(Jule.next); },
  drink(v) { changeJule(s => Jule.drinkShot(s, v)); },
  juleRound() { openSheet({ type: 'juleRound', rolls: {}, receiver: null, source: Jule.pot(db.jule) > 0 ? 'pot' : null, amount: null, shots: [] }); },
  quick(v) {
    const givers = Jule.pot(db.jule) > 0 ? [] : Jule.active(db.jule).filter(p => p.id !== v);
    openSheet({ type: 'quick', receiver: v, giver: givers.length === 1 ? givers[0].id : null, shots: 0 });
  },
  entryMode(v) { setSetting('entryMode', v); },
  die(v) {
    const [id, i] = v.split(':'), r = ui.sheet.rolls[id] ??= { dice: [0, 0, 0], rolls: 1 };
    r.dice[i] = r.dice[i] % 6 + 1;
    render();
  },
  rolls(v) {
    const [id, n] = v.split(':');
    (ui.sheet.rolls[id] ??= { dice: [0, 0, 0], rolls: 1 }).rolls = Number(n);
    render();
  },
  receiver(v) {
    const s = ui.sheet;
    s.receiver = v;
    if (s.source === v) s.source = null;
    render();
  },
  source(v) {
    const s = ui.sheet;
    s.source = v;
    if (s.amount !== 'aus' && Number(s.amount) > sourceMax(v)) s.amount = null;
    render();
  },
  amount(v) { ui.sheet.amount = v; if (matsComplete(ui.sheet)) ACTIONS.saveJule(); else render(); },
  buzzer() {
    Sound.play(db.settings);
    menu(db.jule.players.map(p => [p.name, '', () => { giveShot(p.id); ui.sheet?.shots.push(p.name); render(); }]), t('Who gets the shot glass?'));
  },
  saveJule() {
    const s = ui.sheet, j = db.jule;
    if (db.settings.entryMode === 'throws') {
      const d = juleDecision(s);
      if (!d) return;
      const earners = shotEarners(s);
      Jule.record(j, d.best, d.winner, d.loser);
      // Ohne eigenen Rückgängig-Schritt: einmal „Rückgängig“ nimmt die ganze Runde zurück.
      earners.forEach(id => Jule.addShot(j, id, false));
      if (earners.length) Sound.play(db.settings);
    } else {
      if (!matsComplete(s)) return;
      if (s.amount === 'aus') Jule.giveAll(j, s.receiver);
      else Jule.transfer(j, Number(s.amount), s.source, s.receiver);
    }
    save('jule'); closeSheet();
  },
  giver(v) { ui.sheet.giver = v; render(); },
  give(v) {
    const s = ui.sheet, j = db.jule;
    if (v === 'aus') Jule.giveAll(j, s.receiver);
    else Jule.transfer(j, Number(v), Jule.pot(j) > 0 ? 'pot' : s.giver, s.receiver);
    save('jule'); closeSheet();
  },
  quickShot() { Sound.play(db.settings); giveShot(ui.sheet.receiver); ui.sheet.shots++; render(); },
  beer(v) {
    const b = db.jule.beers.find(x => x.id === v);
    b.given = !b.given;
    justGiven = b.given ? v : null;
    save('jule'); render();
    justGiven = null;
  },

  openHalfIcon() { openSheet({ type: 'halfIcon' }); },
  halfIcon(v) { setSetting('halfIcon', v); },
  openDesign() { openSheet({ type: 'design' }); },
  appColor(v) { setSetting('appColor', v); },
  matDesign(v) { setSetting(...v.split(':')); },

  // Ton
  soundSettings() { ui.nav.settings = ['sound']; render(); },
  sound(v) { setSetting('sound', v); },
  tone(v) { setSetting('tone', v); Sound.playTone(v); },
  testSound() { Sound.play(db.settings); },
  chooseFile() {
    const input = Object.assign(document.createElement('input'), { type: 'file', accept: 'audio/*' });
    input.onchange = async () => {
      const file = input.files[0];
      if (!file) return;
      try { await Sound.store(file); setSetting('fileName', file.name); }
      catch { menu([], t('The file could not be saved.')); }
    };
    input.click();
  },
};

const INPUTS = {
  name(e, v) {
    ui.draft[ui.tab].find(x => x.id === v).name = e.value;
    $('#start').disabled = validNames(ui.tab).length < 2;
  },
  points(e, v) {
    ui.sheet.texts[v] = e.value;
    e.classList.toggle('bad', parsePoints(e.value) === null);
    $('#save').disabled = !scoreRoundValid(ui.sheet);
  },
  one(e) {
    ui.sheet.text = e.value;
    const bad = parsePoints(e.value) === null;
    e.classList.toggle('bad', bad);
    $('#save').disabled = $('#next').disabled = bad;
  },
  manualText(e) {
    const n = parsePoints(e.value);
    ui.sheet.text = e.value;
    e.classList.toggle('bad', n === null);
    if (n !== null) $('#score').textContent = editEntry().manual = n;
  },
  quandoText(e) {
    const n = parseHand(e.value);
    ui.sheet.text = e.value;
    e.classList.toggle('bad', n === null);
    for (const b of [$('#save'), $('#next')]) if (b) b.disabled = n === null;
    if (n !== null) $('#score').textContent = editQuandoEntry().manual = n;
  },
  busted(e) { editEntry().hand.busted = e.checked; render(); },
  second13(e) { editEntry().hand.secondThirteen = e.checked; render(); },
  penalty(e) { editEntry().hand.penaltyTarget = e.value || null; render(); },
  chefDepp(e) { setSetting('chefDepp', e.checked); },
  setting(e, v) { setSetting(v, e.value); },
};

document.addEventListener('click', e => {
  const el = e.target.closest('[data-a]');
  if (el && !el.disabled) ACTIONS[el.dataset.a](el.dataset.v);
});
document.addEventListener('input', e => {
  const el = e.target;
  if (!el.dataset.i) return;
  INPUTS[el.dataset.i](el, el.dataset.v);
  saveUI();
});
// Eingabetaste springt zum nächsten Feld, am Ende schließt sie die Tastatur.
document.addEventListener('keydown', e => {
  if (e.key !== 'Enter' || !e.target.matches('input[data-i]:not([type=checkbox])')) return;
  e.preventDefault();
  if (e.target.id === 'one') return ACTIONS.nextOne();
  if (e.target.id === 'hand' && ui.sheet.quick) return ACTIONS.nextHandQ();
  const all = [...document.querySelectorAll(`input[data-i="${e.target.dataset.i}"]`)], next = all[all.indexOf(e.target) + 1];
  if (next) { next.focus(); next.select(); } else e.target.blur();
});
$('#sheet').addEventListener('cancel', e => { if (e.target === e.currentTarget) { e.preventDefault(); closeSheet(); } });
$('#menu').addEventListener('click', e => { if (e.target === e.currentTarget) e.currentTarget.close(); });
// In einem zweiten Fenster geändert: Stand übernehmen.
addEventListener('storage', e => {
  if (!DATA_KEYS.some(k => e.key === 'notizblock.' + k)) return;
  loadData();
  ui.sheet = null;
  render();
});

// ---------- Start ----------
loadData();
if (ui.sheet && !(ui.sheet.type in SHEETS)) ui.sheet = null;
if (ui.sheet && !(ui.tab === 'highest' || ui.tab === 'lowest' ? ui.sheet.type === 'stats' ? store().evening : ui.sheet.type === 'design' || store().game : db[ui.tab])) ui.sheet = null;
if (db.jule) matOwners = reassignMats([], db.jule);
render();
Sound.load();
if ('serviceWorker' in navigator && window.isSecureContext && !/claude/.test(location.hostname))
  navigator.serviceWorker.register('sw.js').catch(() => {});
