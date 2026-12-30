#!/usr/bin/env node
// hec.mjs — estado determinístico del flujo spec-driven de HEC.
// Sin dependencias (Node 20+ y git). Lo usan los skills /spec, /build, /verify y /estado.
//
// Reglas (ver CANON.md en hec-specs):
//   - Una spec está APROBADA cuando su carpeta existe en main de hec-specs (merge del PR = aprobación).
//   - El avance del build vive en el repo de código, en .hec/specs/<n>.json, dentro de la rama feature.
//
// Salida: JSON en stdout para que el modelo lo lea. Errores: JSON {ok:false,error,...} y exit 1.

import { execFileSync } from "node:child_process";
import { existsSync, readFileSync, writeFileSync, mkdirSync, readdirSync, cpSync } from "node:fs";
import { join, dirname, resolve, basename } from "node:path";

const BUILD_STATES = ["CONSTRUCCION", "LISTA_PARA_VERIFICAR", "VERIFICADA", "RECHAZADA"];
const BUILD_TRANSITIONS = {
  CONSTRUCCION: ["LISTA_PARA_VERIFICAR"],
  LISTA_PARA_VERIFICAR: ["VERIFICADA", "RECHAZADA", "CONSTRUCCION"],
  RECHAZADA: ["CONSTRUCCION"],
  VERIFICADA: ["CONSTRUCCION"],
};
const SLUG_RE = /^[a-z0-9]+(-[a-z0-9]+)*$/;
const CA_HEADING_RE = /^#{2,4}\s+(CA-\d{2,3})\b[\s:—-]*(.*)$/;
const TASK_RE = /^\s*- \[( |x|X)\] (T\d{2,3})\s+(.*)$/;

