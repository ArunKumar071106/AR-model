import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { Box3, Vector3 } from "three";
import { matches, cm } from "../src/services/scale.js";
// Node has no DOM or texture decoder. Load real mesh data with inert image handles.
// The exported images and texture bindings are checked independently.
globalThis.self = globalThis;
globalThis.Image = class {};
globalThis.createImageBitmap = async () => ({
  width: 1,
  height: 1,
  close() {},
});
const { items, categories } = JSON.parse(fs.readFileSync("public/sample.json"));
test("sample references and model bounds", async () => {
  for (const item of items)
    assert(categories.some((c) => c.id === item.category_id));
  const i = items[0];
  const { scene } = await new GLTFLoader().parseAsync(
    new Uint8Array(fs.readFileSync("public" + i.model_glb_url)).buffer,
    "",
  );
  const size = cm(new Box3().setFromObject(scene, true).getSize(new Vector3()));
  assert(matches(size, i));
  assert(!matches(size, { ...i, width_cm: 10 }));
  assert(!matches([NaN, 2, 3], i));
  assert(
    !matches(
      size.map((x) => x * 100),
      i,
    ),
  );
});
import { modes, support } from "../src/services/ar.js";
test("Android mode order and safe fallbacks", () => {
  assert.equal(modes({}), "webxr scene-viewer");
  assert(support(false, true, false));
  assert(support(true, false, false));
  assert(support(true, true, true));
  assert.equal(support(true, true, false), "");
});
test("Quick Look requires the paired USDZ", () => {
  assert.equal(modes(items[0]), "webxr scene-viewer quick-look");
  assert(!modes({ model_usdz_url: null }).includes("quick-look"));
  assert.equal(
    fs.readFileSync("public" + items[0].model_usdz_url).readUInt32LE(),
    0x04034b50,
  );
});
import { inspect } from "../src/services/inspect.js";
test("admin preflight measures both original exports and rejects invalid uploads", async () => {
  const dishes = items.filter((item) => item.model_glb_url);
  assert.equal(dishes.length, 2);
  for (const dish of dishes) {
    assert(fs.existsSync("public" + dish.image_url));
    for (const url of [
      dish.model_glb_url,
      dish.android_glb_url,
      dish.model_usdz_url,
    ]) {
      const ext = url.split(".").pop();
      const buf = fs.readFileSync("public" + url);
      const checked = await inspect(new File([buf], "model." + ext), ext);
      assert(matches(checked.size, dish), url);
      if (dish.id === "7") {
        const requested = [15.21, 3.76, 15.21];
        assert.deepEqual(
          [dish.width_cm, dish.height_cm, dish.depth_cm],
          requested,
        );
        assert.deepEqual(
          checked.size.map((v) => Number(v.toFixed(2))),
          requested,
          url,
        );
      }
      if (ext === "glb") {
        const gltf = JSON.parse(
          buf.toString("utf8", 20, 20 + buf.readUInt32LE(12)),
        );
        assert(
          gltf.images.length >= 4 &&
            gltf.images.every(
              (img) =>
                img.bufferView != null &&
                gltf.bufferViews[img.bufferView].byteLength > 0,
            ),
        );
        if (url === dish.android_glb_url)
          assert(
            gltf.meshes
              .flatMap((m) => m.primitives)
              .reduce((n, p) => n + gltf.accessors[p.indices].count / 3, 0) <
              100000,
          );
      }
    }
  }
  for (const ext of ["glb", "usdz"]) {
    await assert.rejects(
      inspect(new File(["bad file contents"], "fake." + ext), ext),
    );
    await assert.rejects(
      inspect(
        new File(["bad file contents"], "file." + ext, { type: "text/plain" }),
        ext,
      ),
    );
  }
});
import { dishLink } from "../src/services/ar.js";
test("phone links retain only the selected menu item", () => {
  const u = new URL(dishLink("https://example.org/?from=home#fragment", "a&b"));
  assert.equal(u.href, "https://example.org/?dish=a%26b");
  assert.equal(u.searchParams.get("dish"), "a&b");
});
import { publicGlb, nativeLink } from "../src/services/ar.js";
test("Android fallback validates a signed-out GLB and rejects login responses and invalid downloads", async () => {
  const i = items[0];
  const file = fs.readFileSync("public" + i.android_glb_url);
  const checked = await inspect(new File([file], "mobile.glb"), "glb");
  assert(matches(checked.size, i));
  const gltf = JSON.parse(
    file.toString("utf8", 20, 20 + file.readUInt32LE(12)),
  );
  assert(
    gltf.meshes
      .flatMap((m) => m.primitives)
      .reduce((n, p) => n + gltf.accessors[p.indices].count / 3, 0) < 100000,
  );
  const mock = async (url, opts) => {
    assert.equal(opts.credentials, "omit");
    assert.equal(opts.headers.Range, "bytes=0-11");
    return new Response(file.subarray(0, 12), { status: 206 });
  };
  assert.equal(await publicGlb("/test", mock), "ready");
  assert.equal(
    await publicGlb(
      "/test",
      async () =>
        new Response("<html>Sign in</html>", {
          headers: { "Content-Type": "text/html" },
        }),
    ),
    "restricted",
  );
  assert.equal(
    await publicGlb("/test", async () => new Response(null, { status: 403 })),
    "restricted",
  );
  assert.equal(
    await publicGlb("/test", async () => new Response("bad")),
    "invalid",
  );
  assert.equal(
    await publicGlb("/test", async () => {
      throw Error();
    }),
    "unreachable",
  );
  const link = nativeLink("https://example.com", i);
  assert(link.includes("package=com.google.ar.core;"));
  assert(link.includes("mode=ar_only&resizable=false"));
  assert(
    link.includes(
      encodeURIComponent("https://example.com" + i.android_glb_url),
    ),
  );
  assert(
    link.includes(
      encodeURIComponent("https://example.com/?dish=1#ar-unavailable"),
    ),
  );
  assert.equal(nativeLink("http://example.com", i), null);
});

