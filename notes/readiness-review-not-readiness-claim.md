---
writing_schema: 2
layout: writing-article
title: A readiness review is not a readiness claim
description: Use staged evidence, open-item disposition, and explicit decision authority to keep a review milestone from becoming premature approval.
permalink: /notes/readiness-review-not-readiness-claim
published: true
published_on: "2026-12-24"
publication_family: professional-analysis
commercial_intent: none
disclosure_required: false
time_horizon: timely
reader: architect
topics:
  - professional-practice
  - infrastructure
---

## The name creates a trap

When a program announces a readiness review, the phrase can sound like a verdict. It is often the opposite: a structured opportunity to identify what is not ready, assign the remaining work, and decide which evidence must exist before the next authority can act.

NASA's current Starliner-1 process makes that distinction unusually visible. On December 17, NASA said its Low Earth Orbit Program and Boeing had completed the first portion of a two-part program-level review for an uncrewed engineering evaluation mission. The first portion examined the spacecraft's current state, applicable corrective actions, and remaining work. A second portion is expected to examine completion of readiness activities, launch-vehicle readiness, open items, and remaining technical topics. Only after that program review does the process move to an agency-level Flight Readiness Review for a final assessment before authorization to proceed toward launch.

The practical question for an architect or service leader is: **how do you keep a review milestone from being mistaken for approval?** My answer is to make every review state five things explicitly: its scope, the evidence examined, the unresolved conditions, the next decision authority, and the action that remains prohibited.

## Separate the review from the decision

The Starliner sequence contains at least three different acts: examining the present state, confirming completion of remaining work, and authorizing movement toward launch. Combining them under a single “readiness” label would erase the control the sequence is meant to provide.

That separation matters because a meeting can produce useful evidence without producing permission. A review can find that a test passed, a corrective action lacks closure evidence, a dependency belongs to another team, or a risk needs disposition by a different authority. Those are meaningful outputs. None automatically means “go.”

I would put a plain status line at the top of the decision record:

> This review assessed the evidence listed below. It did not authorize the next irreversible action.

Then name the authority and evidence that can authorize it. The sentence may feel overly literal. That is useful. A high-consequence process should not depend on everyone remembering the difference between “discussed,” “reviewed,” “accepted,” and “approved.”

## Review the configuration that will actually move

NASA describes Starliner-1 as an uncrewed engineering evaluation mission. The spacecraft is expected to perform propulsion tests that intentionally stress the system beyond a normal flight profile and gather performance data needed for certification. NASA also says additional spacecraft enhancements are planned after Starliner-1 while work continues toward certification for future crewed flights.

Those details prevent a common reasoning error. Evidence that supports one mission configuration and purpose does not automatically clear a later configuration with people aboard. The current flight can be designed to reduce uncertainty and still leave later work open.

NASA's February 2026 Program Investigation Team report made the configuration problem explicit. It recommended clear criteria for returning to crewed flight, including the objectives Starliner-1 must achieve, differences among the 2024 crewed test, Starliner-1, and a future crewed mission, and the disposition of flight-test objectives that were not fully met. It also called for tested and operational ranges to be defined for critical propulsion parameters.

The general rule is simple: review the system that will perform the proposed action, not an abstract product name. The record should identify the build, dependencies, operating conditions, test envelope, and material differences from the next intended state. If the evidence comes from a predecessor, a reduced-scope trial, or a different environment, record the translation argument and its limits.

## Turn open items into conditions

An open-item list is not enough. Lists age badly when each entry lacks a condition for closure. “Testing in progress” can remain true for weeks while telling the decision maker almost nothing.

For each material item, I would record:

| Field | What it must answer |
| --- | --- |
| Claim | What must be true before the next action? |
| Evidence | Which current artifact or observation can establish it? |
| Boundary | Which configuration and operating conditions does that evidence cover? |
| Owner | Who produces the evidence and who independently evaluates it? |
| Disposition | Closed, accepted with stated residual risk, deferred to a named later gate, or blocking |
| Reopen trigger | Which change or contradictory result invalidates the disposition? |

The dispositions should not blur together. “Deferred” is not a gentler synonym for “closed.” Risk acceptance is a decision by an accountable authority, not a substitute for missing test evidence. A blocking item remains blocking even when its schedule is inconvenient.

NASA's investigation report is instructive here because it did not merely ask for more testing. It called for test objectives and success criteria that allow a clear pass-or-fail determination, supported by rigorous analysis, with enough data to diagnose unexpected conditions. That turns activity into decision evidence.

## Preserve the ladder of authority

The current NASA description also shows why review layers should not be treated as duplicate ceremony. The program-level review brings mission managers, engineers, and program leaders together around the current technical state and remaining work. The later agency-level review gives NASA leadership the final assessment before authorization to move toward launch.

