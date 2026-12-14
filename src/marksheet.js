export const DEFAULT_GRADES = [
  ["A1", 91],
  ["A2", 81],
  ["B1", 71],
  ["B2", 61],
  ["C1", 51],
  ["C2", 41],
  ["D", 33],
  ["E", 0],
];

const ID_COLUMN = /^(s\.?\s?no\.?|sr\.?\s?no\.?|roll(\s?no\.?)?|name|student(\s?name)?|id|admission(\s?no\.?)?|section|class|batch)$/i;
const ABSENT = /^(ab|abs|absent|-)$/i;

export function parseGrades(spec) {
  return spec
    .split(",")
    .map((part) => {
      const [name, min] = part.split(":").map((s) => s.trim());
      if (!name || !Number.isFinite(Number(min))) throw new Error(`Bad grade "${part}", expected NAME:MIN`);
      return [name, Number(min)];
    })
    .sort((a, b) => b[1] - a[1]);
}

export function gradeFor(percent, scale = DEFAULT_GRADES) {
  for (const [name, min] of scale) if (percent >= min) return name;
  return scale[scale.length - 1][0];
}

function parseSubject(header, defaultMax) {
  const m = header.match(/^(.*?)\s*[/(]\s*(\d+(?:\.\d+)?)\s*\)?$/);
  if (m) return { name: m[1].trim(), max: Number(m[2]) };
  return { name: header.trim(), max: defaultMax };
}

export function rankBy(items, score) {
  const sorted = [...items].sort((a, b) => score(b) - score(a));
  const ranks = new Map();
  sorted.forEach((item, i) => {
    const prev = sorted[i - 1];
    ranks.set(item, prev && score(prev) === score(item) ? ranks.get(prev) : i + 1);
  });
  return ranks;
}

const round2 = (n) => Math.round(n * 100) / 100;

export function buildMarksheet(rows, options = {}) {
  const { max = 100, pass = 33, grades = DEFAULT_GRADES, rankFailed = true } = options;
  const [header, ...body] = rows;
  if (!header || !body.length) throw new Error("Need a header row and at least one student");

  const idCols = [];
  const subjects = [];
  header.forEach((h, col) => {
    if (ID_COLUMN.test(h.trim())) idCols.push({ name: h.trim(), col });
    else subjects.push({ ...parseSubject(h, max), col });
  });
  if (!subjects.length) throw new Error("No subject columns found");

  const students = body.map((row, i) => {
    const info = Object.fromEntries(idCols.map((c) => [c.name, (row[c.col] ?? "").trim()]));
    const marks = {};
    const failed = [];
    let total = 0;

    for (const s of subjects) {
      const raw = (row[s.col] ?? "").trim();
      if (raw === "" || ABSENT.test(raw)) {
        marks[s.name] = null;
        failed.push(s.name);
        continue;
      }
      const n = Number(raw);
      if (!Number.isFinite(n) || n < 0 || n > s.max) {
        throw new Error(`Row ${i + 2}, ${s.name}: "${raw}" is not a mark out of ${s.max}`);
      }
      marks[s.name] = n;
      total += n;
      if ((n / s.max) * 100 < pass) failed.push(s.name);
    }

    const outOf = subjects.reduce((sum, s) => sum + s.max, 0);
    const percent = round2((total / outOf) * 100);

    return {
      ...info,
      marks,
      total,
      outOf,
      percent,
      grade: gradeFor(percent, grades),
      result: failed.length ? "FAIL" : "PASS",
      failedIn: failed,
      rank: null,
    };
  });

  const ranked = rankFailed ? students : students.filter((s) => s.result === "PASS");
  const ranks = rankBy(ranked, (s) => s.total);
  for (const s of ranked) s.rank = ranks.get(s);

  return { subjects: subjects.map(({ name, max }) => ({ name, max })), students, summary: summarise(subjects, students) };
}

function summarise(subjects, students) {
  const passed = students.filter((s) => s.result === "PASS").length;
  const top = Math.max(...students.map((s) => s.percent));

  const bySubject = subjects.map(({ name, max }) => {
    const scores = students.map((s) => s.marks[name]).filter((m) => m != null);
    const highest = scores.length ? Math.max(...scores) : null;
    return {
      name,
      max,
      appeared: scores.length,
      average: scores.length ? round2(scores.reduce((a, b) => a + b, 0) / scores.length) : null,
      highest,
      passPercent: round2((students.filter((s) => !s.failedIn.includes(name)).length / students.length) * 100),
      toppers: students.filter((s) => highest != null && s.marks[name] === highest).map(label),
    };
  });

  return {
    students: students.length,
    passed,
    failed: students.length - passed,
    passPercent: round2((passed / students.length) * 100),
    average: round2(students.reduce((a, s) => a + s.percent, 0) / students.length),
    highest: top,
    toppers: students.filter((s) => s.percent === top).map(label),
    subjects: bySubject,
  };
}

function label(s) {
  return s.Name ?? s.name ?? s["Student Name"] ?? s.Roll ?? s["Roll No"] ?? "?";
}