// ---------- utilidades ----------
function out(obj) {
  process.stdout.write(JSON.stringify(obj, null, 2) + "\n");
}
function fail(error, extra = {}) {
  out({ ok: false, error, ...extra });
  process.exit(1);
}
function git(cwd, args, { allowFail = false } = {}) {
  try {
    return execFileSync("git", args, { cwd, encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] }).trim();
  } catch (e) {
    if (allowFail) return null;
    fail(`git ${args.join(" ")} falló en ${cwd}`, { detalle: String(e.stderr || e.message).trim() });
  }
}
function today() {
  return new Date().toISOString().slice(0, 10);
}
function readJson(path) {
  return JSON.parse(readFileSync(path, "utf8"));
}
function writeJson(path, data) {
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, JSON.stringify(data, null, 2) + "\n");
}
function parseFlags(argv) {
  const pos = [];
  const flags = {};
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a.startsWith("--")) {
      const key = a.slice(2);
      const next = argv[i + 1];
      if (next === undefined || next.startsWith("--")) flags[key] = true;
      else {
        flags[key] = next;
        i++;
      }
    } else pos.push(a);
  }
  return { pos, flags };
}
function issueNumber(raw) {
  const n = String(raw ?? "").replace(/^#/, "");
  if (!/^\d+$/.test(n)) fail(`Número de issue inválido: "${raw}". Usa el número del issue de GitHub, ej. 12.`);
  return n;
}

// ---------- localizar hec-specs ----------
function isSpecsRoot(dir) {
  return existsSync(join(dir, "workspace.json")) && existsSync(join(dir, "CANON.md"));
}
function gitTop(cwd) {
  return git(cwd, ["rev-parse", "--show-toplevel"], { allowFail: true });
}
function specsRoot() {
  if (process.env.HEC_SPECS_DIR) {
    const d = resolve(process.env.HEC_SPECS_DIR);
    if (isSpecsRoot(d)) return d;
    fail(`HEC_SPECS_DIR=${d} no es un clon de hec-specs (falta workspace.json o CANON.md).`);
  }
  let d = process.cwd();
  while (true) {
    if (isSpecsRoot(d)) return d;
    const p = dirname(d);
    if (p === d) break;
    d = p;
  }
  const top = gitTop(process.cwd());
  if (top) {
    const sib = join(dirname(top), "hec-specs");
    if (isSpecsRoot(sib)) return sib;
  }
  fail("No encuentro hec-specs. Clónalo como carpeta hermana del repo de código (../hec-specs) o define HEC_SPECS_DIR.", {
    ayuda: "git clone https://github.com/HEC-ORG/hec-specs.git ../hec-specs",
  });
}
function workspace(root) {
  return readJson(join(root, "workspace.json"));
}
/** Rama de referencia de lo aprobado: origin/main si hay remoto, si no main local. */
function approvedRef(root, { fetch = true } = {}) {
  const hasRemote = git(root, ["remote"], { allowFail: true });
  if (hasRemote && hasRemote.split("\n").includes("origin")) {
    if (fetch) git(root, ["fetch", "origin", "main", "--quiet"], { allowFail: true });
    if (git(root, ["rev-parse", "--verify", "--quiet", "origin/main"], { allowFail: true })) return "origin/main";
  }
  if (git(root, ["rev-parse", "--verify", "--quiet", "main"], { allowFail: true })) return "main";
  return null;
}

// ---------- specs ----------
function assertProject(ws, proyecto) {
  if (!ws.proyectos?.[proyecto]) {
    fail(`El proyecto "${proyecto}" no está en workspace.json.`, { proyectos: Object.keys(ws.proyectos ?? {}) });
  }
}
/** Busca <proyecto>/<n>-* en la ref aprobada. Devuelve la ruta relativa o null. */
function findApproved(root, ref, proyecto, n) {
  if (!ref) return null;
  const list = git(root, ["ls-tree", "-d", "--name-only", `${ref}:${proyecto}`], { allowFail: true });
  if (!list) return null;
  const hit = list.split("\n").find((d) => d.startsWith(`${n}-`));
  return hit ? `${proyecto}/${hit}` : null;
}
function findLocal(root, proyecto, n) {
  const dir = join(root, proyecto);
  if (!existsSync(dir)) return null;
  const hit = readdirSync(dir, { withFileTypes: true }).find((e) => e.isDirectory() && e.name.startsWith(`${n}-`));
  return hit ? `${proyecto}/${hit.name}` : null;
}
function showApproved(root, ref, path) {
  return git(root, ["show", `${ref}:${path}`], { allowFail: true });
}
function specCommit(root, ref, specDir) {
  return git(root, ["log", "-1", "--format=%H", ref, "--", specDir], { allowFail: true });
}
function parseCAs(requirements) {
  const cas = [];
  for (const line of (requirements ?? "").split("\n")) {
    const m = line.match(CA_HEADING_RE);
    if (m && !cas.some((c) => c.id === m[1])) cas.push({ id: m[1], titulo: m[2].trim() });
  }
  return cas;
}
function parseTasks(tasksMd, repo) {
  const tasks = [];
  for (const line of (tasksMd ?? "").split("\n")) {
    const m = line.match(TASK_RE);
    if (!m) continue;
    const text = m[3];
    const repoTag = text.match(/\[repo:([\w.-]+)\]/)?.[1] ?? null;
    if (repoTag && repo && repoTag !== repo) continue;
    tasks.push({
      id: m[2],
      titulo: text.replace(/\[[^\]]+\]/g, "").replace(/\s+/g, " ").trim(),
      area: text.match(/\[área:([\wáéíóú-]+)\]/)?.[1] ?? null,
      cas: [...new Set(text.match(/CA-\d{2,3}/g) ?? [])],
      hecha: false,
      commit: null,
    });
  }
  return tasks;
}

