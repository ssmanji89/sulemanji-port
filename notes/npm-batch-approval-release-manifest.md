---
writing_schema: 2
layout: writing-article
title: One npm batch approval still needs package-by-package evidence
description: Use a release manifest to review npm staged packages without treating one 2FA challenge as proof that every artifact is ready.
permalink: /notes/npm-batch-approval-release-manifest
published: true
published_on: "2026-12-01"
publication_family: technical-guide
commercial_intent: none
disclosure_required: false
time_horizon: timely
reader: technical-practitioner
topics:
  - infrastructure
  - integrations
  - service-operations
---

npm's new batch action can release a monorepo's staged packages through one confirmation and one two-factor authentication challenge. That removes repeated authentication from a coordinated release. It does not turn many package decisions into one package decision.

I work as a Sr. Services Engineer at Viyu Network Solutions. I developed this guide with agent-assisted research and checked it against the public npm and GitHub sources linked below. It does not describe Viyu systems, products, customers, controls, vendors, architecture, or operating practices.

The practical question is: **what should a maintainer verify before approving an npm staged-publishing batch?** My answer is a release manifest that identifies every package, version, tag, publisher, and artifact under one release purpose, followed by a result check for every member. The batch is an efficient authorization boundary, not evidence that every artifact deserves release.

## What changed in npm staged publishing?

GitHub's [November 30 announcement](https://github.blog/changelog/2026-11-30-npm-batch-approval-releases-for-staged-packages/) says maintainers can group multiple staged versions and release them through one 2FA approval. The approval is bound to the exact package-and-version set displayed at confirmation. A batch can include no more than one version of a given package.

