supabase.js = @supabase/supabase-js 2.119.0, UMD build (MIT), copied from `dist/umd/supabase.js` of the npm package.
Update: `npm pack @supabase/supabase-js@<version>`, extract, replace this file, run `python3 tests/data.py`. Pick a version at least 3 weeks old.
build.py copies it to dist/vendor/ only when Supabase is configured.