// ---------- repo de código ----------
function codeRepo() {
  const top = gitTop(process.cwd());
  if (!top) fail("Este comando se corre dentro del repo de código (no es un repo git).");
  return top;
}
function repoName(top) {
  const url = git(top, ["remote", "get-url", "origin"], { allowFail: true });
  if (url) return basename(url).replace(/\.git$/, "");
  return basename(top);
}
function projectOfRepo(ws, repo) {
  for (const [name, p] of Object.entries(ws.proyectos ?? {})) {
    if ((p.repos ?? []).includes(repo)) return name;
  }
  fail(`El repo "${repo}" no está asociado a ningún proyecto en workspace.json de hec-specs.`);
}
function buildFile(top, n) {
  return join(top, ".hec", "specs", `${n}.json`);
}
function loadBuild(top, n) {
  const f = buildFile(top, n);
  if (!existsSync(f)) fail(`No hay build iniciado para la spec ${n} en esta rama. Corre /build ${n}.`);
  return readJson(f);
}
function transition(state, to, nota) {
  const from = state.estado;
  if (!BUILD_STATES.includes(to)) fail(`Estado desconocido: ${to}`, { validos: BUILD_STATES });
  if (!(BUILD_TRANSITIONS[from] ?? []).includes(to)) {
    fail(`Transición no permitida: ${from} → ${to}`, { permitidas: BUILD_TRANSITIONS[from] ?? [] });
  }
  state.estado = to;
  state.historial.push({ estado: to, fecha: today(), ...(nota ? { nota } : {}) });
}
function driftInfo(root, ref, state) {
  const current = specCommit(root, ref, state.spec_dir);
  return { spec_commit_build: state.spec_commit, spec_commit_actual: current, spec_cambio: !!current && current !== state.spec_commit };
}

