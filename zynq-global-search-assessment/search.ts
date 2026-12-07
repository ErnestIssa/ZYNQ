import { readFileSync } from "node:fs";
import { createInterface } from "node:readline";
import path from "node:path";
import { fileURLToPath } from "node:url";

type Record = {
  id: string;
  category: string;
  name_en: string;
  name_sv: string;
  aliases: string[];
  related_ids: string[];
};

type SearchResult = { id: string; name: string; category: string };

// Load catalogue once at startup (path is relative to this file, not cwd).
const datasetPath = path.join(
  path.dirname(fileURLToPath(import.meta.url)),
  "02_Dataset.json"
);

const catalogue = JSON.parse(readFileSync(datasetPath, "utf8")) as {
  records: Record[];
};

const recordsById = new Map<string, Record>(
  catalogue.records.map((r) => [r.id, r])
);

// Acceptance rule 2: NFC, case-insensitive, trim, collapse spaces; keep å/ä/ö etc.
function normalize(text: string): string {
  return text
    .normalize("NFC")
    .toLowerCase()
    .trim()
    .replace(/\s+/g, " ");
}

function levenshtein(a: string, b: string): number {
  const m = a.length;
  const n = b.length;
  const row = new Array<number>(n + 1);
  for (let j = 0; j <= n; j++) row[j] = j;

  for (let i = 1; i <= m; i++) {
    let prev = row[0];
    row[0] = i;
    for (let j = 1; j <= n; j++) {
      const tmp = row[j];
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      row[j] = Math.min(row[j] + 1, row[j - 1] + 1, prev + cost);
      prev = tmp;
    }
  }
  return row[n];
}

// All strings we compare for fuzzy matching (tier 3).
function comparableFields(record: Record): string[] {
  return [
    record.name_en,
    record.name_sv,
    ...record.aliases,
  ];
}

function toResult(record: Record): SearchResult {
  return { id: record.id, name: record.name_en, category: record.category };
}

export function search(query: string): SearchResult[] {
  const q = normalize(query);
  if (q.length === 0) return [];

  const tier1: Record[] = [];
  const tier2: Record[] = [];
  const tier3: Record[] = [];

  // Tier 1: exact English name. Tier 2: exact Swedish name or alias (skip if tier 1 matched).
  for (const record of catalogue.records) {
    const en = normalize(record.name_en);
    if (en === q) {
      tier1.push(record);
      continue;
    }

    const sv = normalize(record.name_sv);
    const aliasHit = record.aliases.some((a) => normalize(a) === q);
    if (sv === q || aliasHit) {
      tier2.push(record);
    }
  }

  tier1.sort((a, b) => a.id.localeCompare(b.id));
  tier2.sort((a, b) => a.id.localeCompare(b.id));

  const primaryIds = new Set<string>();

  // Tier 3: edit distance ≤ 1 only if tiers 1–2 are empty and query has ≥ 5 characters.
  if (tier1.length === 0 && tier2.length === 0 && q.length >= 5) {
    for (const record of catalogue.records) {
      const hit = comparableFields(record).some(
        (field) => levenshtein(q, normalize(field)) <= 1
      );
      if (hit) tier3.push(record);
    }
    tier3.sort((a, b) => a.id.localeCompare(b.id));
  }

  // Merge tiers in rank order; each id appears once at its highest tier.
  const primary: Record[] = [];
  for (const r of [...tier1, ...tier2, ...tier3]) {
    if (!primaryIds.has(r.id)) {
      primaryIds.add(r.id);
      primary.push(r);
    }
  }

  if (primary.length === 0) return [];

  // Append direct related_ids from primary hits only—no recursion, no duplicates, catalogue ids only.
  const relatedIds = new Set<string>();
  for (const record of primary) {
    for (const rid of record.related_ids) {
      if (!primaryIds.has(rid) && recordsById.has(rid)) {
        relatedIds.add(rid);
      }
    }
  }

  const related = [...relatedIds].sort((a, b) => a.localeCompare(b));
  const relatedRecords = related.map((id) => recordsById.get(id)!);

  return [...primary, ...relatedRecords].map(toResult);
}

// Interactive CLI when run as `tsx search.ts`; importing this module does not start the loop.
const isMain =
  process.argv[1] !== undefined &&
  path.resolve(fileURLToPath(import.meta.url)) ===
    path.resolve(process.argv[1]);

if (isMain) {
  const rl = createInterface({ input: process.stdin, output: process.stdout });

  const prompt = () => {
    rl.question("Query: ", (line) => {
      const trimmed = line.trim();
      if (trimmed.toLowerCase() === "exit") {
        rl.close();
        return;
      }

      const results = search(line);
      if (results.length === 0) {
        console.log("No results");
      } else {
        for (const r of results) {
          console.log(`${r.id} | ${r.name} | ${r.category}`);
        }
      }
      prompt();
    });
  };

  prompt();
}