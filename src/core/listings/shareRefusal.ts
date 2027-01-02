import { SHARE_COMMAND } from "@shared/listingShare";
import type { OpenRefusalFacts } from "../forge";
import { asSentence, openLimitFacts } from "../orchestrator/openRefusalWords";

/** The project allows an account without write access this many open pull requests (docs/public-ci.md). */
export const NO_WRITE_OPEN_PULLS = 3;

/**
 * The share command's words when GitHub refuses to open the listing pull
 * request and the sign-in cannot write to the project and has open pull
 * requests there: the project's limit for accounts without write access is
 * the cause once that many are open, with the count to act on and how to
 * finish once one is freed or the account can write. Undefined when the
 * facts hold no such case.
 */
export function shareOpenLimitWords(
  place: string,
  message: string,
  facts: OpenRefusalFacts | undefined,
): string | undefined {
  const open = openLimitFacts(facts);
  if (!open) return undefined;
  const counting = open.pulls - open.drafts;
  // i18n-exempt: the share command's answer, served to a crewmate, never shown to a person
  const pulls = `${open.pulls} open pull request${open.pulls === 1 ? "" : "s"}`;
  // i18n-exempt: the share command's answer, served to a crewmate, never shown to a person
  const drafts = `${open.drafts} ${open.drafts === 1 ? "is a draft" : "are drafts"}`;
  // i18n-exempt: the share command's answer, served to a crewmate, never shown to a person
  const cause =
    counting >= NO_WRITE_OPEN_PULLS
      ? `This project allows accounts without write access at most ${NO_WRITE_OPEN_PULLS} open pull requests at a time (drafts not counted; only its admins can read the limit), and these already fill it.`
      : `GitHub can limit how many open pull requests an account without write access may have in a repository (this project allows ${NO_WRITE_OPEN_PULLS}, drafts not counted; only its admins can read the limit).`;
  // i18n-exempt: the share command's answer, served to a crewmate, never shown to a person
  return [
    `${place} refused to open the listing pull request: ${asSentence(message)}`,
    `This sign-in (${open.login}) cannot write to ${open.project} and has ${pulls} there (${drafts}).`,
    cause,
    `Merge or close one of those open pull requests, or get write access to the project, then run ${SHARE_COMMAND} finish again.`,
  ].join(" ");
}