// ---------- comandos ----------
const commands = {
  root() {
    out({ ok: true, root: specsRoot() });
  },

  workspace() {
    out({ ok: true, ...workspace(specsRoot()) });
  },

  /** nueva <proyecto> <n> <slug> --titulo "..." : crea la carpeta de la spec desde templates/ (en el árbol local de hec-specs). */
  nueva(pos, flags) {
    const [proyecto, rawN, slug] = pos;
    if (!proyecto || !rawN || !slug) fail("Uso: nueva <proyecto> <n> <slug> --titulo \"...\"");
    const n = issueNumber(rawN);
    if (!SLUG_RE.test(slug)) fail(`Slug inválido "${slug}": usa kebab-case sin tildes, ej. transponer-tonalidad.`);
    const root = specsRoot();
    const ws = workspace(root);
    assertProject(ws, proyecto);
    const existing = findLocal(root, proyecto, n) ?? findApproved(root, approvedRef(root), proyecto, n);
    if (existing) fail(`Ya existe una spec para ${proyecto}#${n}: ${existing}. Usa /spec ${proyecto}#${n} refinar.`);
    const rel = `${proyecto}/${n}-${slug}`;
    const dest = join(root, rel);
    cpSync(join(root, "templates"), dest, { recursive: true });
    const titulo = typeof flags.titulo === "string" ? flags.titulo : slug.replace(/-/g, " ");
    const org = ws.org ?? "HEC-ORG";
    const vars = { PROYECTO: proyecto, N: n, SLUG: slug, TITULO: titulo, FECHA: today(), ISSUE_URL: `https://github.com/${org}/${ws.proyectos[proyecto].issues_repo ?? proyecto}/issues/${n}` };
    for (const f of readdirSync(dest)) {
      const p = join(dest, f);
      writeFileSync(p, readFileSync(p, "utf8").replace(/\{\{(\w+)\}\}/g, (m, k) => vars[k] ?? m));
    }
    out({ ok: true, spec_dir: rel, ruta: dest, rama_sugerida: `spec/${proyecto}-${n}-${slug}`, archivos: readdirSync(dest) });
  },

  /** validar <proyecto> <n> : revisa la spec del árbol LOCAL de hec-specs antes de abrir el PR. */
  validar(pos) {
    const [proyecto, rawN] = pos;
    if (!proyecto || !rawN) fail("Uso: validar <proyecto> <n>");
    const n = issueNumber(rawN);
    const root = specsRoot();
    const ws = workspace(root);
    assertProject(ws, proyecto);
    const rel = findLocal(root, proyecto, n);
    if (!rel) fail(`No existe la carpeta local de ${proyecto}#${n}.`);
    const dir = join(root, rel);
    const errores = [];
    const avisos = [];
    const read = (f) => (existsSync(join(dir, f)) ? readFileSync(join(dir, f), "utf8") : null);
    for (const f of [".metadata.json", "requirements.md", "design.md", "tasks.md", "test-plan.md"]) {
      if (read(f) === null) errores.push(`Falta ${f}.`);
    }
    try {
      const meta = JSON.parse(read(".metadata.json") ?? "{}");
      if (String(meta.issue) !== n) errores.push(`.metadata.json: issue ${meta.issue} ≠ ${n}.`);
      if (!meta.titulo) errores.push(".metadata.json: falta titulo.");
      if (!Array.isArray(meta.areas) || meta.areas.length === 0) avisos.push(".metadata.json: areas vacío (backend/frontend/diseño/infra).");
    } catch {
      errores.push(".metadata.json no es JSON válido.");
    }
    const req = read("requirements.md") ?? "";
    const cas = parseCAs(req);
    if (cas.length === 0) errores.push("requirements.md no tiene criterios '### CA-NN'.");
    for (const c of cas) {
      if (/<título corto>/.test(c.titulo) || !c.titulo) errores.push(`${c.id}: falta el título.`);
      const block = req.split(new RegExp(`^#{2,4}\\s+${c.id}\\b`, "m"))[1]?.split(/^#{2,4}\s/m)[0] ?? "";
      for (const kw of ["Dado", "Cuando", "Entonces"]) {
        const m = block.match(new RegExp(`\\*\\*${kw}\\*\\*[ \\t]*(.*)`));
        if (!m || !m[1].trim()) errores.push(`${c.id}: falta "${kw}".`);
      }
      if (!/Test mínimo:\*\*\s*(unit|integration|e2e|manual)/.test(block)) errores.push(`${c.id}: "Test mínimo" debe ser unit|integration|e2e|manual.`);
    }
    const preguntas = req.split(/^## Preguntas abiertas/m)[1] ?? "";
    if (preguntas.split("\n").some((l) => /^[ \t]*-[ \t]*\S/.test(l))) errores.push("requirements.md: 'Preguntas abiertas' no está vacío.");
    const tareas = parseTasks(read("tasks.md"), null);
    if (tareas.length === 0) errores.push("tasks.md no tiene tareas '- [ ] T01 ...'.");
    for (const t of tareas) {
      if (!t.titulo) errores.push(`${t.id}: sin descripción.`);
      if (!t.area) avisos.push(`${t.id}: sin [área:x].`);
    }
    const ids = tareas.map((t) => t.id);
    if (new Set(ids).size !== ids.length) errores.push("tasks.md: IDs de tarea repetidos.");
    const cubiertos = new Set(tareas.flatMap((t) => t.cas));
    for (const c of cas) if (!cubiertos.has(c.id)) errores.push(`${c.id}: ninguna tarea lo referencia en tasks.md.`);
    const plan = read("test-plan.md") ?? "";
    for (const c of cas) if (!new RegExp(`\\b${c.id}\\b`).test(plan)) errores.push(`${c.id}: no aparece en test-plan.md.`);
    for (const f of ["requirements.md", "design.md", "tasks.md", "test-plan.md"]) {
      if (/\{\{\w+\}\}/.test(read(f) ?? "")) errores.push(`${f}: quedan placeholders {{...}}.`);
    }
    out({ ok: errores.length === 0, spec_dir: rel, cas: cas.map((c) => c.id), tareas: ids, errores, avisos });
    if (errores.length) process.exit(1);
  },

  /** spec <proyecto> <n> : dónde está la spec y si está aprobada. */
  spec(pos) {
    const [proyecto, rawN] = pos;
    if (!proyecto || !rawN) fail("Uso: spec <proyecto> <n>");
    const n = issueNumber(rawN);
    const root = specsRoot();
    assertProject(workspace(root), proyecto);
    const ref = approvedRef(root);
    const aprobada = findApproved(root, ref, proyecto, n);
    const local = findLocal(root, proyecto, n);
    let archivada = false;
    if (aprobada) {
      const meta = showApproved(root, ref, `${aprobada}/.metadata.json`);
      archivada = meta ? !!JSON.parse(meta).archivada : false;
    }
    out({
      ok: true,
      proyecto,
      issue: n,
      ref_aprobada: ref,
      aprobada: !!aprobada && !archivada,
      archivada,
      spec_dir: aprobada ?? local,
      solo_local: !aprobada && !!local,
      commit: aprobada ? specCommit(root, ref, aprobada) : null,
    });
  },

  /** leer <proyecto> <n> <archivo> : contenido APROBADO (desde main) de un archivo de la spec. */
  leer(pos) {
    const [proyecto, rawN, file] = pos;
    if (!proyecto || !rawN || !file) fail("Uso: leer <proyecto> <n> <archivo.md>");
    const n = issueNumber(rawN);
    const root = specsRoot();
    const ref = approvedRef(root);
    const dir = findApproved(root, ref, proyecto, n);
    if (!dir) fail(`La spec ${proyecto}#${n} no está aprobada (no está en main de hec-specs).`);
    const content = showApproved(root, ref, `${dir}/${file}`);
    if (content === null) fail(`No existe ${dir}/${file} en ${ref}.`);
    process.stdout.write(content + "\n");
  },

  /** build-init <n> : en el repo de código. Exige spec aprobada; crea o retoma .hec/specs/<n>.json */
  "build-init"(pos) {
    const n = issueNumber(pos[0]);
    const top = codeRepo();
    const root = specsRoot();
    const ws = workspace(root);
    const repo = repoName(top);
    const proyecto = projectOfRepo(ws, repo);
    const ref = approvedRef(root);
    const f = buildFile(top, n);
    if (existsSync(f)) {
      const state = readJson(f);
      out({ ok: true, retomado: true, ...state, ...driftInfo(root, ref, state), pendientes: state.tareas.filter((t) => !t.hecha).map((t) => t.id) });
      return;
    }
    const dir = findApproved(root, ref, proyecto, n);
    if (!dir) {
      const local = findLocal(root, proyecto, n);
      fail(`La spec ${proyecto}#${n} no está aprobada: no está en main de hec-specs.`, {
        siguiente: local ? `Existe en local (${local}) pero falta el merge de su PR en hec-specs.` : `Primero /spec ${proyecto}#${n}.`,
      });
    }
    const meta = JSON.parse(showApproved(root, ref, `${dir}/.metadata.json`) ?? "{}");
    if (meta.archivada) fail(`La spec ${dir} está archivada.`);
    const tareas = parseTasks(showApproved(root, ref, `${dir}/tasks.md`), repo);
    if (tareas.length === 0) fail(`tasks.md de ${dir} no tiene tareas para el repo ${repo} (formato: "- [ ] T01 ...").`);
    const branch = git(top, ["branch", "--show-current"], { allowFail: true });
    const state = {
      proyecto,
      repo,
      issue: Number(n),
      titulo: meta.titulo ?? dir,
      spec_dir: dir,
      spec_commit: specCommit(root, ref, dir),
      rama: branch,
      estado: "CONSTRUCCION",
      tareas,
      verificacion: null,
      historial: [{ estado: "CONSTRUCCION", fecha: today() }],
    };
    writeJson(f, state);
    out({ ok: true, retomado: false, archivo: f, ...state });
  },

  /** tarea <n> <Txx> [--commit sha] [--deshacer] */
  tarea(pos, flags) {
    const n = issueNumber(pos[0]);
    const id = pos[1];
    if (!id) fail("Uso: tarea <n> <T01> [--commit <sha>] [--deshacer]");
    const top = codeRepo();
    const state = loadBuild(top, n);
    if (state.estado !== "CONSTRUCCION") fail(`La spec ${n} está en ${state.estado}; solo se marcan tareas en CONSTRUCCION.`);
    const t = state.tareas.find((x) => x.id === id);
    if (!t) fail(`No existe la tarea ${id}.`, { tareas: state.tareas.map((x) => x.id) });
    t.hecha = !flags.deshacer;
    t.commit = flags.deshacer ? null : typeof flags.commit === "string" ? flags.commit : null;
    writeJson(buildFile(top, n), state);
    const pendientes = state.tareas.filter((x) => !x.hecha).map((x) => x.id);
    out({ ok: true, tarea: t, pendientes, todas_hechas: pendientes.length === 0 });
  },

  /** estado <n> <ESTADO> [--nota "..."] : transición validada del build. */
  estado(pos, flags) {
    const n = issueNumber(pos[0]);
    const to = pos[1];
    if (!to) fail("Uso: estado <n> <ESTADO>", { validos: BUILD_STATES });
    const top = codeRepo();
    const state = loadBuild(top, n);
    if (to === "LISTA_PARA_VERIFICAR") {
      const pend = state.tareas.filter((t) => !t.hecha).map((t) => t.id);
      if (pend.length) fail("Faltan tareas por terminar.", { pendientes: pend });
    }
    if (to === "VERIFICADA" || to === "RECHAZADA") fail("VERIFICADA/RECHAZADA solo se escriben con el comando verificacion.");
    transition(state, to, typeof flags.nota === "string" ? flags.nota : undefined);
    writeJson(buildFile(top, n), state);
    out({ ok: true, estado: state.estado });
  },

  /** cobertura-ca <n> : qué CAs de la spec tienen al menos un test que los nombra (CA-01 en el nombre del test). */
  "cobertura-ca"(pos) {
    const n = issueNumber(pos[0]);
    const top = codeRepo();
    const state = loadBuild(top, n);
    const root = specsRoot();
    const ref = approvedRef(root);
    const cas = parseCAs(showApproved(root, ref, `${state.spec_dir}/requirements.md`));
    const files = (git(top, ["ls-files", "--cached", "--others", "--exclude-standard"]) || "")
      .split("\n")
      .filter((p) => /(\.test\.|\.spec\.|__tests__\/|\/tests?\/|\/e2e\/)/.test(p) && /\.(m?[jt]sx?|cjs)$/.test(p));
    const mapa = Object.fromEntries(cas.map((c) => [c.id, []]));
    for (const p of files) {
      const text = readFileSync(join(top, p), "utf8");
      for (const c of cas) if (new RegExp(`\\b${c.id}\\b`).test(text)) mapa[c.id].push(p);
    }
    const sin_test = cas.filter((c) => mapa[c.id].length === 0).map((c) => c.id);
    out({ ok: true, cas, mapa, sin_test, completo: sin_test.length === 0, ...driftInfo(root, ref, state) });
  },

  /** verificacion <n> --resultado PASS|FAIL --cas CA-01=PASS,CA-02=FAIL --comando "pnpm test" [--nota "..."] */
  verificacion(pos, flags) {
    const n = issueNumber(pos[0]);
    const top = codeRepo();
    const state = loadBuild(top, n);
    const resultado = String(flags.resultado ?? "").toUpperCase();
    if (!["PASS", "FAIL"].includes(resultado)) fail("--resultado debe ser PASS o FAIL.");
    const cas = Object.fromEntries(
      String(flags.cas ?? "")
        .split(",")
        .filter(Boolean)
        .map((kv) => kv.split("=").map((s) => s.trim()))
    );
    if (resultado === "PASS" && Object.values(cas).some((v) => v !== "PASS")) fail("No puede ser PASS si algún CA no está en PASS.", { cas });
    const head = git(top, ["rev-parse", "--short", "HEAD"], { allowFail: true });
    state.verificacion = { fecha: today(), resultado, cas, comando: flags.comando ?? null, commit: head, nota: flags.nota ?? null };
    transition(state, resultado === "PASS" ? "VERIFICADA" : "RECHAZADA", flags.nota);
    writeJson(buildFile(top, n), state);
    out({ ok: true, estado: state.estado, verificacion: state.verificacion });
  },

  /** resumen <n> : estado del build en la rama actual. */
  resumen(pos) {
    const n = issueNumber(pos[0]);
    const top = codeRepo();
    const state = loadBuild(top, n);
    const root = specsRoot();
    out({ ok: true, ...state, ...driftInfo(root, approvedRef(root), state) });
  },

  /** tablero [proyecto] : vista general (specs aprobadas, borradores locales, PRs de spec abiertos y builds en ramas). */
  tablero(pos) {
    const root = specsRoot();
    const ws = workspace(root);
    const ref = approvedRef(root);
    const proyectos = pos[0] ? [pos[0]] : Object.keys(ws.proyectos ?? {});
    let prsAbiertos = [];
    try {
      const raw = execFileSync("gh", ["pr", "list", "--state", "open", "--json", "number,title,headRefName,url"], { cwd: root, encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] });
      prsAbiertos = JSON.parse(raw);
    } catch {
      /* sin gh o sin remoto: se omite */
    }
    const filas = [];
    for (const proyecto of proyectos) {
      assertProject(ws, proyecto);
      const aprobadas = new Set();
      const list = ref ? git(root, ["ls-tree", "-d", "--name-only", `${ref}:${proyecto}`], { allowFail: true }) : null;
      for (const d of (list ?? "").split("\n").filter((x) => /^\d+-/.test(x))) aprobadas.add(d);
      const locales = existsSync(join(root, proyecto))
        ? readdirSync(join(root, proyecto), { withFileTypes: true }).filter((e) => e.isDirectory() && /^\d+-/.test(e.name)).map((e) => e.name)
        : [];
      const todas = [...new Set([...aprobadas, ...locales])].sort((a, b) => parseInt(a) - parseInt(b));
      // builds: buscar .hec/specs/<n>.json en ramas de los clones hermanos
      const builds = {};
      for (const repo of ws.proyectos[proyecto].repos ?? []) {
        const clone = join(dirname(root), repo);
        if (!existsSync(join(clone, ".git"))) continue;
        const refs = (git(clone, ["for-each-ref", "--format=%(refname:short)", "refs/heads", "refs/remotes/origin"], { allowFail: true }) || "").split("\n").filter(Boolean);
        for (const r of refs) {
          const names = git(clone, ["ls-tree", "--name-only", `${r}:.hec/specs`], { allowFail: true });
          for (const name of (names ?? "").split("\n").filter((x) => x.endsWith(".json"))) {
            const raw = git(clone, ["show", `${r}:.hec/specs/${name}`], { allowFail: true });
            if (!raw) continue;
            const s = JSON.parse(raw);
            const key = String(s.issue);
            (builds[key] ??= []).push({ repo, rama: r, estado: s.estado, hechas: s.tareas.filter((t) => t.hecha).length, total: s.tareas.length });
          }
        }
      }
      for (const d of todas) {
        const n = d.split("-")[0];
        const pr = prsAbiertos.find((p) => p.headRefName.startsWith(`spec/${proyecto}-${n}-`));
        const spec = aprobadas.has(d) ? "APROBADA" : pr ? `EN_REVISION (PR #${pr.number})` : "BORRADOR (local)";
        filas.push({ proyecto, issue: Number(n), spec: d, estado_spec: spec, builds: builds[n] ?? [] });
      }
    }
    out({ ok: true, ref_aprobada: ref, filas });
  },
};

// ---------- main ----------
const [cmd, ...rest] = process.argv.slice(2);
if (!cmd || !commands[cmd]) {
  out({
    ok: false,
    error: cmd ? `Comando desconocido: ${cmd}` : "Falta el comando.",
    comandos: {
      "root": "ruta de hec-specs",
      "workspace": "contenido de workspace.json",
      "nueva <proyecto> <n> <slug> --titulo \"...\"": "crea la carpeta de una spec desde templates/",
      "validar <proyecto> <n>": "revisa la spec local antes del PR",
      "spec <proyecto> <n>": "ubicación y si está aprobada",
      "leer <proyecto> <n> <archivo>": "contenido aprobado de un archivo",
      "build-init <n>": "(repo de código) inicia o retoma el build",
      "tarea <n> <Txx> [--commit sha] [--deshacer]": "(repo de código) marca una tarea",
      "estado <n> <ESTADO>": "(repo de código) transición validada",
      "cobertura-ca <n>": "(repo de código) CAs con/sin test",
      "verificacion <n> --resultado PASS|FAIL --cas CA-01=PASS,...": "(repo de código) registra la verificación",
      "resumen <n>": "(repo de código) estado del build",
      "tablero [proyecto]": "vista general",
    },
  });
  process.exit(1);
}
const { pos, flags } = parseFlags(rest);
commands[cmd](pos, flags);
