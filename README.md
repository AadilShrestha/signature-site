# Signature site

A skill, a workflow and a set of checking tools for building animated marketing sites for small businesses: one scroll scene that only fits that business, and a calm page around it that sells.

Free to use for your own sites and your clients'. Not to resell or republish: see `LICENSE.md`.

## What you need

- **An AI coding tool** that can read a folder, write files and run commands. We have only used this in Claude Code, on Windows. Other tools that read `AGENTS.md` or `SKILL.md` may work; nobody has tried.
- **The strongest model you can use, for the scene.** Smaller models follow the method and get the page right, but their scenes come out plainer.
- **Node.js 22.19 or newer**, and **Chrome or Edge**.
- Python only if you cut photographs into layers.

## Set up, once

```
git clone https://github.com/AadilShrestha/signature-site.git
cd signature-site/kit
npm install
cd ..
```

Look at the working example scenes:

```
node kit/serve.mjs skills/signature-site/snippets 4810
```

- http://127.0.0.1:4810/front-scene.html?motion=full (a shop front, and one jar comes down from the shelf)
- http://127.0.0.1:4810/object-scene.html?motion=full (things seen from above; `&example=2` and `&example=3` show two more)
- http://127.0.0.1:4810/drawn-scene.html?motion=full (a drawing)

Then open the folder in your AI tool. `AGENTS.md` tells it what to read.

**Only the skill, in every project?** Copy `skills/signature-site` into your tool's skills folder. For Claude Code that is `.claude/skills/` in your home folder. The checking tools stay here.

## Your first site

Say: **"New concept site for [an invented business, and one odd thing about it]. Follow WORKFLOW.md. I am the lead, working alone."**

It should come back with invented facts, references and a plan, and wait for your yes. If it starts with a page, send it back to step 1 of `WORKFLOW.md`. When it says "ready for review", look at the page on your computer and your phone, then run the review in a new session.

## What is in here

| | |
|---|---|
| `WORKFLOW.md` | The steps in order, and who decides what |
| `skills/signature-site/SKILL.md` | The skill. `references/` holds the detail, `snippets/` working code |
| `skills/signature-site/references/lessons.md` | What went wrong on real builds, and what fixed it |
| `briefs/` | Questions for the client, the builder's brief, the reviewer's brief |
| `kit/` | Local server, capture of reference sites, checks, stills, fonts. Commands in `kit/README.md` |
| `clients/_template/` | The four notes every site starts with. Your own sites in `clients/` are not committed |
| `THIRD-PARTY.md` | Other people's software, and its terms |

## If something goes wrong

| You see | Do this |
|---|---|
| `No Chrome, Edge or Chromium found` | Install one, or set `CHROME` to its full path |
| `Port 4800 is already in use` | Add another number at the end of the `serve.mjs` command |
| The page doesn't move | Your computer has animation turned off. Add `?motion=full` to the address |
| `Cannot find package 'puppeteer-core'` | Run `npm install` in `kit/` |

## What it does not do

It doesn't find clients, host sites or receive form messages. The scene code can't draw people, cloth or liquid. The checks find broken things; they can't tell you whether a page is good. They don't cover Safari, Firefox, a real phone or a screen reader.
