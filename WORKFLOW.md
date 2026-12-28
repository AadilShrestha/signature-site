# Workflow

The skill (`skills/signature-site/SKILL.md`) says how to design and build. This file says in which order, who decides, and when to stop. Read each file when its step comes.

| # | Step | Done when |
|---|---|---|
| 0 | **Folder.** Copy `clients/_template` to `clients/<name>` | Four notes and an empty `site/` are there |
| 1 | **Facts.** Ask `briefs/client-questions.md`; write the answers in `facts.md` | Every planned claim is a fact, a marked gap or, on a concept site, marked as invented |
| 2 | **References.** 8 to 12 live sites with `kit/capture-refs.mjs`, some from the client's own trade. Notes in `references.md` | One is chosen for the moment and one for selling |
| 3 | **Direction, moment and offer** in `plan.md` | It passes the tests in the skill, and reads well as plain text. **The lead says yes before anything is built** |
| 4 | **Build** one design fully | Finished to the footer, on phones and in the still version too |
| 5 | **Own checks.** `kit/README.md` has the commands | "Ready for review", with what wasn't checked |
| 6 | **Independent review** with `briefs/reviewer.md`, in a new session | Scores, and fixes in order |
| 7 | **Fix**, and run the checks again | Every "fix first" item is closed or explained |
| 8 | **Private preview**, then show the owner | Yes, or a named reason why not |

One design or five? For a pitch or a concept site, build one. Build several only when the owner wants to choose.

## Who decides what

Three roles: the **lead** talks to the owner, says yes to the plan and publishes. The **builder** keeps the job from start to finish. The **reviewer** is new every round, briefed by the lead and never by the builder, and doesn't edit. A builder that briefs its own reviewer gets a pass, and the owner still says no.

**Working alone,** you are the lead, one agent session is the builder and a second one the reviewer:

| | The agent | You |
|---|---|---|
| Facts of a real client | asks for what is missing | get the answers. Nobody else can |
| Facts of a concept site | proposes, marked as invented | accept or change |
| References, moment, offer | chooses, and writes down why | say yes, or point at two sites and say what you like |
| Look, layout, copy, code | decides | leave it until you can see it |
| Labels on a concept site | advises | decide |
| Money, publishing, contacting anyone | never without asking | decide |
| Whether it is good | reports what it didn't check | look, on your own phone, as if you were the customer |

You can skip `briefs/builder.md`: the plan does its job when one session does everything. Don't skip the new session for the review. Paste a filled-in `briefs/reviewer.md` there and nothing else, no history and no "nearly there". Read the review yourself and choose what to fix.

If a session has to stop, let it bring `plan.md` up to date first. Start the next one with "read `clients/<name>/` and go on".

## Publishing

1. Copy only the public files into `clients/<name>/deploy/`. No notes, no references.
2. Keep previews out of search: `<meta name="robots" content="noindex">` on every page.
3. Publish that folder on any host for static files, for example `npx vercel deploy --prod` from inside it.
4. Run `check-clicks.mjs` and `shoot.mjs` against the live link.

Preview links may force full motion, because many computers have animation turned off. **Before a real launch:** back to the visitor's own setting, remove noindex, connect the form to the client's inbox and send a real test through it, add a privacy note, fill or remove every bracket.

## When it is turned down

Ask what they were looking at when they decided, put two real sites in front of them, and let them point. Come back with one recommendation, not a menu.
