import { createClient } from "@supabase/supabase-js";

const config = {
  url: import.meta.env.VITE_SUPABASE_URL || "",
  anonKey: import.meta.env.VITE_SUPABASE_ANON_KEY || ""
};

export const configured = /^https:\/\//.test(config.url) &&
  typeof config.anonKey === "string" &&
  config.anonKey.length > 20 &&
  !/YOUR[-_]/i.test(config.url + config.anonKey);

export const client = configured
  ? createClient(config.url, config.anonKey, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true
      }
    })
  : null;
