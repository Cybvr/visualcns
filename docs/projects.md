# Projects

Each project holds one goal and its own Marketing run, started from a website or a description. Gaia suggests one step at a time, and the person accepts or skips it.

Projects are off by default. To turn them on for a company, set `projectsEnabled: true` on its `organizations/{companyId}` document. Superadmins see the Projects page on every company, and Gaia switches to project mode in chats started from a project.

- Project details live in `marketingProjects`. Each one points at its run in `marketingFlows` through `flowId`.
- The first project uses the company's existing run (`marketingFlows/{companyId}`). Nothing is moved, so the older Marketing pages keep working.
- Runs in any project count towards the company's monthly runs, kept on `marketingFlows/{companyId}`.
- With Projects on, Business, Research and Campaigns leave the menu. Their pages still open from old links.
