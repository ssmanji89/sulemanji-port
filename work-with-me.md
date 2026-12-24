---
layout: default
title: "Finish the app you started with AI"
description: "You started an app with an AI tool. Suleman Manji reviews it, fixes what will break with real users, puts it online on your accounts and hands it back. Free review, price by email."
permalink: /work-with-me/
work_with_me_form: true
hero_eyebrow: Independent practice
hero_title: "You started an app with AI. I make it work for your business."
hero_lede: "I review what you built, fix what will break with real users, put it online on your own accounts, and hand it back with plain instructions."
---

## What gets finished

- An operations portal for a team still working from spreadsheets.
- A dashboard over data the business already has.
- A booking, order or payment tool that works for real customers.

## How it works

1. Describe what you have and share a link to it. The review is free.
2. I read it and reply by email. If the work fits, that email gives you a price. Nothing is charged before you agree to it.
3. If you go ahead, the work happens in your own repository and accounts, and you receive a written summary of what changed and how it was tested.

Discussions happen by email. Calls are by appointment, on evenings and weekends.

## Who does the work

I am Suleman Manji, a services engineer with a background in identity, security and business systems. This is my own practice, separate from my employer. I build with AI coding agents and review every change before it reaches you. One example: a reservation and operations platform for an adventure club, built this way under my review.

## What not to send

Do not send passwords, keys, tokens or customer data. A link to the code is enough. Do not upload files here.

<form id="work-with-me-intake" class="intake-form" data-endpoint="{{ site.work_with_me_api_base }}/v1/intakes">
  <label class="form-field">Name <input name="name" required minlength="2" maxlength="120" autocomplete="name"></label>
  <label class="form-field">Email <input name="email" type="email" required maxlength="254" autocomplete="email"></label>
  <input type="hidden" name="contextType" value="professional">
  <fieldset class="workshop-category-choice"><legend>What are you finishing?</legend>
    <label><input type="radio" name="workshopCategory" value="finish_ai_built_app" checked> <strong>Finish an app built with AI</strong></label>
    <label><input type="radio" name="workshopCategory" value="dashboard_or_report"> <strong>Dashboard or report over existing data</strong></label>
    <label><input type="radio" name="workshopCategory" value="operations_portal_or_erp"> <strong>Operations portal, ERP or business process</strong></label>
    <label><input type="radio" name="workshopCategory" value="automation_or_integration"> <strong>Automation or connection between systems</strong></label>
    <label><input type="radio" name="workshopCategory" value="not_sure_other"> <strong>Not sure / Other</strong></label>
  </fieldset>
  <label class="form-field">What does your business do, and what must work first? <textarea name="problem" required minlength="40" maxlength="6000"></textarea></label>
  <label class="form-field">What would a finished result let you do? <textarea name="desiredOutcome" required minlength="20" maxlength="3000"></textarea></label>
  <label class="form-field">Which AI tools did you start with? <textarea name="aiToolsUsed" maxlength="300"></textarea></label>
  <label class="form-field">Link to what you built (repository or live address) <textarea name="sanitizedLinks" class="form-link" maxlength="2000" required></textarea></label>
  <label class="form-field">What have you tried so far? <textarea name="priorAttempts" maxlength="3000"></textarea></label>
  <label class="form-field">How did you hear about this?
    <select name="referralSource">
      <option value="" disabled selected>Choose one</option>
      <option value="search">Search or an AI answer</option>
      <option value="upwork">Upwork</option>
      <option value="reddit">Reddit</option>
      <option value="site_article">An article on this site</option>
      <option value="direct_email">An email from Suleman</option>
      <option value="other">Other</option>
    </select>
  </label>
  <input type="hidden" name="path" value="normal">
  <label><input type="checkbox" name="termsAccepted" required> <span>I accept the <a href="/work-with-me/terms">service terms</a> and <a href="/privacy">privacy notice</a>.</span></label>
  <input name="website" class="honeypot" tabindex="-1" autocomplete="off" aria-hidden="true">
  <input name="turnstileToken" type="hidden">
  <div class="turnstile-field">
    <div class="cf-turnstile" data-sitekey="{{ site.turnstile_site_key }}" data-size="flexible" data-callback="onWorkWithMeTurnstile" data-expired-callback="onWorkWithMeTurnstileExpired" data-error-callback="onWorkWithMeTurnstileExpired"></div>
  </div>
  <p id="intake-status" class="form-status" role="status" aria-live="polite"></p>
  <button class="btn btn-primary" type="submit">Describe what you have</button>
</form>

Free reviews are limited to ten a week. If this week is full, your submission is held for the following week and the confirmation tells you which week.
