import { getPlatformSecret } from "@/lib/server/platform-secrets"

export async function platformAiKeys() {
  const [openai, firecrawl] = await Promise.all([
    getPlatformSecret("OPENAI_API_KEY", process.env.OPENAI_API_KEY || ""),
    getPlatformSecret("FIRECRAWL_API_KEY", process.env.FIRECRAWL_API_KEY || ""),
  ])
  return { openai, firecrawl }
}
