# Next: Requests cycle (spec: memory hr-request-cycle-office-submits-manager-decides)
- Office submits a request (form/paper) -> status "submitted" -> manager approves / rejects / returns for edit. Office can also approve on the manager's behalf (mandatory reason, confirmation, audit shows who).
- Returned: "Edit request" reopens same form prefilled, same ref number, old version kept in history, resubmit.
- Office can cancel its own request while the manager has not approved.
- Every office-filed request goes to the manager automatically (no checkbox). Per-request history (submitted/reviewed/decided).
- Manager panel: simple approvals box; needs-action screen (pending/returned).
- Open design point: issuing stays as is for letters; only Requests (forms, daily entry, COVID, employment certificates) get the cycle? Ask the user.
- Then: leave, EOS (his Excel only), papers of the day PDF, reports.

## DECIDED (user via parent, 13:33): all Requests types use the cycle; letters stay direct; the office may give FINAL approval itself, skipping the manager: simple confirm, no friction, audit entry kept.
## Design (not built yet)
- letters.approval VARCHAR(12) NULL: NULL | submitted | returned | rejected | cancelled. Status stays 'draft' until issued (no change to existing status checks).
- Table request_events(id, letter_id, action[submit|resubmit|approve|office_final|reject|return|cancel], user_id, reason, at). Created in schema.sql + migrate.mjs + test.sh drop list.
- Endpoints: POST letters/[id]/submit (office, requests types, draft, approval NULL/returned); POST letters/[id]/review {action approve|reject|return, reason} (manager: approve issues, reject/return need a reason); office final approve = existing issue endpoint with a simple confirm + event office_final; POST letters/[id]/cancel (office, only while not issued).
- Move issue logic to server/utils/issue.ts (issueLetter(conn,u,id)) used by issue.post and review.
- Editing locked (PUT) when approval = submitted/rejected/cancelled; allowed for NULL/returned.
- UI: requests list shows approval tag + filter; manager sees an "Awaiting approval" box on dashboard and requests; letter page: Send to manager, Approve (manager), Reject/Return with reason, history list. Manager must be able to GET letter + PDF preview (check role checks).
- Ref number: assigned at approval (issue), not at submit. Say so in the report (differs from V211 note "same ref on resubmit").
- Tests: submit, lock, return -> edit -> resubmit, manager approve issues with IN ref, reject, cancel, office final, history, audit.
