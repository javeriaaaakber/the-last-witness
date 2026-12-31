const $ = (id) => document.getElementById(id);
const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
const wait = (ms) => new Promise((done) => setTimeout(done, calm ? 0 : ms));
const state = { game: null, story: null, who: null, logs: {}, cards: [], table: null, busy: false, pick: {} };

function el(tag, props = {}, ...kids) {
  const node = Object.assign(document.createElement(tag), props);
  node.append(...kids);
  return node;
}

async function api(path, body) {
  const options = body ? { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) } : {};
  let reply;
  try {
    reply = await fetch(`/api${path}`, options);
  } catch {
    throw new Error("The line went dead. Check that the server is running.");
  }
  const data = await reply.json().catch(() => ({}));
  if (!reply.ok) throw new Error(typeof data.detail === "string" ? data.detail : "Something went wrong. Try again.");
  return data;
}

const TAPES = [
  "repeating-linear-gradient(45deg, #f6cdd6 0 6px, #e2738f 6px 9px)",
  "radial-gradient(circle at 5px 5px, #fff 2px, #8fb3e3 2.500px) 0 0 / 10px 10px",
  "repeating-linear-gradient(90deg, #dccdee 0 7px, #b89dd6 7px 9px)",
  "repeating-linear-gradient(0deg, #f8e38f 0 5px, #fff 5px 7px)",
];

/* Shadows of a branch outside the window */
function drawLeaves() {
  let out = "";
  for (let b = 0; b < 4; b++) {
    const y = 40 + b * 130;
    out += `<path d="M940 ${y - 60}Q700 ${y} ${430 - b * 40} ${y + 90}" stroke="#2c4a3a" stroke-width="7" fill="none"/>`;
    for (let i = 0; i < 9; i++) {
      const x = 880 - i * 50, ly = y - 40 + i * 14, turn = i % 2 ? 35 : 145;
      out += `<ellipse cx="0" cy="-34" rx="15" ry="36" fill="#2c4a3a" transform="translate(${x} ${ly}) rotate(${turn - b * 9})"/>`;
    }
  }
  $("leaves").innerHTML = out;
}

function select(id) {
  state.who = id;
  const person = state.story.suspects.find((s) => s.id === id);
  $("who").replaceChildren(person.name, " ", el("span", { textContent: person.role }));
  document.querySelectorAll(".photo").forEach((p) => p.setAttribute("aria-pressed", p.dataset.id === id));
  if (!state.logs[id]) {
    state.logs[id] = el("div", { className: `by-${id}` });
    state.logs[id].append(el("p", { className: "a", textContent: person.greeting }));
  }
  $("log").replaceChildren(state.logs[id]);
  $("log").scrollTop = $("log").scrollHeight;
  $("question").placeholder = `Ask ${person.name.split(" ")[0]} a question`;
}

function putOnTable(card) {
  state.table = state.table?.id === card?.id ? null : card;
  $("table").hidden = !state.table;
  if (state.table) {
    const back = el("button", { type: "button", textContent: "Take it back", onclick: () => putOnTable(state.table) });
    $("table").replaceChildren(`On the table: ${state.table.title}.`, back);
    $("question").focus();
  }
  document.querySelectorAll(".card").forEach((c) => c.setAttribute("aria-pressed", c.dataset.id === state.table?.id));
}

function drawCount() {
  $("count").textContent = `${state.cards.length} of ${state.story.evidence_total}`;
  $("empty").hidden = state.cards.length > 0;
}

function addCard(card) {
  state.cards.push(card);
  const node = el("button", { type: "button", className: "card", onclick: () => putOnTable(card), title: "Put this on the table" },
    el("b", { textContent: card.title }), el("span", { textContent: card.text }));
  node.insertAdjacentHTML("afterbegin", clue(card.id));
  node.dataset.id = card.id;
  node.setAttribute("aria-pressed", "false");
  $("cards").prepend(node);
  drawCount();
}

async function type(node, text) {
  node.classList.remove("waiting");
  for (const word of text.split(" ")) {
    node.textContent += (node.textContent ? " " : "") + word;
    $("log").scrollTop = $("log").scrollHeight;
    await wait(/[.,?!]$/.test(word) ? 190 : 55);
  }
}

$("form").onsubmit = async (event) => {
  event.preventDefault();
  const question = $("question").value.trim();
  if (!question || state.busy) return;
  state.busy = true;
  const [log, card] = [state.logs[state.who], state.table];
  const asked = el("p", { className: "q", textContent: (card ? `(${card.title}) ` : "") + question });
  const answer = el("p", { className: "a waiting" });
  log.append(asked, answer);
  $("question").value = "";
  $("log").scrollTop = $("log").scrollHeight;
  try {
    const reply = await api(`/games/${state.game}/ask`, { suspect: state.who, question, evidence: card?.id ?? null });
    if (card) putOnTable(card);
    await type(answer, reply.answer);
    if (reply.sources.length) {
      const list = el("details", {}, el("summary", { textContent: "Where this came from" }));
      for (const s of reply.sources) list.append(el("p", {}, `${s.text} `, el("code", { textContent: `${s.file}, line ${s.line}` })));
      log.append(list);
    }
    for (const found of reply.new_evidence) { await wait(250); addCard(found); }
    $("left").textContent = `${reply.turns_left} questions left`;
  } catch (error) {
    asked.remove(); answer.remove();
    const note = el("p", { className: "note", textContent: error.message });
    log.append(note);
    setTimeout(() => note.remove(), 8000);
    if (!$("question").value) $("question").value = question;
  }
  $("log").scrollTop = $("log").scrollHeight;
  state.busy = false;
  $("question").focus();
};