The current [npm staged-publishing guide](https://docs.npmjs.com/staged-publishing/) adds the operational details. Batch actions are rolling out gradually, can contain up to 100 package versions, and apply the same approve or reject action to every selected version. The confirmation view asks the maintainer to review each package name and version before completing one 2FA challenge for the batch.

This is useful for a monorepo whose packages must become available together. Separate approvals can create a period in which one package is public while a dependent sibling is not. Grouping the intended set narrows that timing gap and reduces repetitive prompts.

The change does not make a batch transactional. npm states that batch actions are independent: if one version fails, other versions can still succeed, and successful actions are not rolled back. A coordinated request can therefore end in a partially published state. The release procedure needs both a pre-approval manifest and a post-approval reconciliation.

## Why is one 2FA challenge not one review?

Two-factor authentication establishes a maintainer's presence at the approval step. It does not establish that each tarball contains the intended files, that each dist-tag is correct, or that the packages are mutually compatible.

npm's own [CLI reference](https://docs.npmjs.com/cli/v11/commands/npm-stage/) makes this boundary explicit: staged publishing defers proof of presence to approval, while its best-practice section says the feature does not by itself make an account or organization more secure. Authentication answers who approved. Release evidence answers what was approved and why.

Batching actually increases the amount of information behind one click. A maintainer approving 40 versions is making 40 artifact decisions plus one set-level decision about whether those versions belong together. The repeated 2FA prompts were friction, but removing them should not remove the package-by-package inspection they happened to separate.

The same distinction applies to automated validation. npm prevents batch approval while a selected version is still validating, and GitHub's [September staged-publishing update](https://github.blog/changelog/2026-09-03-multiple-trusted-publishing-configurations-for-npm/) says the approval control remains disabled until malware scanning completes. A completed scan is an input to release review. It is not proof that the package API, contents, dependency edges, or release intent are correct.

## Build a manifest before opening the approval screen

Create the release manifest from the release plan, not from whatever happens to be waiting in the staged queue. The queue is observed state. The manifest is the maintainer's expected state.

Record these fields for every package:

| Field | Decision it supports |
| --- | --- |
| Package and version | Is this the intended release coordinate? |
| Dist-tag | Which consumers will resolve this version by default or by channel? |
| Source revision and workflow run | Which reviewed change produced the candidate? |
| Publisher and staged SHASUM | Does the queue show the expected publishing path and artifact identity? |
| Compatibility expectation | Which sibling versions must be present for the set to work? |
| Review result | Was the tarball inspected, rejected, or accepted with a named reason? |

Then compare the manifest with the selected batch. npm instructs maintainers to review package names, versions, dist-tags, publishers, and SHASUMs, and it provides `npm stage download STAGE_ID` for inspecting a staged tarball. Use those details as evidence, not decoration on the confirmation screen.

A SHASUM identifies the staged bytes; it does not explain whether those bytes are correct. Inspect the downloaded tarball for the files that will actually ship, generated output, package metadata, install scripts, and accidental credentials or development material. My guide to [package artifact identity](/notes/package-version-artifact-identity) separates artifact, publisher, build, and behavior claims; the same separation keeps a batch review precise.

Review the set as well as its members. Confirm that the versions and tags express the intended compatibility relationship. If package B requires the new package A, the manifest should name that dependency rather than relying on repository proximity. A monorepo can organize source together while still publishing consumers with different version ranges and release channels.

## How should approval and reconciliation work?

Use one bounded release procedure:

1. **Freeze the candidate set.** Stop restaging while review is in progress. Record the selected stage IDs, package versions, tags, publishers, and SHASUMs.
2. **Review every member.** Compare the queue with the release manifest and inspect the staged tarballs according to consequence. Remove any unexplained member from the batch.
3. **Review the set.** Check dependency order, compatibility expectations, release notes, and whether all packages should receive the same action.
4. **Approve the displayed set.** Read the final confirmation list before completing 2FA. A changed membership or version invalidates the review record.
5. **Reconcile every result.** Record succeeded, failed, waiting, or unconfirmed status per package. Verify registry versions and tags before announcing completion or retrying anything.

The fifth step matters because npm distinguishes `Waiting`, `Processing`, `Succeeded`, and `Failed`. Its guide says an unconfirmed result should trigger a refresh and current-state check before a new batch starts. Do not interpret a closed dialog, a timeout, or one visible package as evidence that the whole set failed or succeeded.

Retry only the unresolved members after readback. Replaying the original batch without checking registry state can mix already-published versions with genuinely failed ones and obscure the recovery decision. The same principle appears in my guide to [GitHub Actions lockfile changes](/notes/github-actions-lockfile-trust-decision): approval should bind to the exact reviewed input, and changed input requires a fresh decision.

## When should a maintainer avoid a large batch?

Use a smaller batch when the packages do not share one release purpose, when their compatibility cannot be evaluated as a set, or when the reviewer cannot inspect every member without rushing. The platform limit of 100 versions is a capacity limit, not a recommended review size.

Split the release when failure consequences differ sharply. A low-impact documentation package and a widely installed runtime package may need different inspection depth, recovery plans, and approvers even when they live in one repository. Convenience is not a reason to flatten those differences.

Also keep the authentication and publishing boundaries narrow. GitHub's [stage-only token guidance](https://github.blog/changelog/2026-09-18-stage-only-npm-tokens-for-safer-automation/) says stage-only tokens cannot publish a new version directly, although they retain other write capabilities such as moving dist-tags and deprecating versions. npm recommends stage-only trusted-publishing permissions where possible. Staging authority should be protected and reviewed even though final publication still requires a maintainer's 2FA approval.

Batch approval is a worthwhile reduction in release friction because it lets a maintainer authorize one coordinated set. The safe unit of judgment remains smaller: one artifact, one package coordinate, one compatibility claim, and one observed result at a time. Build that evidence first, approve the exact set second, and call the release complete only after every member is reconciled.

*Primary sources reviewed December 1, 2026. Batch actions are rolling out gradually, and npm publishing behavior can change. Recheck the current staged-publishing documentation before changing a release procedure.*
