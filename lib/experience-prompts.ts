/**
 * Prompts for the "from working on these systems" section of a guide.
 *
 * Why this exists. The guides were drafted from computed figures, and it shows:
 * they are accurate and they read as though anyone could have written them. The
 * one thing a reviewer cannot get from a generic source is first-hand
 * knowledge, and the author has twelve years of it.
 *
 * What these prompts are careful about. That experience is as an engineer who
 * built systems for banks, insurers, property and investment firms. It is not
 * experience as a lender, an underwriter or an adviser, and a prompt that
 * invited a claim to be one would be inviting a false credential onto a page
 * that gives people money figures. So every question here asks about something
 * an engineer would genuinely have seen: how a system computes a figure, where
 * an edge case lives, what a process looks like from the inside.
 *
 * Nothing here is published. These appear only in the admin editor, as
 * questions. The public page renders the section only once something has been
 * written into it — never a placeholder.
 */

export interface ExperiencePrompt {
  /** What to think about, phrased as questions rather than instructions. */
  questions: string[];
}

/**
 * The guides closest to the author's domain, in the order worth doing them.
 *
 * Chosen for fit, not traffic: these are the ones where "how does this actually
 * work behind the screen" is a question the author can answer from the inside.
 */
export const PRIORITY_GUIDES: Record<string, ExperiencePrompt> = {
  "when-to-prepay-a-home-loan": {
    questions: [
      "How does a loan system actually apply a part-payment — does it default to cutting the tenure or the EMI, and on what date does it post against interest accrual?",
      "Is interest computed daily or monthly on the reducing balance in the systems you worked on, and does that change what a prepayment is worth?",
      "What did you see go wrong or surprise people around prepayment — posting delays, the wrong mode applied, a minimum amount?",
    ],
  },

  "home-loan-balance-transfer-worth-it": {
    questions: [
      "What happens operationally in a balance transfer — foreclosure letter, closing the old account, the gap between sanction and disbursal?",
      "Where do these usually stall or take longer than people expect?",
      "Which costs and documents catch people out that the headline rate comparison never shows?",
    ],
  },

  "lowest-interest-rate-is-not-cheapest-loan": {
    questions: [
      "Where are fees and charges configured in the products you built, and which are easy to miss on a sanction letter?",
      "Have you seen a case where the headline rate and the real cost pointed in opposite directions?",
      "What would you tell a friend to check on the offer document before comparing two lenders?",
    ],
  },

  "processing-fee-gst-and-the-real-cost": {
    questions: [
      "How is the fee base defined in practice — sanctioned amount or disbursed amount — and how do floors and caps interact with it on smaller loans?",
      "Is the fee deducted from the disbursal or added to the loan, and does that change how much interest a borrower pays on it?",
      "What in this area do borrowers consistently not realise until the money arrives short?",
    ],
  },

  "what-happens-if-you-miss-an-emi": {
    questions: [
      "How do auto-debit mandates and bounce handling work behind the scenes — presentment timing, retries, when a failure is recorded?",
      "When does a missed payment actually become a credit bureau record, and how does that reporting cycle work from the inside?",
      "What would you tell someone to ask their lender before they are ever in this position?",
    ],
  },

  "what-your-credit-score-is-worth-in-rupees": {
    questions: [
      "How do lending systems use a bureau score in pricing — rate bands, cut-offs, grids — and how coarse are they?",
      "What have you seen about how a small score difference does or does not move the offered rate?",
      "What is the most common misunderstanding about the score that you have run into?",
    ],
  },

  "how-much-home-loan-can-i-afford": {
    questions: [
      "How does an eligibility engine compute the obligation ratio — which existing loans and cards are counted, and how is variable income treated?",
      "Where do an applicant's own estimates and the system's number most often diverge?",
      "What do people leave out of their own affordability maths that you have seen matter?",
    ],
  },

  "joint-home-loan-what-it-buys": {
    questions: [
      "How are co-applicants modelled — whose income is counted, how, and what happens to the record if one of them exits?",
      "On the property side, what have you seen go wrong when ownership share and loan share do not match?",
      "What do couples or family members tend to underestimate when they agree to be on a loan together?",
    ],
  },
};

export function experiencePromptFor(slug: string): ExperiencePrompt | null {
  return PRIORITY_GUIDES[slug] ?? null;
}

export function isPriorityGuide(slug: string): boolean {
  return slug in PRIORITY_GUIDES;
}

/**
 * Below this a section is a sentence, not experience. Used only to colour a
 * word counter in the editor — it never blocks a save, because whether
 * something is worth publishing is the author's call, not the code's.
 */
export const EXPERIENCE_TARGET_WORDS = 120;
