import * as m from "@shared/i18n/messages.generated";
import {
  LISTED_EACH_ROWS,
  LISTED_ROWS,
  LISTED_WORDS_MAX,
  type ListedOrder,
  type ListedRow,
} from "@shared/listings";
import { agoShown } from "@shared/recordBar";
import type React from "react";
import { Fragment, useEffect, useRef } from "react";
import { Button } from "../design/core/Button";
import { GroupedPills } from "../design/core/GroupedPills";
import { Input } from "../design/core/Input";
import { focusWithRing } from "../design/focus";
import { Chevron } from "./Chevron";
import { ListedSide, useListedStands } from "./ListedStands";
import { ROW_GAP, SECTION_GAP, SETTINGS_QUIET_TEXT, SectionLabel } from "./settingRows";
import type { Community } from "./useCommunity";
import "./communityLists.css";

/**
 * Settings, Community's Find (docs/personal-panels.md, "In Community"): the
 * public list as the first mate's computer keeps and searches it, a page at a
 * time, each row with its Add and opening the item's page (CommunityItem.tsx).
 */

type Kind = ListedRow["kind"];

export function CommunityLists({
  community,
  onOpen,
}: {
  community: Community;
  /** Opens an item's page. */
  onOpen: (item: ListedRow) => void;
}) {
  const { find, listsOlder } = community;
  const { question, answered, asking } = find;
  const field = useRef<HTMLInputElement>(null);
  const pills = useRef<HTMLDivElement>(null);
  const found = answered?.found;
  // The rows drawn answer this one, which trails a key just typed by one answer.
  const words = answered?.question.words.trim() ?? "";
  const { kind, order } = answered?.question ?? {};
  // A list with nothing to put in order needs no menu, and a home older than orders answers none.
  const orders =
    found?.orders && Math.max(found.shared.runbook, found.shared.panel) > 1 ? found.orders : [];
  const choose = (next: Kind) => {
    find.ask({ ...question, kind: next });
    field.current?.scrollIntoView({ block: "nearest" });
    const pill = pills.current?.querySelector<HTMLElement>(`input[value="${next}"]`);
    if (pill) focusWithRing(pill);
  };
  const long = found && Math.max(found.shared.runbook, found.shared.panel) > LISTED_EACH_ROWS;
  const nothing = words !== "" && found && found.found.runbook + found.found.panel === 0;
  const kinds: Kind[] = kind ? [kind] : ["runbook", "panel"];
  const listOf = (one: Kind) => (
    <SharedList
      kind={one}
      rows={found?.rows.filter((row) => row.kind === one) ?? []}
      total={found?.found[one] ?? 0}
      alone={kind !== undefined}
      order={order ?? (words === "" ? "newest" : "best")}
      onOpen={onOpen}
      onChanged={community.changed}
      onAll={() => choose(one)}
      onMore={() => void find.more()}
      empty={
        !found || found.readAt === null
          ? asking
            ? m.communityReading()
            : m.communityNotRead()
          : one === "runbook"
            ? m.communityNoRunbooks()
            : m.communityNoPanels()
      }
    />
  );
  return (
    <div data-community-lists="" aria-busy={asking}>
      <Input
        ref={field}
        type="search"
        aria-label={m.communityFind()}
        placeholder={m.communityFind()}
        autoComplete="off"
        spellCheck={false}
        maxLength={LISTED_WORDS_MAX}
        data-community-find=""
        value={question.words}
        onChange={(event) => {
          find.ask({ ...question, words: event.currentTarget.value });
          // Typing after scrolling away brings back only the letters, which cuts the field in half.
          event.currentTarget.scrollIntoView({ block: "nearest" });
        }}
        onKeyDown={(event) => {
          if (event.key !== "Escape" || question.words === "" || event.nativeEvent.isComposing)
            return;
          event.preventDefault();
          event.stopPropagation();
          find.ask({ ...question, words: "" });
        }}
      />
      {listsOlder === null ? (
        <CommunityNotice community={community} leavesFocusTo={() => field.current} />
      ) : (
        <p role="status" data-community-notice="older" style={LINE}>
          {m.communityUpdateThere({ computer: listsOlder })}
        </p>
      )}
      {listsOlder === null && (long || question.kind || orders.length > 0) && (
        <div ref={pills} className="fm-shared-asks">
          {(long || question.kind) && (
            <GroupedPills
              name={m.communityWhichKind()}
              htmlName="community-kind"
              value={question.kind ?? "all"}
              options={[
                { value: "all", label: m.communityAllKinds() },
                { value: "runbook", label: m.communityRunbooks() },
                { value: "panel", label: m.communityPanels() },
              ]}
              onChange={(next) => {
                const { kind: _kind, ...rest } = question;
                find.ask({ ...rest, ...(next === "all" ? {} : { kind: next }) });
              }}
            />
          )}
          {orders.length > 0 && (
            <label className="fm-shared-order">
              {m.communityOrder()}
              <select
                data-community-order=""
                value={question.order ?? "newest"}
                onChange={(event) => {
                  const next = event.target.value as ListedOrder;
                  const { order: _order, ...rest } = question;
                  find.ask({ ...rest, ...(next === "newest" ? {} : { order: next }) });
                }}
              >
                {orders.map((one) => (
                  <option key={one} value={one}>
                    {orderWords(one, question.words.trim() !== "")}
                  </option>
                ))}
              </select>
            </label>
          )}
        </div>
      )}
      {listsOlder !== null ? null : nothing ? (
        <p role="status" data-community-none="" style={LINE}>
          {kind === undefined
            ? m.communityNoMatch({ words })
            : kind === "runbook"
              ? m.communityNoMatchRunbooks({ words })
              : m.communityNoMatchPanels({ words })}
        </p>
      ) : (
        kinds.map((one) => {
          if (words !== "" && found?.found[one] === 0) return null;
          const box = { className: "fm-shared-list", style: { marginTop: SECTION_GAP } };
          return one === "runbook" ? (
            <div key={one} data-setting="community-runbooks" {...box}>
              {listOf(one)}
            </div>
          ) : (
            <div key={one} data-setting="community-panels" {...box}>
              {listOf(one)}
            </div>
          );
        })
      )}
    </div>
  );
}

