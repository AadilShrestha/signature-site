# Other people's software

None of it is included in this folder. `npm install` and three of the tools fetch it from its official packages, and it comes under its owners' terms, not ours. Checked 2026-12-21. This is a summary, not legal advice; read the terms before you rely on them.

| What | Fetched by | Ends up in a client's site? | Terms |
|---|---|---|---|
| GSAP, with ScrollTrigger and SplitText | `npm install`, copied by `kit/add-library.mjs gsap` | Only if you copy it there | GSAP's standard "no charge" licence: https://gsap.com/standard-license. Free in websites, commercial ones included. Keep the notices in the files. Not for tools that let people build animations without code and compete with Webflow |
| Lenis | `npm install`, copied by `kit/add-library.mjs lenis` | Only if you copy it there | MIT. Keep `lenis-LICENSE.txt`, which is copied with it |
| Fonts from Fontsource | `kit/add-font.mjs` | Yes | Each font has its own licence, mostly the SIL Open Font License. The tool prints it and copies the text |
| puppeteer-core and the packages it uses | `npm install` | No | Apache 2.0; its dependencies carry their own licences in `kit/node_modules` |
| Lighthouse | `kit/lighthouse.mjs`, the first time you run it | No | Apache 2.0 |

