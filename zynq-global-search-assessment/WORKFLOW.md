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