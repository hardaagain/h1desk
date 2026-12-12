/* src/app/wiring.js — WIRING: connects pages (Overview <- Playbook notes + Journal trades; Analytics <- Journal) */
/* WIRING: all pages connected here. Notes <- Playbook, trades <- Journal, albums <- Journal. */
Overview.setSource({ get notes() { return Playbook.notes(); }, get trades() { return Journal.trades(); } });
Dreams.setSource({ get trades() { return Journal.trades(); } });
Analytics.setSource({ albums: Journal.albums, trades: Journal.trades });
Playbook.setSource({ get trades() { return Journal.trades(); } });   // model cards show win / loss of the trades tagged with them
Journal.onChange(() => Playbook.sync());
