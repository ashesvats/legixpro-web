## Notes For Agents

- Add new tasks under the closest domain heading.
- If no heading fits, create a new domain section with a short name.
- Remove or move completed tasks during later cleanup passes.
- Keep this file small and operational; it is a queue, not a long-form design doc.

# TODO

## LOGIN
- [x] Implement login page and flow using NextAuth.js with credentials provider. This includes creating the login form, handling authentication, and setting up session management. The login page should be accessible at `/login` and should redirect to the home page on successful login.

## WORKFLOWS
- [x] Implement the server-side workflow runner so `statement.run_template` creates real statement artifacts and `communication.dry_record` writes analytics rows.
- [x] Add dry-run execution controls in the workflow editor and surface persisted `WorkflowRun` / `WorkflowRunStep` history.
- [ ] Extend the workflow module from dry communication records to live provider delivery without changing the shared run-history schema.
