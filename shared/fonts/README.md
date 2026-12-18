Space Grotesk (variable, weight 300-700, latin subset), SIL Open Font License 1.1 (see OFL.txt). Source: npm @fontsource-variable/space-grotesk, files/space-grotesk-latin-wght-normal.woff2.
build.py inlines it into index.html (base64), so there is no extra request and it also works from file://.
To change the font of the whole app: put another woff2 here, then in shared/fonts.css change the file name after "@font:" and the name in --font.
