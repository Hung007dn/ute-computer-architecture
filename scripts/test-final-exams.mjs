import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";

const exams = JSON.parse(readFileSync("data/final-exams-full.json", "utf8"));
const counts = [24, 45, 45, 45, 45, 45, 42, 53, 45, 45, 36];
assert.deepEqual(exams.map(e => e.questions.length), counts);
assert.equal(new Set(exams.map(e => e.id)).size, counts.length);
let graded = 0;
for (const { id, questions } of exams) {
  questions.forEach((q, i) => {
    const file = join("public", "exams", id, (i + 1) + ".webp");
    assert.equal(readFileSync(file).toString("ascii", 8, 12), "WEBP", file);
    assert.ok(q.width > 0 && q.height > 0 && q.page >= (questions[i-1]?.page ?? 1), file);
    assert.ok(q.answers.every(v => v.trim()), file);
    const rows = q.kind === "match" ? q.fields ?? q.answers.length :
      ["single", "multiple"].includes(q.kind) ? q.options.length : 0;
    assert.equal(q.regions.length, rows + 1, file);
    let previous = 0;
    for (const [top, bottom, width] of q.regions) {
      assert.ok(top >= previous && top < bottom && bottom <= q.height && width > 0 && width <= q.width, file);
      previous = bottom;
    }
    if (q.answers.length && !q.manual) graded++;
    switch (q.kind) {
      case "single":
      case "multiple":
        assert.ok(q.options.length >= 2 && q.answers.every(v => q.options.includes(v)), file);
        assert.deepEqual(q.answers, [...new Set(q.answers)].sort(), file);
        if (q.kind === "single") assert.ok(q.answers.length <= 1, file);
        break;
      case "match":
        assert.ok((q.fields ?? q.answers.length) > 1 && q.answers.every(v => q.options.includes(v)), file);
        break;
      case "unit":
        assert.ok(q.answers.length === 2 && q.options.includes(q.answers[1]), file);
        break;
      case "fill": assert.equal(q.answers.length, 1, file); break;
      case "essay": assert.equal(q.answers.length, 0, file); break;
      default: assert.fail(file);
    }
  });
}
console.log({ exams: exams.length, questions: counts.reduce((a,b) => a+b), graded });
