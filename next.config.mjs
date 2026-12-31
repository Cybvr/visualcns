/** A separate output directory lets demo-emulator verification run beside dev. */
const nextConfig = {
  devIndicators: false,
  // The picker needs only a deployment flag. The key stays on the server.
  env: { GAIA_ROUTER_ENABLED: process.env.OPENROUTER_API_KEY?.trim() ? "true" : "false" },
  // The report PDF reads its fonts from disk on the server.
  outputFileTracingIncludes: { "/api/google/website-analytics/reports/pdf": ["./lib/server/report-fonts/**"] },
  distDir: process.env.NEXT_PUBLIC_FIREBASE_EMULATORS === "true" ? ".next-portal-test" : ".next",
  async redirects() {
    return [
      { source: "/admin/users", has: [{ type: "query", key: "contact", value: "(?<uid>[^/]+)" }], destination: "/admin/users/:uid", permanent: true },
      { source: "/admin/account/knowledge", destination: "/admin/gaia#knowledge", permanent: true },
      { source: "/admin/account/agent-operations", destination: "/admin/gaia#operations", permanent: true },
      { source: "/admin/account/integrations", destination: "/admin/integrations", permanent: true },
      { source: "/admin/account/notifications", destination: "/admin/notifications", permanent: true },
      { source: "/admin/clients", destination: "/admin/companies", permanent: true },
      { source: "/admin/clients/:path*", destination: "/admin/companies/:path*", permanent: true },
      { source: "/dashboard/:clientSlug/autopilot", destination: "/dashboard/:clientSlug/tasks", permanent: true },
      { source: "/dashboard/:clientSlug/schedules", destination: "/dashboard/:clientSlug/tasks", permanent: true },
      { source: "/dashboard/:clientSlug/marketing", destination: "/dashboard/:clientSlug", permanent: true },
      { source: "/share/autopilot/:id", destination: "/share/schedules/:id", permanent: true },
      { source: "/blog/stop-switching-apps-ask-ngai", destination: "/blog/stop-switching-apps-ask-gaia", permanent: true },
      // Services became Pricing; old links still land in the right place.
      { source: "/services", destination: "/pricing", permanent: true },
      { source: "/marketing", destination: "/products/marketing", permanent: true },
      { source: "/sites", destination: "/products/sites", permanent: true },
      { source: "/:clientSlug/services", destination: "/dashboard/:clientSlug/pricing", permanent: true },
      // The rate card page was removed; Pricing has the same services.
      { source: "/ratecard", destination: "/pricing", permanent: true },
      // Cart and checkout were removed: Buy buttons open the payment page.
      { source: "/cart", destination: "/pricing", permanent: false },
      { source: "/checkout", destination: "/pricing", permanent: false },
      { source: "/dashboard/:clientSlug/cart", destination: "/dashboard/:clientSlug/pricing", permanent: false },
      { source: "/dashboard/:clientSlug/checkout", destination: "/dashboard/:clientSlug/pricing", permanent: false },
    ]
  },
}
export default nextConfig