/** An order's name; Best match takes Newest's place while words are typed. */
function orderWords(order: ListedOrder, searched: boolean): string {
  if (order === "added") return m.communityOrderAdded();
  if (order === "updated") return m.communityOrderUpdated();
  return searched ? m.communityOrderBest() : m.communityOrderNewest();
}

export const LINE: React.CSSProperties = {
  margin: `${ROW_GAP} 0 0`,
  color: SETTINGS_QUIET_TEXT,
  fontSize: "var(--text-sm)",
};

/** Why the list may not be the newest, with the way to ask again; nothing while it is. */
export function CommunityNotice({
  community,
  leavesFocusTo,
}: {
  community: Community;
  /** Where focus goes from Try again: the notice, and the button in it, go once the list is read. */
  leavesFocusTo: () => HTMLElement | null | undefined;
}) {
  const { find, listsOlder, read } = community;
  if (listsOlder !== null) return null;
  const { answered, failed, asking } = find;
  const state = failed ? "out-of-reach" : answered?.found.state;
  if (state !== "out-of-reach" && state !== "unreadable") return null;
  const readAt = answered?.found.readAt ?? null;
  return (
    <div
      role="status"
      data-community-notice={state}
      style={{ ...LINE, display: "flex", flexWrap: "wrap", alignItems: "center", gap: ROW_GAP }}
    >
      <span style={{ flex: "1 1 240px" }}>
        {state === "unreadable"
          ? m.communityUnreadable()
          : readAt === null
            ? m.communityOutOfReachNever()
            : m.communityOutOfReach({ ago: agoShown(readAt, Date.now()) })}
      </span>
      <Button
        size="sm"
        variant="secondary"
        pending={asking}
        disabled={asking}
        onClick={() => {
          const to = leavesFocusTo();
          if (to) focusWithRing(to);
          void read();
        }}
      >
        {m.communityTryAgain()}
      </Button>
    </div>
  );
}

