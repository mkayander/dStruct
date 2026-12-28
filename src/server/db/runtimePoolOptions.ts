type PoolSettings = {
  database: string;
  preview: boolean;
  previewDatabase?: string;
  certificate?: string;
};

/** A preview without its own DB exercises the same public fallback as an outage. */
export function runtimePoolOptions(settings: PoolSettings) {
  const connectionString = settings.preview
    ? (settings.previewDatabase ??
      "postgresql://preview@127.0.0.1:1/unavailable")
    : settings.database;
  const url = new URL(connectionString);
  if (!url.hostname.endsWith(".pooler.supabase.com")) {
    return { connectionString };
  }
  if (url.port !== "6543" || !url.username.startsWith("dstruct_app.")) {
    throw new Error("Expected restricted Supabase transaction pooler");
  }
  // node-postgres replaces explicit TLS options if SSL parameters are in the URL.
  if (url.search || !settings.certificate) {
    throw new Error("Supply a plain pooler URL and SUPABASE_DB_CA separately");
  }
  return {
    connectionString,
    ssl: {
      ca: settings.certificate.replaceAll("\\n", "\n"),
      rejectUnauthorized: true,
    },
    max: 3,
    connectionTimeoutMillis: 5000,
    idleTimeoutMillis: 10000,
  };
}
