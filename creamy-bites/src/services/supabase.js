import { createClient } from "@supabase/supabase-js";
const url = import.meta.env.VITE_SUPABASE_URL,
  key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY;
const staff = location.pathname.replace(/\/$/, "") === "/admin";
export const db =
  url && key
    ? createClient(url, key, {
        auth: {
          persistSession: staff,
          autoRefreshToken: staff,
          detectSessionInUrl: false,
          storageKey: staff ? "cb-staff" : "cb-public",
        },
      })
    : null;
export async function result(request) {
  const { data, error } = await request;
  if (error) throw error;
  return data;
}
export async function readMenu() {
  const [categories, items] = await Promise.all([
    result(
      db.from("categories").select("*").order("display_order").order("name"),
    ),
    result(db.from("food_items").select("*").order("name")),
  ]);
  return { categories, items };
}
export async function write(table, id, values) {
  const query = db.from(table);
  return result(
    (id ? query.update(values).eq("id", id) : query.insert(values))
      .select()
      .single(),
  );
}
export async function remove(table, id) {
  return result(db.from(table).delete().eq("id", id).select().single());
}