import { placeDish } from "../src/services/markerTracker.js";
import { imageARAvailable } from "../src/services/ar.js";
test("Marker mode needs secure camera access, WebGL and workers", () => {
  const host = {
    isSecureContext: true,
    navigator: { mediaDevices: { getUserMedia() {} } },
    WebGL2RenderingContext: true,
    Worker: true,
    WebAssembly: true,
  };
  assert(imageARAvailable(host));
  for (const key of Object.keys(host))
    assert(
      !imageARAvailable({ ...host, [key]: key === "navigator" ? {} : false }),
    );
});
test("Both plated dishes sit centered on the 100 mm printed target at the calibrated scale", async () => {
  for (const dish of items.filter((i) => i.android_glb_url)) {
    const { scene } = await new GLTFLoader().parseAsync(
      new Uint8Array(fs.readFileSync("public" + dish.android_glb_url)).buffer,
      "",
    );
    const base = placeDish(scene, dish, 640, 640);
    const box = new Box3().setFromObject(base, true);
    const center = box.getCenter(new Vector3());
    const size = box.getSize(new Vector3());
    assert(
      Math.abs(center.x - 320) < 0.01 &&
        Math.abs(center.y - 320) < 0.01 &&
        Math.abs(box.min.z) < 0.01,
    );
    assert(
      matches(
        [size.x, size.z, size.y].map((x) => x / 64),
        dish,
      ),
    );
  }
});

import { hasGLB } from "../src/services/ar.js";
test("only GLB paths qualify for 3D, including signed files", () => {
  for (const path of [
    null,
    "",
    "  ",
    "/a.png",
    "/fake.glb.png",
    "/image.jpg?file=plate.glb",
    "/a.usdz",
    "data:text/html,.glb",
  ])
    assert(!hasGLB({ model_glb_url: path }));
  for (const path of ["/a.glb", "https://menu.test/bun.GLB?signature=1#fit"])
    assert(hasGLB({ model_glb_url: path }));
});
