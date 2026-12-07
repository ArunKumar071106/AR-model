import { flushSync } from "react-dom";
import Brightness from "./Brightness";
import { useCallback, useEffect, useRef, useState } from "react";
import { ScanLine, X } from "lucide-react";

export function CardLink() {
  return (
    <a
      className="card-link"
      href="/marker/Creamy-Bites-Table-Card.pdf"
      target="_blank"
      rel="noopener noreferrer"
    >
      Print table card (PDF)
    </a>
  );
}

function Camera({ item, close, gain, onSurface }) {
  const controls = useRef(null);
  const [inspecting, setInspecting] = useState(false);
  const gainUniform = useRef({ value: gain });
  const [level, setLevel] = useState(gain);
  const [ready, setReady] = useState(false);
  const modal = useRef(),
    video = useRef(),
    canvas = useRef();
  const [hint, setHint] = useState(
    "Allow camera access to scan the table card.",
  );
  useEffect(() => {
    const dialog = modal.current,
      feed = video.current;
    const abort = new AbortController(),
      { signal } = abort;
    let stream;
    dialog.showModal();
    const end = () => close("");
    const hide = () => {
      if (document.hidden) end();
    };
    const failure = (error) => {
      if (signal.aborted) return;
      close(
        error?.name === "NotAllowedError"
          ? "Allow camera access in your browser settings to try again. You can still rotate the dish in 3D."
          : "Image tracking couldn’t start. Try your phone’s browser or explore the dish in 3D.",
      );
    };
    const stop = (capture) => capture?.getTracks().forEach((t) => t.stop());
    document.addEventListener("visibilitychange", hide);
    window.addEventListener("pagehide", end);
    async function start() {
      const capture = await navigator.mediaDevices.getUserMedia({
        audio: false,
        video: {
          facingMode: { ideal: "environment" },
          width: { ideal: 960 },
          height: { ideal: 720 },
        },
      });
      if (signal.aborted) {
        stop(capture);
        return;
      }
      stream = capture;
      stream.getVideoTracks()[0].addEventListener("ended", failure, { signal });
      feed.srcObject = stream;
      setHint("Getting the cupcake scanner ready…");
      const timer = setTimeout(failure, 40000);
      signal.addEventListener("abort", () => clearTimeout(timer));
      const [, tracker] = await Promise.all([
        feed.play(),
        import("../services/markerTracker.js"),
      ]);
      if (signal.aborted) return;
      controls.current = await tracker.track({
        video: feed,
        canvas: canvas.current,
        item,
        gainUniform: gainUniform.current,
        signal,
        failure,
        setHint,
        setInspecting,
      });
      if (!signal.aborted) setReady(true);
      clearTimeout(timer);
    }
    start().catch(failure);
    return () => {
      abort.abort();
      stop(stream);
      feed.srcObject = null;
      document.removeEventListener("visibilitychange", hide);
      window.removeEventListener("pagehide", end);
      dialog.close();
    };
  }, [item, close]);
  return (
    <dialog
      className="marker-camera"
      ref={modal}
      aria-label={"Image AR for " + item.name}
      onCancel={(e) => {
        e.preventDefault();
        close("");
      }}
    >
      <video autoPlay playsInline muted ref={video} />
      <canvas ref={canvas} />
      <button
        className="round"
        aria-label="Return to 3D"
        onClick={() => close("")}
      >
        <X />
      </button>
      <div className="table-actions">
        {ready && !hint && (
          <>
            <button
              onClick={() =>
                controls.current?.mode(inspecting ? "table" : "side")
              }
            >
              {inspecting ? "On table" : "Side view"}
            </button>
            <button onClick={() => controls.current?.mode("reset")}>
              Reset
            </button>
          </>
        )}
        {onSurface && (
          <button
            onClick={() => {
              // Release the card camera while still in the user's tap event.
              flushSync(() => close(""));
              onSurface();
            }}
          >
            Scan surface
          </button>
        )}
      </div>
      {ready && (
        <Brightness
          value={level}
          onChange={(value) => {
            gainUniform.current.value = value;
            setLevel(value);
          }}
        />
      )}
      <div className="marker-tip" role="status">
        {hint ||
          (inspecting
            ? "Drag to rotate or tilt. Tap On table to place it flat."
            : "Tap the table to move · Drag to rotate")}
      </div>
    </dialog>
  );
}

export default function MarkerAR({
  item,
  active,
  setActive,
  available,
  gain,
  onSurface,
}) {
  const [error, setError] = useState("");
  const close = useCallback(
    (message) => {
      setActive(false);
      setError(message);
    },
    [setActive],
  );
  return (
    <section className="marker-ar">
      <button
        className="pill marker-button"
        disabled={!available}
        onClick={() => {
          setError("");
          setActive(true);
        }}
      >
        <ScanLine /> AR View 2
      </button>
      <span className="marker-label">
        {available ? "MindAR · Card" : "MindAR unavailable"}
      </span>
      {error && <p role="alert">{error}</p>}
      <div className="marker-guide">
        <img
          src="/marker/cupcake.webp"
          alt="Creamy Bites cupcake table card"
          width="76"
          height="76"
        />
        <div>
          <p>
            {available
              ? "Lay the card flat for AR View 2. Scan it, then tap the table to place the dish or choose Side view."
              : "AR View 2 needs a compatible camera browser on HTTPS."}
          </p>
          <CardLink />
        </div>
      </div>
      {active && (
        <Camera item={item} close={close} gain={gain} onSurface={onSurface} />
      )}
    </section>
  );
}
