# JAP vs the 30-item test report of V211 (7 Dec 2026). V211 stays frozen.
Status: DONE (proof) / DESIGN (built into the section when ported, then tested) / DECISION (needs the user).
1 EOS basic salary wrong: DESIGN (basic from his Excel only; needs the Excel) + DECISION a
2 Dashboard print hangs: DESIGN (print uses a dedicated print route, no window.print on live page; test with timeout)
3 Status chip vs nearest expiry: DONE on employees list (tag colour computed from the same nearest date shown; Playwright list test). Status text rule: DESIGN
4 KPI 30/90 cards open filtered lists, counts match: DESIGN (API counts for 30/60/90 exist, DONE; clickable filtered lists not yet)
5 Dead-end "not found": DESIGN (404 page has back link)
6 Employee search in office requests: DESIGN (shared employee picker, tested with 40665)
7 Data cleanup accept-all: DECISION c
8 Entity list: DESIGN (normal dropdown, searchable, closes on Esc/outside click, no test/VOIDED entries, deduped)
9 Test/VOIDED leaking: DESIGN (is_test/void flag, hidden from lists; real import skips them) + DECISION d
10 Ref gaps: DESIGN (unique counter in one transaction; void refs are listed as "cancelled" with reason) + DECISION e
11 Duplicate search boxes: DESIGN (one box per list)
12 Duplicate calendar buttons: DESIGN (one date picker per field)
13 Duplicate email/WhatsApp buttons: DESIGN (one each)
14 Forms open pre-selected: DESIGN (forms open empty) + DECISION f
15 Missing spaces in joined text: DESIGN (translation strings with placeholders, no string gluing)
16 Empty work-place column: DECISION g
17 Insurance empty columns/no paging/delete without confirm: DESIGN
18 Archive 1,781 files in one page: DESIGN (paging + search + open/download per file)
19 Payroll/budget: DESIGN (paging/search, no cut text)
20 EOS calculator: DESIGN (auto-fills salary, sorted employees, 0 shown, one date format)
21 Leave search; duplicate-issue guard: DESIGN + DECISION h
22 Expired treated as missing: DESIGN (separate "missing" vs "expired")
23 Dashboard scope labels and ordering: DESIGN (each card names the document types counted)
24 Name truncation: DESIGN (wrap, no cut)
25 Audit duplicates: DESIGN (one row per action)
26 Language switch incompleteness: DESIGN (all UI strings in ar/en files; enum codes mapped to Arabic names). Login, dashboard, employees DONE in both languages
27 Source data quality: DECISION i (JAP will not auto-edit names)
28 Date input: DESIGN (one format, validated, ISO rejected with a message)
29 Minor UI: DESIGN
30 Destructive actions need a confirm step: DESIGN
## Update 6:28 PM
1 EOS: DONE in shared/eos.ts (exact Excel formulas) + tests/eos.spec.ts: Excel example 5,197.76 reproduced; 40665 on basic 2400 at 07/12/2026 = 19,588.93 (matches the report's own recomputation); gross 4800 would double it. UI to come with the EOS section.
7 Data cleanup: REMOVED from JAP by decision (user 6:28 PM). Not built.
Dates: English digits, DD/MM/YYYY, calendar picker, per-field rules (decision 6:27 PM): DESIGN, one shared DatePicker component.
## Update 6:29 PM
4/9/10 (letters history): user decision, V211 letters and requests are NOT imported (real, test or VOIDED). JAP starts with zero letters and requests. Importer (scripts/seed.mjs --real) reads Employees.csv only. Numbering start of new refs: waiting for his answer (not decided).
Ref numbering (user 6:30 PM): new letter refs start from 0001 (letter_counters starts empty, first issue = 0001, format as V211 JAP/OUT/YYYY/MMDD/NNNN).
Item 14/6 (user 6:31 PM approved): all forms open empty, nothing preselected (employee, gender, closing sentence, payment).
Item 16 (user 6:32 PM): work-place column kept; default 'قصر جبل علي' / 'Jebel Ali Palace' for all employees (work_place_ar/en columns), editable per employee (edit form with the employees form port). DONE in list + detail; test checks the value.
Item 21 dup-issue (user 6:34 PM): repeats of the same letter type for the same employee are allowed; no block, no warning.

## Muse review of phases 1-3 (7:02 PM) - fixes, proof = tests/phase3-settings, phase4-fixes (21/21) + `npm run typecheck` clean
- C-1 EOS formula: KEPT (user approved his Excel). Test data now synthetic (hand-calculated). 
- C-2 users guard: KEPT open to office AND manager (user decision 6:45 PM); API test as manager = 200.
- P1-1 lockout after 5 failures, 15 min (429): DONE, test.
- P1-2 dev logins: Admin/Admin + office/manager defaults exist only with JAP_DEV=1; otherwise seed refuses and needs JAP_OFFICE_PW/JAP_MANAGER_PW. Admin/Admin kept as dev login per user.
- P1-3 letters stub: translated placeholder now; real letters = next phase.
- P1-4 typecheck: `npm run typecheck` works, 0 errors.
- P1-5 not-found page with back link: DONE, test.
- P1-6 dashboard labels now say employees; status 'leave' settable in the form: DONE.
- P2-1 detail shows salaries, status, DD/MM/YYYY: DONE, test.
- P2-2 Documents column in words (Expired / Expiring soon / Valid): DONE.
- P2-3 KPI cards open filtered list (exp=expired/30/60/90, on leave): DONE, test counts match.
- P2-4 audit: DD/MM/YYYY HH:MM and translated actions: DONE.
- P2-5 confirm on disable/enable/reset: DONE.
- P2-6 keep-me-signed-in checkbox: DONE.
- P2-7 bad typed date blocks Save; localized placeholder: DONE (calendar popup stays LTR digits by design).
- P2-8 test.sh: build failure stops run, health check, server stopped, env-configurable DB.
- P2-9 is_test flag in schema, hidden from lists/counts, importer flags names with test/void.
- P2-10 importer: transaction, audit entry, bad IDs counted, skips existing unless --replace.
- P2-11 bcrypt cost 12. P2-12 Secure cookie when HTTPS. P2-13 Arabic title fixed. P2-14 drizzle removed. P2-15 Chrome channel optional (PW_CHANNEL).
- P2-16 status editable. P2-17 audit open to office and manager (same decision as users).
- P3-1 login distinguishes wrong password / locked / server error. P3-2 eye toggle on all password fields. P3-3 search debounce 300 ms. P3-4 salary number inputs. P3-5 dead keys removed. P3-6 tests: own users created and removed, no shared password changed. P3-7 expired sessions purged at login, index added.
- P3-8 print/PDF: in the letters phase.

## Phase 7: letters (Muse module merged, V211 templates)
| Item | Status | Proof |
|---|---|---|
| TipTap A4 editor inside the letter (fonts, size, B/I/U, align, RTL/LTR, tables, undo/redo) | done | tests/phase7-letters, shots 71/74 |
| Edit saved with the letter (edited_manually + audit letter_edit) | done | test 1 |
| Ref format V211 `Ref:JAP/OUT/<year>/<MMdd>/<serial>`, serial from 0001, unique, allocated under row lock in the issue transaction with the audit row | done | test 1 |
| Same-type repeats for same employee: no block, no warning (Muse's guard removed; re-issuing the same draft returns the same ref) | done | test 1 |
| Types ported from V211 text: salary EN, salary AR, experience. Forms and other types: not yet | partial | |
| Passport expired blocks salary certificate, manual new-passport-number path (V211 gate) | done | test 3 |
| QR only on salary and experience, ref+date under it; "void if altered, 3 months" on salary | done | PDF |
| PDF through Playwright/Chrome, A4, Arabic shaping OK | done | /downloads/l/pdf-*.png |
| Public /verify page (exact ref only, no personal data), valid/cancelled | done | test 2 |
| Void keeps the ref, shows CANCELLED | done | test 2 |
| Manager read-only (403 on write, no buttons) | done | test 4 |
| /en /ar URLs for letters, new, [id], verify; language switch keeps section | done | test 4 |
| Responsive letters list and A4 page at 375/768/1280/1920, en+ar | done | tests lr-* |
| Phone layout bug (mobile bar shared a row with main) fixed | done | lr-a4-ar-375 |

## Deployment notes (batch 8)
- PDF needs a Chromium/Chrome on the server (set PDF_CHROME_PATH or PW_CHANNEL). If missing, the PDF API returns 503 `pdf_engine_missing` instead of a crash.
- Forms (passport, renewal, return, cancel) and manual letters (AR/EN) added; one ref only, under the QR, on every type.

## Next (resume point after batch 8b)
- Leave form (5th form; V211 formBody tail in 01_Code.js ~3510 + V42 leave patches in 06_V41.js): not ported yet.
- Papers: covid, entry_semi, entry_daily, visa (41_V166.js: covidHtml 742, semiHtml/dailyHtml/visaHtml ~924-1100, UI 1150-1211). They are name-list papers, not employee-based. Layout reference: user's approved entry-permit PDF (/downloads/file-d94ee750.pdf, image-3f851e2f.jpg).
- Muse 7b/7c M/L items listed in the 8:44 report. Answers pending from user: font, QR on forms, verify note scope, experience date style, he/she wording.

## Resume point after batch 8g (22:00)
Done: Requests section (IN series), movable QR/stamp, free salary, verify page (logo, bilingual, 503), exp fixes (grey title, dd/mm/yyyy, ended picker + cancelled_on), forms stamp block, empty rows dropped, Arabic PDF filename.
Next: leave form (V211 01_Code.js formBody tail ~3510, 06_V41.js V42 leave patches); entry_semi/entry_daily/covid/visa (41_V166.js ~742, 924-1100, UI 1150-1211; QR + ref under it); TEST badge for file_no starting with T (parent approved); cancel form nested first row (V211 formBody: salary 18% | label 12% | file no centred); employment certificate (wording pending user); auto-shrink + two-page option; exp QR/note position conflict (pending user); stamp opacity (pending user); Muse items: QR URL format like V211, send-for-approval/email, editor table delete row/col, EOS, leave cycle, insurance, payroll, archive, budget, reports, Settings backup/export, MySQL check, real import (JobAr).
Gotcha: run `npx nuxt prepare` before vue-tsc.

## Resume point after batch 8h (22:07), user said OK to:
1. unique key (series, year, serial) + ref_no UNIQUE (needs a series column on letters; backfill from ref_no)
2. stamp: opacity ~0.6, ~30mm, movable/resizable, name readable through it
3. every optional date field accepts string|null|undefined
4. experience: QR and verify note move up close to the text
5. employment certificate (EN/AR/manual) like salary minus salary sentence and accommodation line, in Requests, OUT ref; show sample
Also: leave QR touches footer (reduce .lv margin), entry/covid/visa, TEST badge (T file numbers), auto-shrink/2-page.

## After batch 8j (22:18)
Done: 8h-8j items (leave form, cancel 3-cell row, stamp opacity .6/30mm, series unique key, exp QR up, employment certs in Requests, DatePick types).
Next: entry_semi/entry_daily/covid/visa; TEST badge (T files); auto-shrink + 2-page; QR URL like V211; send-for-approval/email; editor table delete row/col; later modules. Pending user: employment verify note?
TEST badge done (8k). Entry/covid/visa: awaiting answer on editable vs pixel-parity.
Migration for existing DBs: `node scripts/migrate.mjs [--csv Employees.csv]` (idempotent; guards every step; db/migrations removed).

## After batch 8l (22:33)
Done: gender field, exp positions back (186/232), employment verify note + red line, QR right on forms (25mm), table delete row/col, migration file.
Next (user-decided): entry_semi/entry_daily/covid/visa as EDITABLE Word-like text (option B), same wording/layout as V211/approved PDF, QR + ref under; overflow guard (reduce spacing/margins first, never font; else warn + two-page switch, letterhead on both pages, QR on last page). Open: employment title? saved custom template?

## After batch 8n (23:05)
Done: migrate.mjs runner (+test), gender required (no male default), exp gender, passport gate for employment, verify exact ref, leave QR right, AR employment title bilingual.
Next: overflow guard (spacing first, never font; warn + two-page switch; letterhead both pages, QR/ref on last page); entry_semi/entry_daily/covid/visa as EDITABLE text (option B). Open: M-9 send-for-approval/email decision.

## 8o (23:33)
Importer (seed.mjs --real): reads JobAr -> job_title_ar, gender only if column present, --dry-run (no DB). migrate.mjs: quoted-aware CSV, duplicate-key summary instead of crash. Passport/today use Dubai date. Control panel proposal sent, awaiting approval.

## 8p (00:11)
Done: overflow guard (spacing t1/t2, never font), warning, two-page letter (shared/pagesplit.ts used by screen + PDF), over-two-pages blocks Issue; approval block + stamp moved to far left in Arabic letters; L-14, L-12R; Dubai date in seed (T1005 edge); expect timeout 15s. Tests 59/59.
Open: employment wording (awaiting his approval of proposal), entry/covid/visa option B editable, real MySQL 8 install + run, control panel (awaiting c; a,b,d answered: restore office+manager, settings = letterhead text + addressee lists), editable yes/no table for all types.

## 8q (02:10)
Employment AR wording applied (approved by user "اوكي"): file number, "منذ تاريخ", "لا يزال على رأس عمله حتى تاريخ هذه الشهادة", female forms; free-field without file no. English mirror NOT applied (unanswered).
Real MySQL 8.0.46 (mysql.com tarball in /tmp/my8, needs libaio from /tmp/my8/lib, user jap uses mysql_native_password for dev): 60/60. Run: SKIP_DB_UP=1 DBBIN=/usr/bin/mysql DBSOCK=/tmp/my8/s.sock ./scripts/test.sh (MariaDB stopped; server on 3306).
Tests: login helpers wait networkidle (hydration race).

## 8r: English employment mirrors Arabic wording (sentence, file no., since, still in service). 60/60 on MySQL 8.0.46.

## 8s: English signature stamp raised (top -25mm, sig margin 26mm) so the ring only grazes the name; 60/60 MySQL 8.

## 8t: stamp between name and title (EN: name, blank line, title; stamp centre in the gap). Arabic: gap between title and name 9mm, stamp centred in it. 60/60 MySQL 8.

## 9a (after 8t): entry (semi, daily), COVID and visa papers, option B
- shared/papers.ts builds editable flow HTML (classes only) in V211's wording and order; stored in Requests, IN series, QR + one Ref under the signature, stamp movable (not on COVID/daily-left cell).
- New-paper form in Requests > New: rows with optional employee pick; visa is Arabic-only (name, nationality, country).
- Differences from V211: flow layout (not absolute mm); dates dd/mm/yyyy (V211 prints yyyy/mm/dd on these papers); series IN; semi "6 months" fixed text kept as V211.
- Tests: tests/phase9b-papers.spec.ts (4 papers + visa validation + list).

## Batch 11
- Q2: semi-annual entry + visa -> OUT series, Letters. Daily entry + COVID -> IN series, Requests.
- Font editor (inside the letter editor): A-/A+, family, reset to approved; per type; audit font_default/font_reset; never auto-shrinks.
- Saved-wording templates (manual letters only), Settings > Templates; audit template_save/template_delete.
- Last addressee suggestion (letters only).
- Real import: 217 employees into separate DB jap_office (not in ZIP).
- Tests 70/70 on MySQL 8.

## Batch 12 (control panel part 1)
- Settings > Saved addressees (office+manager, audit addressee_save/delete); suggested on new letters under Bank/Embassy/Other.
- One-click undo of last edit (employee edit, addressee add/delete); undo_log + audit 'undo' in same tx.
- Arabic employment paragraph justified. Visa country dropdown.
- Backup download (no logins) + restore (RESTORE confirm, one transaction, safety copy in ./backups, audit restore). Settings en/ar raw-key fix.
- Health box (Settings > System health). CSV import with preview (new file numbers only, no overwrite, gender empty, audit).
- Requests cycle: submit/return/resubmit/approve/reject/cancel, office final approval (confirm), history, audit; letters stay direct.
- Manager return/reject reason optional. Letterhead images: Settings > Letterhead images (upload replacement, reset to approved); preview and PDF use it; not in backup file.
- Leave: rules applied - balance 60 days from 01/01/2026 minus approved paid leave (day counted once, unpaid not deducted); travel and return days are working days; live check on the form (days, balance, overlap warning, end-before-start refused); over 90 days in two years needs an office exception with a written reason; Leave page with balances; records in backup.
- End of service screen (/eos): exact approved-Excel formulas, live result (months, first 5 years, after, gratuity, leave encashment line, total); under one year shows no-gratuity note; basic editable; unpaid days field.
- Papers of the day (/papers): every paper issued on a Dubai date in one PDF (office copy). Letterhead: uploaded images are inside the backup now; every issued paper keeps the letterhead it was issued with (frozen on the letter).
- Residence cancellation: issuing the cancel form removes the employee from every list (status ended, cancel date stored); ended staff under the 'ended' filter; one-button Restore on the employee page (office/manager), audited. Nothing hard-deleted.
- Leave: ONLY annual leave is deducted from the 60-day balance (sick and emergency are not). The in-charge field is a pick by file number with name lookup (file no + name stored on the letter).
- EOS settlement letter: the EOS screen has "Create settlement letter" - an official letter through the letters system (editable in the editor, OUT ref, QR, stamp), English per the approved Excel labels, with the leave encashment line and FINAL RESULT.
- Batch20: manager needs-action box on the dashboard (pending approval + returned-for-edit requests, click opens the request) for office and manager. EOS settlement letter now issues with an IN-series ref (his decision); ref/serial/series now come from one shared variable in issue.ts.
- Batch21: insurance inside Reports - every employee beside their health-insurance card, sorted by file number, search by file/name, TEST badge, click opens the file. Upload/replace the card from the employee file (office and manager; JPEG/PNG up to 2 MB; newest card wins; audit in the same transaction; images in the backup via employee_documents).
- Batch22: payroll. Current payroll tab (draft preparation only): month picker, channel chips (bank/prepaid/cash), totals per channel + registered-staff total, add/edit/delete rows while draft (one row per employee per month, registered employees only), lock/reopen the month, CSV download as the bank sheet (no extra employee data), TEST badge. Salary archive tab: sheets as received, by month and edition, read-only rows as written (source row / file no / name / amount / remarks), 40 per page. Real archive (5 sheets, 624 rows) imported into the office DB only via scripts/import-payroll.mjs (never in the ZIP). Test-suite reset now drops every table incl. payroll and documents.
- Batch23: Reports grows. Global search at the top (reference number, file number or name): employees with leave balance and document count, and matching letters/requests with their refs, one click to open. Archived (cancelled) staff section lists ended employees with the cancellation date. Insurance section stays. (Per his Dec 1 menu decision: insurance, e-archive, archived staff and global search live inside Reports; e-archive upload comes with the documents piece.)
- Batch24: one-click Excel export of all employees (Nov 29 request): Export Excel button on the Employees page, real .xlsx with every field (file no, names, nationality, gender, job titles, workplace, passport/ID/residence dates, birth/hire dates, basic+gross, status, cancellation date), dates dd/mm/yyyy-ready ISO strings, audit entry written. exceljs added (MIT).
