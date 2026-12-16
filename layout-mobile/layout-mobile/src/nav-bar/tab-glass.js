/* src/nav-bar/tab-glass.js — floating glass tab bars for every page (Desk/Dreams, Trade/Album, Model/Logic/Notes, Win rate/Equity/Calendar). Defines: TabGlass */
/* The page keeps owning its tabs: its own segmented control stays in the DOM as an invisible spacer and click target, and all page code (aria-selected, tab switching, the + buttons) is untouched.
   This file adds a floating glass bar per page (NavBar.mount in labels mode, so the same indicator animation, press feedback and drag as the bottom nav) that
     - mirrors the real tabs (labels, icons, which one is selected, whether the + button shows, dim while cards are selected),
     - forwards a tap / drag-release on a glass tab to a click on the real tab, then re-syncs from the page (so a refusal, e.g. Journal busy, slides the indicator back).
   The glass itself (tint, rim, domes, indicator, drag lens) is drawn by the glass engines like the nav bar: they pick up every `.tab-host .nb`. Without an engine the bars keep the CSS .nb look. */
window.TabGlass = (function () {
  const PAGES = [                                              // n = number of tabs (fixed per page, the engines need the tiles at start-up)
    { id: 'pg-overview', n: 2, seg: '.ov-seg', tab: '.ov-tbn', add: '#ov-add', addOn: pg => !!pg.querySelector('.ov-seg.on'), dim: ['hold', 'sel'] },
    { id: 'pg-journal', n: 2, seg: '.seg', tab: '.tbn', add: '#j-tg', dim: ['hold', 'sel'] },
    { id: 'pg-playbook', n: 3, seg: '.pb-seg', tab: '.pb-tbn', add: '#pb-add', dim: ['hold', 'sel'] },
    { id: 'pg-analytics', n: 3, seg: '.an-seg', tab: '.an-tbn', dim: ['cfocus'] }
  ];
  const root = document.documentElement, host = document.createElement('div');
  host.className = 'tab-host'; document.body.append(host);
  const groups = [];

  function wire(nb) {                                          // press feedback, same as the nav
    const fx = IndFx(nb.el.querySelector('.nb-ind'));
    nb.el.querySelectorAll('.nb-tile').forEach(t => Press(t, { scale: .86, down: () => fx.press(true), up: () => fx.press(false) }));
  }
  function build(spec) {
    const pg = document.getElementById(spec.id); if (!pg) return;
    const g = document.createElement('div'); g.className = 'tg'; g.dataset.page = spec.id; host.append(g);
    const tabsW = document.createElement('div'); tabsW.className = 'tg-tabs'; g.append(tabsW);
    let realTabs = () => [...pg.querySelectorAll(spec.seg + ' ' + spec.tab)];
    const tabs = NavBar.mount(tabsW, {
      size: 's', labels: true, items: Array.from({ length: spec.n }, () => ({ label: '', html: '' })),
      onChange: i => { const r = realTabs()[i]; r && r.click(); requestAnimationFrame(sync) }       // the page decides; sync() puts the indicator where the page ended up
    });
    tabs.el.setAttribute('aria-label', pg.getAttribute('aria-label') + ' tabs');
    wire(tabs);
    let add = null, addW = null;
    if (spec.add) {
      addW = document.createElement('div'); addW.className = 'tg-add'; g.append(addW);
      add = NavBar.mount(addW, { size: 's', items: [{ label: 'Add', icon: '' }] });
      add.el.classList.add('tga'); wire(add);
      const tile = add.el.querySelector('.nb-tile'); let t;
      tile.addEventListener('click', () => {                    // like the settings button: the indicator only flashes
        const r = pg.querySelector(spec.add); r && r.click();
        addW.classList.add('lit'); clearTimeout(t); t = setTimeout(() => addW.classList.remove('lit'), 700);
      });
    }
    function sync() {
      const rt = realTabs();
      g.classList.toggle('on', !pg.hidden);
      g.classList.toggle('dim', spec.dim.some(c => pg.classList.contains(c)));
      if (addW) addW.classList.toggle('open', spec.addOn ? spec.addOn(pg) : true);
      if (addW && !addW.classList.contains('open')) addW.setAttribute('inert', ''); else addW && addW.removeAttribute('inert');
      if (rt.length !== spec.n) return;
      const tiles = tabs.el.querySelectorAll('.nb-tile');
      rt.forEach((r, i) => {
        if (tiles[i].innerHTML !== r.innerHTML) { tiles[i].innerHTML = r.innerHTML; tiles[i].setAttribute('aria-label', r.textContent.trim()) }
      });
      const sel = rt.findIndex(r => r.getAttribute('aria-selected') === 'true');
      if (sel >= 0 && sel !== tabs.index) tabs.select(sel, !firstSync);
      else if (sel >= 0) tiles[sel].setAttribute('aria-selected', 'true');
      if (add) {
        const r = pg.querySelector(spec.add), tile = add.el.querySelector('.nb-tile');
        if (r && tile.innerHTML !== r.innerHTML) { tile.innerHTML = r.innerHTML; tile.setAttribute('aria-label', r.getAttribute('aria-label') || 'Add') }
      }
      firstSync = false;
    }
    let firstSync = true, q = 0;
    const later = () => { if (!q) q = requestAnimationFrame(() => { q = 0; sync() }) };
    new MutationObserver(later).observe(pg, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ['aria-selected', 'class', 'hidden', 'inert'] });
    sync();
    groups.push({ spec, g, tabs, add, addW, sync });
  }
  PAGES.forEach(build);
  root.classList.add('tg-on');                                  // hides the pages' own segmented controls (they stay as spacers)
  new ResizeObserver(() => groups.forEach(x => x.sync())).observe(document.body);
  // what the glass engines draw: every tab bar and + bar, with the wrappers whose opacity/visibility fades them (page change, dim, + collapse)
  const surfaces = () => groups.flatMap(x => [{ el: x.tabs.el, wraps: [x.g], pill: x.tabs.el.querySelector('.nb-ind') }, x.add && { el: x.add.el, wraps: [x.addW, x.g], pill: x.add.el.querySelector('.nb-ind') }].filter(Boolean));
  return { host, groups, surfaces };
})();
