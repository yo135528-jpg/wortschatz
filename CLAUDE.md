# Lügat — German learning app (repo name: wortschatz)

The app is shown to the user as **Lügat** (old Turkish for "dictionary"; it was called Dilmaç until 2026-11-20). The repository, URL, storage keys and database keep the old name `wortschatz`; never rename those (it would lose the learner's data).

Static Vite + TypeScript app (no framework), deployed to GitHub Pages. Started as flashcards; now a learning app with several sections (cards, grammar, street German). Design new features as part of a learning app, not only as card features. Scheduling uses `ts-fsrs` (FSRS-7 via `DefaultScheduler`); never hand-roll the algorithm.

## Architecture (short)
- `src/data/cards.json` = CONTENT only (notes). Written by Claude, committed to git.
- Review STATE lives in the browser's IndexedDB, keyed `"<noteId>:<direction>"`.
- `src/storage/merge.ts` (pure): new cards get fresh state, existing state is never overwritten, removed notes are ignored (state kept).
- Grammar reference (Gramer tab): `src/data/grammar/{a1,a2,b1,b2}.ts`, typed + zod-validated (`src/domain/grammar.ts`), validated by `npm run validate`. Explanations in Turkish, examples in German with natural Turkish. When a book chapter teaches a topic, set `book` on it and keep content consistent with the cards.
- Street German (Sokak tab): `src/data/street/*.ts`, typed + zod-validated (`src/domain/street.ts`), validated by `npm run validate`. Each topic is a lesson: `group` (library section), `heading` sub-sections, text/tip/warning, phrase groups, dialogues ("Du" = the learner; the UI offers listen-all and role play) and `check` self-test questions at the end. Each phrase has a `register` (`alltag`, `locker`, `jugend`, `regional` + `region`, `derb`), natural Turkish `tr`, optional `standard` (written form), `example`, `note`. Only real, current spoken German; when unsure about a phrase, leave it out.
- Gündelik hayat (everyday-life curriculum, Kütüphane → Gündelik): map of all areas and lessons in `src/data/alltag/index.ts` (`ALLTAG_AREAS`), written lessons one file per area (`src/data/alltag/<area>.ts`), validated by `parseAlltag` (`src/domain/alltag.ts`) in `npm run validate`. Lessons reuse the street lesson blocks and the shared renderer `src/ui/lesson.ts`; unwritten lessons stay in the map and show as "yakında". Phrases become cards via `settings.streetPhrases` with an `alltag:` key prefix (`src/domain/alltagCards.ts`: the explanation becomes the usage line of the card's sense). Finished lessons live in localStorage (`src/storage/lessonStore.ts`, key `alltag:<id>`), included in backups and device sync (newest change wins). e2e tests use `tests/fixtures/alltag.ts` through the `vite --mode e2e` alias. Writing rules: see "HOW TO WRITE EVERYDAY-LIFE LESSONS" below.
- Konuşma (speaking practice, Kütüphane → Konuşma, `#/library/konusma`): 69 topics in `src/data/konusma/{rolle,meinung,vortrag,erzaehlen}.ts`, typed + zod-validated (`src/domain/konusma.ts`, `parseSpeaking`, links checked against the Gündelik map) in `npm run validate`. The learner talks in a fresh claude.ai chat (voice mode) started with the message from `buildSpeakingPrompt` (task, roles, points, target phrases, last mistakes, fixed "Fehlerprotokoll" format) and pastes the protocol back. Each topic is one ts-fsrs card (`createSpeakingScheduler`: no short-term steps; Zorlandım/Takıldım/Akıcıydı = Again/Hard/Good) and never comes back on the same study day (`src/domain/speakingProgress.ts`). Progress lives in localStorage (`src/storage/speakingStore.ts`), included in backups and device sync (sessions unioned, newest card wins). Bugün shows the due count. e2e uses `tests/fixtures/konusma.ts` through the `vite --mode e2e` alias. Writing rules: see "HOW TO WRITE SPEAKING TOPICS" below.
- Redemittel (Kalıplar tab): `src/data/redemittel.ts`, typed + zod-validated (`src/domain/redemittel.ts`), validated by `npm run validate`. B2 speaking/writing phrases grouped by function; every item needs `tr` and a full example sentence; a phrase may appear in only one group (the quiz relies on it).
- Okuma (graded reading, Kütüphane → Okuma): `src/data/stories.ts`, typed + zod-validated (`src/domain/stories.ts`), checked by `npm run validate`. Tappable words are `[surface|lemma]`; each lemma must be a card in cards.json or in the story's `glossary` (full card data without id/source/tags/createdAt). Added words become runtime notes via `settings.streetPhrases` with a `hikaye:` key prefix. Every sentence has natural Turkish `tr`.
- Screens & routing: hash router (`src/ui/router.ts`), bottom bar Bugün · Çalış · Kütüphane (Kelimeler/Gramer/Gündelik/Konuşma/Sokak/Kalıplar/Okuma) · İlerleme, settings at `#/settings`. Grammar, everyday-life, speaking, street and Redemittel content load lazily (`src/content.ts`).
- UI look: design tokens are `light-dark()` pairs at the top of `src/styles/main.css`; the theme follows the system unless `data-theme` forces one (`src/ui/theme.ts`, Settings → Görünüm). UI chrome uses the SVG set in `src/ui/icons.ts` (`icon(name)`), never emoji; only topic/group icons in the content files stay emoji. From 1000px the tab bar turns into a side rail (CSS only).
- Drills (`src/domain/drills.ts`, `src/ui/drill.ts`) are practice only and never change FSRS state. Question fields are `choice`, `text` or `order` (sentence building from an example and its Turkish translation). Typed answers use `src/domain/answer.ts` (typo/umlaut tolerant).
- Drill results are counted per skill (`src/domain/skills.ts`, stored in localStorage by `src/storage/skillStore.ts`, included in backups and device sync) and shown as weak spots; a question sets `skill` (`gramer:<topicId>`, `adjektiv:<kind>`, `kalip:<groupId>`). The adjective declension drill is generated in `src/domain/adjectives.ts`.
- `settings.newFirst` (a chapter scope) introduces new cards from the chapter the learner is studying first.
- Words ↔ grammar links are derived by rules in `src/domain/links.ts` (no per-note field); new rules must point to existing topic ids (tested).
- Street phrases added as cards are rebuilt at runtime from `settings.streetPhrases` (`src/domain/streetCards.ts`). Redemittel added as cards use the same list with a `kalip:` key prefix (`src/domain/redemittelCards.ts`).
- Book order: notes are sorted at load with `sortByBook` (`src/domain/scope.ts`): per chapter Kursbuch, then Arbeitsbuch, then extras. A chapter scope (`c:Kapitel 1`) covers both books; Arbeitsbuch pages are labelled `Kapitel 1 · AB S. 10`. Keep `source` in the exact form `Kursbuch, Kapitel N, S. P` / `Arbeitsbuch, Kapitel N, S. P`.
- Optional device sync via the learner's private GitHub Gist (`src/storage/sync.ts`): logs are unioned, the most recently reviewed card state wins.
- Each note produces up to two cards, `de2tr` and `tr2de`, each with its own FSRS state.
- Tests never depend on real content: unit and e2e tests use `tests/fixtures/notes.json` (e2e via `vite --mode e2e` alias). Add/remove words freely.
- Commands: `npm run validate` · `npm test` (Vitest) · `npm run e2e` (Playwright) · `npm run build` · `npm run new-id -- "<lemma>" <type> [gender]`.

## Language
- User is a native Turkish speaker (German ~B1/B2). Talk to the user in Turkish.
- Code, identifiers and code comments in English.

## Git
- The user is the only author. NEVER add "Co-Authored-By", "Generated with Claude Code" or any AI attribution.
- Never commit/push without explicit approval; show the commit message first. Never work on `main`.

---

# HOW TO WRITE CARDS (most important)

Cards are optimized for LEARNING, not translation. One thing to recall per card. No walls of text.

## Workflow for every new word
1. **Find the lemma** (base form): noun singular, verb infinitive, adjective base form. Use the book sentence to pick the meaning that fits that context.
2. **Check for duplicates/variants** in `cards.json` (same lemma, same word family, same expression). If the word already exists: ENRICH that note (add a book example, a missing Rektion, a note) instead of creating a new one. Never change an existing `id`.
3. **Decide the note type** and whether a fixed expression deserves its OWN note (see below).
4. **Generate the id** with `npm run new-id -- "<lemma>" <type> [gender]`. The id is frozen forever after creation.
5. Write the note, then run `npm run validate`. Fix every error before finishing.

## Per word type
- **Noun** (`type: "noun"`): `noun.gender` (der/die/das) + `noun.plural` in dictionary notation: `"-en"`, `"-e"`, `"¨-e"`, `"-"` (no change), `"-s"`, or `null` if there is no plural (Singularetantum). The UI renders `die Entscheidung, -en` and colors the gender. Add `rektion` if the noun has a typical preposition (`die Angst vor + Dat`).
- **Verb** (`type: "verb"`):
  - `praeteritum` (3rd person singular, separable written apart: `"nahm teil"`), `partizip2`, `auxiliary` (`haben` / `sein` / `haben/sein`).
  - `separablePrefix` for separable verbs (`"teil"` for `teilnehmen`), `null` otherwise. Inseparable prefixes (be-, ver-, ent-, er-, ge-, miss-, zer-) are never separable.
  - `reflexive`: `"Akk"` (sich entscheiden) or `"Dat"` (sich etwas vorstellen), `null` if not reflexive.
  - `rektion`: preposition + case (`{ "preposition": "für", "case": "Akk" }`), or a bare case with `"preposition": null` (`helfen + Dat`). Multiple entries are allowed if both are common.
- **Adjective** (`type: "adjective"`): `rektion` if it takes a preposition/case (`stolz auf + Akk`). Fill `adjective.comparative`/`superlative` ONLY for irregular forms (`gut → besser, besten`; superlative WITHOUT "am", the UI adds it). Otherwise `null`.
- **Expression** (`type: "expression"`): fixed phrases and Nomen-Verb-Verbindungen (`eine Entscheidung treffen`, `in Frage kommen`, `zur Verfügung stehen`). Give them their OWN note, even if the noun has a note too. `lemma` is the full phrase in its dictionary form.
- **Other** (`type: "other"`): adverbs, conjunctions, particles, prepositions.

## Fields of every note
- `meaningTr`: concise Turkish meaning. FIRST the meaning that fits the book context. Max ~2 short alternatives, separated by commas. Use parentheses for the object: `(bir şeye) katılmak`.
- `hintTr`: short Turkish hint shown on the tr2de front so there is exactly ONE correct German answer. Usually the word type plus what is special: `"isim"`, `"fiil, dönüşlü + edat"`, `"fiil, ayrılabilir"`, `"sıfat + edat"`, `"isim + fiil kalıbı"`. If two notes share a Turkish meaning (e.g. "karar vermek" = `sich entscheiden` and `eine Entscheidung treffen`), the hint and cloze MUST tell them apart.
- `cloze`: German gap sentence for tr2de. Write each answer in square brackets, one bracket per word: `"Wir [nehmen] an dem Kurs [teil]."`. The front shows `Wir ___ an dem Kurs ___.`, the back shows the SAME sentence solved with the answers highlighted. Never write `___` yourself (the validator rejects it). Rules:
  - The text outside the brackets must not contain the answer (the validator checks the lemma).
  - For nouns put the article in brackets too (`"[Die] [Entscheidung] fiel uns schwer."`), otherwise the article is given away (the validator checks this).
  - For separable verbs, one bracket per part (`"Wir [nehmen] an dem Kurs [teil]."`).
  - Prefer a sentence different from the examples, so the back adds context instead of repeating it.
- `clozeTr`: natural Turkish translation of the SOLVED cloze sentence (required when there is a cloze), shown under it on the tr2de back.
- `examples` (1–6):
  - If the user gives a book sentence: use it with `"fromBook": true` (fix obvious typos only).
  - Add ONE new natural B2-level sentence (`"fromBook": false`) that shows the Rektion/typical use.
  - `tr`: natural Turkish translation (shown on the back in both directions).
- `senses` (meaning blocks, like a learner's dictionary; the learner needs context, a bare word list "stays in the air"):
  - One entry per meaning: `{ "meaningTr": "…", "usageTr": "…" }`. `usageTr` is ONE short Turkish line on when/how the meaning is used: the typical pattern or collocation (`sich beschäftigen mit + Dat: …`), the subject/object it goes with, register, or the contrast that matters (`dönüşlü değil`). Not a translation of the example.
  - Every example gets `"sense": N` (1-based) and every sense needs at least one example (validator). Polysemous words get one block per meaning, each with its own example; add a natural B2 sentence (`fromBook: false`) for a meaning that has none.
  - Single-meaning words still get ONE sense with a usage line, so the meaning comes with how it is used.
  - Skip `senses` only for truly trivial concrete words (Pizzeria, Chor, Kopierer, Schulfreund) and pure book/grammar labels; then no example has `sense`.
  - When a `note` is fully covered by a usage line, set `note` to `null`; keep it for false friends, confusables and common mistakes.
  - `meaningTr` stays the short summary (tr2de front, drills); `senses` is what the back shows.
- `grammarTr`: short Turkish grammar explanation where it really helps (word order of two-part conjunctions, verb position after `obwohl`, adjectival nouns, n-Deklination, haben/sein choice, declension like `denselben`). Show forms with a tiny example. Otherwise omit it (defaults to `null`). Grammar goes HERE, not in `note`.
- `note`: only when it really matters: false friends (`aktuell` ≠ aktüel → "güncel"), confusables (`seit` vs `seid`), register (`umgangssprachlich`, `gehoben`), a common mistake (`eine Entscheidung machen` ✗). Otherwise `null`. One sentence, in Turkish.
- `directions`: default `["de2tr", "tr2de"]`. Use only `["de2tr"]` for words the user only needs to recognize (very rare/literary words), and say so in the summary.
- `source`: e.g. `"B2 book, Kapitel 3"` (ask once if the chapter is unknown, then reuse it).
- `tags`: lowercase, kebab-case: chapter (`kapitel-3`), topic (`arbeit`, `umwelt`), `nomen-verb` for Nomen-Verb-Verbindungen.
- `createdAt`: today's date `YYYY-MM-DD`.

## What the card faces show (rendered by the app — do not duplicate)
- de2tr front: headword with article/plural/Rektion/verb forms. Back: numbered `senses` (meaning, usage line, its examples) or, without senses, meaning + examples; the note is always visible; grammar, word family and grammar links fold into "Daha fazla".
- tr2de front: `hintTr` + `meaningTr` + `cloze` (no other German). Back: full German headword + solved cloze with `clozeTr` + `senses` (or examples) + note, grammar folded.
- `source`, `tags`, `id` are NOT shown to the user (only used for search and bookkeeping).

## Quality checklist before finishing
- [ ] Lemma correct, gender/plural/verb forms double-checked (when unsure, say so instead of guessing).
- [ ] No duplicate; existing notes enriched where appropriate.
- [ ] tr2de has exactly one correct answer (hint + cloze).
- [ ] `senses` with a usage line for every non-trivial note; every sense has an example.
- [ ] `npm run validate` passes.
- [ ] Short summary shown to the user (see `.claude/commands/add.md`).

---

# HOW TO WRITE EVERYDAY-LIFE LESSONS (Gündelik hayat)

Goal: the learner knows B2 grammar but lacks the plain everyday phrases ("Banyoyu ıslatmayın", "Kaldırıma geçin"). Lessons teach what you DO in a situation and how it is SAID, built on collocations (verb + object), not single words. Base level A1–B1, B2 phrases where they sound more natural. Never superficial.

- The map in `src/data/alltag/index.ts` lists every lesson; write the content in the area file (`src/data/alltag/<area>.ts`, exported into `ALLTAG_LESSONS`). Lesson ids are frozen (progress and card keys use them). If a situation is missing, add it to the map first.
- Structure (use `h3` headings): intro (1–2 Turkish sentences: the situation and the key grammar point), `Eylemler` (verb + object collocations for that situation: `das Bad putzen`, `den Wasserhahn zudrehen`), `Emir ve uyarılar` (Imperativ in du / ihr / Sie where natural), `Sık kalıplar` (what people really say there). Optional `table` for a contrast that matters (Dativ/Akkusativ with Wechselpräpositionen, verb families), `tip`/`warn` for culture and traps. Then one realistic `dialogue` ("Du" = the learner, for role play) and 3–5 `check` questions with `explain`; vary the position of the right answer.
- About 20–35 phrases per lesson. Use `x(de, tr, note, [exampleDe, exampleTr], { register?, standard? })` from `src/data/alltag/build.ts`.
- Every phrase (the validator enforces note + example): **bold** the key part in `de`; natural Turkish `tr` (no calques); `note` = 1–2 Turkish sentences on WHY it is said this way (case and why, separable/inseparable, sein/haben, reflexive mir/mich, register, false friend, culture); a natural example sentence with natural Turkish. `register` `alltag` by default, `locker` for colloquial forms with `standard` = the neutral form.
- Only real, current German. When unsure, leave it out. Do not repeat a Sokak lesson; where a scene overlaps, keep the everyday lesson on functional collocations.
- `related` may only point to written lessons. Run `npm run validate` (it also turns every phrase into a card and checks it).

---

# HOW TO WRITE SPEAKING TOPICS (Konuşma)

Goal: systematic B2 speaking practice that covers everything (Goethe/telc B2 tasks plus everyday situations), repeated with spacing. The app holds the topic and the schedule; the conversation itself happens with Claude in claude.ai.

- Four kinds, one file each in `src/data/konusma/`: `rolle` (role play: everyday/work situations, `roles.du` = the learner, `roles.partner` = Claude, required), `meinung` (discussion of a B2 theme), `vortrag` (≈3-minute presentation, then questions), `erzaehlen` (narrating past events: Perfekt/Präteritum, connectors). Ids are frozen (schedule and saved mistakes use them).
- Every topic: `titleTr`, `titleDe`, `task` in exam style (German + natural Turkish), 4–6 `points` (what the talk must cover, German + Turkish), 6–10 `phrases` (Redemittel and collocations the learner should try; reuse the wording of `src/data/redemittel.ts` where it fits; complete, natural B2 sentences, not word lists; natural Turkish, no calques), optional `alltag` = a Gündelik lesson id that prepares the situation.
- Only real, current German. Prefer concrete content in phrases (`Seit Montag bleibt die Heizung kalt.`) over empty frames; a frame with "…" is fine for opinion and presentation openers.
- Do not change `buildSpeakingPrompt` lightly: the learner pastes its "Fehlerprotokoll" format back into the app, and unit tests check it.

