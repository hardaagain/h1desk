/* src/settings/settings.js — Settings sheet content: account, sync, reload, background */
/* SETTINGS content (beta): fills the empty .sh-body of the sheet.
   shortcut: Sync = Data.flush() when Supabase is on, else simulated (1.2 s), Account is a stub (press feedback only), upgrade both when the real screens/API exist. */
(function () {
  const IC = {
    user: '<path d="M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/>',
    cloud: '<path d="M17.5 19H9a7 7 0 1 1 6.71-9h1.79a4.5 4.5 0 1 1 0 9Z"/>',
    reload: '<path d="M21 12a9 9 0 1 1-9-9c2.52 0 4.93 1 6.74 2.74L21 8"/><path d="M21 3v5h-5"/>',
    image: '<rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="9" cy="9" r="2"/><path d="m21 15-3.09-3.09a2 2 0 0 0-2.82 0L6 21"/>',
    next: '<path d="m9 18 6-6-6-6"/>',
    trash: '<path d="M3 6h18"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6"/><path d="M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/>'
  };
  const svg = k => '<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + IC[k] + '</svg>';
  const KEY = 'lm-bgimg';
  const load = () => { try { return localStorage.getItem(KEY); } catch (e) { return null; } };
  const save = v => { try { v ? localStorage.setItem(KEY, v) : localStorage.removeItem(KEY); return true; } catch (e) { return false; } };

  const row = (id, ico, name, sub, tr) => '<button class="row" type="button" id="st-' + id + '"><span class="ti">' + svg(ico) + '</span><span class="tx"><span class="nm">' + name + '</span><span class="sb">' + sub + '</span></span>' + tr + '</button>';
  const chv = '<span class="chv">' + svg('next') + '</span>';
  const pill = t => '<span class="pl">' + t + '</span>';
  const body = document.querySelector('.sh-body');
  body.innerHTML = '<div id="st">'
    + '<section><h3 class="gl">Account</h3><div class="grp">' + row('acc', 'user', 'Account settings', 'Profile &amp; security', chv) + '</div></section>'
    + '<section><h3 class="gl">Data</h3><div class="grp">'
    + row('sync', 'cloud', 'Sync', 'Never synced', pill('Sync') + '<span class="sp" aria-hidden="true"></span>')
    + row('reload', 'reload', 'Reload', 'Reload the page', pill('Reload'))
    + '</div></section>'
    + '<section><h3 class="gl">Appearance</h3><div class="grp">'
    + '<div class="pw"><button class="pre" id="st-bg" type="button" aria-label="Choose a background image"><span class="em">' + svg('image') + '<span>Choose image</span></span><span class="bd">' + svg('image') + 'Change</span></button></div>'
    + '<div class="cap" id="st-bn">Default</div>'
    + row('bgx', 'trash', 'Remove background', 'Back to default', '')
    + '</div><input id="st-file" type="file" accept="image/*" hidden></section></div>';

  // background: user picks an image -> shrunk to 1600px JPEG -> <body> background, saved in localStorage (if it fits)
  const bg = body.querySelector('#st-bg'), bgx = body.querySelector('#st-bgx'), file = body.querySelector('#st-file'), cap = body.querySelector('#st-bn');
  bgx.classList.add('dg');
  Press(bg, { scale: .98 });
  const apply = (u, note) => {
    const v = u ? 'url("' + u + '")' : '';
    document.body.style.backgroundImage = v;
    document.body.classList.toggle('has-bg', !!u);
    bg.style.backgroundImage = v;
    bg.classList.toggle('has', !!u);
    bgx.hidden = !u;
    cap.textContent = u ? (note || 'Custom image') : 'Default';
  };
  const fit = f => new Promise((ok, no) => {
    const r = new FileReader();
    r.onerror = no;
    r.onload = () => {
      const im = new Image();
      im.onerror = no;
      im.onload = () => {
        const k = Math.min(1, 1600 / Math.max(im.naturalWidth, im.naturalHeight)), c = document.createElement('canvas');
        c.width = Math.round(im.naturalWidth * k); c.height = Math.round(im.naturalHeight * k);
        c.getContext('2d').drawImage(im, 0, 0, c.width, c.height);
        ok(c.toDataURL('image/jpeg', .85));
      };
      im.src = r.result;
    };
    r.readAsDataURL(f);
  });
  bg.addEventListener('click', () => file.click());
  file.addEventListener('change', () => {
    const f = file.files[0]; file.value = '';
    if (!f) return;
    fit(f).then(u => apply(u, save(u) ? '' : 'Used for this session only, too large to save'), () => { cap.textContent = 'Couldn\'t read the image'; });
  });
  bgx.addEventListener('click', () => { save(null); apply(null); });
  apply(load());

  body.querySelectorAll('button.row').forEach(b => Press(b, { scale: .97 }));

  // sync: simulated run, one at a time
  const sync = body.querySelector('#st-sync'), ss = sync.querySelector('.sb');
  let busy = false;
  sync.addEventListener('click', () => {
    if (busy) return;
    busy = true; sync.classList.add('busy'); ss.textContent = 'Syncing…';
    (window.Data && Data.on ? Data.flush() : new Promise(r => setTimeout(r, 1200))).then(() => 'Last synced ', () => 'Sync failed ').then(t => {
      const d = new Date(), p = n => String(n).padStart(2, '0');
      busy = false; sync.classList.remove('busy'); ss.textContent = t + p(d.getHours()) + ':' + p(d.getMinutes());
    });
  });

  // reload: icon turns once, then the page reloads (background survives via localStorage)
  body.querySelector('#st-reload').addEventListener('click', e => {
    const calm = Spr.calm.matches;
    if (!calm) e.currentTarget.querySelector('.ti svg').animate({ transform: ['rotate(0)', 'rotate(360deg)'] }, { duration: 450, easing: 'cubic-bezier(.22,1,.36,1)' });
    setTimeout(() => location.reload(), calm ? 0 : 350);
  });
})();
