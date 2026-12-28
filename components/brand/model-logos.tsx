import { SiMinimax, SiMoonshotai, SiQwen } from "react-icons/si"

import { GaiaMark } from "@/components/agent/ngai-mark"
import { ClaudeLogo, DeepSeekLogo, GeminiLogo, MuseLogo } from "@/components/brand/integration-logos"

/** The mark for each model the chat can use, in the order the chat lists them. */
export const modelLogos = {
  gaia: GaiaMark,
  claude: ClaudeLogo,
  gemini: GeminiLogo,
  deepseek: DeepSeekLogo,
  muse: MuseLogo,
  kimi: SiMoonshotai,
  minimax: SiMinimax,
  qwen: SiQwen,
}
