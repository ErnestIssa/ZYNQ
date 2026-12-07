## Step 1: Dataset sanity check (about 5 min, AI-assisted)
Before writing any search logic I wrote a throwaway script (check-dataset.ts, since
deleted) to verify the catalogue, so I wouldn't build on wrong assumptions.

Result:
- 200 records, 200 unique IDs (no duplicates)
- No dangling related_ids, so every related ID exists in the catalogue
- Two terms shared by two records: "skinpen" (T001 alias, D001 name) and "ipl"
  (T007 name, D005 alias). These are the ranking edge cases the tests must cover:
  English name first, alias second.

Decision: no safety filter for missing IDs is needed, but the tests assert that
every returned ID exists, in case the dataset changes.


## Tools
- **Claude (chat):** planning, working through the acceptance criteria, drafting test cases, reviewing the finished code.
- **Cursor:** implemented `search.ts` from a written spec.
- **Me:** read the brief, checked every test expectation against the criteria, ran everything, reviewed the code.

## Approach
1. Read the brief, dataset and criteria. Worked the five public examples by hand to be sure I understood ranking, the fuzzy fallback and the ordering of related IDs.
2. Checked the dataset with a small script: 200 records, unique IDs, no dangling related IDs. Only two terms are shared between records (`skinpen`, `ipl`), so I used them as ranking test cases.
3. Tests first: the five public examples plus edge cases (empty input, case and spacing, decomposed Swedish letters, the 5-character fuzzy limit, exact match beating fuzzy, one edit vs two edits, unique and existing IDs). The test cases were drafted with Claude and checked by me against the criteria.
4. Gave Cursor a written spec: the rules, the `search()` signature, the CLI behaviour, "do not edit the tests" and "reply with a plan first".
5. Review: searched the code for hard-coded results (none), read it against each rule, ran a manual session (mixed-case Swedish input, `IPL`, an empty line, a no-match query) and added two more edge tests.

## AI agents
One coding agent at a time. I did not run agents in parallel for a task this small.

## Noticed in review, left as is to stay in scope
The local type `Record` shadows TypeScript's built-in `Record`, and IDs are sorted with `localeCompare` instead of a plain comparison.

## Not finished
See "Limitations and possible improvements" in README.md.


## Architecture and technical reasoning

**Shape.** One module, `search.ts`: a pure `search(query)` function plus a thin CLI wrapper that only starts when the file is run directly. Tests import `search()` without side effects, and matching logic is kept apart from input/output. The catalogue is loaded once at start-up into an array and a `Map` by ID, so a session of many queries never re-reads the JSON and related-ID lookups are O(1).

**Pipeline.** Normalise (NFC, lowercase, trim, collapse spaces), then exact English name, then exact Swedish name or alias, then edit distance 1, then append related IDs of the primary results. The fuzzy tier runs only if the two exact tiers are empty and the query has 5+ characters. That gate is checked before any distance is computed, so exact hits cost no fuzzy work. Every tier is sorted by ID and each record appears once, so output is fully deterministic and the tests can assert exact order.

**Decisions**
- **No search library.** The rules are exact: exact beats alias beats fuzzy, fuzzy only as a fallback, ID tie-break. Libraries like Fuse.js produce relevance scores, which would blur those rules. About 170 lines of hand-written code have zero runtime dependencies and are easy to verify.
- **Related IDs** come from primary results only (non-recursive by construction), go through a `Set` for de-duplication, exclude the primaries, and are filtered against the catalogue. "Every returned ID exists" therefore holds even if the data changes. The current dataset has no dangling IDs.
- **Levenshtein** is a single-row dynamic programme: O(m·n) time, O(n) space. That is fine for short names and only runs as a fallback.
- **Tests run against the real dataset**, because the data file is the contract.

**Why TypeScript rather than Python**
- **Stack fit.** The posting names TypeScript and Angular (and Python). The web and mobile work points at TypeScript, and the matching logic uses no Node APIs, so it could move into a Node service, an Angular or Next.js client or a mobile app. Only the file loader and the CLI wrapper are Node-specific.
- **Typed data.** The task is fixed-shape records and a fixed result type. With `npx tsc --noEmit`, a misspelled field or a wrong return shape is caught before running. (`tsx` itself does not type-check.)
- **Low friction.** `tsx` runs `.ts` directly and Node's built-in `node:test` replaces Jest. The dev dependencies are `tsx`, `typescript` and `@types/node`, and there are no runtime dependencies.
- **Honest trade-off.** Python would also have fit a task this small. `unicodedata`, `difflib` and `unittest` are in its standard library, setup is lighter, and `str.casefold()` is more thorough than JavaScript's `toLowerCase()`. I chose TypeScript for stack fit and reuse, not because Python couldn't do it. Go or Rust would add build and setup cost with no benefit at this scale.

**Limits and scale path.** The exact tiers re-normalise every name on each query. That is a linear scan, negligible at 200 records and not benchmarked. For a larger catalogue I would precompute a normalised `Map` for O(1) exact lookups, and replace full Levenshtein with a linear one-edit check or a deletion-neighbourhood index (SymSpell style). Levenshtein works on UTF-16 code units, which is fine for Swedish letters after NFC but would count an emoji as two characters. Semantic search (embeddings plus a vector index) would be a separate layer on top.