/* src/app/nav-init.js — NavInit('m'): mounts the nav, calls Pages.show on change */
window.NavInit = function (size) {
  let prev = 0;
  const nav = NavBar.mount(document.getElementById('nav'), { items: NAV_ITEMS, size, onChange: (i, item) => { Toast.show(item, i > prev ? 1 : -1, i); prev = i; Pages.show(i); }, onReselect: (i, item) => Toast.show(item, 1, i) });

  const host = document.getElementById('settings');
  const settings = NavBar.mount(host, { items: [NAV_SETTINGS], size });
  settings.el.setAttribute('aria-label', 'Settings');

  // press feedback (spring): tile shrinks instantly on PRESS (not on release), release = elastic bounce; indicator presses along
  const wire = root => {
    const fx = IndFx(root.querySelector('.nb-ind'));
    root.querySelectorAll('.nb-tile').forEach(t => Press(t, { scale: .86, down: () => fx.press(true), up: () => fx.press(false) }));
    return fx;
  };
  Toast.fx = wire(document.querySelector('#nav .nb'));
  wire(host.querySelector('.nb'));

  let t;
  settings.el.addEventListener('click', () => {
    host.classList.add('lit');
    Sheet.open();
    clearTimeout(t);
    t = setTimeout(() => host.classList.remove('lit'), 700);
  });

  return { nav, settings };
};

NavInit('m');
  
