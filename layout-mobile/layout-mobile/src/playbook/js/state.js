/* @frag src/playbook/js/state.js — header (PORT contract), icons, data D, Playbook API (reasons/get/notes/onChange). Shares the closure of the playbook IIFE (built by build.py, not loadable alone). defines: IC ic esc T C */
/* playbook.js (Playbook page, beta version)
   PORT for other pages (no Playbook UI needed):
   Playbook.reasons() -> [{id, type:'model'|'logic', name, desc, imgs:[{src|svg}]}]   Journal: "choose reason"
   Playbook.get(id)   -> one item or undefined. A reason can be deleted, so the caller must handle undefined.
   Playbook.notes()   -> [{id, type:'note', name, desc}]                              Overview: reminders (notes are not reasons)
   Playbook.onChange(fn) -> unsubscribe function. fn runs after every add / edit / delete.
   shortcut: data lives in memory (like the journal demo data), upload images are not downscaled. Upgrade when pages are merged. */
  const IC = {
    layers: '<path d="m12 2-10 5 10 5 10-5z"/><path d="m2 17 10 5 10-5"/><path d="m2 12 10 5 10-5"/>',
    bulb: '<path d="M15 14c.2-1 .7-1.7 1.5-2.5 1-.9 1.5-2.2 1.5-3.5A6 6 0 0 0 6 8c0 1 .2 2.2 1.5 3.5.7.7 1.3 1.5 1.5 2.5"/><path d="M9 18h6"/><path d="M10 22h4"/>',
    note: '<path d="M15.5 3H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V8.5z"/><path d="M15 3v6h6"/>',
    chev: '<path d="m9 18 6-6-6-6"/>',
    plus: '<path d="M5 12h14"/><path d="M12 5v14"/>',
    x: '<path d="M18 6 6 18"/><path d="m6 6 12 12"/>',
    bell: '<path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9"/><path d="M10.3 21a1.94 1.94 0 0 0 3.4 0"/>',
    img: '<path d="M16 5h6"/><path d="M19 2v6"/><path d="M21 11.5V19a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h7.5"/><path d="m21 15-3.086-3.086a2 2 0 0 0-2.828 0L6 21"/><circle cx="9" cy="9" r="2"/>'
  };
  const ic = n => '<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + IC[n] + '</svg>';
  const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;');
  const $ = id => document.getElementById('pb-' + id), body = document.body;
  const T = ['model', 'logic', 'notes'], MAX = 6;
  const C = {
    model: { ic: 'layers', label: 'Model', one: 'model', type: 'model', img: 1, n: ['Name', 'e.g. Liquidity sweep reversal'], d: ['Description', 'How does this model play out?'] },
    logic: { ic: 'bulb', label: 'Logic', one: 'logic', type: 'logic', img: 1, n: ['Name', 'e.g. Wait for the close'], d: ['Tip', 'The tip, in a sentence or two'] },
    notes: { ic: 'note', label: 'Notes', one: 'note', type: 'note', img: 0, n: ['Title', 'e.g. Protect the first loss'], d: ['Advice', 'Advice to remind yourself'] }
  };
