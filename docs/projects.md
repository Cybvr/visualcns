# Projects

Each project holds one goal and its own Marketing run, started from a website or a description. Gaia suggests one step at a time, and the person accepts or skips it.

Projects are on for every company, and Gaia works in projects in every company chat.

- Project details live in `marketingProjects`. Each one points at its run in `marketingFlows` through `flowId`.
- The first project uses the company's existing run (`marketingFlows/{companyId}`). Nothing is moved, so the older Marketing pages keep working.
- Runs in any project count towards the company's monthly runs, kept on `marketingFlows/{companyId}`.
- Business, Research and Campaigns are not in the menu. Their pages still open from old links.
