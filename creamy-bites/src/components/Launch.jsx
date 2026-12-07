import { useEffect, useState } from "react";
import { dishLink, support } from "../services/ar";
import MarkerAR from "./MarkerAR";
import { supportsCameraPass } from "../services/cameraPass";
import { imageARAvailable } from "../services/ar";
import AndroidAR from "./AndroidAR";
import { Scan } from "lucide-react";
export const DEFAULT_GAIN = 8;
export const android = /android/i.test(navigator.userAgent);
function PhoneHelp({ item, message }) {
  const link = dishLink(location.origin, item.id);
  const [qr, show] = useState("");
  const [copy, setCopy] = useState("");
  useEffect(() => {
    let active = true;
    import("qrcode")
      .then((q) =>
        q.default.toDataURL(link, {
          width: 420,
          margin: 4,
          errorCorrectionLevel: "M",
        }),
      )
      .then((data) => {
        if (active) show(data);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [link]);
  async function copyLink() {
    try {
      await navigator.clipboard.writeText(link);
      setCopy("Copied");
    } catch {
      setCopy("Select and copy the link below.");
    }
  }
  return (
    <section className="phone-help">
      <h3>Try AR on your phone</h3>
      <p role="status">{message}</p>
      <div className="phone-row">
        {qr && (
          <img src={qr} alt={"Scan to open " + item.name + " on your phone"} />
        )}
        <div>
          <p>
            Open this dish directly in Chrome on Android
            {item.model_usdz_url ? " or Safari on iPhone" : ""}. If AR is
            supported, choose <b>AR View 1</b> for a flat surface or{" "}
            <b>AR View 2</b> for the cupcake card.
          </p>
          <button className="outlineBtn" onClick={copyLink}>
            {copy === "Copied" ? "Link copied" : "Copy dish link"}
          </button>
        </div>
      </div>
      {copy && copy !== "Copied" && (
        <label>
          {copy}
          <input readOnly value={link} onFocus={(e) => e.target.select()} />
        </label>
      )}
    </section>
  );
}
export default function Launch({
  viewer,
  item,
  cameraStatus,
  startCamera,
  children,
}) {
  const [tracking, setTracking] = useState(false);
  const [can, set] = useState(null),
    [failed, fail] = useState(false);
  useEffect(() => {
    const m = viewer.current;
    const check = () => set(m.canActivateAR);
    function status(e) {
      if (e.detail.status === "failed") fail(true);
      check();
    }
    m.addEventListener("ar-status", status);
    check();
    const t = setInterval(check, 750);
    return () => {
      clearInterval(t);
      m.removeEventListener("ar-status", status);
    };
  }, [viewer]);
  const secure = window.isSecureContext;
  const marker = imageARAvailable(window);
  const onAndroid = android && secure;
  const surface = secure && can;
  const ios =
    /iPad|iPhone|iPod/.test(navigator.userAgent) ||
    (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
  async function launch(bright) {
    fail(false);
    startCamera(bright);
    try {
      await viewer.current.activateAR();
    } catch {
      fail(true);
    }
  }
  return (
    <>
      <div className="ar-choices">
        {onAndroid && can !== null ? (
          <AndroidAR
            item={item}
            can={can}
            failed={failed}
            retry={() => fail(false)}
            cameraStatus={cameraStatus}
            onLaunch={launch}
          />
        ) : (
          <button
            className="pill surface-button"
            disabled={!surface}
            onClick={() => launch(false)}
          >
            <Scan /> AR View 1
          </button>
        )}
        <span className="surface-label">
          {!secure
            ? "HTTPS required"
            : can === null
              ? "Checking…"
              : onAndroid
                ? "Google AR · Surface"
                : surface
                  ? ios
                    ? "Quick Look · Surface"
                    : "Surface AR"
                  : "Surface unavailable"}
        </span>
        <MarkerAR
          item={item}
          active={tracking}
          setActive={setTracking}
          available={marker}
          onSurface={
            surface && !failed
              ? () =>
                  launch(
                    onAndroid &&
                      supportsCameraPass(window) &&
                      window.self === window.top,
                  )
              : null
          }
          gain={DEFAULT_GAIN}
        />
        {children}
        {!onAndroid && failed && (
          <p role="status">
            Surface placement couldn’t start. Check camera access or try the
            cupcake card.
          </p>
        )}
      </div>
      {!onAndroid && !surface && !marker && can !== null && (
        <PhoneHelp item={item} message={support(secure, can, failed)} />
      )}
    </>
  );
}
