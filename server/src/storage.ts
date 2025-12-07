import { createClient } from "@supabase/supabase-js";
import { env } from "./env";

const supabase =
  env.SUPABASE_URL && env.SUPABASE_KEY ? createClient(env.SUPABASE_URL, env.SUPABASE_KEY) : null;

function ensureSupabase() {
  if (!supabase || !env.SUPABASE_BUCKET) {
    throw new Error("Supabase storage is not configured");
  }
  return supabase;
}

function sanitizeFilename(name: string) {
  return name.replace(/[^a-zA-Z0-9.\-_]/g, "_");
}

export async function uploadImageToSupabase(file: Buffer, filename: string, mimetype: string) {
  const client = ensureSupabase();
  const safeName = sanitizeFilename(filename);
  const path = `uploads/${Date.now()}-${safeName}`;

  const { error } = await client.storage.from(env.SUPABASE_BUCKET!).upload(path, file, {
    contentType: mimetype,
    upsert: false,
  });

  if (error) {
    throw new Error(`Upload failed: ${error.message}`);
  }

  const { data } = client.storage.from(env.SUPABASE_BUCKET!).getPublicUrl(path);

  return {
    url: data.publicUrl,
    path,
  };
}

export async function deleteFromSupabase(path?: string | null) {
  if (!path) return;
  if (!supabase || !env.SUPABASE_BUCKET) return;
  await supabase.storage.from(env.SUPABASE_BUCKET).remove([path]);
}
