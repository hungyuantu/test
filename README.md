# Goldilocks Probe

```sh
npm install
npm run setup
npm run bench
npm run stats
```

```sh
SCALE=1.002 npm run bench
SCALE=1.004 EPS=3 npm run bench
ENGINES=webkit npm run bench
FONTS=georgia,system npm run bench
DPRS=1,2 WIDTHS=358,680 npm run bench
STYLES=0 npm run bench
```

Texts are from Project Gutenberg (public domain). Latin Modern Roman is under the GUST Font License; EB Garamond, Source Serif 4 and Inter are under the SIL Open Font License (see data/fonts).
