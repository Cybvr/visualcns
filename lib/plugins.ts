import { SiGmail, SiGoogleanalytics } from "react-icons/si"

export const PLUGINS = {
  gmail: {
    name: "Gmail",
    description: "Read and reply to email",
    Icon: SiGmail,
    iconClassName: "size-5 text-[#EA4335]",
  },
  ga4: {
    name: "Google Analytics",
    description: "See who visits your website",
    Icon: SiGoogleanalytics,
    iconClassName: "size-5 text-[#E37400]",
  },
} as const

export type PluginKey = keyof typeof PLUGINS
