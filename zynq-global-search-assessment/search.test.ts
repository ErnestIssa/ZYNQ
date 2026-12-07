import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { search } from "./search";

const ids = (q: string) => search(q).map((r) => r.id);
const known = new Set<string>(
  JSON.parse(readFileSync("02_Dataset.json", "utf8")).records.map((r: { id: string }) => r.id)
);

test("the five public examples", () => {
  assert.deepEqual(ids("Microneedling"), ["T001", "C001", "C002", "D001"]);
  assert.deepEqual(ids("SkinPen"), ["D001", "T001", "C001", "C002"]);
  assert.deepEqual(ids("Akneärr"), ["C001", "D001", "D002", "P001", "P002", "P003", "T001", "T002", "T003"]);
  assert.deepEqual(ids("Mikroneedling"), ["T001", "C001", "C002", "D001"]);
  assert.deepEqual(ids("Pizza"), []);
});

test("empty and whitespace-only queries return nothing", () => {
  assert.deepEqual(search(""), []);
  assert.deepEqual(search("   "), []);
});

test("normalisation: case, extra spaces, decomposed Swedish letters", () => {
  assert.deepEqual(ids("  MICRONEEDLING  "), ["T001", "C001", "C002", "D001"]);
  assert.deepEqual(ids("mikrona\u030alning"), ["T001", "C001", "C002", "D001"]); // a + combining ring
  assert.deepEqual(ids("Acne   Scars"), ids("Akneärr"));
});

test("English name ranks before alias; exact match blocks fuzzy", () => {
  assert.deepEqual(ids("IPL"), ["T007", "D005", "C005", "C006"]);
});

test("no fuzzy matching for queries shorter than 5 characters", () => {
  assert.deepEqual(ids("ipk"), []);
});

test("returned ids exist and are never duplicated", () => {
  for (const q of ["Microneedling", "SkinPen", "Akneärr", "IPL", "Dermapen"]) {
    const r = ids(q);
    assert.equal(new Set(r).size, r.length);
    assert.ok(r.every((id) => known.has(id)));
  }
});


test("fuzzy: one deletion, one insertion, but not two edits", () => {
  assert.deepEqual(ids("Microneedlin"), ["T001", "C001", "C002", "D001"]);   // 1 missing letter
  assert.deepEqual(ids("Microneedlingg"), ["T001", "C001", "C002", "D001"]); // 1 extra letter
  assert.deepEqual(ids("Mcroneedlng"), []);                                  // 2 missing letters
});

test("fuzzy: several matches are ordered by ID, then their related ids follow", () => {
  // "SPF 40" is one edit from both "SPF 50" (P049) and "SPF 30" (P050)
  assert.deepEqual(ids("SPF 40"), ["P049", "P050", "C033", "C034"]);
});