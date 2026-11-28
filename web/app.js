"use strict";
const example = "Design a two-layer, 3.3 V I²C temperature sensor board no larger than 30 × 25 mm. Put a four-pin connector on the right edge and add two mounting holes.";
const get = id => document.getElementById(id);
const form = get("brief-form");
const brief = get("brief");
const statusText = get("status");
const trace = get("trace");
const state = { id: null, timer: null, sequence: 0, active: false };
const coordinates = values => values.map(value => Number(value.toFixed(2))).join(", ");

function repairText(repair, measured) {
  const action = measured ? `${repair.ref} moved` : `Move ${repair.ref}`;
  return `${action} from (${coordinates(repair.from_mm)}) to (${coordinates(measured || repair.to_mm)}) mm to clear ${repair.obstacle}.`;
}

function showError(message) {
  get("error").textContent = message;
  get("error").hidden = !message;
}

async function json(url, options) {
  const response = await fetch(url, options);
  const result = await response.json();
  if (!response.ok) throw new Error(result.error || "The request failed.");
  return result;
}

function setControls(active) {
  state.active = active;
  get("start").disabled = active;
  get("stop").hidden = !active;
}

function render(run) {
  const labels = {
    queued: "Queued", running: `${run.stage} in progress`, passed: "All checks passed",
    failed: "Run failed", cancelled: "Run cancelled"
  };
  statusText.textContent = labels[run.status];
  get("elapsed").textContent = `${run.elapsed.toFixed(1)} s`;
  document.querySelectorAll(".stages li").forEach(item => {
    const active = item.textContent === run.stage;
    item.classList.toggle("active", active);
    if (active) item.setAttribute("aria-current", "step");
    else item.removeAttribute("aria-current");
  });
  const atEnd = trace.scrollTop + trace.clientHeight >= trace.scrollHeight - 10;
  for (const event of run.events.slice(state.sequence)) {
    const row = document.createElement("li");
    let detail = event.reason || event.issues?.join(" · ") || "";
    if (event.repair) detail = repairText(event.repair);
    if (event.requirements) {
      const { width, height, edge, holes } = event.requirements;
      detail = `${width} × ${height} mm · ${edge} connector · ${holes === "opposite" ? "opposite" : "standard"} mounting diagonal`;
    }
    if (event.tool) detail = [event.tool, event.exit_code !== undefined ? `exit ${event.exit_code}` : "", detail].filter(Boolean).join(" · ");
    row.textContent = `${event.stage} · ${event.message}${detail && ` · ${detail}`}`;
    trace.append(row);
  }
  state.sequence = run.events.length;
  if (atEnd) trace.scrollTop = trace.scrollHeight;
  const path = `/api/runs/${run.id}`;
  get("audit").hidden = !state.sequence;
  get("audit").href = path + "/trace";
  if (run.status === "passed" && run.report) {
    get("preview").hidden = false;
    get("board").src = path + "/board";
    get("preview").classList.toggle("comparison", !!run.report.before_preview);
    get("before-panel").hidden = !run.report.before_preview;
    if (run.report.before_preview) get("before-board").src = path + "/before";
    const repair = run.report.repairs?.at(-1);
    get("repair-summary").hidden = !repair;
    if (repair) get("repair-summary").textContent = repairText(repair, run.report.component_positions_mm[repair.ref]);
    get("summary").hidden = false;
    get("summary").textContent = `${run.report.width_mm} × ${run.report.height_mm} mm · Electrical and layout checks passed · ${run.report.attempt} attempt(s)`;
    get("download").hidden = false;
    get("download").href = path + "/download";
  }
  const active = ["queued", "running"].includes(run.status);
  setControls(active);
  if (!active) get("stop").disabled = false;
  return active;
}

async function poll(id) {
  try {
    const run = await json(`/api/runs/${id}`);
    if (id !== state.id) return;
    showError("");
    if (render(run)) state.timer = setTimeout(() => poll(id), 260);
  } catch (error) {
    if (id !== state.id) return;
    setControls(false);
    showError(error.message);
  }
}

get("example").addEventListener("click", () => { brief.value = example; brief.focus(); });
form.addEventListener("submit", async event => {
  event.preventDefault();
  setControls(true);
  showError("");
  try {
    const run = await json("/api/runs", {
      method: "POST", headers: {"Content-Type": "application/json"},
      body: JSON.stringify({brief: brief.value.trim()})
    });
    clearTimeout(state.timer);
    state.id = run.id;
    sessionStorage.setItem("proad-run", run.id);
    state.sequence = 0;
    trace.replaceChildren();
    for (const id of ["audit", "download", "preview", "summary", "repair-summary"]) get(id).hidden = true;
    poll(run.id);
  } catch (error) {
    setControls(false);
    showError(error.message);
  }
});
get("stop").addEventListener("click", async () => {
  if (!state.id || !state.active) return;
  get("stop").disabled = true;
  try {
    await json(`/api/runs/${state.id}/stop`, {method: "POST"});
  } catch (error) {
    showError(error.message);
    get("stop").disabled = false;
  }
});
brief.value = example;
const previous = sessionStorage.getItem("proad-run");
if (previous && /^[a-f0-9]{16}$/.test(previous)) {
  state.id = previous;
  trace.replaceChildren();
  poll(previous);
}
