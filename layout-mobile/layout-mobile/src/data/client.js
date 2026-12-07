/* src/data/client.js — Data.on = Supabase is configured (window.__ENV is injected by build.py); Db = the client. Without it the app runs on in-memory demo data. */
window.Data = { on: !!(window.__ENV && window.__ENV.url && window.__ENV.key && window.supabase) };
if (Data.on) window.Db = supabase.createClient(window.__ENV.url, window.__ENV.key);