function choices(box, items, key) {
  box.replaceChildren(...items.map((item) => {
    const button = el("button", { type: "button", textContent: item.name ?? item.text });
    if (item.name) button.insertAdjacentHTML("afterbegin", portrait(item.id));
    button.setAttribute("role", "radio");
    button.setAttribute("aria-checked", "false");
    button.onclick = () => {
      state.pick[key] = item.id;
      box.querySelectorAll("button").forEach((b) => b.setAttribute("aria-checked", b === button));
    };
    return button;
  }));
}

$("accuse-open").onclick = () => { $("accuse-note").textContent = ""; $("accuse").showModal(); };
$("accuse-go").onclick = async () => {
  const { suspect, accusation } = state.pick;
  if (!suspect || !accusation) { $("accuse-note").textContent = "Choose a person and a secret."; return; }
  $("accuse-go").disabled = true;
  try {
    const end = await api(`/games/${state.game}/accuse`, { suspect, accusation });
    if (end.closed) { $("accuse").close(); finish(end); } else $("accuse-note").textContent = end.message;
  } catch (error) { $("accuse-note").textContent = error.message; }
  $("accuse-go").disabled = false;
};

function finish(end) {
  $("plate").innerHTML = PLATE;
  $("verdict").textContent = end.solved ? "You were right." : "You were wrong. This is what happened.";
  $("story").replaceChildren(...end.ending.map((line) => el("p", { textContent: line })));
  const s = end.stats;
  $("stats").textContent = `${s.questions} questions, ${s.evidence} of ${s.evidence_total} pieces of evidence, ${s.minutes} min.`;
  const lies = end.replay.length;
  $("replay-title").textContent = lies ? `His flower lost a petal for every lie. You heard ${lies}.` : "You were never lied to, because you never asked the liar.";
  $("bloom").innerHTML = `<svg viewBox="-34 -34 68 68"><g filter="url(#wash)">${flower(0, 0, 32, 11, "#4f7ac7", "#2f3f7d", Math.min(lies, 10))}</g></svg>`;
  for (let i = 0; i < Math.min(lies, 10) * 2; i++) {
    const petal = el("i");
    petal.style.cssText = `left:${Math.random() * 100}%;--drift:${Math.random() * 240 - 120}px;--spin:${Math.random() * 900 - 450}deg;animation-duration:${6 + Math.random() * 5}s;animation-delay:${Math.random() * 5}s`;
    $("petals").append(petal);
  }
  $("replay").replaceChildren(...end.replay.map((lie) => el("li", {},
    el("div", {}, el("q", { textContent: lie.answer }), el("small", { textContent: `Question ${lie.turn}. The lie: ${lie.lie}` })),
    el("div", {}, el("p", { textContent: lie.proof }), el("small", { textContent: lie.source })))));
  $("ending").hidden = false;
  document.documentElement.style.overflow = "hidden";
}
$("again").onclick = () => location.reload();

const STARTERS = [
  "Where were you when the lights went out?",
  "What did you hear during the blackout?",
  "Who had a problem with Idris?",
];

function drawGuide() {
  document.querySelectorAll("#steps li").forEach((step) => step.insertAdjacentHTML("afterbegin", clue(step.dataset.art)));
  $("starters").replaceChildren(...STARTERS.map((text) =>
    el("button", { type: "button", textContent: text, onclick: () => { $("question").value = text; $("guide").close(); } })));
  $("guide-open").onclick = () => { $("guide").showModal(); $("guide").scrollTop = 0; };
  $("guide").addEventListener("close", () => $("question").focus());
}

/* The guide opens by itself only once. Some browsers block storage, then it opens every time. */
function firstVisit() {
  try {
    if (localStorage.getItem("guide-seen")) return false;
    localStorage.setItem("guide-seen", "yes");
  } catch { /* storage is blocked */ }
  return true;
}

async function intro() {
  let skipped = false;
  const open = () => { $("intro").classList.add("gone"); document.body.classList.remove("intro-open"); setTimeout(() => { $("intro").hidden = true; if (firstVisit()) $("guide").showModal(); else $("question").focus(); }, calm ? 0 : 1400); };
  $("skip").onclick = () => { skipped = true; $("intro").classList.remove("dark"); open(); };
  $("enter").onclick = open;
  for (const [i, line] of state.story.intro.entries()) {
    if (skipped) return;
    $("intro").classList.toggle("dark", i === 1);  // the blackout
    $("lines").replaceChildren(el("p", { textContent: line }));
    await wait(1700 + line.length * 38);
  }
  $("enter").hidden = false;
  $("skip").hidden = true;
}

$("plain").onclick = () => $("plain").setAttribute("aria-pressed", document.body.classList.toggle("plain"));

(async () => {
  document.body.insertAdjacentHTML("afterbegin", FILTERS);
  drawLeaves();
  drawGuide();
  try {
    state.story = await api("/case");
    state.game = (await api("/games", {})).id;
  } catch (error) {
    $("lines").replaceChildren(el("p", { textContent: error.message }));
    return;
  }
  const tilts = [-3, 2, -1.5, 3];
  $("photos").replaceChildren(...state.story.suspects.map((s, i) => {
    const photo = el("button", { type: "button", className: "photo", innerHTML: portrait(s.id), onclick: () => { if (!state.busy) select(s.id); } });
    photo.append(el("b", { textContent: s.name }), el("small", { textContent: s.role }));
    photo.dataset.id = s.id;
    photo.style.setProperty("--tilt", `${tilts[i]}deg`);
    photo.style.setProperty("--tape", TAPES[i]);
    return photo;
  }));
  choices($("pick-who"), state.story.suspects, "suspect");
  choices($("pick-what"), state.story.accusations, "accusation");
  $("left").textContent = `${state.story.max_turns} questions`;
  drawCount();
  select(state.story.suspects[0].id);
  intro();
})();
