export const norm = (s) =>
  String(s ?? "")
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .toLowerCase();
export const date = (d) => new Date(d).toISOString().slice(0, 10);
export const plus = (d, n) => date(Date.parse(d) + 86400000 * n);
export function filter(
  entries,
  [
    search = "",
    uf = "",
    city = "",
    school = "",
    pay = "",
    board = "",
    sphere = "",
  ],
) {
  return entries
    .filter(
      (e) =>
        (!uf || [e.uf, ...(e.locations || [])].includes(uf)) &&
        norm([
          e.title,
          e.organization,
          e.roles,
          e.jobOptions,
          e.city,
          e.cities,
        ]).includes(norm(search)) &&
        norm([e.city, e.cities]).includes(norm(city)) &&
        norm(e.education).includes(norm(school)) &&
        norm(e.board).includes(norm(board)) &&
        norm(e.sphere).includes(norm(sphere)) &&
        (!pay ||
          [...e.facts.matchAll(/R\$\s*([\d.]+(?:,\d+)?)/g)].some(
            (m) =>
              Number(m[1].replaceAll(".", "").replace(",", ".")) >= Number(pay),
          )),
    )
    .sort((a, b) => Number(b.uf === "AC") - Number(a.uf === "AC"));
}
export function documents(e) {
  return [
    ...(e.links || []),
    ...(e.publicLinks || []),
    { label: "Anúncio · PCI Concursos", url: e.url },
  ].filter((d) => /^https:\/\//.test(d.url));
}
export function manual(name, duties, body) {
  const groups = {};
  for (const row of body
    .trim()
    .split("\n")
    .filter((x) => x.trim())) {
    const [name, n, w, ...u] = row.split("|").map((x) => x.trim());
    if (
      !name ||
      !(+n > 0 && Number.isInteger(+n) && +n <= 1000 && +w > 0 && +w <= 100) ||
      !u.join("").trim()
    )
      throw Error("Use Disciplina | questões | peso | conteúdo em cada linha.");
    const g = (groups["s" + name] ??= { name, n: +n, w: +w, units: [] });
    if (g.n !== +n || g.w !== +w)
      throw Error("Quantidade ou peso conflitante.");
    g.units.push(u.join("|"));
  }
  if (!Object.keys(groups).length) throw Error("Informe o conteúdo.");
  return { name, duties, subjects: Object.values(groups) };
}
// One observation per unique, compatible exam with completed topic coding.
export function estimate(rows, topic, today) {
  let sum = 0,
    hits = 0,
    sq = 0;
  const sources = new Set();
  for (const r of rows) {
    const days = (Date.parse(today) - Date.parse(r.date)) / 86400000;
    if (
      !r.reviewed ||
      !(days >= 0 && days <= 3652) ||
      !/^https:\/\//.test(r.source) ||
      sources.has(r.source) ||
      typeof r.topics?.[topic] !== "boolean" ||
      !(r.similarity > 0 && r.similarity <= 1)
    )
      continue;
    sources.add(r.source);
    const w = r.similarity * 2 ** (-days / 1095) * (r.sameBoard ? 1 : 0.5);
    sum += w;
    sq += w * w;
    hits += w * Number(r.topics[topic]);
  }
  const n = sources.size,
    eff = (sum * sum) / sq;
  const p =
    n >= 8 && eff >= 6 && sum >= 3 ? Math.round((100 * hits) / sum) : null;
  return {
    n,
    p,
    sources: [...sources],
    confidence:
      p == null ? "Evidência insuficiente" : eff < 20 ? "Baixa" : "Moderada",
  };
}
export function topics(role, history, today) {
  return role.subjects.flatMap((s) =>
    s.units.map((body, i) => {
      const id = s.name + " • " + (i + 1),
        est = estimate(history, id, today);
      const words = [...new Set(norm(body).match(/[a-z]{7,}/g) || [])]
        .filter((w) => norm(role.duties).includes(w))
        .slice(0, 4);
      return {
        id,
        body,
        s,
        words,
        ...est,
        score:
          ((s.n * s.w) / s.units.length) *
          (1 + words.length * 0.05) *
          (est.p == null ? 1 : 0.5 + est.p / 100),
      };
    }),
  );
}
export function review(state, id, day, ok, end, studied = true) {
  const last = state.cards[id] || { stage: -1, errors: 0 };
  const stage = ok ? Math.min(last.stage + 1, 3) : 0;
  const due = plus(day, [1, 7, 15, 30][stage]);
  state.cards[id] = {
    stage,
    errors: last.errors + Number(!ok),
    due: due >= end ? plus(end, -1) : due,
    done: last.done || (studied && ok),
  };
}
export function plan(ts, state, start, end) {
  const order = (t) =>
    t.score * (1 + Math.min(3, state.cards[t.id]?.errors || 0));
  const pending = ts
    .filter((t) => !state.cards[t.id]?.done)
    .sort((a, b) => order(b) - order(a));
  const days = [];
  for (let d = start; d < end && days.length < 730; d = plus(d, 1)) {
    const k = new Date(d).getUTCDay();
    if (state.days.includes(k))
      days.push({ d, sat: k === 6, units: [], reviews: [] });
  }
  let slots = days.filter((x) => !x.sat);
  if (!slots.length) slots = days;
  const total = pending.reduce((a, t) => a + Math.sqrt(t.body.length), 0);
  let used = 0,
    index = 0;
  for (const t of pending) {
    if (!slots.length) break;
    slots[
      pending.length <= slots.length
        ? index
        : Math.min(slots.length - 1, Math.floor((used / total) * slots.length))
    ].units.push(t);
    index++;
    used += Math.sqrt(t.body.length);
  }
  const due = ts
    .filter((t) => state.cards[t.id])
    .sort(
      (a, b) =>
        state.cards[a.id].due.localeCompare(state.cards[b.id].due) ||
        order(b) - order(a),
    );
  for (const t of due)
    (
      days.find((x) => x.d >= state.cards[t.id].due) || days.at(-1)
    )?.reviews.push(t);
  return days;
}

// Divide o orçamento do dia sem perder minutos nos arredondamentos.
export function dailyMinutes(day, minutes) {
  const result = new Map();
  if (!day) return result;
  function allocate(items, budget, fallback) {
    const names = items.length ? items.map((t) => t.s.name) : [fallback];
    names.forEach((name, i) => {
      const share =
        Math.floor(budget / names.length) + Number(i < budget % names.length);
      result.set(name, (result.get(name) || 0) + share);
    });
  }
  const practice = Math.floor(minutes / 2) + Math.floor(minutes / 3);
  allocate(day.units, practice, day.sat ? "Simulado" : "Prática livre");
  allocate(
    day.reviews.length ? day.reviews : day.units,
    minutes - practice,
    day.sat ? "Revisão de erros" : "Revisão livre",
  );
  return result;
}

export function jobNames(entry) {
  if (entry.jobOptions?.length) return entry.jobOptions;
  if (!entry.roles || /^(varios|diversos) cargos/i.test(norm(entry.roles)))
    return [];
  return entry.roles
    .split(/,\s+|;\s*/)
    .map((x) => x.trim())
    .filter(Boolean);
}

export function matchingJobs(jobs, name = "", duties = "") {
  const words = norm(duties).trim().split(/\s+/).filter(Boolean);
  return jobs.filter(
    (j) =>
      (!name || j.name === name) &&
      words.every((w) => norm(j.duties).includes(w)),
  );
}

export function searchCatalog(entries, f, jobs) {
  return filter(entries, [
    f.query?.trim(),
    f.uf,
    "",
    f.school,
    f.pay,
    f.board,
    f.sphere,
  ]).filter(
    (x) =>
      (!f.city || [x.city, ...(x.cities || [])].includes(f.city)) &&
      (!f.exam || f.exam === x.objectiveDate) &&
      (!f.organization || f.organization === x.organization) &&
      (!(f.job || f.duties?.trim()) ||
        matchingJobs(jobs(x), f.job, f.duties).length),
  );
}
