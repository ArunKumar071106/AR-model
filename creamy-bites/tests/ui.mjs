import { JSDOM } from "jsdom";
import fs from "node:fs";
import assert from "node:assert/strict";
import { pathToFileURL } from "node:url";
const admin = process.argv.includes("admin");
const empty = process.argv.includes("no-glb");
const home = process.argv.includes("home") || empty;
const dom = new JSDOM(fs.readFileSync("dist/index.html", "utf8"), {
  pretendToBeVisual: true,
  url: "https://example.org/" + (admin ? "admin" : home ? "" : "?dish=2"),
});
const w = dom.window;
globalThis.history = w.history;
Object.defineProperty(w, "isSecureContext", { value: true });
const devices = {
  getUserMedia: async () => {
    throw new w.DOMException("Denied", "NotAllowedError");
  },
};
Object.defineProperty(w.navigator, "mediaDevices", { value: devices });
Object.defineProperty(globalThis, "navigator", {
  value: w.navigator,
  configurable: true,
});
w.WebGL2RenderingContext = class {};
w.Worker = class {};
// Simulate the custom element lifecycle. The model tests independently load both GLBs.
w.customElements.define(
  "model-viewer",
  class extends w.HTMLElement {
    set src(path) {
      this.setAttribute("src", path);
      queueMicrotask(() => this.dispatchEvent(new w.Event("load")));
    }
    get src() {
      return this.getAttribute("src");
    }
    getDimensions() {
      return { x: 0.1521, y: 0.0376, z: 0.1521 };
    }
    get canActivateAR() {
      return true;
    }
    async activateAR() {
      this.activated = this.src;
    }
    resetTurntableRotation() {
      this.turnReset = true;
    }
    jumpCameraToGoal() {
      this.cameraReset = true;
    }
  },
);
for (const k of [
  "window",
  "location",
  "document",
  "HTMLElement",
  "localStorage",
  "MutationObserver",
  "Node",
  "Event",
  "HTMLDialogElement",
  "HTMLInputElement",
  "HTMLButtonElement",
  "HTMLLinkElement",
  "CustomEvent",
  "MouseEvent",
  "FormData",
  "Element",
])
  globalThis[k] = w[k];
