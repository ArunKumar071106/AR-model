import { hasGLB } from "../services/ar";
import { useCallback, useState } from "react";
import { LayoutGrid, Box } from "lucide-react";
import LandingModel from "./LandingModel";
import Modal from "./Modal";
import "./showcase.css";

const art = (name) => "/featured/" + name + ".png";
function greeting() {
  const hour = Number(
    new Intl.DateTimeFormat("en-GB", {
      timeZone: "Asia/Kolkata",
      hour: "2-digit",
      hourCycle: "h23",
    }).format(new Date()),
  );
  return hour < 12
    ? "Good morning"
    : hour < 17
      ? "Good afternoon"
      : "Good evening";
}
const doodles = [
  ["sprinkles", 159, 24, 51],
  ["cake-sketch", 23, 146, 51],
  ["heart", 629, 164, 40],
  ["berry", 49, 253, 32],
  ["cherries", 610, 251, 48],
  ["doughnut", 31, 452, 47],
  ["sprinkles", 45, 629, 42],
  ["small-berry", 617, 651, 36],
  ["coffee", 32, 941, 51],
  ["small-cake", 608, 920, 46],
  ["heart", 66, 1063, 33],
  ["doughnut", 591, 1060, 39],
];
export default function Showcase({ items, openMenu, paused }) {
  const slides = items.filter(hasGLB);
  const [chosen, choose] = useState(null),
    [panel, show] = useState(""),
    [zoom, setZoom] = useState(false);

  const index = Math.max(
    0,
    slides.findIndex((x) => x.id === chosen),
  );
  const dish = slides[index];
  function select(n) {
    choose(slides[n].id);
    setZoom(false);
  }
  const strip = useCallback(
    (row) => {
      const node = row?.children[index];
      if (!node) return;
      row.scrollTo?.({
        left: node.offsetLeft + (node.offsetWidth - row.clientWidth) / 2,
        behavior: window.matchMedia?.("(prefers-reduced-motion: reduce)")
          .matches
          ? "instant"
          : "smooth",
      });
    },
    [index],
  );
  if (!dish)
    return (
      <main className="feature-start">
        <img src={art("wordmark")} alt="Creamy Bites" />
        <p role="status">3D not available</p>
        <button className="pill" onClick={openMenu}>
          Menu
        </button>
      </main>
    );
  const details =
    dish.width_cm && dish.depth_cm
      ? dish.width_cm + " × " + dish.depth_cm + " cm · life-size on your table"
      : "Explore in 3D";
  const tags = [
    dish.category_id === "b"
      ? "Sweet"
      : dish.category_id === "bun"
        ? "Savoury"
        : "Creamy Bites",
    "Interactive 3D",
  ];
  const close = () => {
    show("");
    setZoom(false);
  };
  return (
    <main className="showcase">
      <div className="feature-shell">
        <div className="feature-page">
          <div aria-hidden="true" className="sugar-doodles">
            {doodles.map(([name, x, y, w], i) => (
              <img
                key={i}
                alt=""
                src={art(name)}
                style={{
                  left: x / 7.02 + "%",
                  top: y / 7.02 + "cqw",
                  width: w / 7.02 + "%",
                }}
              />
            ))}
          </div>
          <div className="feature-head">
            <img className="cupcake-emblem" alt="" src={art("cupcake")} />
            <div className="featured-brand">
              <span>{greeting()} ♡</span>
              <img src={art("wordmark")} alt="Creamy Bites" />
            </div>
            <button className="open-catalog" onClick={openMenu}>
              <LayoutGrid />
              Menu
            </button>
          </div>
          <div className="feature-copy" aria-live="polite">
            <h1 className={dish.name.length > 18 ? "long-name" : ""}>
              {dish.name}
            </h1>
            <p>{details}</p>
            <div className="flavour-tags">
              {tags.map((tag) => (
                <span key={tag}>{tag}</span>
              ))}
            </div>
          </div>
          <LandingModel
            key={dish.id + ":" + dish.model_glb_url}
            dish={dish}
            onPhoto={() => show("photo")}
            paused={paused || !!panel}
          >
            <div
              ref={strip}
              className="dish-strip"
              role="group"
              aria-label="Featured dishes"
            >
              {slides.map((option, i) => (
                <button
                  key={option.id}
                  aria-label={option.name}
                  aria-pressed={i === index}
                  onClick={() => select(i)}
                >
                  {option.image_url ? (
                    <img alt="" src={option.image_url} />
                  ) : (
                    <Box />
                  )}
                </button>
              ))}
            </div>
          </LandingModel>
        </div>
      </div>
      {panel === "photo" && (
        <Modal title={dish.name + " photo"} close={close}>
          <div className="feature-photo">
            <h2>{dish.name}</h2>
            <button
              aria-label="Zoom photo"
              aria-pressed={zoom}
              onClick={() => setZoom(!zoom)}
            >
              <img alt={dish.name} src={dish.image_url} />
            </button>
            <button className="feature-zoom" onClick={() => setZoom(!zoom)}>
              {zoom ? "Zoom out" : "Zoom in"}
            </button>
          </div>
        </Modal>
      )}
    </main>
  );
}
