"use strict";

const sources = {
  sunlight: {
    incoming: "#fff5d6",
    colors: [
      { color: "#ff6d68", index: 1.505 },
      { color: "#ffad62", index: 1.514 },
      { color: "#ffe47b", index: 1.523 },
      { color: "#a9e89b", index: 1.532 },
      { color: "#77d9e3", index: 1.541 },
      { color: "#8faef1", index: 1.55 },
      { color: "#c79aef", index: 1.559 }
    ],
    note: "Sunlight may look white, but it's made up of a whole spectrum of colors."
  },
  white: {
    incoming: "#f7f8ed",
    colors: [
      { color: "#ff6d68", index: 1.505 },
      { color: "#a9e89b", index: 1.532 },
      { color: "#8faef1", index: 1.55 }
    ],
    note: "Red, green, and blue light combine to look white. The prism bends each color differently."
  },
  red: {
    incoming: "#ff716c",
    colors: [{ color: "#ff716c", index: 1.505 }],
    note: "Red light bends through the prism, but a single color doesn't split into a rainbow."
  },
  yellow: {
    incoming: "#ffe47b",
    colors: [
      { color: "#ff6d68", index: 1.505 },
      { color: "#a9e89b", index: 1.532 }
    ],
    note: "Red and green light appear yellow together. The prism separates the two components."
  },
  green: {
    incoming: "#a9e89b",
    colors: [{ color: "#a9e89b", index: 1.532 }],
    note: "Green light bends through the prism without splitting into other colors."
  },
  cyan: {
    incoming: "#77d9e3",
    colors: [
      { color: "#a9e89b", index: 1.532 },
      { color: "#8faef1", index: 1.55 }
    ],
    note: "Green and blue light appear cyan together. The prism separates the two components."
  },
  blue: {
    incoming: "#8faef1",
    colors: [{ color: "#8faef1", index: 1.55 }],
    note: "Blue light bends through the prism without splitting into other colors."
  }
};

const svgNS = "http://www.w3.org/2000/svg";
const widthInput = document.querySelector("#beam-width");
const widthValue = document.querySelector("#width-value");
const startButton = document.querySelector("#start-button");
const startLabel = document.querySelector("#start-label");
const resetButton = document.querySelector("#reset-button");
const reveal = document.querySelector("#reveal-rect");
const glow = document.querySelector("#beam-glow");
const incoming = document.querySelector("#beam-incoming");
const refracted = document.querySelector("#beam-refracted");
const indicator = document.querySelector("#source-indicator");
const observation = document.querySelector("#observation-text");
const statusDot = document.querySelector("#status-dot");
const statusText = document.querySelector("#status-text");
const instruction = document.querySelector("#panel-instruction");
const hint = document.querySelector("#stage-hint");
const cards = [...document.querySelectorAll(".source-card")];
const apex = { x: 500, y: 120 };
const left = { x: 340, y: 455 };
const right = { x: 660, y: 455 };
let source = "sunlight";
let state = "ready";
let progress = 0;
let lastFrame = null;
let frameId = null;

