try {
  process.loadEnvFile?.(".env");
} catch {
  // Ignore if .env does not exist (e.g. env vars injected by host)
}

import { runSeed } from "@/services/seedService";

runSeed()
  .then(() => process.exit(0))
  .catch((err) => {
    console.error("Seed failed:", err instanceof Error ? err.message : err);
    process.exit(1);
  });