w.HTMLElement.prototype.scrollIntoView = () => {};
w.scrollTo = () => {};
w.HTMLDialogElement.prototype.showModal = function () {
  this.open = true;
};
w.HTMLDialogElement.prototype.close = function () {
  this.open = false;
};
globalThis.fetch = async (u) => {
  const path = "dist" + new URL(u, location).pathname;
  if (empty && path.endsWith("sample.json")) {
    const data = JSON.parse(fs.readFileSync(path));
    for (const item of data.items) item.model_glb_url = "/example.jpg";
    return Response.json(data);
  }
  return new Response(fs.readFileSync(path));
};
const pause = () => new Promise((r) => setTimeout(r, 150));
const click = async (s) => {
  let el = document.querySelector(s);
  assert(el, s);
  el.click();
  await pause();
};
const step = async (s) => {
  if (!document.querySelector(s))
    throw Error(document.body.textContent.slice(0, 400));
};
const entry = document.querySelector("script[type=module]").getAttribute("src");
const head = document.head;
const append = head.appendChild.bind(head);
head.appendChild = (e) => {
  const r = append(e);
  setTimeout(() => e.dispatchEvent(new Event("load")), 1);
  return r;
};
await import(pathToFileURL(process.cwd() + "/dist" + entry));
await pause();
await pause();
await pause();
await pause();
if (admin) {
  assert.match(document.body.textContent, /Staff setup|Staff sign in/);
  console.log("admin gate OK");
  process.exit();
}
if (empty) {
  assert.match(document.body.textContent, /3D not available/);
  assert(!document.querySelector("model-viewer,.ar-choices"));
  await click(".feature-start button");
  assert.equal(document.querySelectorAll("article").length, 7);
  assert.equal(document.querySelectorAll("article .pill").length, 0);
  console.log("Non-GLB menu fallback passed");
  process.exit();
}
if (!home) {
  await step("article");
  await step("dialog[open]");
  assert.match(
    document.querySelector("dialog").textContent,
    /3D not available/,
  );
  await click(".close");
  const count = () => document.querySelectorAll("article").length;
  assert.equal(count(), 7);
  await click("nav button:nth-child(2)");
  assert.equal(count(), 1);
  await click("article .like");
  await click("nav button:first-child");
  await click("[aria-label=Favourites]");
  assert.equal(count(), 1);
  await click("[aria-label=Favourites]");
  assert.equal(count(), 7);
  await click("nav button:nth-child(3)");
  assert.equal(count(), 1);
  assert.match(
    document.querySelector("article").textContent,
    /Korean Cheese Bun.*Ask for price.*View in 3D/,
  );
  await click("nav button:first-child");
  await click("article:nth-child(3) .food");
  await step("dialog[open]");
  assert.match(
    document.querySelector("dialog").textContent,
    /3D not available/,
  );
  await click(".close");
  const input = document.querySelector("input[type=search]");
  Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value").set.call(
    input,
    "shake",
  );
  input.dispatchEvent(new Event("input", { bubbles: true }));
  await pause();
  assert.equal(count(), 1);
  console.log("category, favourites, photo dialog and search passed");
  await click(".back-feature");
}
await step(".showcase");
assert.equal(
  document.querySelector(".feature-copy h1").textContent,
  "Fudge Brownie",
);
assert.equal(
  document.querySelector(".feature-page .surface-button").textContent.trim(),
  "AR View 1",
);
assert.equal(
  document.querySelector(".feature-page .marker-button").textContent.trim(),
  "AR View 2",
);
assert.equal(document.querySelectorAll(".dish-strip button").length, 2);
for (const img of document.querySelectorAll(".showcase img")) {
  assert(fs.existsSync("dist" + img.getAttribute("src")), img.src);
}
const stage = () => document.querySelector(".dessert-stage model-viewer");
assert.equal(stage().src, "/assets/brownie.glb");
assert.equal(document.querySelector(".dessert-stage img"), null);
assert(stage().hasAttribute("camera-controls"));
assert(stage().hasAttribute("auto-rotate"));
assert(!stage().hasAttribute("poster"));
stage().dispatchEvent(
  new CustomEvent("camera-change", { detail: { source: "user-interaction" } }),
);
await pause();
assert(!stage().hasAttribute("auto-rotate"));
await click(".feature-tools button:first-child");
await step(".feature-photo");
await click(".feature-zoom");
assert.equal(
  document
    .querySelector(".feature-photo button[aria-pressed]")
    .getAttribute("aria-pressed"),
  "true",
);
await click(".close");
await click(".dish-strip button:nth-child(2)");
assert.equal(
  document.querySelector(".feature-copy h1").textContent,
  "Korean Cheese Bun",
);
assert.equal(stage().src, "/assets/cheese-bun-376.glb");
stage().cameraOrbit = "0deg 0deg auto";
await click(".feature-tools button:last-child");
assert.equal(stage().cameraOrbit, stage().getAttribute("camera-orbit"));
assert(stage().turnReset && stage().cameraReset);
assert.equal(
  document.querySelector(".feature-copy h1").textContent,
  "Korean Cheese Bun",
);
stage().dispatchEvent(new Event("error"));
await pause();
assert.match(
  document.querySelector(".stage-feedback").textContent,
  /3D not available/,
);
assert(!document.querySelector(".ar-choices"));
await click(".stage-feedback button");
assert.equal(stage().src, "/assets/cheese-bun-376.glb");
assert(document.querySelector(".stage-gesture"));
await click(".surface-button");
assert.equal(stage().activated, "/assets/cheese-bun-376.glb");
await click(".marker-button");
assert.match(
  document.querySelector(".marker-ar [role=alert]").textContent,
  /Allow camera access/,
);
assert.equal(stage().src, "/assets/cheese-bun-376.glb");
await click(".open-catalog");
assert.equal(document.querySelectorAll("article").length, 7);
console.log(
  "Landing 3D sources, interaction, photo zoom, reset, retry, selected AR dish and catalog navigation passed",
);
process.exit();
