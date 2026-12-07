import { db } from "./supabase";
const bucket = "menu-assets";
export async function upload(checked, folder, progress) {
  const {
    data: { session },
  } = await db.auth.getSession();
  if (!session) throw Error("Please sign in again.");
  const path = folder + "/" + crypto.randomUUID() + "." + checked.ext;
  const base = import.meta.env.VITE_SUPABASE_URL.replace(/\/$/, "");
  await new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open("POST", base + "/storage/v1/object/" + bucket + "/" + path);
    xhr.setRequestHeader("Authorization", "Bearer " + session.access_token);
    xhr.setRequestHeader(
      "apikey",
      import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY,
    );
    xhr.setRequestHeader("Content-Type", checked.mime);
    xhr.setRequestHeader("Cache-Control", "max-age=31536000");
    xhr.upload.onprogress = (e) => {
      if (e.lengthComputable) progress(Math.round((100 * e.loaded) / e.total));
    };
    xhr.timeout = 180000;
    xhr.onerror = xhr.ontimeout = () =>
      reject(Error("Upload interrupted. Check your connection and retry."));
    xhr.onload = () =>
      xhr.status >= 200 && xhr.status < 300
        ? resolve()
        : reject(
            Error(
              "Upload failed (" +
                xhr.status +
                "). Check file limits and storage permissions.",
            ),
          );
    xhr.send(checked.file);
  });
  return {
    path,
    url: db.storage.from(bucket).getPublicUrl(path).data.publicUrl,
  };
}
export async function discard(paths) {
  if (paths.length) await db.storage.from(bucket).remove(paths);
}
