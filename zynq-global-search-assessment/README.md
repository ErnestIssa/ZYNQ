# ZYNQ Global Search – technical challenge

Command-line search prototype over `02_Dataset.json`, written in TypeScript and built to the rules in `03_Acceptance_Criteria.md`.

## Requirements
- Node.js 18 or newer
- `npm install` (dev dependencies only: tsx, typescript, @types/node)

## Run

git clone https://github.com/ErnestIssa/zynq-global-search-assessment.git
cd zynq-global-search-assessment
npm install

```bash
npm start
```
Type a query and press Enter. Several queries can be run in one session; type `exit` to quit. Results are printed as `ID | name | category`, or `No results`.

```
Query: Microneedling
T001 | Microneedling | Treatment
C001 | Acne Scars | Concern
C002 | Uneven Texture | Concern
D001 | SkinPen | Device
```

## Test
```bash
npm test
```
Last run: 8 tests, 8 passed, 0 failed.
- the five public examples
- empty and whitespace-only queries return nothing
- normalisation: case, extra spaces, decomposed Swedish letters
- English name ranks before alias; exact match blocks fuzzy
- no fuzzy matching for queries shorter than 5 characters
- returned ids exist and are never duplicated
- fuzzy: one deletion, one insertion, but not two edits
- fuzzy: several matches are ordered by ID, then their related ids follow

Dataset check (small script, run once): 200 records, unique IDs, no `related_ids` pointing at a missing record.

## How it works
`search(query)` in `search.ts`:
1. Normalise the query: Unicode NFC, lowercase, trim, collapse whitespace. Swedish letters are kept.
2. Exact English name first, then exact Swedish name or alias; each group sorted by ID.
3. Only if both are empty and the query has at least 5 characters: edit distance 1 against names and aliases.
4. Append the direct `related_ids` of those results (no recursion), de-duplicated, sorted by ID, catalogue IDs only.

The catalogue is read from the JSON file at start-up; no query results are hard-coded.

## Limitations and possible improvements
- Normalised names are recomputed on every query. Precomputing an index would be faster, and a larger catalogue would need a real fuzzy index.
- Plain Levenshtein counts a swapped pair of letters as two edits, so it is not matched (as the criteria specify).
- Whole-name matching only: no partial words, prefixes or relevance scoring. Embeddings could add semantic search, for example "scars" finding Acne Scars.
- Results show the English name only.
- The interactive loop was tested by hand; piped input was not tested.