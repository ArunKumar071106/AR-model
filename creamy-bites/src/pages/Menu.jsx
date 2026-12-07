import { hasGLB } from "../services/ar";
import { Component, useState, useEffect, lazy, Suspense } from "react";
import {
  IceCreamBowl,
  Heart,
  Search,
  Box,
  CakeSlice,
  Croissant,
  Hamburger,
  Sandwich,
  Pizza,
  CupSoda,
  LayoutGrid,
  QrCode,
  Utensils,
  X,
  Image as Picture,
} from "lucide-react";
import { menu, preview, price } from "../services/menu";
import Modal from "../components/Modal";
import Showcase from "../components/Showcase";
const Viewer = lazy(() => import("../components/Viewer"));
class ViewerBoundary extends Component {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  render() {
    return this.state.failed ? (
      <div className="p-10" role="alert">
        3D not available
      </div>
    ) : (
      this.props.children
    );
  }
}
const icons = {
  CakeSlice,
  Croissant,
  Hamburger,
  Sandwich,
  Pizza,
  IceCreamBowl,
  CupSoda,
  LayoutGrid,
};
function Photo({ item }) {
  const [bad, set] = useState(false);
  if (bad)
    return (
      <div className="photo center">
        <Picture /> Image unavailable
      </div>
    );
  return item.tile != null ? (
    <div
      className="photo sample"
      style={{
        backgroundPosition:
          (item.tile % 3) * 50 + "% " + Math.floor(item.tile / 3) * 100 + "%",
      }}
    />
  ) : (
    <img
      className="photo"
      loading="lazy"
      src={item.image_url}
      alt=""
      onError={() => set(true)}
    />
  );
}
function QR() {
  const [url, set] = useState("");
  useEffect(() => {
    import("qrcode")
      .then((q) =>
        q.default.toDataURL(location.origin + "/", { width: 512, margin: 4 }),
      )
      .then(set)
      .catch(() => set("error"));
  }, []);
  return (
    <div className="qr">
      <h2>Menu QR code</h2>
      {url === "error" ? (
        <p>Couldn’t create the code.</p>
      ) : url ? (
        <>
          <img src={url} alt="Scan to open menu" />
          <a className="pill" href={url} download="Creamy-Bites.png">
            Download QR code
          </a>
        </>
      ) : (
        <p>Preparing QR…</p>
      )}
      <a
        className="card-link"
        target="_blank"
        rel="noopener noreferrer"
        href="/marker/Creamy-Bites-Table-Card.pdf"
      >
        Print cupcake AR card (PDF)
      </a>
      {preview && (
        <p>
          Sample menu. Confirm the dishes and prices before printing table
          cards.
        </p>
      )}
    </div>
  );
}
export default function Menu() {
  const [catalog, showCatalog] = useState(() =>
    new URLSearchParams(location.search).has("dish"),
  );
  const [data, set] = useState(),
    [error, fail] = useState(false),
    [cat, choose] = useState(""),
    [q, query] = useState(""),
    [saved, filter] = useState(false),
    [popup, open] = useState(() =>
      new URLSearchParams(location.search).get("dish"),
    ),
    [favorites, save] = useState(() => {
      try {
        return JSON.parse(localStorage.cbFav) || [];
      } catch {
        return [];
      }
    });
  useEffect(() => {
    let current = true,
      busy = false;
    async function load() {
      if (busy || document.hidden) return;
      busy = true;
      try {
        const d = await menu();
        if (current) {
          set(d);
          fail(false);
          choose((c) => (d.categories.some((a) => a.id === c) ? c : ""));
        }
      } catch {
        if (current) fail(true);
      } finally {
        busy = false;
      }
    }
    load();
    const timer = setInterval(load, 60000);
    document.addEventListener("visibilitychange", load);
    return () => {
      current = false;
      clearInterval(timer);
      document.removeEventListener("visibilitychange", load);
    };
  }, []);
  function toggle(id) {
    const next = favorites.includes(id)
      ? favorites.filter((x) => x !== id)
      : [...favorites, id];
    save(next);
    try {
      localStorage.cbFav = JSON.stringify(next);
    } catch {}
  }
  const items = data?.items.filter(
    (i) =>
      (!cat || i.category_id === cat) &&
      (!saved || favorites.includes(i.id)) &&
      i.name.toLowerCase().includes(q.trim().toLowerCase()),
  );
  const item = data?.items.find((i) => i.id === popup);
  function closeDish() {
    open(null);
    const url = new URL(location.href);
    if (url.searchParams.has("dish")) {
      url.searchParams.delete("dish");
      history.replaceState(null, "", url);
    }
  }
  function reset() {
    choose("");
    filter(false);
    query("");
  }
  return (
    <>
      {!catalog && !data && (
        <div className="feature-start">
          <img src="/featured/wordmark.png" alt="Creamy Bites" />
          {error ? (
            <button onClick={() => location.reload()}>
              Couldn’t load the menu. Try again
            </button>
          ) : (
            <p role="status">Opening menu…</p>
          )}
        </div>
      )}
      {!catalog && data && (
        <Showcase
          paused={!!popup}
          items={data.items}
          openMenu={() => {
            reset();
            showCatalog(true);
            window.scrollTo(0, 0);
          }}
        />
      )}
      {catalog && (
        <>
          <header>
            <div className="wrap row">
              <button
                onClick={() => {
                  reset();
                  showCatalog(false);
                  window.scrollTo(0, 0);
                }}
                className="back-feature"
                aria-label="Back to featured dishes"
              >
                <img src="/featured/wordmark.png" alt="Creamy Bites" />
              </button>
              <div className="row actions">
                <label className="search">
                  <Search size={19} />
                  <input
                    type="search"
                    value={q}
                    onChange={(e) => query(e.target.value)}
                    aria-label="Search menu"
                    placeholder="Search menu…"
                  />
                </label>
                <button
                  title="Favourites"
                  aria-label="Favourites"
                  aria-pressed={saved}
                  className="round"
                  onClick={() => filter(!saved)}
                >
                  <Heart fill={saved ? "currentColor" : "none"} />
                </button>
                <button
                  className="round"
                  aria-label="Menu QR code"
                  onClick={() => open("qr")}
                >
                  <QrCode />
                </button>
              </div>
            </div>
          </header>
          <main className="wrap menu">
            <section className="hero">
              <div>
                <p>Welcome to Creamy Bites Café</p>
                <h1>
                  Explore our <em>menu</em>
                </h1>
                <span>
                  <Box size={20} /> Tap a 3D dish to see it on your table.
                </span>
              </div>
              <img alt="" src="/assets/sundae.svg" />
            </section>
            <div className="row heading">
              <h2>
                {saved
                  ? "Favourites"
                  : data?.categories.find((c) => c.id === cat)?.name ||
                    "All items"}{" "}
                {items && <small>{items.length}</small>}
              </h2>
              {cat || saved || q ? (
                <button onClick={reset} className="center">
                  <X size={16} />
                  Clear filters
                </button>
              ) : preview ? (
                <span>Sample menu</span>
              ) : null}
            </div>
            {error && (
              <p role="alert">
                {data
                  ? "Showing the last loaded menu."
                  : "Couldn’t load the menu."}{" "}
                <button onClick={() => location.reload()}>Try again</button>
              </p>
            )}
            {!data && !error && <p role="status">Loading menu…</p>}
            {items?.length === 0 && (
              <p>
                {saved
                  ? "Tap a heart to save a favourite."
                  : "No dishes found."}
              </p>
            )}
            <div className="cards">
              {items?.map((i) => {
                const fav = favorites.includes(i.id);
                return (
                  <article key={i.id}>
                    <button className="food" onClick={() => open(i.id)}>
                      <Photo item={i} />
                      <div className="info">
                        <h3>{i.name}</h3>
                        <div className="row">
                          {i.price == null ? (
                            <span className="sub">Ask for price</span>
                          ) : (
                            <strong>{price(i.price)}</strong>
                          )}
                          {hasGLB(i) ? (
                            <span className="pill">
                              <Box size={17} />
                              View in 3D
                            </span>
                          ) : (
                            <span className="sub">
                              <Picture size={16} />
                              3D not available
                            </span>
                          )}
                        </div>
                      </div>
                    </button>
                    <button
                      className="round like"
                      aria-label={"Save " + i.name}
                      aria-pressed={fav}
                      onClick={() => toggle(i.id)}
                    >
                      <Heart fill={fav ? "currentColor" : "none"} />
                    </button>
                  </article>
                );
              })}
            </div>
            <footer>
              <a href="/admin">Staff sign in</a>
            </footer>
          </main>
          <nav aria-label="Menu categories">
            <div>
              {[
                { name: "All", id: "", icon: "LayoutGrid" },
                ...(data?.categories || []),
              ].map((c) => {
                const Icon = icons[c.icon] || Utensils;
                return (
                  <button
                    key={c.id}
                    aria-pressed={cat === c.id}
                    onClick={(e) => {
                      choose(c.id);
                      e.currentTarget.scrollIntoView({
                        block: "nearest",
                        inline: "center",
                      });
                      window.scrollTo(0, 0);
                    }}
                  >
                    {c.image_url ? <img src={c.image_url} alt="" /> : <Icon />}
                    {c.name}
                  </button>
                );
              })}
            </div>
          </nav>
        </>
      )}
      {popup === "qr" && (
        <Modal title="Menu QR" close={() => open(null)}>
          <QR />
        </Modal>
      )}
      {item && (
        <Modal title={item.name} close={closeDish}>
          {hasGLB(item) ? (
            <ViewerBoundary>
              <Suspense fallback={<p className="p-10">Opening viewer…</p>}>
                <Viewer
                  key={item.model_glb_url + item.model_usdz_url}
                  item={item}
                />
              </Suspense>
            </ViewerBoundary>
          ) : (
            <>
              <Photo item={item} />
              <div className="p-6">
                <h2>{item.name}</h2>
                <strong>
                  {item.price == null ? "Ask for price" : price(item.price)}
                </strong>
                <p className="mt-3">3D not available</p>
              </div>
            </>
          )}
        </Modal>
      )}
    </>
  );
}
