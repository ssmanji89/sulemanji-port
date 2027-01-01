# Website refresh implementation plan

**Status** Proposed for review. This branch changes a calendar projection and its tests. The offer and intake changes below remain proposals.

**Goal** Help an owner compare one real visitor task before requesting a review. Preserve the existing app offer, personal profile and managed IT referral.

**Architecture** Keep the public Jekyll site read-only. Reuse the separate Hono intake service and D1 case storage. Keep generation and client work outside the public build.

**Specification** See [#201](https://github.com/ssmanji89/sulemanji-port/issues/201), [#202](https://github.com/ssmanji89/sulemanji-port/issues/202), [#203](https://github.com/ssmanji89/sulemanji-port/issues/203) and [#204](https://github.com/ssmanji89/sulemanji-port/issues/204). Read AGENTS.md and docs/PUBLIC-CLAIMS-POLICY.md before editing. The existing service exception needs a separate owner decision for expansion.

## 1. Confirm capacity before using the queue

- [ ] Reproduce a cap of ten with one cohort arriving on January 1, 2027 in America/Chicago. Test 10, 11, 20, 21 and 31. Retain the intake ordinal. Use the Monday civil date for the week.
- [ ] In worker/test/intakes.test.ts reproduce a new arrival on Monday after the preceding cohort fills that week. Send two concurrent requests for the final slot and retry one request.
- [ ] Extend worker/src/repositories/cases.ts with a versioned allocation repository. Persist the applicable weekly cap, case ID, week and slot. Enforce unique case and unique week plus slot in D1.
- [ ] Register the additive migration in worker/test/helpers/worker-migrations.ts. Collect prior commitments in a read-only rehearsal. Hold ambiguous assignments. Do not silently reschedule existing cases.
- [ ] Bind one submission receipt to the validated payload. Allocate the earliest free slot and write case, consent, audit and draft intent in one atomic batch. On a collision, retry from fresh state within a limit. Reconcile timeouts by receipt before any write.
- [ ] Exclude unrequested concepts, test probes and paid work. Reserve capacity only for accepted requests. Do not recycle completed slots in their week. Test rollover, clock changes, duplicate payloads, changed payloads and retries.
- [ ] Retain reviewPosition for compatibility. Add slotInWeek for display. Update worker/src/domain/intake-ack.ts, worker/src/admin/page.ts and the browser confirmation. Show the actual week, including multi-week waits.

A count since Monday cannot represent outstanding reservations. The calculation in this branch fixes only the single-cohort date. It cannot authorize a larger intake.

## 2. Implement the review request

- [ ] First test the existing spam trap. A populated website field returns 204 and persists nothing. Verify unknown categories normalize to not_sure_other on the legacy route.
- [ ] Add website_refresh to WorkshopCategory and its labels in worker/src/domain/case.ts. Keep path normal. Require one sanitizedLinks URL. Keep website empty.
- [ ] Add a disabled-by-default endpoint POST /v1/intakes/website-refresh in worker/src/routes/intakes.ts. Share validated intake logic. Reject wrong categories before normalization. Protect the original route from accidental refresh submissions.
- [ ] Preserve origin, bounded input, anti-spam, Turnstile, terms and consent checks. Do not fetch the submitted URL from the handler. Never request account credentials.
- [ ] Test a stale form, a challenge failure and a provider timeout. Require HTTP 201, the right stored category, a real allocation, one consent record and one mock draft. Assert zero sends.
- [ ] Keep normal_queue separate from paid discovery. Handle free replies separately in worker/src/scheduled/gmail-poller.ts. Verify that an unrelated message cannot block subsequent paid replies.
- [ ] Expose missing draft status in the admin view. Include new records in retention and deletion tests. Keep review data out of public URLs, logs and pages.

## 3. Build one useful example

- [ ] Add tests/browser/website-refresh.spec.ts first. Assert the app offer and existing contact paths remain reachable. Verify a fictional comparison and a request with a mocked recipient.
- [ ] Create work-with-me-website-refresh.md at /work-with-me/website-refresh/. Use the shared default layout, hero, navigation and theme. Link it from work-with-me.md and contact.md after policy approval.
- [ ] Compare service-first and problem-first layouts with identical facts. Show the town, need, hours and next step. Simulate a callback without sending anything or opening a dialer.
- [ ] Use labeled, approved synthetic media only. Offer captions, keyboard controls and a no-script fallback. Keep private previews, client identities and generation workspaces outside the repository.
- [ ] Reuse a shared Liquid form include. Adapt assets/js/work-with-me.js to handle the correct endpoint, terms and response. Keep form data on validation failures. Prevent a fallback GET with personal data.
- [ ] Pass only temporary placement details to work-with-me-thanks.md. Provide a neutral direct-load fallback. Coordinate privacy.md, work-with-me-terms.md and the deployed terms version.
- [ ] Prove the approach with a different trade and a non-trade fixture. Confirm distinct tasks, no mixed business records, no invented proof and a truthful contact outcome.

## 4. Verify and prepare separate releases

- [ ] Update _data/discovery-pages.yml, scripts/verify_portfolio_review.py, scripts/verify_work_with_me.py, scripts/verify_viyu_positioning.py and corresponding tests.
- [ ] Keep PUBLIC_PAGE_FILES in scripts/build_site_manifest.py aligned with REQUIRED_ROUTE_CONTRACTS in scripts/verify_cloudflare_live.py. Verify both offers, metadata, links and visible text. Keep compatibility redirects, previous case servicing and the retired intake response.
- [ ] Check 320, 390, 768 and 1440 CSS px. Verify keyboard, reflow, focus, headings, color modes, motion and accessible feedback. Reject missing styles, wrong destinations and unsupported claims.
- [ ] Run the commands below on a clean checkout with the repository toolchain. Serve the exact built artifact in a second local pass. Stub external requests. Verify the browser result against local D1.
- [ ] Rehearse additive storage, compatible API, feature switch and public page in that order. Rehearse withdrawal in reverse order. Preserve cases and earlier obligations.
- [ ] Return the tested revision, exact artifacts, separate outstanding approvals and rollback evidence. Keep the feature disabled pending authorized activation.

```sh
npm ci
npm ci --prefix worker
npm run check --prefix worker
SITE_DEPLOY_TARGET=cloudflare SITE_VERSION_ASSETS=1 bash scripts/check_site_release.sh
npm run test:browser
# Start local Wrangler in another terminal after the build.
# npm run dev:site --prefix cloudflare -- --local --ip 127.0.0.1 --port 8787
SITE_PREVIEW_URL=http://127.0.0.1:8787 npm run test:browser
```

Keep Writing work under #21, #205 and #206. Keep affiliate links out of customer websites and the example. Do not mix an article change into a service branch.
