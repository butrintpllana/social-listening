// Loads .env when running Prisma commands locally. On Vercel there is no .env file,
// so this does nothing and the environment variables come from the Vercel project settings.
import "dotenv/config";
import { defineConfig } from "prisma/config";

// The database URLs are NOT set here: Prisma reads url and directUrl from schema.prisma,
// and uses directUrl (the non-pooled connection) for migrations.
export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: {
    path: "prisma/migrations",
  },
});