function SharedList({
  kind,
  rows,
  total,
  alone,
  order,
  onOpen,
  onChanged,
  onAll,
  onMore,
  empty,
}: {
  kind: Kind;
  rows: ListedRow[];
  /** How many of this kind are found, drawn or not. */
  total: number;
  /** The one kind the person chose, read a page at a time. */
  alone: boolean;
  order: DrawnOrder;
  onOpen: (item: ListedRow) => void;
  onChanged: () => Promise<unknown>;
  onAll: () => void;
  onMore: () => void;
  /** What stands in for the rows when there are none. */
  empty: string;
}) {
  const box = useRef<HTMLElement>(null);
  const drawnBefore = useRef<number | null>(null);
  useEffect(() => {
    if (drawnBefore.current === null || rows.length <= drawnBefore.current) return;
    const door = box.current?.querySelectorAll<HTMLElement>(".fm-shared-open")[drawnBefore.current];
    drawnBefore.current = null;
    if (door) focusWithRing(door);
  });
  const name = kind === "runbook" ? m.communityRunbooks() : m.communityPanels();
  const left = total - rows.length;
  return (
    <section ref={box} aria-label={name}>
      <SectionLabel>{headingOf({ kind, total, alone, order }) ?? name}</SectionLabel>
      {rows.length === 0 ? (
        <p style={{ ...LINE, margin: 0 }}>{empty}</p>
      ) : (
        <ul
          style={{
            listStyle: "none",
            margin: 0,
            padding: 0,
            display: "flex",
            flexDirection: "column",
            gap: ROW_GAP,
          }}
        >
          {rows.map((row) => (
            <SharedRow
              key={row.id}
              listing={row}
              onOpen={() => onOpen(row)}
              onChanged={onChanged}
            />
          ))}
        </ul>
      )}
      {left > 0 && (
        <Button
          size="sm"
          variant="ghost"
          style={{ marginTop: ROW_GAP }}
          onClick={() => {
            if (!alone) return onAll();
            drawnBefore.current = rows.length;
            onMore();
          }}
        >
          {alone
            ? m.communityShowMoreCount({ count: Math.min(left, LISTED_ROWS) })
            : kind === "runbook"
              ? m.communityShowAllRunbooks({ count: total })
              : m.communityShowAllPanels({ count: total })}
        </Button>
      )}
    </section>
  );
}

/** The order the drawn rows are in; `best` is the best match for the words typed. */
type DrawnOrder = ListedOrder | "best";

const HEADINGS: Record<Exclude<DrawnOrder, "best">, Record<Kind, () => string>> = {
  newest: { runbook: m.communityNewestRunbooks, panel: m.communityNewestPanels },
  added: { runbook: m.communityMostAddedRunbooks, panel: m.communityMostAddedPanels },
  updated: { runbook: m.communityUpdatedRunbooks, panel: m.communityUpdatedPanels },
};

const COUNTED: Record<DrawnOrder, Record<Kind, (input: { count: number }) => string>> = {
  best: { runbook: m.communityRunbooksBest, panel: m.communityPanelsBest },
  newest: { runbook: m.communityRunbooksNewest, panel: m.communityPanelsNewest },
  added: { runbook: m.communityRunbooksAdded, panel: m.communityPanelsAdded },
  updated: { runbook: m.communityRunbooksUpdated, panel: m.communityPanelsUpdated },
};

/** What the rows under it are and in which order, or nothing when the kind's name alone says it. */
function headingOf({
  kind,
  total,
  alone,
  order,
}: {
  kind: Kind;
  total: number;
  alone: boolean;
  order: DrawnOrder;
}): string | undefined {
  if (total === 0) return undefined;
  if (alone) return COUNTED[order][kind]({ count: total });
  return order === "best" ? undefined : HEADINGS[order][kind]();
}

/** What a runbook holds, a kind it has none of left out. */
function factsOf({ holds }: ListedRow): string[] {
  return [
    ...(holds?.skills ? [m.communitySkillCount({ count: holds.skills })] : []),
    ...(holds?.cardParts ? [m.communityPartCount({ count: holds.cardParts })] : []),
    ...(holds?.panels ? [m.communityPanelCount({ count: holds.panels })] : []),
  ];
}

function SharedRow({
  listing,
  onOpen,
  onChanged,
}: {
  listing: ListedRow;
  onOpen: () => void;
  onChanged: () => Promise<unknown>;
}) {
  const { control, error, box } = useListedStands(listing, onChanged);
  const facts = factsOf(listing);
  return (
    <li ref={box} data-setting-row="" data-shared-item={listing.id} className="fm-shared-row">
      <button type="button" className="fm-shared-open" data-shared-open="" onClick={onOpen}>
        <Chevron />
        <span className="fm-shared-who">
          <bdi className="fm-shared-name">{listing.name}</bdi>{" "}
          <span className="fm-shared-by">
            {m.communityBy({ author: listing.author, version: listing.version })}
          </span>
        </span>{" "}
        <span className="fm-shared-line">
          <bdi>{listing.description}</bdi>
          {facts.length > 0 && (
            <>
              {" "}
              <span className="fm-shared-facts" data-shared-facts="">
                {facts.map((fact) => (
                  <Fragment key={fact}>
                    <span>{fact}</span>{" "}
                  </Fragment>
                ))}
              </span>
            </>
          )}
        </span>
      </button>
      <ListedSide adds={listing.adds}>{control}</ListedSide>
      {error && (
        <div style={{ flex: "0 0 100%", paddingInlineStart: 18, paddingBlockEnd: 14 }}>{error}</div>
      )}
    </li>
  );
}
