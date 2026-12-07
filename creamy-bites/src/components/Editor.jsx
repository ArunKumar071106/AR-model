import { useRef, useState } from "react";
import { write } from "../services/supabase";
import { upload, discard } from "../services/upload";
import { axes, format, matches } from "../services/scale";
const fields = {
  image_url: ["image", "Food image", "food-images"],
  model_glb_url: ["glb", "GLB model", "food-models/glb"],
  model_usdz_url: ["usdz", "USDZ for iPhone (optional)", "food-models/usdz"],
};
const image = "image/png,image/jpeg,image/webp";
export default function Editor({ record: r, food, categories, done, cancel }) {
  const form = useRef(),
    [checked, change] = useState({}),
    [busy, wait] = useState(""),
    [error, fail] = useState(""),
    [drop, clear] = useState(false);
  const files = food
    ? fields
    : { image_url: ["image", "Category image (optional)", "categories"] };
  async function select(e, key, kind) {
    const file = e.target.files[0];
    const next = { ...checked };
    delete next[key];
    change(next);
    fail("");
    if (!file) return;
    wait("Checking " + file.name);
    try {
      const { inspect } = await import("../services/inspect");
      const info = await inspect(file, kind);
      change({ ...next, [key]: info });
      if (kind === "usdz") clear(false);
    } catch (err) {
      e.target.value = "";
      fail("Cannot use this file. " + err.message);
    } finally {
      wait("");
    }
  }
  function useSize() {
    axes.forEach((key, i) => {
      form.current.elements[key].value =
        checked.model_glb_url.size[i].toFixed(2);
    });
  }
  async function save(e) {
    e.preventDefault();
    fail("");
    const fd = new FormData(form.current),
      name = fd.get("name").trim();
    if (!name) return fail("Enter a name.");
    const values = food
      ? {
          name,
          category_id: fd.get("category_id"),
          price: Number(fd.get("price")),
          is_available: fd.has("enabled"),
          ...Object.fromEntries(axes.map((k) => [k, Number(fd.get(k))])),
        }
      : {
          name,
          display_order: Number(fd.get("display_order")),
          is_active: fd.has("enabled"),
        };
    const paths = [];
    let writing = false;
    wait("Checking measurements…");
    try {
      if (food) {
        if (
          !checked.model_glb_url &&
          r.id &&
          axes.some((k) => values[k] !== Number(r[k]))
        )
          throw Error("Select the GLB again to verify changed measurements.");
        for (const info of Object.values(checked))
          if (info.size && !matches(info.size, values))
            throw Error(
              info.ext.toUpperCase() +
                " measures " +
                format(info.size) +
                ". Verify the plated serving and re-export at the correct scale, or correct the entered measurements.",
            );
        if (drop || checked.model_glb_url) values.model_usdz_url = null;
      }
      for (const [key, info] of Object.entries(checked)) {
        const label = "Uploading " + info.file.name + " ";
        wait(label + "0%");
        const { path, url } = await upload(info, files[key][2], (n) =>
          wait(label + n + "%"),
        );
        paths.push(path);
        values[key] = url;
      }
      wait("Saving…");
      writing = true;
      await write(food ? "food_items" : "categories", r.id, values);
      done();
    } catch (err) {
      if (!writing) await discard(paths).catch(() => {});
      fail(err.message || "Could not save.");
    } finally {
      wait("");
    }
  }
  return (
    <form className="panel" ref={form} onSubmit={save}>
      <h2>
        {r.id ? "Edit" : "New"} {food ? "dish" : "category"}
      </h2>
      <fieldset disabled={!!busy} className="grid gap-4">
        <label>
          Name
          <input
            name="name"
            required
            maxLength={food ? 100 : 60}
            defaultValue={r.name}
          />
        </label>
        {food ? (
          <div className="pair">
            <label>
              Category
              <select
                name="category_id"
                required
                defaultValue={r.category_id || ""}
              >
                <option value="" disabled>
                  Choose category
                </option>
                {categories.map((c) => (
                  <option value={c.id} key={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Price (₹)
              <input
                name="price"
                type="number"
                min=".01"
                step=".01"
                max="99999999.99"
                required
                defaultValue={r.price}
              />
            </label>
          </div>
        ) : (
          <label>
            Display order
            <input
              name="display_order"
              type="number"
              required
              min="0"
              defaultValue={r.display_order ?? 0}
            />
          </label>
        )}
        {Object.entries(files).map(([key, [kind, label]]) => (
          <label key={key}>
            {label}
            {r[key] && (
              <a href={r[key]} target="_blank" rel="noreferrer">
                {" "}
                · Current file
              </a>
            )}
            <input
              type="file"
              accept={kind === "image" ? image : "." + kind}
              required={food && !r[key] && kind !== "usdz"}
              onChange={(e) => select(e, key, kind)}
            />
            {checked[key]?.size && (
              <span>Measured {format(checked[key].size)}</span>
            )}
          </label>
        ))}
        {food && (
          <>
            {r.model_usdz_url &&
              !checked.model_usdz_url &&
              (checked.model_glb_url ? (
                <p className="notice">
                  Replacing the GLB clears the previous USDZ. Select a matching
                  USDZ to retain Quick Look.
                </p>
              ) : (
                <label>
                  <input
                    type="checkbox"
                    checked={drop}
                    onChange={(e) => clear(e.target.checked)}
                  />{" "}
                  Remove USDZ
                </label>
              ))}
            <h3>Plated size in cm</h3>
            <div className="dims">
              {axes.map((k, i) => (
                <label key={k}>
                  {["Width X", "Height Y", "Depth Z"][i]}
                  <input
                    required
                    name={k}
                    type="number"
                    min=".01"
                    max="99999.99"
                    step=".01"
                    defaultValue={r[k]}
                  />
                </label>
              ))}
            </div>
            {checked.model_glb_url && (
              <button className="outlineBtn" type="button" onClick={useSize}>
                Use measured GLB dimensions
              </button>
            )}
            <p>
              Confirm against the real serving, including the plate. A mismatch
              over 1% or 0.5 mm, whichever is larger, blocks saving.
            </p>
          </>
        )}
        <label>
          <input
            name="enabled"
            type="checkbox"
            defaultChecked={
              food ? (r.is_available ?? false) : (r.is_active ?? true)
            }
          />{" "}
          {food ? "Available" : "Active"}
        </label>
        <div className="row">
          <button type="button" onClick={cancel}>
            Cancel
          </button>
          <button className="pill">Save {food ? "dish" : "category"}</button>
        </div>
      </fieldset>
      {busy && <p role="status">{busy}</p>}
      {error && <p role="alert">{error}</p>}
    </form>
  );
}
