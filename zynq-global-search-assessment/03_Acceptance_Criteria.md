# ZYNQ | Acceptance criteria

1. Read the JSON dynamically; no hard-coded query-to-result table. Return each result's ID, name and category.
2. Normalize text with Unicode NFC, case-insensitive comparison, trimmed and collapsed whitespace. Preserve Swedish letters.
3. Rank exact English canonical name first; exact Swedish name or alias second. If there is no exact or alias match, allow Levenshtein edit distance of at most 1 for queries of at least five characters. Ties: ID ascending. Do not use fuzzy matches when an exact name or alias matches.
4. After primary results, append their direct related_ids in ascending ID order; deduplicate. Do not follow relationships recursively. Show all matched records.
5. Empty queries and queries without matches return an empty result list. Do not invent catalogue entries or relations.

## Five public examples

Query | Expected ordered IDs
---|---
Microneedling | T001, C001, C002, D001
SkinPen | D001, T001, C001, C002
Akneärr | C001, D001, D002, P001, P002, P003, T001, T002, T003
Mikroneedling | T001, C001, C002, D001
Pizza | No results
