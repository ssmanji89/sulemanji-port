---
writing_schema: 2
layout: writing-article
title: "Microsoft 365 companion app retirement is a search-path migration"
description: Prepare for Microsoft 365 companion app retirement by mapping search habits, stopping redeployment, testing alternatives, and proving removal.
permalink: /notes/companion-app-retirement-search-path-migration
published: true
published_on: "2026-12-02"
publication_family: technical-guide
commercial_intent: none
disclosure_required: false
time_horizon: timely
reader: msp-engineer
topics:
  - microsoft-365
  - service-operations
---

Microsoft 365 companion app retirement is a search-path migration, not just an uninstall. Microsoft says the Calendar, People, and Files companions will be nonfunctional before December 16, 2026, but removing the package does not prove that users can still find a meeting, person, or file through a replacement path.

I work as a Sr. Services Engineer at Viyu Network Solutions. I developed this guide with agent-assisted research and checked it against the public Microsoft sources linked below. It does not describe Viyu systems, products, customers, controls, or operating practices.

The useful question for an MSP engineer is: **what evidence should close a companion-app retirement change?** My answer is a four-part record: installation sources are disabled, managed packages are absent, important search journeys work through named alternatives, and unresolved devices or workflows have owners.

## Why is companion app retirement more than an uninstall?

The companions compressed several user journeys into the Windows taskbar. Calendar exposed upcoming events, meeting search, join links, and quick actions. People supported directory search, org-chart navigation, profile details, availability, and shared-file views. Files offered recent items, content search, filters, previews, sharing, and a path back to the file location. Microsoft's [companion overview](https://support.microsoft.com/en-us/microsoft-365-companions/get-started-with-microsoft-365-companions) documents those behaviors.

Microsoft lists Outlook and Teams as alternatives for calendar and people information. It lists Windows Search, File Explorer, SharePoint, OneDrive, Word, Excel, and PowerPoint for files. Those are valid destinations, but the list does not establish which destination matches a particular user's task, permissions, device, or search habit.

A useful migration therefore begins with verbs, not application names. Record whether a user needs to find the next meeting, join it, locate a colleague by role, inspect an org chart, recover a recently edited file, search inside file contents, preview a result, or share it. Then name and test the replacement path for each important verb.

This distinction keeps communication honest. Microsoft says files, calendar events, and contacts remain in Microsoft 365 services rather than in the companion apps. The retirement does not delete that service data. A preserved record is not the same as a preserved way to find and use it.

## Which installation paths must you close?

Microsoft identifies three ways the companions may have arrived: automatic installation through Microsoft 365 Apps updates, deployment through Intune or another software-distribution tool, and direct installation by users. A removal plan that checks only one console can miss the other two paths.

Start by disabling sources that can put the package back. Clear the automatic-installation setting in the Microsoft 365 Apps admin center, remove Required and Available assignments from Intune when they exist, and remove installer links or instructions from software catalogs and documentation. Microsoft's [retirement guidance](https://learn.microsoft.com/en-us/microsoft-365-apps/companions/companion-app-retirement) warns that an Intune Required assignment can reinstall the companions after removal.

Separate managed and unmanaged devices in the plan. Administrators can deploy Microsoft's removal script or an equivalent approved method to managed devices. Users of unmanaged devices need instructions and a way to report failure. Do not treat the managed-device report as coverage for devices the organization cannot query.

The order matters: stop installation, communicate the change, remove the apps, and then monitor. Removing first can create a loop in which policy restores the package, while communicating first without a tested alternative can move the failure from software deployment to the help desk.

## How should you test the replacement paths?

Choose a small set of representative journeys rather than asking whether every Microsoft 365 application opens. The test should use the account, device type, permissions, and information shape that make the journey meaningful.

| Journey | Replacement test | Evidence to retain |
| --- | --- | --- |
| Find and join a meeting | Locate the same event in Outlook or Teams and open its join path | Account, device, event type, result, and time |
| Find a person | Locate a colleague using the terms people actually remember, then reach the needed profile or contact action | Query shape, destination, expected detail, and result |
| Recover a file | Find a known recent or shared file through the chosen Windows or Microsoft 365 path | File location, search clue, permissions, and result |
| Share or open a result | Complete the next action after discovery instead of stopping at a search result | Link or open behavior, recipient boundary, and result |

Test low-frequency but consequential cases deliberately. A recent file is easy to find during a pilot; an older shared document remembered only by a phrase or colleague may expose a missing search path. A meeting visible today does not prove that delegated calendars, recurring events, or another account behave the same way.

Keep a failed journey separate from a failed uninstall. The first is a workflow gap; the second is a device-state gap. They may have different owners and fixes, and combining them into one pass rate makes both harder to act on.

This is the same evidence discipline used in a [Microsoft 365 validation ring](/notes/targeted-release-retirement-validation-ring): assigned intent, observed delivery, and successful work are separate observations. It also follows the broader rule that [work should outlast the agent session](/notes/work-outlasts-agent-session).

## What should count as removal evidence?

Microsoft's published PowerShell script removes provisioned packages for future users, removes existing user registrations, and reconciles a package-specific inventory entry. It then queries those states again and exits with an error if packages remain. That is a stronger pattern than treating a command's launch or a management-console assignment as proof of final state.

If Intune runs the script, preserve device-level execution results and investigate the devices that do not report success. Microsoft's [Intune PowerShell guidance](https://learn.microsoft.com/en-us/intune/device-management/tools/run-powershell-scripts-windows) says failed scripts receive three retries on consecutive management-extension check-ins and do not run again unless the script or policy changes. A stale or missing report therefore needs a disposition; it is not evidence of absence.

For each in-scope managed device, record the last check-in, removal result, remaining package state, and exception owner. For unmanaged devices, record the population you can identify, the instructions sent, the confirmation method, and the limit of your visibility. Avoid converting “not reported” into “not installed.”

The local-data statement also needs precision. Microsoft's support page says the companions cache limited enterprise data on the Windows device and that uninstalling removes the related stored files. Microsoft separately says the underlying files, events, and contacts remain in Microsoft 365 services. Those claims describe two different data locations and should not be collapsed into “the apps store nothing” or “uninstall deletes the data.”

## What should close the change?

Close the change only when the evidence supports both device state and user continuity. A concise acceptance record can require five checks:

1. Every known automatic, managed, catalog, and user-driven installation path has a named disposition.
2. In-scope managed devices report the package and provisioning states expected after removal.
3. Representative calendar, people, and file journeys succeed through documented alternatives.
4. Unmanaged devices, offline devices, failed scripts, and untested workflows remain visible as exceptions with owners.
5. User communication names the replacement path by task and gives a support route for failures.

Do not wait for December 16 to learn whether the alternative is intelligible. Microsoft says the apps may disappear sooner when an organization removes them, and it says fixes, including security fixes, are no longer provided during the retirement period. That makes an early, bounded removal ring more useful than a last-day tenant-wide uninstall.

The durable lesson is broader than these three apps. Product retirement work is complete when the old entry point is gone, the replacement journey works, and the remaining uncertainty is named. Package absence proves only the first of those outcomes.

*Primary Microsoft sources reviewed December 2, 2026. Retirement dates, portal navigation, script behavior, and replacement experiences can change. Recheck the retirement page, current Microsoft documentation, and tenant-specific Message center notices before acting.*
