# Mailbox rollout

Coordinate the Firestore rules release with the application release. The previous rules block browser access to the new paths and may still allow access to misassigned legacy mail. A Git push alone does not publish Firebase rules.

1. In the authenticated production Firebase project, verify the project ID and review any live rules changes. Publish the checked-in rules with `firebase deploy --only firestore:rules --project <project-id>`. Keep the old collections closed even during rollback.
2. Verify platform and company views with separate test accounts. The platform uses `platformMail/shared`. Each company uses `companyMail/{organizationId}`. Test a missing Gmail connection and verify company sends stop. Check that the company and platform sent folders stay separate even for the same administrator.
3. After old writers have stopped, use the app's Firebase Admin environment on a trusted machine. Run `node scripts/migrate-mail.mjs > /secure/mail-review.json` in a private directory. The inventory includes addresses and identifiers. Keep it outside source control.
4. Set each reviewed row's owner to `@platform` or the originating organization ID only when independent evidence confirms ownership. Use provider records, sender account history and automation provenance. Leave uncertain rows null. The previous company field and recipient are insufficient. Check welcome templates before relying on automatic delivery.
5. Run `node scripts/migrate-mail.mjs --apply /secure/mail-review.json`. The migration copies reviewed rows, records assignments transactionally and preserves originals. It rejects changed sources and destination collisions. Recheck counts and sample each mailbox. Review any past access separately using available logs.

Run the rules suites only on a local Firestore emulator on port 8088 with `FIRESTORE_EMULATOR_HOST=127.0.0.1:8088 node --test scripts/portal-rules.test.mjs scripts/company-membership.test.mjs`. Set PORTAL_TEST_TOOLS to the directory containing Firebase and @firebase/rules-unit-testing if installed separately.
