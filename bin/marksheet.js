#!/usr/bin/env node
import { readFileSync, writeFileSync } from "node:fs";
import { parseCsv, toCsv } from "../src/csv.js";
import { buildMarksheet, parseGrades } from "../src/marksheet.js";

const HELP = `Usage: marksheet <results.csv> [options]

  --max <n>        marks each subject is out of (default 100)
                   or put it in the header: "Maths/80" or "Maths (80)"
  --pass <n>       pass percentage per subject (default 33)
  --grades <spec>  e.g. "A+:90,A:75,B:60,C:45,F:0" (default CBSE style A1..E)
  --no-rank-failed leave failed students unranked
  --sort rank      print in rank order instead of file order
  --csv <file>     write the result sheet as CSV
  --json           print everything as JSON
`;

const args = process.argv.slice(2);
if (!args.length || args.includes("-h") || args.includes("--help")) {
  console.log(HELP);
  process.exit(0);
}

const opt = (name) => {
  const i = args.indexOf(name);
  return i >= 0 ? args[i + 1] : undefined;
};

const valueFlags = ["--max", "--pass", "--grades", "--sort", "--csv"];
const file = args.find((a, i) => !a.startsWith("--") && !valueFlags.includes(args[i - 1]));

let sheet;
try {
  sheet = buildMarksheet(parseCsv(readFileSync(file, "utf8")), {
    max: opt("--max") ? Number(opt("--max")) : undefined,
    pass: opt("--pass") ? Number(opt("--pass")) : undefined,
    grades: opt("--grades") ? parseGrades(opt("--grades")) : undefined,
    rankFailed: !args.includes("--no-rank-failed"),
  });
} catch (err) {
  console.error(`marksheet: ${err.message}`);
  process.exit(1);
}

if (args.includes("--json")) {
  console.log(JSON.stringify(sheet, null, 2));
  process.exit(0);
}

const { subjects, students, summary } = sheet;
const ids = Object.keys(students[0]).filter(
  (k) => !["marks", "total", "outOf", "percent", "grade", "result", "failedIn", "rank"].includes(k)
);

const list = opt("--sort") === "rank"
  ? [...students].sort((a, b) => (a.rank ?? Infinity) - (b.rank ?? Infinity))
  : students;

const rows = [
  ["Rank", ...ids, ...subjects.map((s) => s.name), "Total", "%", "Grade", "Result"],
  ...list.map((s) => [
    s.rank ?? "-",
    ...ids.map((k) => s[k]),
    ...subjects.map((sub) => s.marks[sub.name] ?? "AB"),
    `${s.total}/${s.outOf}`,
    s.percent.toFixed(2),
    s.grade,
    s.result === "PASS" ? "PASS" : `FAIL (${s.failedIn.join(", ")})`,
  ]),
];

if (opt("--csv")) {
  writeFileSync(opt("--csv"), toCsv(rows));
  console.log(`Wrote ${opt("--csv")}`);
}

const widths = rows[0].map((_, c) => Math.max(...rows.map((r) => String(r[c]).length)));
const line = (r) => r.map((v, c) => String(v).padEnd(widths[c])).join("  ").trimEnd();
console.log(line(rows[0]));
console.log(widths.map((w) => "-".repeat(w)).join("  "));
rows.slice(1).forEach((r) => console.log(line(r)));

console.log(`
Students ${summary.students}  Passed ${summary.passed}  Failed ${summary.failed}  Pass % ${summary.passPercent}
Class average ${summary.average}%   Top ${summary.highest}% (${summary.toppers.join(", ")})
`);

for (const s of summary.subjects) {
  console.log(
    `${s.name.padEnd(Math.max(...summary.subjects.map((x) => x.name.length)))}  avg ${String(s.average).padStart(6)}  high ${String(s.highest).padStart(4)}/${s.max}  pass ${s.passPercent}%  top: ${s.toppers.join(", ")}`
  );
}
