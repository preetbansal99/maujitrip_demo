declare namespace Cloudflare {
  interface Env {
    DB: D1Database;
    "groq-apikey"?: string;
    "openrouter-api-key"?: string;
    OPENROUTER_API_KEY?: string;
  }
}
