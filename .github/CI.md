# Pull request checks

The `CI` workflow runs on pull requests, pushes, manual dispatches, and merge queue
requests. It uses Node.js 24 and lockfile-based installs with `npm ci`.

- **Backend tests** runs the image storage and authenticated API regression
  tests. Files use isolated temporary directories that are removed by test teardown;
  MongoDB operations use in-memory test records. No database credentials, seeded
  data, production database, or migration are used. A final check fails if tests
  leave any files in the real upload folder.
- **Frontend checks** runs ESLint and the production build.

To enforce these checks before merging, enable **Require status checks to pass
before merging** on the target branch's protection rule/ruleset, and select
**Backend tests** and **Frontend checks**. Workflow triggers run the checks;
repository branch protection makes successful results mandatory. Once this
workflow has run, its check names are available in the settings selector.
