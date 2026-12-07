import { test } from "node:test";
import assert from "node:assert/strict";
import { Group, PerspectiveCamera, Vector3, Matrix4 } from "three";
import { tablePoint, tableControls } from "../src/services/tablePlacement.js";
const camera = new PerspectiveCamera(55, 4 / 3, 10, 100000);
const rect = { left: 10, top: 15, width: 360, height: 640 };
test("Table tap recovers a point from an angled card on a cropped portrait display", () => {
  const card = new Matrix4().makeRotationX(-0.75).setPosition(230, -142, -2500);
  const p = new Vector3(600, 220, 0),
    ndc = p.clone().applyMatrix4(card).project(camera);
  const hit = tablePoint(
    rect.left + 180 + (ndc.x * 640 * 2) / 3,
    rect.top + 320 - ndc.y * 320,
    rect,
    4 / 3,
    camera,
    card,
  );
  assert(hit.distanceTo(p) < 1e-6);
  assert.equal(
    tablePoint(
      190,
      335,
      rect,
      4 / 3,
      camera,
      new Matrix4().makeRotationY(Math.PI / 2),
    ),
    null,
  );
});
test("Tap to place, turn, inspect sides and reset while retaining a fixed scale", () => {
  const anchor = new Group(),
    base = new Group(),
    canvas = new EventTarget();
  anchor.matrixAutoUpdate = false;
  anchor.matrix.makeTranslation(-320, -320, -2500);
  anchor.add(base);
  base.position.set(320, 320, 0);
  base.rotation.x = Math.PI / 2;
  base.scale.setScalar(6400);
  Object.assign(canvas, {
    width: 960,
    height: 720,
    getBoundingClientRect: () => rect,
    setPointerCapture() {},
  });
  const abort = new AbortController();
  let inspect = false;
  const controls = tableControls(
    canvas,
    anchor,
    base,
    camera,
    abort.signal,
    (x) => (inspect = x),
  );
  const send = (name, x, y) =>
    canvas.dispatchEvent(
      Object.assign(new Event(name), {
        clientX: x,
        clientY: y,
        pointerId: 1,
        button: 0,
      }),
    );
  const drag = (dx, dy) => {
    send("pointerdown", 210, 335);
    send("pointerup", 210 + dx, 335 + dy);
  };
  const normal = () => new Vector3(0, 1, 0).applyQuaternion(base.quaternion);
  drag(0, 0);
  assert(base.position.x > 320 && base.position.z === 0);
  const pos = base.position.clone(),
    rotation = base.quaternion.clone();
  drag(70, 0);
  assert(base.quaternion.angleTo(rotation) > 0.8);
  assert(normal().z > 0.99);
  controls.mode("side");
  assert(inspect && normal().y > 0.9);
  drag(30, 70);
  assert(normal().y < 0.8);
  assert(base.position.equals(pos));
  controls.mode("table");
  assert(!inspect && normal().z > 0.99);
  controls.mode("reset");
  assert(base.position.equals(new Vector3(320, 320, 0)));
  assert(base.scale.equals(new Vector3(6400, 6400, 6400)));
  abort.abort();
  drag(0, 0);
  assert.equal(base.position.x, 320);
});
