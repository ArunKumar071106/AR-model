export const preview =
  !import.meta.env.VITE_SUPABASE_URL &&
  !import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY;
export async function menu() {
  if (preview) {
    const res = await fetch("/sample.json");
    if (!res.ok) throw Error("Sample unavailable");
    return res.json();
  }
  return (await import("./supabase")).readMenu();
}
export const price = (n) =>
  new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    minimumFractionDigits: 0,
  }).format(n);
