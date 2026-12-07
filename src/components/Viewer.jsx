import Brightness from "./Brightness";
import { useEffect, useRef, useState } from "react";
import "@google/model-viewer";
import { price } from "../services/menu";
import { cm, format, matches } from "../services/scale";
import { modes } from "../services/ar";
import Launch, { android, DEFAULT_GAIN } from "./Launch";
export default function Viewer({ item }) {
  const ref = useRef(),
    [gain, setGain] = useState(DEFAULT_GAIN),
    [cameraStatus, setCameraStatus] = useState("idle"),
    [size, measure] = useState(null),
    [progress, report] = useState(0),
    [error, fail] = useState(false),
    [attempt, retry] = useState(0);
  useEffect(() => {
    const m = ref.current;
    function cameraChange(e) {
      setCameraStatus((prev) =>
        e.detail === "idle" && prev === "unavailable" ? prev : e.detail,
      );
    }
    m.addEventListener("camera-brightness", cameraChange);
    const timeout = setTimeout(() => fail(true), 90000);
    function loaded() {
      clearTimeout(timeout);
      fail(false);
      measure(cm(m.getDimensions()));
    }
    function update(e) {
      report(Math.round(e.detail.totalProgress * 100));
    }
    function broken() {
      fail(true);
    }
    m.addEventListener("load", loaded);
    m.addEventListener("error", broken);
    m.addEventListener("progress", update);
    m.src = item.model_glb_url;
    return () => {
      clearTimeout(timeout);
      m.removeEventListener("camera-brightness", cameraChange);
      m.removeEventListener("load", loaded);
      m.removeEventListener("error", broken);
      m.removeEventListener("progress", update);
    };
  }, [attempt, item.model_glb_url]);
  return (
    <>
      <div className="stage">
        <model-viewer
          ref={ref}
          key={attempt}
          data-camera-gain={gain}
          alt={item.name}
          ar={true}
          environment-image="neutral"
          ar-modes={android ? "webxr" : modes(item)}
          ios-src={android ? undefined : item.model_usdz_url || undefined}
          ar-placement="floor"
          ar-scale="fixed"
          camera-controls=""
          touch-action="pan-y"
          shadow-intensity="1"
          camera-orbit="30deg 60deg auto"
          loading="eager"
        >
          <span slot="progress-bar" />
          <span slot="ar-button" hidden />
          {cameraStatus === "ready" && (
            <Brightness value={gain} onChange={setGain} />
          )}
        </model-viewer>
        {error ? (
          <div role="alert">
            3D not available
            <button
              className="pill mx-auto mt-3"
              onClick={() => {
                fail(false);
                measure(null);
                report(0);
                retry(attempt + 1);
              }}
            >
              Try again
            </button>
          </div>
        ) : (
          !size && (
            <div role="status">
              Loading 3D · {progress}%<progress max="100" value={progress} />
            </div>
          )
        )}
      </div>
      <div className="details">
        <div className="row">
          <h2>{item.name}</h2>
          {item.price == null ? (
            <span className="sub">Ask for price</span>
          ) : (
            <strong>{price(item.price)}</strong>
          )}
        </div>
        {size && !error && (
          <>
            <p>Drag to rotate · Pinch or scroll to zoom</p>
            <p>
              {format(size)} (W × H × D)
              {item.android_glb_url ? " · Includes plate" : ""}
            </p>
            {matches(size, item) ? (
              <Launch
                viewer={ref}
                cameraStatus={cameraStatus}
                startCamera={(bright) => {
                  setGain(DEFAULT_GAIN);
                  ref.current.dataset.brightAr = bright ? "on" : "off";
                  setCameraStatus(bright ? "checking" : "idle");
                }}
                item={item}
              />
            ) : (
              <p>Size needs review. AR is paused for this item.</p>
            )}
          </>
        )}
      </div>
    </>
  );
}
