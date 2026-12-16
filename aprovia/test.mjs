import assert from "node:assert/strict";
import { filter } from "./core.mjs";
import fs from "node:fs";
const read = (name) => JSON.parse(fs.readFileSync("data/" + name + ".json"));
const entries = read("concursos").entries;
assert.equal(filter(entries, [])[0].uf, "AC");
assert.ok(
  filter(entries, [
    "policia",
    "AC",
    "rio branco",
    "superior",
    19000,
    "idecan",
    "estadual",
  ]).length,
);
assert.equal(filter(entries, ["", "AC", "", "", 9999999]).length, 0);
const roles = read("pcac").roles;
assert.equal(roles.length, 12);
for (const [i, r] of roles.entries()) {
  assert.match(r.duties, /ATIVIDADES/);
  assert.equal(
    r.subjects.reduce((a, b) => a + b.n, 0),
    100,
  );
  assert.equal(
    r.subjects.reduce((a, b) => a + b.n * b.w, 0),
    i ? 160 : 155,
  );
  assert.ok(r.subjects.every((s) => s.units.every(Boolean)));
}
import { documents, manual } from "./core.mjs";
assert.equal(documents({ url: "javascript:alert()" }).length, 0);
assert.ok(documents(filter(entries, [])[0]).length >= 4);
assert.throws(() => manual("", "", "x"));
assert.equal(manual("", "", "A|3|1|B").subjects[0].n, 3);
import { estimate, topics } from "./core.mjs";
const today = "2026-12-16",
  samples = Array.from({ length: 10 }, (_, i) => ({
    reviewed: true,
    date: today,
    topics: { A: i < 6 },
    sameBoard: true,
    similarity: 1,
    source: "https://example.org/" + i,
  }));
assert.equal(estimate(samples, "A", today).p, 60);
assert.equal(estimate([...samples, ...samples], "B", today).p, null);
assert.equal(estimate(Array(10).fill(samples[0]), "A", today).p, null);
import { plan, review } from "./core.mjs";
const state = { cards: {}, days: [1, 2, 3, 4, 5, 6] },
  ts = topics(roles[1], [], today);
const schedule = plan(ts, state, today, "2027-02-28");
assert.equal(
  new Set(schedule.flatMap((d) => d.units.map((t) => t.id))).size,
  ts.length,
);
assert.ok(
  schedule.every(
    (x) => new Date(x.d).getUTCDay() !== 0 && (!x.sat || !x.units.length),
  ),
);
review(state, "A", today, true, "2027-02-28");
assert.equal(state.cards.A.due, "2026-12-17");
review(state, "A", today, true, "2027-02-28");
assert.equal(state.cards.A.due, "2026-12-23");
import { bank, full, grade } from "./study.mjs";
for (const q of bank()) {
  assert.equal(new Set(q.choices).size, 5);
  assert.ok(ts.some((t) => t.id === q.topic));
}
assert.throws(() => full(roles[1], bank()));
assert.equal(
  grade(roles[1], [{ topic: "Conhecimentos específicos • 1", ok: true }])
    .points,
  2,
);
review(state, "B", today, true, "2027-02-28", false);
assert.ok(!state.cards.B.done);
assert.equal(estimate(samples.slice(0, 7), "A", today).p, null);
assert.equal(estimate(samples.concat(samples), "A", today).n, 10);
import { dailyMinutes } from "./core.mjs";
const subject = (name) => ({ s: { name } });
const testDay = {
  units: [subject("A"), subject("B")],
  reviews: [subject("C")],
};
assert.deepEqual(
  [...dailyMinutes(testDay, 60)],
  [
    ["A", 25],
    ["B", 25],
    ["C", 10],
  ],
);
assert.equal(dailyMinutes(undefined, 60).size, 0);
for (const day of schedule) {
  assert.equal(
    [...dailyMinutes(day, 61).values()].reduce((a, b) => a + b, 0),
    61,
  );
}
import { jobNames, searchCatalog } from "./core.mjs";
const fixtures = [
  {
    organization: "A",
    uf: "AC",
    city: "Rio Branco",
    education: "Superior",
    jobOptions: ["Analista"],
    objectiveDate: "2027-01-01",
  },
  {
    organization: "B",
    uf: "AC",
    city: "Bujari",
    education: "Médio",
    roles: "Vários Cargos",
  },
];
const jobsFor = (e) =>
  jobNames(e).map((name) => ({
    name,
    duties: "Revisar processos e documentos",
  }));
assert.equal(searchCatalog(fixtures, {}, jobsFor).length, 2);
assert.equal(
  searchCatalog(fixtures, { uf: "AC", school: "Médio" }, jobsFor).length,
  1,
);
assert.equal(
  searchCatalog(
    fixtures,
    { uf: "AC", school: "Médio", city: "Rio Branco" },
    jobsFor,
  ).length,
  0,
);
assert.equal(
  searchCatalog(
    fixtures,
    { query: "analista", duties: "documentos revisar" },
    jobsFor,
  ).length,
  1,
);
assert.equal(
  searchCatalog(fixtures, { job: "Analista", exam: "2027-02-01" }, jobsFor)
    .length,
  0,
);
assert.equal(jobNames(fixtures[1]).length, 0);
