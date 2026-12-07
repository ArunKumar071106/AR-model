import { JSDOM } from "jsdom";
import esbuild from "esbuild";
import React from "react";
import { createRoot } from "react-dom/client";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import assert from "node:assert/strict";
import test from "node:test";
test("Both dishes offer separate surface and marker actions with live brightness controls starting at 8.00×", async () => {
  const dom = new JSDOM('<div id="root"></div>', { url: "https://menu.local" });
  const w = dom.window;
  w.XRView = class {
    get camera() {
      return null;
    }
  };
  w.XRWebGLBinding = class {
    getCameraImage() {}
  };
  globalThis.window = w;
  globalThis.document = w.document;
  globalThis.location = w.location;
  Object.defineProperty(globalThis, "navigator", {
    configurable: true,
    value: { userAgent: "Android Chrome" },
  });
  Object.defineProperty(w, "isSecureContext", { value: true });
  let requested = 0;
  const devices = {
    getUserMedia: async () => {
      requested++;
      throw new w.DOMException("Denied", "NotAllowedError");
    },
  };
  Object.defineProperty(w.navigator, "mediaDevices", { value: devices });
  globalThis.navigator.mediaDevices = devices;
  w.WebGL2RenderingContext = class {};
  w.Worker = class {};
  w.HTMLDialogElement.prototype.showModal = function () {
    this.open = true;
  };
  w.HTMLDialogElement.prototype.close = function () {
    this.open = false;
  };
  globalThis.fetch = async () =>
    new Response(Uint8Array.of(103, 108, 84, 70, 2, 0, 0, 0, 60, 0, 0, 0), {
      status: 206,
    });
  const compiled = await esbuild.build({
    entryPoints: ["src/components/Viewer.jsx"],
    bundle: true,
    plugins: [
      {
        name: "simulated-marker-feed",
        setup(build) {
          build.onLoad({ filter: /markerTracker\.js$/ }, () => ({
            contents:
              "export async function track({gainUniform,setHint,setInspecting}){window.markerGain=gainUniform;setHint('');return {mode(action){setInspecting(action==='side')}}}",
          }));
        },
      },
    ],
    jsx: "automatic",
    platform: "node",
    format: "cjs",
    write: false,
    external: [
      "@google/model-viewer",
      "react",
      "react/jsx-runtime",
      "react-dom",
      "lucide-react",
    ],
    define: { "import.meta.env": "{}" },
  });
  const mod = { exports: {} },
    req = createRequire(import.meta.url);
  new Function("module", "exports", "require", compiled.outputFiles[0].text)(
    mod,
    mod.exports,
    (n) => (n === "@google/model-viewer" ? {} : req(n)),
  );
  const root = createRoot(document.getElementById("root"));
  const until = async (fn) => {
    for (let i = 0; i < 100; i++) {
      if (fn()) return;
      await new Promise((r) => setTimeout(r, 10));
    }
    assert.fail("Viewer state timed out");
  };
  try {
    for (let item of JSON.parse(
      readFileSync("public/sample.json"),
    ).items.filter((i) => i.model_glb_url)) {
      root.render(
        React.createElement(mod.exports.default, { item, key: item.id }),
      );
      await until(
        () =>
          document.querySelector("model-viewer")?.src === item.model_glb_url,
      );
      const el = document.querySelector("model-viewer");
      el.canActivateAR = true;
      el.getDimensions = () => ({
        x: item.width_cm / 100,
        y: item.height_cm / 100,
        z: item.depth_cm / 100,
      });
      el.dispatchEvent(new w.Event("load"));
      await until(() => document.querySelector(".android-ar button"));
      assert.equal(el.getAttribute("environment-image"), "neutral");
      assert(!el.hasAttribute("xr-environment"));
      assert.equal(el.dataset.cameraGain, "8");
      assert.equal(el.getAttribute("ar-scale"), "fixed");
      const launches = [];
      el.activateAR = async () => {
        launches.push(el.dataset.brightAr);
      };
      const buttons = [
        ...document.querySelectorAll(".android-ar button,.android-ar a"),
      ];
      assert.equal(buttons.length, 1);
      assert.equal(buttons[0].textContent.trim(), "AR View 1");
      const card = document.querySelector(".marker-button");
      assert.equal(card.textContent.trim(), "AR View 2");
      assert.equal(card.disabled, false);
      const initial = requested;
      card.click();
      await until(() => document.querySelector(".details [role=alert]"));
      assert.equal(requested, initial + 1);
      assert.deepEqual(launches, []);
      buttons[0].click();
      assert.equal(requested, initial + 1);
      assert.deepEqual(launches, ["on"]);
      for (const detail of ["ready", "unavailable", "idle"]) {
        el.dispatchEvent(new w.CustomEvent("camera-brightness", { detail }));
        await new Promise((resolve) => setTimeout(resolve, 15));
        const slider = el.querySelector("input[type=range]");
        if (detail === "ready") {
          assert.equal(slider.value, "8");
          slider.value = "3.25";
          slider.dispatchEvent(new w.Event("input", { bubbles: true }));
          await until(() => el.dataset.cameraGain === "3.25");
          assert.equal(el.querySelector("output").textContent, "3.25×");
        } else assert.equal(slider, null);
      }
      buttons[0].click();
      assert.deepEqual(launches, ["on", "on"]);
      await until(() => el.dataset.cameraGain === "8");
      const before = requested;
      if (item.id === "1") {
        const deny = devices.getUserMedia;
        let released = false;
        const track = {
          addEventListener() {},
          stop() {
            released = true;
          },
        };
        devices.getUserMedia = async () => ({
          getVideoTracks: () => [track],
          getTracks: () => [track],
        });
        w.HTMLMediaElement.prototype.play = async () => {};
        card.click();
        await until(() =>
          document
            .querySelector(".table-actions")
            ?.textContent.includes("Side view"),
        );
        document.querySelector(".table-actions button").click();
        await until(() =>
          document
            .querySelector(".table-actions")
            .textContent.includes("On table"),
        );
        el.activateAR = async () => {
          launches.push(released ? "released" : "busy");
        };
        document.querySelector(".table-actions button:last-child").click();
        await until(() => launches.length === 3);
        assert.equal(launches.at(-1), "released");
        assert.equal(document.querySelector(".marker-camera"), null);
        devices.getUserMedia = deny;
      }
      el.canActivateAR = item.id === "7";
      el.dispatchEvent(
        new w.CustomEvent("ar-status", {
          detail: { status: el.canActivateAR ? "failed" : "not-presenting" },
        }),
      );
      await until(() => document.querySelector(".android-ar a.surface-button"));
      assert.equal(requested, before);
      assert.equal(document.querySelectorAll(".details .pill").length, 2);
      assert.match(
        document.querySelector(".card-link").href,
        /Table-Card.pdf$/,
      );
      document.querySelector(".marker-button").click();
      await until(
        () =>
          requested === before + 1 &&
          document.querySelector(".details [role=alert]"),
      );
      assert.equal(requested, before + 1);
      assert.match(
        document.body.textContent,
        /Allow camera access in your browser/,
      );
      assert.equal(document.querySelector(".marker-camera"), null);
      assert.equal(document.querySelector("model-viewer"), el);
      const denied = devices.getUserMedia;
      let stopped = 0;
      const videoTrack = {
        addEventListener() {},
        stop() {
          stopped++;
        },
      };
      devices.getUserMedia = async () => {
        requested++;
        return {
          getVideoTracks: () => [videoTrack],
          getTracks: () => [videoTrack],
        };
      };
      w.HTMLMediaElement.prototype.play = async () => {};
      card.click();
      await until(() =>
        document.querySelector(".marker-camera input[type=range]"),
      );
      assert.doesNotMatch(
        document.querySelector(".table-actions").textContent,
        /Scan surface/,
      );
      const slider = document.querySelector(".marker-camera input[type=range]");
      assert.equal(slider.value, "8");
      assert.equal(w.markerGain.value, 8);
      slider.value = "1.75";
      slider.dispatchEvent(new w.Event("input", { bubbles: true }));
      await until(
        () =>
          document.querySelector(".marker-camera output").textContent ===
          "1.75×",
      );
      assert.equal(w.markerGain.value, 1.75);
      assert.equal(stopped, 0);
      assert.equal(requested, before + 2);
      document.querySelector(".marker-camera button").click();
      await until(() => stopped === 1);
      assert.equal(document.querySelector(".camera-level"), null);
      devices.getUserMedia = denied;
    }
  } finally {
    root.unmount();
    w.close();
  }
});
