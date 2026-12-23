import type { DiscoveryMessageRequest } from "../integrations/gmail";

export interface AcknowledgementInput {
  caseId: string;
  to: string;
  name: string;
  reviewPosition: number;
  reviewWeekOf: string;
  waitlisted: boolean;
}

export const intakeAcknowledgement = (
  input: AcknowledgementInput,
): DiscoveryMessageRequest => {
  const when = input.waitlisted
    ? `The reviews for this week are full, so yours is slot ${input.reviewPosition} in the week of ${input.reviewWeekOf}.`
    : `Your review slot is ${input.reviewPosition} in the week of ${input.reviewWeekOf}.`;

  return {
    caseId: input.caseId,
    to: input.to,
    subject: input.waitlisted
      ? `Your submission to Suleman Manji: review slot ${input.reviewPosition}, week of ${input.reviewWeekOf}`
      : `Your submission to Suleman Manji: review slot ${input.reviewPosition}`,
    bodyText: [
      `Hello ${input.name},`,
      "",
      "Thank you. Your description and your link were received.",
      "",
      when,
      "The review is free. If the work fits, you receive a price by email before anything is charged.",
      "If anything must change before then, reply to this email.",
      "",
      "Calls are by appointment, on evenings and weekends.",
      "Do not send passwords, keys or customer data. If something was shared that should not have been, say so in your reply.",
      "",
      "Suleman Manji",
    ].join("\n"),
  };
};