function subtract(a, b) { return { x: a.x - b.x, y: a.y - b.y }; }
function cross(a, b) { return a.x * b.y - a.y * b.x; }
function normalize(v) {
  const length = Math.hypot(v.x, v.y);
  return { x: v.x / length, y: v.y / length };
}
function intersection(origin, direction, a, b) {
  const edge = subtract(b, a);
  const denominator = cross(direction, edge);
  if (Math.abs(denominator) < 1e-9) return null;
  const offset = subtract(a, origin);
  const distance = cross(offset, edge) / denominator;
  const along = cross(offset, direction) / denominator;
  if (distance < 1e-6 || along < 0 || along > 1) return null;
  return { x: origin.x + direction.x * distance, y: origin.y + direction.y * distance, distance };
}
function bend(direction, normal, ratio) {
  const dot = direction.x * normal.x + direction.y * normal.y;
  const discriminant = 1 - ratio * ratio * (1 - dot * dot);
  if (discriminant < 0) return null;
  return normalize({
    x: ratio * direction.x - (ratio * dot + Math.sqrt(discriminant)) * normal.x,
    y: ratio * direction.y - (ratio * dot + Math.sqrt(discriminant)) * normal.y
  });
}
function trace(y, index) {
  const start = { x: 68, y };
  const entry = intersection(start, { x: 1, y: 0 }, apex, left);
  const entryNormal = normalize({ x: -(left.y - apex.y), y: left.x - apex.x });
  const inside = bend({ x: 1, y: 0 }, entryNormal, 1 / index);
  const exit = intersection(entry, inside, apex, right);
  const exitNormal = normalize({ x: -(right.y - apex.y), y: right.x - apex.x });
  const outside = bend(inside, exitNormal, index);
  if (!exit || !outside) throw new Error("Unable to trace light through the prism.");
  const distance = (1000 - exit.x) / outside.x;
  return { entry, exit, end: { x: 1000, y: exit.y + outside.y * distance } };
}
function polygon(points, color, opacity) {
  const shape = document.createElementNS(svgNS, "polygon");
  shape.setAttribute("points", points.map(point => `${point.x.toFixed(2)},${point.y.toFixed(2)}`).join(" "));
  shape.setAttribute("fill", color);
  shape.setAttribute("fill-opacity", opacity);
  return shape;
}
function renderBeams() {
  const settings = sources[source];
  const halfWidth = Number(widthInput.value) / 2;
  const top = 280 - halfWidth;
  const bottom = 280 + halfWidth;
  const firstTop = trace(top, settings.colors[0].index);
  const firstBottom = trace(bottom, settings.colors[0].index);
  const inputPoints = [{ x: 68, y: top }, firstTop.entry, firstBottom.entry, { x: 68, y: bottom }];
  glow.replaceChildren();
  incoming.replaceChildren();
  refracted.replaceChildren();
  glow.append(polygon(inputPoints, settings.incoming, ".55"));
  incoming.append(polygon(inputPoints, settings.incoming, ".78"));
  for (const component of settings.colors) {
    const upper = trace(top, component.index);
    const lower = trace(bottom, component.index);
    const innerPoints = [upper.entry, upper.exit, lower.exit, lower.entry];
    const outerPoints = [upper.exit, upper.end, lower.end, lower.exit];
    const opacity = settings.colors.length === 1 ? ".72" : settings.colors.length === 2 ? ".38" : ".24";
    glow.append(polygon(outerPoints, component.color, ".28"));
    refracted.append(polygon(innerPoints, component.color, opacity));
    refracted.append(polygon(outerPoints, component.color, opacity));
  }
  indicator.setAttribute("fill", settings.incoming);
  observation.textContent = settings.note;
}
function updateUI() {
  const running = state === "running";
  startLabel.textContent = running ? "Pause experiment" : state === "paused" ? "Resume experiment" : "Start experiment";
  startButton.querySelector(".play-icon").textContent = running ? "Ⅱ" : "▶";
  statusDot.classList.toggle("running", running);
  statusText.textContent = running ? "EXPERIMENT RUNNING" : state === "paused" ? "EXPERIMENT PAUSED" : "READY TO EXPLORE";
  instruction.textContent = running ? "Watch the light find its colors" : state === "paused" ? "Take your time observing the light" : "Your experiment is waiting to begin ↖";
  hint.classList.toggle("hidden", state !== "ready");
  reveal.setAttribute("width", (progress * 1000).toFixed(1));
}
function animate(time) {
  if (state !== "running") return;
  if (lastFrame !== null) progress = Math.min(1, progress + (time - lastFrame) / 2400);
  lastFrame = time;
  updateUI();
  if (progress < 1) frameId = requestAnimationFrame(animate);
  else frameId = null;
}
function restartIfRunning() {
  progress = 0;
  lastFrame = null;
  if (frameId !== null) cancelAnimationFrame(frameId);
  frameId = null;
  if (state === "running") frameId = requestAnimationFrame(animate);
  else if (state === "paused") state = "ready";
  updateUI();
}
cards.forEach(card => card.addEventListener("click", () => {
  source = card.dataset.source;
  cards.forEach(item => {
    const selected = item === card;
    item.classList.toggle("active", selected);
    item.setAttribute("aria-pressed", String(selected));
  });
  renderBeams();
  restartIfRunning();
}));
widthInput.addEventListener("input", () => {
  widthValue.value = `${widthInput.value} px`;
  renderBeams();
});
startButton.addEventListener("click", () => {
  if (state === "running") {
    state = "paused";
    if (frameId !== null) cancelAnimationFrame(frameId);
    frameId = null;
    lastFrame = null;
  } else {
    state = "running";
    lastFrame = null;
    if (progress < 1) frameId = requestAnimationFrame(animate);
  }
  updateUI();
});
resetButton.addEventListener("click", () => {
  if (frameId !== null) cancelAnimationFrame(frameId);
  frameId = null;
  lastFrame = null;
  progress = 0;
  state = "ready";
  source = "sunlight";
  widthInput.value = "36";
  widthValue.value = "36 px";
  cards.forEach(card => {
    const selected = card.dataset.source === source;
    card.classList.toggle("active", selected);
    card.setAttribute("aria-pressed", String(selected));
  });
  renderBeams();
  updateUI();
});
renderBeams();
updateUI();
