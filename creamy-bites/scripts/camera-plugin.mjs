// Model Viewer 4.4.0 does not expose a camera texture hook. Extend its WebXR
// session and single-view render pass at build time, never navigator.xr globally.
export function injectCameraPass(code) {
  function replaceOnce(fragment, updated) {
    if (code.split(fragment).length !== 2)
      throw new Error(
        "Review Model Viewer camera integration after dependency change: " +
          fragment,
      );
    code = code.replace(fragment, updated);
  }
  replaceOnce(
    "optionalFeatures: ['hit-test', 'dom-overlay', 'light-estimation']",
    "optionalFeatures: cameraFeatures(this.presentedScene.element, ['hit-test', 'dom-overlay', 'light-estimation'])",
  );
  replaceOnce(
    "this.threeRenderer.render(scene, scene.getCamera());",
    "renderCameraFrame(this.threeRenderer, scene, view, pose.views.length);",
  );
  replaceOnce(
    "postSessionCleanup() {",
    "postSessionCleanup() {\n        clearCameraPass(this.presentedScene);",
  );
  return (
    'import {cameraFeatures, renderCameraFrame, clearCameraPass} from "/src/services/cameraPass.js";\n' +
    code
  );
}
export default function cameraPlugin() {
  return {
    name: "creamy-bites-webxr-camera",
    enforce: "pre",
    transform(code, id) {
      if (
        id
          .split("?")[0]
          .replaceAll("\\", "/")
          .endsWith("/@google/model-viewer/lib/three-components/ARRenderer.js")
      )
        return { code: injectCameraPass(code), map: null };
    },
  };
}
