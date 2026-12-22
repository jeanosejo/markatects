// Runs once when the server boots. In production, refuse to start with missing or
// weak secrets instead of failing later in the middle of a request.
export async function register() {
  if (process.env.NEXT_RUNTIME !== "nodejs" || process.env.NODE_ENV !== "production") return;

  const problems: string[] = [];
  for (const key of ["DATABASE_URL", "AUTH_SECRET", "SETUP_COOKIE_SECRET", "APP_URL"]) {
    if (!process.env[key]) problems.push(`${key} is not set`);
  }
  for (const key of ["AUTH_SECRET", "SETUP_COOKIE_SECRET"]) {
    const v = process.env[key];
    if (v && v.length < 32) problems.push(`${key} must be at least 32 characters`);
  }
  if (process.env.APP_URL && !process.env.APP_URL.startsWith("https://") && !process.env.APP_URL.startsWith("http://localhost")) {
    problems.push("APP_URL must be an https:// URL");
  }
  if (problems.length) {
    throw new Error(`Invalid production configuration:\n - ${problems.join("\n - ")}`);
  }
}
