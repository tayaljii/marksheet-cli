import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { parseCsv, toCsv } from "../src/csv.js";
import { buildMarksheet, gradeFor, parseGrades, rankBy } from "../src/marksheet.js";

const sample = parseCsv(readFileSync(new URL("../examples/unit-test.csv", import.meta.url), "utf8"));

test("csv handles quotes, commas and CRLF", () => {
  assert.deepEqual(parseCsv('a,b\r\n"x, y","say ""hi"""\r\n'), [["a", "b"], ["x, y", 'say "hi"']]);
  assert.equal(toCsv([["x, y", 'q"']]), '"x, y","q"""\n');
});

test("subjects, id columns and max marks from the header", () => {
  const { subjects, students } = buildMarksheet(sample);
  assert.deepEqual(subjects.map((s) => `${s.name}/${s.max}`), ["Maths/100", "Physics/100", "Chemistry/50", "English/100"]);
  assert.equal(students[2].Name, "Khan, Imran");
  assert.equal(students[0].outOf, 350);
});

test("ties share a rank and the next rank is skipped", () => {
  const { students } = buildMarksheet(sample);
  const byName = Object.fromEntries(students.map((s) => [s.Name, s]));
  assert.equal(byName["Meera Iyer"].rank, 1);
  assert.equal(byName["Diya Sharma"].rank, 2);
  assert.equal(byName["Aarav Mehta"].rank, 3);
  assert.equal(byName["Ishita Rao"].rank, 3);
  assert.equal(byName["Kabir Singh"].rank, 6);
});

test("absent and below-pass subjects fail", () => {
  const { students } = buildMarksheet(sample);
  assert.deepEqual(students[2].failedIn, ["Physics"]);
  assert.deepEqual(students[4].failedIn, ["Maths"]);
  assert.equal(students[4].marks.Maths, null);
  assert.equal(students[0].result, "PASS");
});

test("failed students can be left unranked", () => {
  const { students } = buildMarksheet(sample, { rankFailed: false });
  assert.equal(students[2].rank, null);
  assert.equal(students[5].rank, 1);
});

test("summary", () => {
  const { summary } = buildMarksheet(sample);
  assert.equal(summary.students, 6);
  assert.equal(summary.passed, 4);
  assert.deepEqual(summary.toppers, ["Meera Iyer"]);
  const maths = summary.subjects.find((s) => s.name === "Maths");
  assert.equal(maths.appeared, 5);
  assert.equal(maths.highest, 99);
});

test("grades", () => {
  assert.equal(gradeFor(91), "A1");
  assert.equal(gradeFor(90.99), "A2");
  assert.equal(gradeFor(12), "E");
  const custom = parseGrades("F:0, A:80, B:60");
  assert.equal(gradeFor(70, custom), "B");
});

test("bad marks are reported with the row", () => {
  assert.throws(() => buildMarksheet([["Name", "Maths"], ["A", "120"]]), /Row 2, Maths/);
});

test("rankBy", () => {
  const items = [5, 9, 9, 1].map((score) => ({ score }));
  const ranks = rankBy(items, (i) => i.score);
  assert.deepEqual(items.map((i) => ranks.get(i)), [3, 1, 1, 4]);
});