Different layers can answer different questions. A technical reviewer can determine whether evidence supports a claim. A program authority can decide whether dependencies and open work fit the mission plan. An accountable executive can accept a defined residual risk or deny the next action. The names vary by organization; the separation of responsibilities is the useful part.

For each gate, write down three boundaries:

1. **What this group can conclude.** For example, that a test result supports a requirement within a stated configuration.
2. **What this group can authorize.** For example, entry into a reversible preparation step, but not production release.
3. **What must move upward or outward.** For example, acceptance of residual safety risk, a scope exception, or a dependency controlled by another owner.

Without those boundaries, a recommendation can acquire authority as it moves through slides and status reports. By the time it reaches the person who can say “go,” the unresolved condition may have disappeared from view.

## Treat the next operation as evidence, not ceremony

Starliner-1 is not only preceded by a review; the mission itself is intended to generate evidence for later certification work. NASA says it will stress the propulsion system, gather performance data, and evaluate upgrades made after the 2024 flight. The NASA Office of Inspector General reported in June that several certification steps would remain open after an uncrewed cargo flight and that human-rating certification also depends on continuing tests, unresolved requirements, and a later certification review.

That creates an important distinction between permission to run a test and evidence that permits operational use. A successful test can close specified questions. It does not retroactively make its entry decision correct, and it does not answer questions the test was not designed to measure.

Before a staged operation begins, define:

- which uncertainties it is meant to reduce;
- which measurements will answer them;
- which results count as pass, fail, or inconclusive;
- which unexpected observations force investigation;
- which later decision may use the result; and
- which claims remain out of scope even if the operation succeeds.

This is especially important when the test environment differs from the eventual operating state. A trial can be both necessary and insufficient. Writing that down protects the next reviewer from converting “we learned what we planned to learn” into “everything is ready.”

## A compact review record

For a software release, infrastructure cutover, service transition, or other consequential change, I would keep the record small enough to read and strict enough to resist optimistic compression:

1. **Decision requested:** the exact action under consideration.
2. **Configuration:** the system, version, dependencies, environment, and scope that may move.
3. **Evidence set:** dated tests, analyses, observations, and prior dispositions examined at this gate.
4. **Open conditions:** blocking, deferred, and accepted-risk items, each with an owner and reopen trigger.
5. **Authority:** who may recommend, who may accept risk, and who may authorize the action.
6. **Outcome:** proceed, proceed with named conditions, hold, or reject.
7. **Next gate:** what evidence it requires and what action remains prohibited until then.

The record should also expire when its assumptions change. A new build, dependency, operating condition, failed check, or material incident can invalidate earlier clearance. Readiness belongs to an identified state, not to a product indefinitely.

## Where this lesson stops

Starliner is a human-spaceflight program, and its risks, engineering disciplines, contractual structure, and statutory responsibilities are not interchangeable with an ordinary technology change. Most teams do not need NASA's number of review layers or its mission-specific artifacts.

The defensible lesson is narrower. A review has value when it makes the evidence and remaining uncertainty legible to the person responsible for the next decision. The review becomes dangerous when its title is used as shorthand for a conclusion it did not reach.

As of December 24, 2026, NASA described Starliner-1 as targeting no earlier than January 19, 2027. That date and the mission state can change. More importantly, the target date is not the evidence of readiness. The staged reviews, closure of applicable conditions, and final authorization are the decision path.

## The takeaway

Do not report “the readiness review happened” when the useful facts are what it examined, what remains open, and who can authorize the next action. Keep the tested configuration attached to every conclusion. Give each open item a closure condition. Preserve the difference between technical evaluation, risk acceptance, and authorization.

A readiness review is not a readiness claim. It is a controlled way to decide whether the evidence supports one—and to show exactly why the answer is still no when it does not.

## Sources

- [NASA: NASA, Boeing Programs Evaluate Starliner Readiness During Review for Starliner-1](https://www.nasa.gov/blogs/commercialcrew/2026/12/17/nasa-boeing-programs-evaluate-starliner-readiness-during-review-for-starliner-1/)
- [NASA: Starliner Propulsion System Anomalies During the Boeing Crewed Flight Test](https://www.nasa.gov/wp-content/uploads/2026/02/nasa-report-with-redactions-021926.pdf)
- [NASA Office of Inspector General: NASA's Management of Its Commercial Crew Program](https://oig.nasa.gov/audits/nasas-management-of-its-commercial-crew-program/)
- [NASA: NASA, Boeing Share Update on Commercial Starliner Development Plans](https://www.nasa.gov/news-release/nasa-boeing-share-update-on-commercial-starliner-development-plans/)

I am a Sr. Services Engineer at Viyu Network Solutions. I developed this general analysis with agent-assisted research and checked its factual core against the public NASA sources above. It does not describe Viyu systems, products, customers, controls, vendors, architecture, or operating practices.
