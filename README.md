# marksheet-cli

Give it the spreadsheet of marks a teacher already has, get back a result sheet: totals, percentages, grades, pass/fail, ranks, and who topped each subject.

No spreadsheet formulas to drag down, no fixing ranks by hand when two students tie.

```
$ marksheet examples/unit-test.csv --sort rank

Rank  Roll  Name         Maths  Physics  Chemistry  English  Total    %      Grade  Result
----  ----  -----------  -----  -------  ---------  -------  -------  -----  -----  --------------
1     6     Meera Iyer   99     95       49         93       336/350  96.00  A1     PASS
2     2     Diya Sharma  88     91       47         90       316/350  90.29  A2     PASS
3     1     Aarav Mehta  92     78       44         81       295/350  84.29  A2     PASS
3     4     Ishita Rao   92     78       44         81       295/350  84.29  A2     PASS
5     3     Khan, Imran  45     29       30         66       170/350  48.57  C2     FAIL (Physics)
6     5     Kabir Singh  AB     55       21         58       134/350  38.29  D      FAIL (Maths)

Students 6  Passed 4  Failed 2  Pass % 66.67
Class average 73.62%   Top 96% (Meera Iyer)

Maths      avg   83.2  high   99/100  pass 83.33%  top: Meera Iyer
...
```

## Install

```bash
npm install -g marksheet-cli
```

Or without installing: `npx marksheet-cli results.csv`

## Input

Export the sheet as CSV from Excel or Google Sheets. Columns called Roll, Name, Student, ID, Admission No, Section, Class or Batch are treated as details; every other column is a subject.

```csv
Roll,Name,Maths,Physics,Chemistry/50,English
1,Aarav Mehta,92,78,44,81
5,Kabir Singh,AB,55,21,58
```

- Subjects are out of 100 unless you say otherwise, either for all of them with `--max 80` or per subject in the header (`Chemistry/50` or `Chemistry (50)`).
- `AB`, `Absent`, `-` or an empty cell means absent, which counts as failing that subject.
- A mark that isn't a number or is above the maximum stops the run and tells you the row, so typos don't slip into the results.

## Options

| Option | |
| --- | --- |
| `--max <n>` | What each subject is out of (default 100) |
| `--pass <n>` | Pass percentage per subject (default 33) |
| `--grades "A+:90,A:75,B:60,C:45,F:0"` | Your own grade scale. Default is the CBSE style A1 to E |
| `--no-rank-failed` | Only rank students who passed |
| `--sort rank` | Print in rank order instead of roll order |
| `--csv out.csv` | Save the result sheet to open in Excel |
| `--json` | Everything as JSON, for feeding into something else |

Ranks use the usual "1, 2, 3, 3, 5" rule: students with the same total share a rank and the next rank is skipped.

## As a library

```js
import { buildMarksheet } from "marksheet-cli";
import { parseCsv } from "marksheet-cli/csv";

const { students, summary } = buildMarksheet(parseCsv(text), { pass: 40 });
```

## License

MIT
