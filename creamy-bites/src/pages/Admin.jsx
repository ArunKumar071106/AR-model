import { useState, useEffect } from "react";
import { db, readMenu, result, remove, write } from "../services/supabase";
import { price } from "../services/menu";
import Editor from "../components/Editor";
import { Trash2, Plus } from "lucide-react";
function Login({ message }) {
  const [error, set] = useState(""),
    [busy, wait] = useState(false);
  async function login(e) {
    e.preventDefault();
    wait(true);
    set("");
    const f = new FormData(e.target);
    try {
      await result(
        db.auth.signInWithPassword({
          email: f.get("email").trim(),
          password: f.get("password"),
        }),
      );
    } catch {
      set("Sign-in failed. Check your details and connection.");
    } finally {
      wait(false);
    }
  }
  return (
    <form className="panel" onSubmit={login}>
      <h2>Staff sign in</h2>
      <label>
        Email
        <input required name="email" type="email" autoComplete="username" />
      </label>
      <label>
        Password
        <input
          required
          name="password"
          type="password"
          autoComplete="current-password"
        />
      </label>
      <button className="pill" disabled={busy}>
        Sign in
      </button>
      {(message || error) && <p role="alert">{error || message}</p>}
    </form>
  );
}
function Dashboard() {
  const [data, set] = useState(),
    [error, fail] = useState(""),
    [food, tab] = useState(true),
    [edit, open] = useState(null),
    [busy, wait] = useState(false);
  async function refresh() {
    wait(true);
    fail("");
    try {
      set(await readMenu());
    } catch (err) {
      fail(err.message);
    } finally {
      wait(false);
    }
  }
  useEffect(() => {
    refresh();
  }, []);
  const items = data?.items || [],
    categories = data?.categories || [],
    available = items.filter((i) => i.is_available).length;
  async function act(r, del) {
    const table = food ? "food_items" : "categories",
      flag = food ? "is_available" : "is_active";
    if (del && !food && items.some((i) => i.category_id === r.id))
      return fail("Move or delete the dishes in this category first.");
    if (del && !confirm("Delete “" + r.name + "”? This cannot be undone."))
      return;
    wait(true);
    try {
      if (del) await remove(table, r.id);
      else await write(table, r.id, { [flag]: !r[flag] });
      await refresh();
    } catch (e) {
      fail(e.message);
      wait(false);
    }
  }
  if (edit)
    return (
      <Editor
        food={food}
        categories={categories}
        record={edit}
        cancel={() => open(null)}
        done={() => {
          open(null);
          refresh();
        }}
      />
    );
  return (
    <>
      <div className="row">
        <h2>Menu dashboard</h2>
        <button disabled={busy} onClick={refresh}>
          Refresh
        </button>
      </div>
      {error && <p role="alert">{error}</p>}
      {busy && <p role="status">Updating menu…</p>}
      {data && (
        <>
          <section className="stats">
            {Object.entries({
              Categories: categories.length,
              Dishes: items.length,
              Available: available,
              Unavailable: items.length - available,
            }).map(([key, n]) => (
              <div key={key}>
                {key}
                <h2>{n}</h2>
              </div>
            ))}
          </section>
          <div className="row flex-wrap">
            <div className="flex gap-3">
              {["Dishes", "Categories"].map((s, i) => (
                <button
                  key={s}
                  className="outlineBtn"
                  aria-pressed={food === !i}
                  onClick={() => {
                    tab(!i);
                    fail("");
                  }}
                >
                  {s}
                </button>
              ))}
            </div>
            <button
              className="pill"
              disabled={busy}
              onClick={() => {
                if (food && !categories.length) tab(false);
                open({});
              }}
            >
              <Plus size={17} />
              {food && categories.length ? "Add dish" : "Add category"}
            </button>
          </div>
          {!(food ? items : categories).length && (
            <p className="py-8">
              {categories.length
                ? "Add your first dish."
                : "Create a category to get started."}
            </p>
          )}
          {(food ? items : categories).map((r) => (
            <div className="entry row" key={r.id}>
              {r.image_url && <img src={r.image_url} alt="" />}
              <div className="flex-1">
                <b>{r.name}</b>
                <p>
                  {food
                    ? price(r.price) +
                      " · " +
                      categories.find((c) => c.id === r.category_id)?.name
                    : "Order " + r.display_order}
                </p>
              </div>
              <button
                disabled={busy}
                className="outlineBtn"
                onClick={() => act(r, false)}
              >
                {food
                  ? r.is_available
                    ? "Available"
                    : "Unavailable"
                  : r.is_active
                    ? "Active"
                    : "Inactive"}
              </button>
              <button disabled={busy} onClick={() => open(r)}>
                Edit
              </button>
              <button
                className="round"
                disabled={busy}
                aria-label={"Delete " + r.name}
                onClick={() => act(r, true)}
              >
                <Trash2 />
              </button>
            </div>
          ))}
        </>
      )}
    </>
  );
}
export default function Admin() {
  const [state, set] = useState(db ? "checking" : "setup"),
    [message, note] = useState("");
  useEffect(() => {
    if (!db) return;
    let revision = 0;
    const {
      data: { subscription },
    } = db.auth.onAuthStateChange((event, session) => {
      const id = ++revision;
      if (!session) {
        set("login");
        return;
      }
      if (event === "SIGNED_IN" || event === "INITIAL_SESSION") set("checking");
      setTimeout(async () => {
        try {
          const ok = await result(db.rpc("is_menu_admin"));
          if (id === revision) set(ok ? "staff" : "denied");
        } catch {
          if (id === revision) set("denied");
        }
      }, 0);
    });
    return () => {
      revision++;
      subscription.unsubscribe();
    };
  }, []);
  async function logout() {
    try {
      await result(db.auth.signOut({ scope: "local" }));
      note("");
    } catch {
      note("Sign out failed. Please retry.");
    }
  }
  return (
    <main className="wrap staff">
      <div className="row py-6">
        <a className="brand" href="/">
          Creamy Bites
        </a>
        {["staff", "denied"].includes(state) && (
          <button onClick={logout}>Sign out</button>
        )}
      </div>
      {state === "setup" ? (
        <section className="panel">
          <h2>Staff setup</h2>
          <p>
            This preview uses sample data. Staff sign-in and editing will be
            available after the café connects Supabase.
          </p>
          <a href="/">Back to menu</a>
        </section>
      ) : state === "checking" ? (
        <p>Checking staff access…</p>
      ) : state === "denied" ? (
        <p role="alert">
          Couldn’t verify staff access. Check your administrator assignment and
          database setup.
        </p>
      ) : state === "login" ? (
        <Login message={message} />
      ) : (
        <Dashboard />
      )}
      {message && state !== "login" && <p role="alert">{message}</p>}
    </main>
  );
}
