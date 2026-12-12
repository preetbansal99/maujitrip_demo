declare namespace Cloudflare {
  interface Env {
    DB: D1Database;
    apinex?: string;
    "openrouter-api-key"?: string;
    OPENROUTER_API_KEY?: string;
  }
}
