---
writing_schema: 2
layout: writing-article
title: Preserve the recording before asking whether it is fake
description: A practical first-response record for handling consequential audio, images, and video without turning a detector score into a verdict.
permalink: /notes/preserve-recording-before-deepfake-detection
published: true
published_on: "2026-12-27"
publication_family: technical-guide
commercial_intent: none
disclosure_required: false
time_horizon: timely
reader: it-leader
topics:
  - ai-assisted-delivery
  - professional-practice
---

A consequential recording arrives in a chat: a voice approving a payment, a video appearing to show misconduct, or an image that could change an incident response. The tempting first move is to upload it to a deepfake detector and ask for a binary answer.

That starts too late in the evidence chain and asks too much of one tool. The first question is not simply “Is this fake?” It is “What exactly did we receive, from where, through which path, and what decision could it affect?” Preserve that record before analysis changes the file, a forwarding service strips context, or a disappearing link becomes unavailable.

The useful response has three separate jobs: preserve the received artifact, investigate its origin and context, and evaluate technical signals with known limits. None settles the other two. Together they support a proportionate decision without pretending that one score can authenticate an event.

## Why a detector result is not a verdict

On December 17, NIST announced the initial stage of its [Guardians of Forensic Evidence](https://www.nist.gov/news-events/news/2026/12/nist-initiates-effort-help-distinguish-deepfakes-real-evidence) project. NIST says there is no single technique for detecting deepfakes and that forensic laboratories vary in resources, experience, methods, and concerns. Its planned evaluation framework is meant to help examiners test a method's limitations, operational boundaries, and degradation on messy real-world media. NIST also expects methods to need frequent revalidation as generation techniques change.

That is a warning against treating “the detector said 92%” as a portable fact. A result belongs to a particular tool version, threshold, media type, test population, and processing history. Re-encoding, cropping, transcription, background noise, screenshots, and platform compression can make the file under review different from the conditions under which a method was evaluated. A percentage without those conditions is not an evidence statement.

NIST's broader [synthetic-content report](https://www.nist.gov/publications/reducing-risks-posed-synthetic-content-overview-technical-approaches-digital-content) separates provenance tracking, watermarking, metadata, and content-based detection. It also says digital transparency can contribute to trustworthiness without guaranteeing it. Authentic media can be presented out of context; synthetic media can arrive without a detectable label; metadata can be missing or inaccurate. The operational lesson is to use several kinds of evidence and state what each one can actually establish.

## Preserve the received artifact first

If the material may affect a legal, employment, safety, fraud, or security decision, involve the appropriate legal, human-resources, security, or forensic authority early. A general IT checklist is not a substitute for the collection rules that apply to a specific matter.

For an ordinary first response, make preservation boring and repeatable:

1. Save the original file as received. Do not edit, rename, enhance, transcode, or repeatedly upload that copy for testing.
2. Record the source channel, sender as presented, original filename, retrieval date and time with time zone, message or page URL when appropriate, and the person who collected it.
3. Calculate and record a cryptographic hash for the preserved copy. Use a separate working copy for inspection.
4. Preserve the surrounding message, email, page, headers, captions, and conversation that explain how the artifact was presented. A screenshot may help document appearance, but it is not a replacement for the native file and source context.
5. Restrict access according to the material's sensitivity, and record transfers or exports that matter to the investigation.

These steps do not prove that the depicted event occurred. They establish a stable baseline for the artifact that was actually received. The Scientific Working Group on Digital Evidence's [Best Practices for Digital Evidence Collection, SWGDE 18-F-002-2.0, version 2.0 (November 20, 2025)](https://www.swgde.org/documents/published-complete-listing/18-f-002-2-0/) recommends preserving a local static copy of electronically produced material, documenting its source, hashing the original data, creating a working copy and archive, and keeping contemporaneous collection notes. Its [Best Practices Regarding Data Integrity Within Digital Forensics, SWGDE 06-F-001-2.0, version 2.0 (December 7, 2026)](https://www.swgde.org/wp-content/uploads/2026/12/2026-12-07-Best-Practices-Regarding-Data-Integrity-Within-Digital-Forensics-06-F-001-2.0.pdf) likewise recommends hashing early and verifying the acquired dataset before analysis.

## Ask four different questions

The label “authentic” hides several decisions. I would keep four questions separate in the case record.

### 1. Is this the same artifact we received?

Compare the stored hash to the collection record and work only from a documented copy. This is an integrity question. A matching hash can show that the file has not changed since collection; it does not show that the file was truthful before collection.

### 2. What does the origin record support?

Inspect available metadata, delivery headers, platform records, device or account history, and Content Credentials. The [C2PA explainer](https://spec.c2pa.org/specifications/specifications/2.4/explainer/Explainer.html) describes a Content Credential as a cryptographically bound record of an asset's provenance, including possible assertions about origin, edits, and use of AI. It also states an important limit: a valid credential does not make a value judgment about whether the recorded claims are good or bad. It establishes that signed provenance information is associated with the asset and has not been tampered with under the applicable trust model.

Absence needs equal care. A missing Content Credential or stripped metadata is not proof of synthesis. Many legitimate capture, editing, export, and messaging paths do not produce or preserve those records. Record presence, validity, signer, assertions, and gaps separately.

### 3. What do content analyses support?

Run technical analysis on the working copy, retain the tool name and version, configuration, output, errors, and the exact file hash tested. Prefer a method that has been evaluated for the relevant medium and processing conditions. If a vendor provides only a score without a threshold rationale, validation set, error measures, or applicable limitations, treat the output as a lead rather than a conclusion.

Where consequences are high, a qualified examiner should decide which analyses are appropriate. Multiple tools that share training data or detection assumptions are not necessarily independent confirmation. Agreement can still reflect the same blind spot.

### 4. What corroborates the depicted event?

Look beyond the pixels or waveform. Original-device access, another recording, access-control data, public timing, a known call path, a direct confirmation through an independently obtained contact method, or contradictions in the surrounding account may change the decision. These sources need their own provenance and reliability assessment.

Corroboration is not a hunt for a story that feels right. Write down both confirming and disconfirming observations, unresolved gaps, and alternative explanations. A genuine recording can be clipped or miscaptioned; a synthetic clip can reproduce facts learned elsewhere. Content origin and event truth are related, but they are not identical.

## Match the decision to the evidence

The final record should not force every case into “real” or “fake.” Use a conclusion that reflects both evidence and consequence:

- **Preserved, analysis pending:** the received artifact and context are secured, but no authenticity conclusion is supported yet.
- **Provenance supported:** a validated origin record supports a stated source or edit history, within named limits.
- **Manipulation indicators observed:** one or more documented analyses found indicators, but the record does not yet establish who created the content or whether the depicted event occurred.
- **Corroborated for this decision:** independent evidence is sufficient for a named operational decision, even if every question about the media is not resolved.
- **Inconclusive:** the available evidence cannot support the proposed action at the required confidence.

Name the action beside the conclusion. Pausing a payment, preserving logs, escalating to counsel, issuing a public accusation, or disciplining an employee carry different costs of delay and error. A reversible safety step may be justified while authenticity remains unresolved; an irreversible judgment demands stronger evidence and authority.

The most useful change an IT leader can make now is not buying a detector. It is agreeing on an intake record before the next consequential clip arrives: who preserves the native artifact, where the hash and context are recorded, who may analyze a copy, when specialists or counsel take over, and which decisions require corroboration. A tested detector can be part of that process. It should never be mistaken for the process itself.

## Sources and review note

- [NIST: Guardians of Forensic Evidence announcement](https://www.nist.gov/news-events/news/2026/12/nist-initiates-effort-help-distinguish-deepfakes-real-evidence)
- [NIST AI 100-4: Reducing Risks Posed by Synthetic Content](https://www.nist.gov/publications/reducing-risks-posed-synthetic-content-overview-technical-approaches-digital-content)
- [C2PA: Content Credentials explainer](https://spec.c2pa.org/specifications/specifications/2.4/explainer/Explainer.html)
- [SWGDE: Best Practices for Digital Evidence Collection, SWGDE 18-F-002-2.0, version 2.0 (November 20, 2025)](https://www.swgde.org/documents/published-complete-listing/18-f-002-2-0/)
- [SWGDE: Best Practices Regarding Data Integrity Within Digital Forensics, SWGDE 06-F-001-2.0, version 2.0 (December 7, 2026)](https://www.swgde.org/wp-content/uploads/2026/12/2026-12-07-Best-Practices-Regarding-Data-Integrity-Within-Digital-Forensics-06-F-001-2.0.pdf)

Sources were reviewed on December 27, 2026. I am a Sr. Services Engineer at Viyu Network Solutions. I selected the question and made the editorial judgments; research and drafting were materially agent-assisted, and I reviewed the claims against the linked public sources. This article is a general first-response framework, not forensic or legal advice, and it does not describe Viyu systems, customers, controls, incidents, or internal methods.
