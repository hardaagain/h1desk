Geist (variable, weight 100-900, latin subset), SIL Open Font License 1.1 (see OFL.txt). Source: npm @fontsource-variable/geist 5.3.1, files/geist-latin-wght-normal.woff2.
build.py inlines it into index.html (base64), so there is no extra request and it also works from file://.
To change the font of the whole app: put another woff2 here, then in src/layout/fonts.css change the file name after "@font:" and the name in --font.
Candidates I compared in the real UI: Inter, Manrope, DM Sans (all OFL, @fontsource-variable/<name>).
