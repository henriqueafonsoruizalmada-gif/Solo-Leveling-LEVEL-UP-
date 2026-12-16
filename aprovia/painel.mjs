import {
  filter,
  jobNames,
  matchingJobs,
  searchCatalog,
  documents,
  manual,
  topics,
  plan,
  review,
  plus,
  dailyMinutes,
} from "./core.mjs";
import { bank, lessons, logic, full, grade } from "./study.mjs";
const $ = (s) => document.querySelector(s),
  view = $("article"),
  modal = $("dialog");
const esc = (x) =>
  String(x ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
const btn = (label, cmd, cl = "") =>
  `<button class="${cl}" data-c="${esc(cmd)}">${esc(label)}</button>`;
const box = (x) => '<div class="box">' + x + "</div>",
  tag = (x) => '<span class="tag">' + esc(x) + "</span>",
  links = (e) =>
    documents(e)
      .map(
        (l) =>
          `<a target="_blank" rel="noopener noreferrer" href="${esc(l.url)}">${esc(l.label)}${l.available === false ? " · verificação falhou" : ""} ↗</a>`,
      )
      .join("<br>");
const options = (a) =>
  a.map((x, i) => `<option value="${i}">${esc(x)}</option>`).join("");
const fmt = (d) => d?.split("-").reverse().join("/"),
  now = () => new Intl.DateTimeFormat("sv-SE").format(new Date());
let today = now(),
  timer;
function toast(x) {
  const s = $("[role=status]");
  s.hidden = false;
  s.textContent = x;
  clearTimeout(timer);
  timer = setTimeout(() => (s.hidden = true), 4700);
}
function show(x) {
  $("section").innerHTML = x;
  modal.showModal();
  modal.scrollTop = 0;
}
$("#close").onclick = () => modal.close();
const tabs = [
  "Início",
  "Concursos",
  "Cronograma",
  "Estudar",
  "Questões",
  "Simulados",
  "Biblioteca",
  "Tutor IA",
  "Desempenho",
];
const icons = [
  "M3 10L12 3 21 10V21H15V14H9V21H3Z",
  "M3 8L12 3 21 8ZM5 11V18M12 11V18M19 11V18M2 21H22",
  "M3 6H21V21H3ZM7 3V8M17 3V8M3 11H21M8 16H10",
  "M12 6Q7 3 2 5V19Q7 17 12 20Q17 17 22 19V5Q17 3 12 6V20",
  "M4 3H20V21H4ZM8 12L11 15 16 9",
  "M12 6A8 8 0 1 0 12.01 6M12 10V14L16 16M9 2H15",
  "M3 4H8V20H3ZM11 4V20M14 5L18 4 22 19 18 20Z",
  "M10 4Q11 12 18 13Q11 14 10 22Q9 14 2 13Q9 12 10 4M19 2V8M16 5H22",
  "M4 20V13M11 20V4M18 20V9",
];
$("nav").innerHTML = tabs
  .map((t, i) =>
    btn(t, "go" + i).replace(
      ">" + t,
      '><svg viewBox="0 0 24 24"><path d="' + icons[i] + '"/></svg>' + t,
    ),
  )
  .join("");
document.documentElement.classList.toggle(
  "dark",
  localStorage.theme === "dark",
);
$("#theme").onclick = () =>
  (localStorage.theme = document.documentElement.classList.toggle("dark")
    ? "dark"
    : "light");
const json = async (n) =>
  (await fetch("data/" + n + ".json", { cache: "no-cache" })).json();
let catalog, official, roles, officialHash;
try {
  [catalog, official, { roles, sha: officialHash }] = await Promise.all(
    ["concursos", "official", "pcac"].map(json),
  );
} catch {
  view.textContent =
    "Não foi possível carregar os dados. Atualize a página para tentar novamente.";
  throw Error("Dados indisponíveis");
}
const pc = Object.keys(official)[0],
  entries = catalog.entries;
const supplements = await json("selection").catch(() => ({}));
function enrich(items) {
  for (const x of items) {
    if (x.url === pc) {
      x.jobOptions = roles.map((r) => r.name);
      x.objectiveDate = "2027-02-28";
    } else if (!x.selectionVersion && supplements[x.url])
      Object.assign(x, supplements[x.url]);
  }
}
enrich(entries);
let db = JSON.parse(localStorage.aproviaV2 || '{"profiles":{},"selected":""}'),
  page = 0,
  st,
  e,
  role,
  ts,
  days,
  qs,
  current = 0,
  run,
  chosen,
  token = "",
  answer = "",
  request = "",
  num = 12;
const save = () => (localStorage.aproviaV2 = JSON.stringify(db));
function activate(entry, r, end) {
  const key = entry.url + "#" + r.name;
  db.profiles[key] ??= {
    entry,
    role: r,
    end,
    days: [1, 2, 3, 4, 5, 6],
    minutes: 60,
    cards: {},
    log: [],
    history: [],
    extra: [],
    reports: [],
  };
  db.selected = key;
  current = 0;
  answer = request = "";
  run = null;
  save();
  go(0);
}
function refresh() {
  today = now();
  st = db.profiles[db.selected];
  if (!st) return;
  e = st.entry;
  role = st.role;
  ts = topics(role, st.history, today);
  days = plan(ts, st, today, st.end);
  qs = [...(e.url === pc ? bank() : []), ...st.extra];
}
function go(i) {
  modal.close();
  view.oninput = null;
  page = i;
  refresh();
  if (!st && i > 1) {
    page = 1;
    toast("Escolha um concurso e um cargo para começar.");
  }
  $("#heading").textContent = tabs[page];
  $("#target").textContent = st
    ? e.uf + " · " + role.name.split(" · ")[0] + " ⌄"
    : "Selecionar concurso ↓";
  $("#target").onclick = () => go(1);
  const nav = $("nav");
  [...nav.children].forEach((b, j) => b.classList.toggle("on", j === page));
  nav.scrollLeft = nav.children[page].offsetLeft - nav.clientWidth / 2 + 45;
  [
    home,
    catalogue,
    schedule,
    study,
    questions,
    simulation,
    library,
    tutor,
    stats,
  ][page]();
  window.scrollTo(0, 0);
}
function summary() {
  const a = st.log.filter((x) => "ok" in x),
    done = ts.filter((t) => st.cards[t.id]?.done).length;
  return (
    '<div class="stats">' +
    [
      ["Progresso no edital", Math.round((100 * done) / ts.length) + "%"],
      ["Questões resolvidas", a.length],
      [
        "Acertos",
        a.length
          ? Math.round((100 * a.filter((x) => x.ok).length) / a.length) + "%"
          : "—",
      ],
      [
        "Tempo registrado",
        st.log.reduce((n, x) => n + (x.min || 0), 0) + " min",
      ],
    ]
      .map(([k, v]) => box("<small>" + k + "</small><b>" + v + "</b>"))
      .join("") +
    "</div>"
  );
}
function status(x) {
  if (x.deadlineDate && x.deadlineDate < today) return "Prazo encerrado";
  if (x.url === pc && today >= "2026-11-11" && today <= "2027-01-14")
    return "Inscrições abertas desde 11/11/2026";
  return "Situação a confirmar";
}
function card(x) {
  return box(
    tag([x.uf, x.sphere, x.board].filter(Boolean).join(" · ")) +
      "<h3>" +
      esc(x.organization || x.title) +
      "</h3><p>" +
      esc(x.facts) +
      " · " +
      esc(x.education || "Escolaridade a conferir") +
      "</p><small>" +
      status(x) +
      " · " +
      esc(x.deadline || "Prazo a confirmar") +
      '</small><div class="actions">' +
      btn("Ver cargos →", "entry" + entries.indexOf(x), "primary") +
      "</div>",
  );
}
function home() {
  const ac = filter(entries, []);
  if (!st) {
    view.innerHTML =
      '<div class="hero"><small>APROVIA　 /　 GUIA DE ESTUDOS</small><h1>Qual é o seu próximo concurso?</h1><p>Escolha um cargo para organizar o edital, planejar a semana e revisar seus erros.</p>' +
      btn("Explorar concursos →", "go1") +
      "</div>" +
      favorites() +
      '<div class="row"><h2>Prioridade no Acre</h2><small>' +
      entries.length +
      ' anúncios no Brasil</small></div><div class="grid">' +
      ac
        .filter((x) => x.uf === "AC")
        .slice(0, 4)
        .map(card)
        .join("") +
      box(
        "<h3>Já tem um plano?</h3><p>Seus estudos ficam salvos neste navegador. Você também pode importar uma cópia.</p>" +
          btn("Importar progresso", "restore"),
      ) +
      '</div><h2>Outros estados</h2><div class="grid">' +
      ac
        .filter((x) => x.uf !== "AC")
        .slice(0, 4)
        .map(card)
        .join("") +
      "</div>";
    return;
  }
  const remaining = Math.round(
    (Date.parse(st.end) - Date.parse(today)) / 86400000,
  );
  view.innerHTML =
    '<div class="hero"><small>' +
    esc(e.uf) +
    "　 /　 " +
    (remaining >= 0
      ? remaining + " DIAS ATÉ A PROVA"
      : "DATA DA PROVA PASSADA") +
    "</small><h1>" +
    esc(role.name) +
    "</h1><p>" +
    esc(e.organization) +
    " · " +
    fmt(st.end) +
    "</p>" +
    btn("Ver meu cronograma →", "go2") +
    "</div>" +
    favorites() +
    summary() +
    (st.alert ? box(esc(st.alert) + btn("Entendi", "ack")) : "") +
    "<h2>Próxima sessão</h2>" +
    (days.length ? session(days[0]) : "Sem sessões até a prova.") +
    "<h2>Meus planos</h2>" +
    Object.values(db.profiles)
      .map((x, i) => btn(x.role.name + " · " + x.entry.uf, "profile" + i))
      .join(" ") +
    '<div class="actions">' +
    btn("Exportar progresso", "export") +
    btn("Importar cópia", "restore") +
    "</div>";
}
const jobs = (x) =>
  x.url === pc
    ? roles.map((r) => ({ ...r, duties: r.duties.split("ATIVIDADES:").at(-1) }))
    : jobNames(x).map((name) => ({ name, duties: "" }));
const saved = () => Object.values(db.saved || {});
function favorites() {
  if (!saved().length) return "";
  return (
    "<h2>Concursos salvos</h2>" +
    saved()
      .map(({ entry, name }, i) =>
        box(
          "<h3>" +
            esc(entry.organization) +
            "</h3><p>" +
            esc(name || "Cargo a confirmar") +
            "</p>" +
            btn("Abrir concurso", "openfav" + i) +
            " " +
            btn("Remover dos salvos", "unfav" + i),
        ),
      )
      .join("")
  );
}
const unique = (a) =>
  [...new Set(a.filter(Boolean))].sort((a, b) => a.localeCompare(b, "pt-BR"));
function field(label, name, values, empty = "Qualquer", format = (x) => x) {
  return (
    "<label>" +
    label +
    '<select class="choice" name="' +
    name +
    '" id="f-' +
    name +
    '"><option value="">' +
    empty +
    "</option>" +
    values
      .map(
        (x) => '<option value="' + esc(x) + '">' + esc(format(x)) + "</option>",
      )
      .join("") +
    "</select></label>"
  );
}
function cities(uf) {
  return unique(
    entries
      .filter((x) => !uf || [x.uf, ...(x.locations || [])].includes(uf))
      .flatMap((x) => [x.city, ...(x.cities || [])]),
  );
}
function catalogue() {
  num = 12;
  const all = (k) => unique(entries.map((x) => x[k]));
  const names = unique(entries.flatMap((x) => jobNames(x)));
  const hints = unique([...names, ...all("organization")]);
  view.innerHTML =
    box(
      '<form id="filters"><label>Buscar órgão ou cargo<input type="search" name="query" id="q" placeholder="Digite parte do nome" list="terms" autocomplete="off"></label><datalist id="terms">' +
        hints.map((x) => '<option value="' + esc(x) + '"></option>').join("") +
        "</datalist>" +
        '<p>Escolha só o que souber. Os resultados atendem a todos os filtros selecionados.</p><div class="grid">' +
        field(
          "Estado",
          "uf",
          unique(entries.flatMap((x) => [x.uf, ...(x.locations || [])])),
          "Todos",
          (u) => u + " · " + (catalog.states[u]?.name || u),
        ) +
        field("Município", "city", cities(), "Todos") +
        field("Cargo", "job", names, "Todos") +
        field(
          "Escolaridade",
          "school",
          unique(
            entries.flatMap((x) =>
              x.education
                .split(/\s*\/\s*/)
                .map((y) => y.replace(/^Ensino /i, "")),
            ),
          ),
        ) +
        '</div><details><summary>Mais filtros</summary><div class="grid">' +
        field("Órgão", "organization", all("organization"), "Todos") +
        field(
          "Data da prova objetiva",
          "exam",
          all("objectiveDate"),
          "Todas",
          fmt,
        ) +
        field("Banca", "board", all("board"), "Todas") +
        field("Esfera administrativa", "sphere", all("sphere"), "Todas") +
        '<label>Remuneração máxima a partir de R$<input class="choice" type="number" name="pay" min="0" step="any" list="salaries" placeholder="Qualquer valor"></label><datalist id="salaries">' +
        [1500, 2000, 3000, 5000, 8000, 10000, 15000, 20000]
          .map((v) => '<option value="' + v + '"></option>')
          .join("") +
        "</datalist>" +
        '<label>Atribuições do cargo<input class="choice" name="duties" placeholder="Ex. documentos" list="activities"></label><datalist id="activities">' +
        unique(
          roles.flatMap(
            (r) => r.duties.match(/\b[a-záéíóúçãõ]{5,}(?:ar|er|ir)\b/g) || [],
          ),
        )
          .map((t) => '<option value="' + esc(t) + '"></option>')
          .join("") +
        "</datalist></div><small>As atribuições só estão disponíveis para cargos com edital revisado. Escolaridade e salário são do anúncio e podem variar por cargo.</small></details>" +
        '<div class="actions"><button class="primary" type="submit">Buscar concursos</button><button type="reset">Limpar filtros</button></div></form>',
    ) +
    '<div id="list"></div><small>PCI Concursos · ' +
    fmt(catalog.updatedAt.slice(0, 10)) +
    ' · Confirme as informações no edital.</small><br><a href="catalogo.html">Abrir catálogo original ↗</a>';
  const form = $("#filters");
  function update(ev) {
    if (ev.target.name === "uf") {
      const old = $("#f-city").value,
        available = cities(ev.target.value);
      $("#f-city").parentElement.outerHTML = field(
        "Município",
        "city",
        available,
        "Todos",
      );
      if (available.includes(old)) $("#f-city").value = old;
    }
    if (["uf", "city", "school", "organization"].includes(ev.target.name)) {
      const prev = $("#f-job").value;
      const { uf, city, school, organization } = Object.fromEntries(
        new FormData(form),
      );
      const relevant = searchCatalog(
        entries,
        { uf, city, school, organization },
        jobs,
      );
      const choices = unique([...relevant.flatMap(jobNames), prev]);
      $("#f-job").parentElement.outerHTML = field(
        "Cargo",
        "job",
        choices,
        "Todos",
      );
      $("#f-job").value = prev;
    }
    num = 12;
    list();
  }
  form.oninput = update;
  form.onchange = update;
  form.onsubmit = (ev) => {
    ev.preventDefault();
    list();
    $("#list").scrollIntoView({ block: "start" });
  };
  form.onreset = (ev) => {
    ev.preventDefault();
    catalogue();
  };
  list();
}
function list() {
  const a = searchCatalog(
    entries,
    Object.fromEntries(new FormData($("#filters"))),
    jobs,
  );
  $("#list").innerHTML =
    '<h2 aria-live="polite">' +
    a.length +
    (a.length === 1 ? " concurso" : " concursos") +
    "</h2>" +
    (a.length
      ? '<div class="grid">' + a.slice(0, num).map(card).join("") + "</div>"
      : box(
          "Nenhum anúncio com todos os dados selecionados. Remova um filtro ou tente outro termo.",
        )) +
    (num < a.length ? btn("Ver mais", "more") : "");
}
function selectedName() {
  const v = $("#role").value;
  return v === "other"
    ? $("#name").value.trim()
    : v === ""
      ? ""
      : jobs(chosen)[v].name;
}
function pick(x, preference = "") {
  chosen = x;
  const reviewed = x.url === pc;
  const names = jobs(x).map((j) => j.name);
  const match = matchingJobs(
    jobs(x),
    $("#f-job")?.value,
    $('[name="duties"]')?.value,
  )[0]?.name;
  const selected =
    preference ||
    $("#f-job")?.value ||
    ($('[name="duties"]')?.value ? match : "") ||
    db.saved?.[x.url]?.name;
  show(
    "<h2>" +
      esc(x.organization) +
      "</h2><p>" +
      esc(x.facts) +
      " · " +
      status(x) +
      " · " +
      esc(x.deadline) +
      "</p>" +
      '<label>Cargo e especialidade<select id="role" class="choice">' +
      (!reviewed
        ? '<option value="">' +
          (names.length
            ? "Selecione um cargo"
            : "Cargos a confirmar no edital") +
          "</option>"
        : "") +
      options(names) +
      (!reviewed
        ? '<option value="other">Outro cargo do edital</option>'
        : "") +
      "</select></label>" +
      (reviewed
        ? '<label>Data prevista da prova<select class="choice" disabled><option>28/02/2027</option></select></label><div id="duties"></div>'
        : '<div id="custom" hidden><label>Nome do cargo<input id="name"></label></div>' +
          '<label>Prova objetiva<select class="choice" id="examChoice"><option value="">' +
          (x.objectiveDate
            ? fmt(x.objectiveDate) + " · previsão do anúncio"
            : "Data a confirmar") +
          '</option><option value="custom">Informar data do edital</option></select></label>' +
          '<div id="dateField" hidden><label>Data da prova<input id="end" type="date"></label></div>' +
          '<details><summary>Atribuições e conteúdo do edital</summary><p>Dados ainda não revisados. Você pode salvar o concurso agora e preencher depois, se quiser criar um plano.</p><label>Atribuições (opcional)<textarea id="duties"></textarea></label><label>Uma linha por assunto<textarea id="body" placeholder="Disciplina | questões | peso | assunto"></textarea></label></details>') +
      '<div class="actions">' +
      btn("Salvar concurso", "favorite", reviewed ? "" : "primary") +
      btn(
        reviewed ? "Usar este cargo →" : "Criar plano com edital",
        "activate",
        reviewed ? "primary" : "",
      ) +
      '</div><p id="error" role="alert"></p><h3>Fontes</h3>' +
      links(x),
  );
  const select = $("#role");
  if (names.includes(selected)) select.value = names.indexOf(selected);
  else if (reviewed) select.value = 1;
  else if (selected) {
    select.value = "other";
    $("#name").value = selected;
  } else if (names.length === 1) select.value = 0;
  if (!reviewed) {
    const draft = db.saved?.[x.url];
    if (draft?.date) {
      $("#examChoice").value = "custom";
      $("#end").value = draft.date;
      $("#dateField").hidden = false;
    }
    if (draft?.name === selectedName()) {
      $("#duties").value = draft.duties || "";
      $("#body").value = draft.body || "";
    }
    $("#examChoice").onchange = () =>
      ($("#dateField").hidden = $("#examChoice").value !== "custom");
    $("#custom").hidden = select.value !== "other";
    select.onchange = () => {
      $("#custom").hidden = select.value !== "other";
      const same = draft?.name === selectedName();
      $("#duties").value = same ? draft.duties || "" : "";
      $("#body").value = same ? draft.body || "" : "";
    };
    return;
  }
  if ($("#role")) {
    const select = $("#role");
    select.onchange = () => {
      const r = roles[select.value];
      $("#duties").innerHTML =
        "<p>" +
        r.pay.toLocaleString("pt-BR", { style: "currency", currency: "BRL" }) +
        " · " +
        r.subjects.length +
        " disciplinas · 100 questões</p><details><summary>Requisitos e atribuições</summary>" +
        esc(r.duties) +
        "</details>";
    };
    select.onchange();
  }
}
const unit = (t) => btn(t.id, "unit" + ts.indexOf(t));
function session(d) {
  const total = st.minutes,
    theory = Math.floor(total / 2),
    practice = Math.floor(total / 3);
  return box(
    tag(
      ["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"][
        new Date(d.d).getUTCDay()
      ] +
        " · " +
        fmt(d.d),
    ) +
      "<h3>" +
      (d.sat
        ? "Simulado e revisão dos erros"
        : d.units.length
          ? "Estudo dirigido"
          : "Revisão e prática") +
      "</h3><p>" +
      (d.sat
        ? theory + practice + " min de simulado"
        : theory + " min de teoria · " + practice + " min de questões") +
      " · " +
      (total - theory - practice) +
      " min de revisão</p>" +
      (d.sat ? btn("Simulados", "go5") : "") +
      d.units
        .map(
          (t) =>
            "<div>" +
            unit(t) +
            "<p>" +
            esc(t.body.slice(0, 115)) +
            "…</p></div>",
        )
        .join("") +
      (d.reviews.length
        ? "<h4>Revisar</h4>" + d.reviews.map(unit).join(" ")
        : "") +
      (!d.units.length && !d.reviews.length
        ? btn("Praticar questões", "go4")
        : ""),
  );
}
let weekOffset = 0;
function scheduleBody() {
  const table = localStorage.aproviaSchedule === "table";
  const controls =
    '<div class="actions switcher">' +
    btn("Lista", "listview", table ? "" : "primary") +
    btn("Tabela semanal", "tableview", table ? "primary" : "") +
    "</div>";
  const output = $("#scheduleBody");
  if (!days.length) {
    output.innerHTML = controls + "Sem dias disponíveis antes da prova.";
    return;
  }
  if (!table) {
    output.innerHTML = controls + days.map(session).join("");
    return;
  }
  const monday = (d) => plus(d, -((new Date(d).getUTCDay() + 6) % 7));
  const first = monday(days[0].d);
  const last = monday(days.at(-1).d);
  weekOffset = Math.max(
    0,
    Math.min(weekOffset, (Date.parse(last) - Date.parse(first)) / 604800000),
  );
  const start = plus(first, weekOffset * 7);
  const labels = ["Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"];
  if (st.days.includes(0)) labels.push("Dom");
  const dates = labels.map((_, i) => plus(start, i));
  const columns = dates.map((date) =>
    dailyMinutes(
      days.find((d) => d.d === date),
      st.minutes,
    ),
  );
  const names = [...new Set(columns.flatMap((c) => [...c.keys()]))];
  const sum = (values) => values.reduce((a, b) => a + b, 0);
  const short = (date) => fmt(date).slice(0, 5);
  const row = (name, values) =>
    '<tr><th scope="row">' +
    esc(name) +
    "</th>" +
    [...values, sum(values)]
      .map((n) => "<td>" + (n ? n + " min" : "—") + "</td>")
      .join("") +
    "</tr>";
  output.innerHTML =
    '<div class="row">' +
    controls +
    '<div class="weeknav"><button aria-label="Semana anterior" data-c="prevweek" ' +
    (start === first ? "disabled" : "") +
    ">‹</button><b>" +
    short(start) +
    " a " +
    fmt(dates.at(-1)) +
    '</b><button aria-label="Próxima semana" data-c="nextweek" ' +
    (start === last ? "disabled" : "") +
    ">›</button></div></div>" +
    '<div class="weekgrid" tabindex="0" role="region" aria-label="Tempo planejado por matéria"><table><thead><tr><th scope="col">Matéria</th>' +
    labels
      .map(
        (l, i) =>
          '<th scope="col" class="' +
          (dates[i] === today ? "current" : "") +
          '">' +
          l +
          "<br>" +
          short(dates[i]) +
          "</th>",
      )
      .join("") +
    '<th scope="col">Total</th></tr></thead><tbody>' +
    names
      .map((name) =>
        row(
          name,
          columns.map((c) => c.get(name) || 0),
        ),
      )
      .join("") +
    "</tbody><tfoot>" +
    row(
      "Total",
      columns.map((c) => sum([...c.values()])),
    ) +
    "</tfoot></table></div>" +
    "<small>Minutos planejados a partir de hoje, incluindo questões e revisões. O traço indica que não há tempo programado.</small>";
}
function schedule() {
  view.innerHTML =
    "<details><summary>" +
    st.minutes +
    " min por dia · " +
    st.days.length +
    ' dias por semana　Editar</summary><div class="actions">' +
    ["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"]
      .map((x, i) => btn(x, "day" + i, st.days.includes(i) ? "sel" : ""))
      .join("") +
    '</div><label>Minutos por dia<input id="minutes" type="number" min="6" max="720" value="' +
    st.minutes +
    '"></label><label>Prova<input type="date" id="end" value="' +
    esc(st.end) +
    '"></label>' +
    btn("Recalcular plano", "replan", "primary") +
    "</details><p>O plano é atualizado ao abrir e após cada registro. Se houver vários tópicos no mesmo dia, divida o tempo entre eles.</p>" +
    '<div id="scheduleBody"></div>';
  weekOffset = 0;
  scheduleBody();
}
function study() {
  const t = ts[current],
    i = Number(t.id.split(" • ").at(-1)),
    lesson = e.url === pc && t.id === logic(i) && lessons[i],
    c = st.cards[t.id];
  view.innerHTML =
    '<label>Conteúdo do edital<select id="topic">' +
    options(
      ts.map(
        (x) =>
          (st.cards[x.id]?.done ? "✓ " : "") +
          x.id +
          " · " +
          x.body.slice(0, 48),
      ),
    ) +
    "</select></label>" +
    box(
      tag(t.s.n + " questões na disciplina · peso " + t.s.w) +
        "<h3>" +
        esc(t.id) +
        "</h3><p>" +
        esc(t.body) +
        "</p><details><summary>Prioridade e evidências</summary>" +
        priority(t) +
        "<p>Termos em comum com os requisitos e atribuições: " +
        esc(t.words.join(", ") || "nenhum identificado") +
        ".</p></details>" +
        (lesson
          ? "<h2>" +
            lesson[0] +
            "</h2><p>" +
            lesson[1] +
            "</p><h4>Exemplo</h4>" +
            lesson[2] +
            "<h4>Resumo</h4>" +
            lesson[3] +
            "<p>Material autoral de IA · Anexo III, Raciocínio Lógico</p>"
          : "<p>Aula local ainda indisponível para este tópico. Consulte a bibliografia ou solicite uma explicação ao tutor configurado.</p>") +
        '<div class="actions">' +
        btn("Pedir aula ao tutor", "lesson") +
        btn("Praticar este tópico", "practice") +
        "</div>",
    ) +
    box(
      "<h3>Registrar estudo</h3>" +
        (c ? "<p>Revisão prevista para " + fmt(c.due) + "</p>" : "") +
        '<label>Minutos estudados<input type="number" id="spent" min="1" max="720" value="' +
        Math.floor(st.minutes / 2) +
        '"></label><div class="actions">' +
        btn("Concluí", "done", "primary") +
        btn("Ainda tenho dificuldade", "hard") +
        "</div>",
    ) +
    "<h2>Mapa do edital</h2>" +
    role.subjects
      .map(
        (s) =>
          "<details><summary>" +
          esc(s.name) +
          " · " +
          s.units.length +
          " blocos</summary>" +
          ts
            .filter((x) => x.s === s)
            .map(
              (x) =>
                "<p>" +
                unit(x) +
                " " +
                esc(x.body.slice(0, 80)) +
                "…</p>" +
                priority(x),
            )
            .join("") +
          "</details>",
      )
      .join("");
  $("#topic").value = current;
  $("#topic").onchange = (ev) => {
    current = +ev.target.value;
    study();
  };
}
function priority(t) {
  const level = t.p >= 75 ? 0 : t.p >= 50 ? 1 : t.p >= 25 ? 2 : 3;
  return (
    "<small>" +
    t.n +
    " provas · " +
    (t.p === null
      ? "Evidência insuficiente para estimar cobrança. Ordem pelo peso, extensão, atribuições e erros."
      : ["🔴 Muito alta", "🟠 Alta", "🟡 Moderada", "🟢 Baixa"][level] +
        " · " +
        t.p +
        "% de incidência ponderada · confiança " +
        t.confidence +
        " · estimativa sem garantia") +
    "</small>" +
    t.sources.map((x) => "<br>" + esc(x)).join("")
  );
}
function library() {
  view.innerHTML =
    box(
      "<h3>" +
        esc(e.organization) +
        "</h3>" +
        links(e) +
        "<details><summary>Atribuições e requisitos</summary>" +
        esc(role.duties) +
        "</details>",
    ) +
    box(
      '<h3>Fontes de consulta</h3><a href="https://www.in.gov.br/" target="_blank" rel="noopener">Diário Oficial da União ↗</a><a href="https://diario.ac.gov.br/" target="_blank" rel="noopener">Diário Oficial do Acre ↗</a><a href="https://www.diariomunicipal.com.br/" target="_blank" rel="noopener">Diários municipais ↗</a>',
    ) +
    box(
      "<h3>Acervo pessoal</h3><p>Inclua provas anteriores, gabaritos, retificações e outros documentos por URL.</p>" +
        links({ links: st.docs }) +
        '<label>Descrição<input id="label"></label><label>URL HTTPS<input id="url"></label>' +
        btn("Salvar documento", "doc"),
    ) +
    box(
      "<h3>Dados revisados</h3><p>Importe JSON de provas classificadas ou questões com autorização. Esquema no README. Os dados ficam neste perfil.</p>" +
        btn("Importar dados", "evidence"),
    );
}
function mistakes() {
  return qs.filter((q) =>
    st.log.some((x) => x.prompt === q.prompt && x.ok === false),
  );
}
function questions() {
  view.innerHTML =
    "<h2>Banco de questões</h2><p>" +
    qs.length +
    " questões disponíveis · " +
    mistakes().length +
    " no caderno de erros</p>" +
    btn("Refazer erros", "errors") +
    qs
      .map((q, i) =>
        box(
          tag(q.type) +
            "<h3>" +
            esc(q.topic) +
            "</h3><p>" +
            esc(q.prompt) +
            "</p>" +
            btn("Responder", "ask" + i),
        ),
      )
      .join("");
}
function simulation() {
  view.innerHTML =
    box(
      "<h3>Montar simulado</h3><p>O modo completo exige todas as questões previstas por disciplina. Nos treinos, usamos o material disponível.</p>" +
        btn("Completo", "complete") +
        " " +
        btn("Minhas dificuldades", "weak") +
        '<label>Disciplina<select id="disc">' +
        options(role.subjects.map((s) => s.name)) +
        "</select></label>" +
        btn("Treinar disciplina", "discipline") +
        '<label>Assunto<select id="subject">' +
        options(ts.map((t) => t.id)) +
        "</select></label>" +
        btn("Treinar assunto", "subject") +
        '<p id="warning"></p>',
    ) + st.reports.slice().reverse().map(report).join("");
}
function report(r) {
  return box(
    tag(fmt(r.day) + " · " + r.mode) +
      "<h3>" +
      r.points +
      " / " +
      r.max +
      " pontos</h3>" +
      r.rows
        .map(
          (s) =>
            "<p>" +
            esc(s.name) +
            " · " +
            s.count +
            " questões · " +
            s.points +
            "/" +
            s.max +
            " pontos</p>",
        )
        .join("") +
      (r.officialRules
        ? "Mínimos da objetiva " + (r.minimum ? "atingidos" : "não atingidos")
        : "") +
      (r.answers || [])
        .map(
          (a) =>
            "<details><summary>" +
            (a.ok ? "✓ " : "× ") +
            esc(a.prompt) +
            "</summary>" +
            esc(a.explain) +
            "</details>",
        )
        .join(""),
  );
}
function start(items, mode = "") {
  if (!items.length) {
    toast("Ainda não há questões para este filtro.");
    return;
  }
  run = {
    items,
    mode,
    answers: [],
    started: Date.now(),
    timed: mode === "Completo" && e.url === pc,
  };
  draw();
}
function draw() {
  const q = run.items[run.answers.length];
  show(
    tag(q.type) +
      "<h3>" +
      esc(q.topic) +
      "</h3><small>Questão " +
      (run.answers.length + 1) +
      " de " +
      run.items.length +
      ' <span id="clock"></span></small><h2>' +
      esc(q.prompt) +
      "</h2>" +
      q.choices
        .map(
          (x, i) =>
            '<div class="actions">' +
            btn("ABCDE"[i] + ") " + x, "answer" + i) +
            "</div>",
        )
        .join(""),
  );
}
function respond(i) {
  const q = run.items[run.answers.length],
    ok = i === q.key;
  const a = {
    day: today,
    topic: q.topic,
    prompt: q.prompt,
    ok,
    explain:
      "Resposta: " +
      ("ABCDE"[i] || "em branco") +
      ". Gabarito: " +
      "ABCDE"[q.key] +
      ". " +
      q.solution,
  };
  run.answers.push(a);
  st.log.push(a);
  review(st, q.topic, today, ok, st.end, false);
  save();
  show(
    "<h2>" +
      (ok ? "Resposta correta" : "Revisar este assunto") +
      "</h2><p>" +
      esc(a.explain) +
      "</p>" +
      q.why
        .map((x, j) => "<p><b>" + "ABCDE"[j] + "</b> " + esc(x) + "</p>")
        .join("") +
      "<small>" +
      esc(q.topic) +
      " · " +
      esc(q.source) +
      '</small><div class="actions">' +
      btn(
        run.answers.length === run.items.length ? "Concluir" : "Próxima →",
        "next",
        "primary",
      ) +
      "</div>",
  );
}
function finish() {
  if (run.mode) {
    const r = {
      day: today,
      mode: run.mode,
      officialRules: run.timed,
      answers: run.answers,
      ...grade(role, run.answers),
    };
    st.reports.push(r);
    save();
    go(5);
    show(report(r));
  } else go(4);
  run = null;
}
setInterval(() => {
  if (!run?.timed || !modal.open) return;
  const seconds = 18000 - Math.floor((Date.now() - run.started) / 1000);
  if ($("#clock"))
    $("#clock").textContent = Math.ceil(seconds / 60) + " min restantes";
  if (seconds <= 0) {
    while (run.answers.length < run.items.length) respond(-1);
    finish();
  }
}, 1000);
function stats() {
  const logs = st.log.filter((a) => "ok" in a);
  const groups = role.subjects.map((s) => [
    s.name,
    logs.filter((a) => a.topic.startsWith(s.name + " • ")),
  ]);
  const weeks = Array.from({ length: 8 }, (_, i) => [
    fmt(plus(today, -6 - 7 * i)),
    logs.filter(
      (a) => a.day >= plus(today, -6 - 7 * i) && a.day <= plus(today, -7 * i),
    ),
  ]);
  function chart([label, items]) {
    const hits = items.filter((a) => a.ok).length;
    return (
      "<details><summary>" +
      esc(label) +
      " · " +
      (items.length ? Math.round((hits / items.length) * 100) + "%" : "—") +
      '<progress max="' +
      (items.length || 1) +
      '" value="' +
      hits +
      '"></progress></summary>' +
      hits +
      " acertos em " +
      items.length +
      " respostas</details>"
    );
  }
  const ranked = groups
    .filter((g) => g[1].length)
    .sort((a, b) => rate(b) - rate(a));
  function rate(g) {
    return g[1].filter((a) => a.ok).length / g[1].length;
  }
  view.innerHTML =
    summary() +
    box(
      ts.filter((t) => st.cards[t.id]?.done).length +
        " de " +
        ts.length +
        " blocos concluídos · " +
        st.reports.length +
        " simulados" +
        (ranked.length > 1
          ? "<p>Maior taxa: " +
            esc(ranked[0][0]) +
            ". Menor taxa: " +
            esc(ranked.at(-1)[0]) +
            ".</p>"
          : ""),
    ) +
    '<div class="grid"><div><h2>Por disciplina</h2>' +
    groups.map(chart).join("") +
    "</div><div><h2>Semanas a partir de</h2>" +
    weeks.map(chart).join("") +
    "</div></div>" +
    btn("Caderno de erros", "errors");
}
function tutor() {
  view.innerHTML =
    box(
      tag("OpenAI · acesso privado") +
        "<h3>" +
        esc(ts[current].id) +
        '</h3><p>Ao perguntar, você envia ao servidor e à OpenAI o trecho selecionado, cargo, atribuições, links e desempenho recente. Não inclua dados pessoais.</p><label>Token pessoal do servidor (não use uma chave da OpenAI)<input id="token" type="password" autocomplete="off"></label><label>Sua dúvida<textarea id="ask">' +
        esc(request) +
        "</textarea></label>" +
        btn("Perguntar ao tutor", "send", "primary") +
        '<pre id="answer">' +
        esc(answer) +
        "</pre>",
    ) +
    box(
      "<h3>Cópia no servidor pessoal</h3><p>Um único perfil de acesso. Salvar substitui a cópia remota de todos os planos.</p>" +
        btn("Salvar cópia", "sync") +
        " " +
        btn("Recuperar cópia", "load"),
    );
  $("#token").value = token;
}
async function api(path, body) {
  token = $("#token").value;
  if (!token || token.startsWith("sk-"))
    throw Error("Informe o token do servidor pessoal.");
  const r = await fetch("/api/" + path, {
    method: "POST",
    headers: {
      Authorization: "Bearer " + token,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(body),
  });
  if (!r.headers.get("content-type")?.includes("application/json"))
    throw Error("Servidor privado indisponível nesta hospedagem.");
  const data = await r.json();
  if (!r.ok) throw Error(data.error);
  return data;
}
function restore(data) {
  if (!data.profiles || !data.profiles[data.selected])
    throw Error("Cópia inválida ou vazia.");
  for (const x of Object.values(data.profiles)) {
    if (
      !Number.isInteger(x.minutes) ||
      x.minutes < 6 ||
      x.minutes > 720 ||
      x.log.some((l) => l.min !== undefined && !Number.isInteger(l.min)) ||
      x.reports.some(
        (r) =>
          ![
            r.points,
            r.max,
            ...r.rows.flatMap((s) => [s.points, s.max, s.count]),
          ].every(Number.isFinite),
      ) ||
      Object.values(x.cards).some((c) => !/^\d{4}-\d\d-\d\d$/.test(c.due))
    )
      throw Error("Cópia inválida.");
    if (
      !Array.isArray(x.log) ||
      !Array.isArray(x.days) ||
      !x.role?.subjects?.length ||
      !/^\d{4}-\d\d-\d\d$/.test(x.end)
    )
      throw Error("Plano inválido.");
    topics(x.role, x.history, today);
  }
  if (confirm("Substituir os planos locais por esta cópia?")) {
    db = data;
    save();
    go(0);
  }
}
function file(callback) {
  const f = document.createElement("input");
  f.type = "file";
  f.accept = ".json";
  f.onchange = async () => {
    try {
      callback(JSON.parse(await f.files[0].text()));
    } catch (ex) {
      toast(ex.message);
    }
  };
  f.click();
}
function ingest(data) {
  if (data.role !== role.name) throw Error("Cargo incompatível.");
  const exams = data.exams || [],
    items = data.questions || [];
  if (!items.length && !exams.length) throw Error("Arquivo vazio.");
  const seen = new Set(qs.map((q) => q.prompt));
  for (const q of items) {
    if (
      !ts.some((t) => t.id === q.topic) ||
      !q.prompt ||
      seen.has(q.prompt) ||
      q.choices?.length !== 5 ||
      new Set(q.choices).size !== 5 ||
      !Number.isInteger(q.key) ||
      !q.choices[q.key] ||
      !q.solution ||
      q.why?.length !== 5 ||
      !/^https:\/\//.test(q.source) ||
      !["Oficial", "Inédita · IA"].includes(q.type) ||
      (q.type === "Oficial" && !q.authorization)
    )
      throw Error("Questão duplicada, incompleta ou sem autorização.");
    seen.add(q.prompt);
  }
  for (const x of exams)
    if (
      !x.reviewed ||
      !x.topics ||
      !Object.keys(x.topics).every((k) => ts.some((t) => t.id === k))
    )
      throw Error("Confira os assuntos de cada prova.");
  st.extra.push(...items);
  st.history.push(...exams);
  save();
  go(6);
  toast("Dados importados.");
}
document.addEventListener("click", async (ev) => {
  const b = ev.target.closest("[data-c]");
  if (!b) return;
  const [, cmd, index] = b.dataset.c.match(/^([a-z]+)(\d*)$/),
    i = +index;
  try {
    switch (cmd) {
      case "go":
        view.oninput = null;
        go(i);
        break;
      case "profile":
        db.selected = Object.keys(db.profiles)[i];
        current = 0;
        request = answer = "";
        save();
        go(0);
        break;
      case "favorite":
        db.saved ??= {};
        db.saved[chosen.url] = {
          entry: chosen,
          name: selectedName(),
          date: $("#examChoice")?.value === "custom" ? $("#end").value : "",
          duties: $("#body") ? $("#duties").value : "",
          body: $("#body")?.value,
        };
        save();
        modal.close();
        if (page === 0) home();
        toast("Concurso salvo em Início.");
        break;
      case "openfav": {
        const item = saved()[i];
        pick(
          entries.find((x) => x.url === item.entry.url) || item.entry,
          item.name,
        );
        break;
      }
      case "unfav":
        delete db.saved[saved()[i].entry.url];
        save();
        home();
        break;
      case "entry":
        pick(entries[i]);
        break;
      case "more":
        num += 12;
        list();
        break;
      case "activate":
        if (chosen.url === pc)
          activate(chosen, roles[$("#role").value], "2027-02-28");
        else {
          const name = selectedName(),
            end =
              $("#examChoice").value === "custom"
                ? $("#end").value
                : chosen.objectiveDate;
          if (!name || !end || !$("#body").value.trim()) {
            $("#body").closest("details").open = true;
            throw Error(
              "Para criar o plano, confira cargo, data e conteúdo do edital. Para acompanhar sem preencher, use Salvar concurso.",
            );
          }
          activate(
            chosen,
            manual(name, $("#duties").value, $("#body").value),
            end,
          );
        }
        break;
      case "listview":
      case "tableview":
        localStorage.aproviaSchedule = cmd === "tableview" ? "table" : "list";
        scheduleBody();
        break;
      case "prevweek":
      case "nextweek":
        weekOffset += cmd === "nextweek" ? 1 : -1;
        scheduleBody();
        break;
      case "day":
        b.classList.toggle("sel");
        break;
      case "replan": {
        const ds = [...view.querySelectorAll(".sel")].map(
          (x) => +x.dataset.c.slice(3),
        );
        if (
          !ds.length ||
          !$("#minutes").value ||
          !$("#minutes").checkValidity() ||
          !$("#end").value
        )
          throw Error("Confira dias, duração e data.");
        Object.assign(st, {
          days: ds,
          minutes: +$("#minutes").value,
          end: $("#end").value,
        });
        save();
        go(2);
        break;
      }
      case "unit":
        current = i;
        go(3);
        break;
      case "hard":
      case "done": {
        const min = +$("#spent").value;
        if (!min || !$("#spent").checkValidity())
          throw Error("Duração inválida.");
        const id = ts[current].id;
        st.log.push({ day: today, topic: id, min });
        review(st, id, today, cmd === "done", st.end);
        save();
        go(3);
        toast("Sessão registrada.");
        break;
      }
      case "doc": {
        const url = new URL($("#url").value);
        if (url.protocol !== "https:" || !$("#label").value)
          throw Error("Informe descrição e URL HTTPS.");
        (st.docs ??= []).push({ url: url.href, label: $("#label").value });
        save();
        go(6);
        break;
      }
      case "ask":
        start([qs[i]]);
        break;
      case "practice":
        start(qs.filter((x) => x.topic === ts[current].id));
        break;
      case "answer":
        respond(i);
        break;
      case "next":
        if (run.items.length === run.answers.length) finish();
        else draw();
        break;
      case "complete":
        start(full(role, qs), "Completo");
        break;
      case "errors":
        start(mistakes());
        break;
      case "weak":
        start(mistakes(), "Dificuldades");
        break;
      case "discipline":
        start(
          qs.filter((x) =>
            x.topic.startsWith(role.subjects[$("#disc").value].name + " • "),
          ),
          "Disciplina",
        );
        break;
      case "subject":
        start(
          qs.filter((x) => x.topic === ts[$("#subject").value].id),
          "Assunto",
        );
        break;
      case "lesson":
        request =
          "Explique este assunto em uma aula de " +
          Math.floor(st.minutes / 2) +
          " minutos.";
        answer = "";
        go(7);
        break;
      case "send": {
        request = $("#ask").value.trim();
        if (!request) throw Error("Digite a pergunta.");
        b.disabled = true;
        $("#answer").textContent = "Consultando…";
        const res = await api("tutor", {
          pergunta: request,
          cargo: role.name,
          atribuicoes: role.duties,
          concurso: e.organization,
          banca: e.board,
          fontes: documents(e),
          trecho: ts[current].body,
          historico: st.log.slice(-12),
          plano: days.slice(0, 7).map((d) => [d.d, d.units.map((t) => t.id)]),
        });
        if (b.isConnected) $("#answer").textContent = answer = res.answer;
        break;
      }
      case "sync":
        if (confirm("Substituir a cópia no servidor?")) {
          await api("save", db);
          toast("Cópia salva.");
        }
        break;
      case "load":
        restore(await api("load", {}));
        break;
      case "export": {
        const a = document.createElement("a");
        a.href = URL.createObjectURL(
          new Blob([JSON.stringify(db)], { type: "application/json" }),
        );
        a.download = "aprovia.json";
        a.click();
        setTimeout(() => URL.revokeObjectURL(a.href), 5000);
        break;
      }
      case "restore":
        file(restore);
        break;
      case "evidence":
        file(ingest);
        break;
      case "ack":
        delete st.alert;
        save();
        go(0);
        break;
    }
  } catch (ex) {
    const msg = modal.open ? $("#error") : $("#warning") || $("#answer");
    if (msg) msg.textContent = ex.message;
    else toast(ex.message);
  } finally {
    b.disabled = false;
  }
});
function check() {
  for (const profile of Object.values(db.profiles)) {
    const latest = entries.find((x) => x.url === profile.entry.url);
    const signature = (x) =>
      JSON.stringify([
        x.deadline,
        x.exam,
        x.roles,
        x.links,
        x.publicLinks,
        x.facts,
      ]);
    if (
      latest?.url === pc &&
      latest.links.some(
        (l, i) =>
          i < 2 &&
          l.sha256 &&
          l.sha256 !==
            [
              officialHash,
              "148899758eff66511ef971df6237467bd7640b097733197e63d72e0bcfa5cfb6",
            ][i],
      )
    )
      profile.alert =
        "O PDF mudou. Confira a versão vigente antes de usar o plano.";
    else if (!latest || signature(latest) !== signature(profile.entry)) {
      profile.alert = latest
        ? "O anúncio mudou. Confira o edital e ajuste a data no cronograma."
        : "Anúncio ausente no catálogo atual. Confira a fonte oficial.";
      if (latest) profile.entry = latest;
    }
  }
  save();
}
check();
go(0);
setInterval(async () => {
  try {
    const fresh = await json("concursos");
    if (fresh.updatedAt !== catalog.updatedAt) {
      catalog = fresh;
      enrich(fresh.entries);
      entries.splice(0, entries.length, ...fresh.entries);
      if ($("#filters")) list();
      check();
      toast("Catálogo atualizado. Consulte seus planos.");
    }
    if (!modal.open && (today !== now() || page === 0)) go(page);
  } catch {
    toast("Atualização indisponível. Mantido o catálogo anterior.");
  }
}, 300000);
