import { useId, useState, type FocusEvent, type ReactNode } from "react";
import { usePigeon } from "../context";
import { Button } from "@/components/ui/button";
import { CONTEXT, optionAt } from "../focus";
import { ariaKeys, caps, whereOf } from "../keys";
import { shots } from "../pictures";
import { day } from "../text";
import type { Thread } from "../types.gen";
import { usePlan } from "../use-plan";
import { AnswerButton } from "./AnswerButton";
import { FieldHints, Hints } from "./Hints";
import { MoreIcon } from "./Icons";
import { NoteField } from "./NoteField";
import { choices, draftOf, inPart } from "../state";
import { Key } from "./Key";
import { Parts } from "./Parts";
import { Pictures } from "./Pictures";
import { Rows } from "./Rows";
import { Title } from "./Title";

/** After this long an update isn't "just now" any more. */
const JUST_NOW_MS = 5 * 60_000;

export function QuestionView({ thread }: { thread: Thread }) {
  const { pigeon, state, now } = usePigeon();
  const { settings } = state;
  const { question } = thread;
  const pictures = shots(question);
  const withoutPicture = question.options.filter((option) => !option.media);
  const { recommended } = choices(state, thread);
  const { ticked } = draftOf(state, thread);
  const hasParts = question.parts.length > 0;
  const asRows = question.several || withoutPicture.some((option) => option.explanation);
  const ownWords = question.options.length === 0 && !hasParts;
  // Several answers go out together, with a button of their own.
  const together = question.several || (hasParts && !inPart(state, thread));
  const buttons = together || (!asRows && withoutPicture.length > 0);
  const changedNow = now - (state.changedAt[thread.number] ?? 0) < JUST_NOW_MS;

  // Follows the focus: this is the one Cmd + Return would take, see use-keys.ts.
  const [focused, setFocused] = useState<string | null>(null);
  const meant = focused ?? recommended;
  const following = {
    onFocus: (event: FocusEvent) => setFocused(optionAt(event.target)),
    onBlur: () => setFocused(null),
  };

  const { plan, page, above, list, below } = usePlan(pictures.map((shot) => shot.media));

  return (
    <>
      <div
        ref={page}
        data-page
        // With very large text the note and buttons need most of the window. Then all of it scrolls.
        className="min-h-56 flex-1 overflow-y-auto px-10 small:px-5 narrow:overflow-visible"
        {...following}
      >
        <div ref={above} className="flow-root">
          <Title>{question.title}</Title>
          <p id={CONTEXT} className="max-w-[76ch] whitespace-pre-line">{question.context}</p>
          {thread.change !== null && (
            <p className="mt-3 rounded-field bg-muted px-4 py-[11px]">
              <b className="font-bold">{changedNow ? "Changed just now:" : "Changed:"}</b> {thread.change} Your click counts for
              this version.
            </p>
          )}
        </div>
        {pictures.length > 0 && <Pictures ref={list} question={question} shots={pictures} plan={plan} meant={meant} />}
        <div ref={below} className="flow-root">
          {question.text && (
            <section aria-label="Text to check" className="my-4 max-w-[47.5rem] rounded-field bg-muted px-4 py-3.5 whitespace-pre-line">
              {question.text}
            </section>
          )}
          {asRows && (
            <Rows
              label="Answers"
              options={withoutPicture}
              recommended={recommended}
              meant={meant}
              ticked={question.several ? ticked : undefined}
            />
          )}
          {hasParts && <Parts thread={thread} meant={meant} />}
          {ownWords && <NoteField thread={thread} withPictures={false} hints={false} big />}
          {question.facts.length > 0 && (
            <dl className="mt-[15px] mb-[13px] grid max-w-[47.5rem] grid-cols-[10rem_minmax(0,1fr)] rounded-field bg-muted px-4 py-2 narrow:grid-cols-[minmax(0,1fr)]">
              {question.facts.map(([name, value], i) => (
                <div key={i} className="contents">
                  <dt className="py-1.5 pr-3 text-muted-foreground narrow:pb-0">{name}</dt>
                  <dd className="py-1.5 narrow:pt-0">{value}</dd>
                </div>
              ))}
            </dl>
          )}
          {question.recommend && (
            <p className="max-w-[76ch]">
              <b className="font-bold text-recommend">{question.recommend.short}</b> {question.recommend.reason}
            </p>
          )}
          {question.details && (
            <Folded title="More details">
              <p className="mt-1 max-w-[76ch] whitespace-pre-line">{question.details}</p>
            </Folded>
          )}
          {thread.history.length > 0 && (
            <Folded title={thread.history.length === 1 ? "1 earlier message" : `${thread.history.length} earlier messages`}>
              <History thread={thread} />
            </Folded>
          )}
        </div>
      </div>
      <div data-footer className="@container shrink-0 px-10 pt-3 pb-4 small:px-5" {...following}>
        {!ownWords && <NoteField thread={thread} withPictures={pictures.length > 0} hints={buttons} />}
        {/* Always there and always as high. The toast may lie on top of its right end. */}
        <div className="mt-4 flex min-h-14 items-center">
          {together ? (
            <Button
              data-part-now={hasParts || undefined}
              variant="default"
              className={`pr-2.5 ${hasParts ? "glides" : ""}`}
              aria-keyshortcuts={ariaKeys("take", settings)}
              onClick={() => pigeon.send(null)}
            >
              {hasParts
                ? `Send all ${question.parts.length} answers`
                : ticked.length > 0
                  ? `Send ${ticked.length} of ${question.options.length}`
                  : "None of them"}
              <Key caps={caps("take", settings)} where={[...whereOf("take"), "note"]} />
            </Button>
          ) : buttons ? (
            <div role="group" aria-label="Answers" className="flex flex-wrap gap-2">
              {withoutPicture.map((option) => (
                <div key={option.id} data-option={option.id}>
                  <AnswerButton option={option} recommended={option.id === recommended} meant={option.id === meant} />
                </div>
              ))}
            </div>
          ) : ownWords ? (
            <FieldHints empty={!state.notes[thread.number]} />
          ) : (
            <Hints withPictures={pictures.length > 0} className="@max-[44rem]:hidden" />
          )}
        </div>
      </div>
    </>
  );
}

function Folded({ title, children }: { title: string; children: ReactNode }) {
  const [open, setOpen] = useState(false);
  const id = useId();
  return (
    <div className="mt-0.5">
      <button
        type="button"
        aria-expanded={open}
        aria-controls={open ? id : undefined}
        className="inline-flex min-h-6 items-center gap-1 rounded-[4px] text-muted-foreground hover:text-foreground"
        onClick={() => setOpen(!open)}
      >
        {title}
        <MoreIcon className={`size-3.5 ${open ? "rotate-90" : ""}`} />
      </button>
      {open && <div id={id}>{children}</div>}
    </div>
  );
}

function History({ thread }: { thread: Thread }) {
  const { picture, now } = usePigeon();
  return (
    <ol className="mt-1.5 mb-1 rounded-field bg-muted px-4 py-1.5">
      {thread.history.map((message, i) => (
        <li
          key={i}
          className="grid grid-cols-[6.875rem_minmax(0,1fr)_auto] gap-x-3.5 py-[7px] narrow:grid-cols-[minmax(0,1fr)_auto]"
        >
          <b className="font-bold">{message.from === "user" ? "You" : thread.question.session}</b>
          <div className="narrow:order-1 narrow:col-span-2">
            <p className="whitespace-pre-line">{message.text}</p>
            {message.media.some((media) => media.kind === "image") && (
              <div className="mt-[5px] flex flex-wrap gap-1.5">
                {message.media
                  .filter((media) => media.kind === "image")
                  .map((media, n) => (
                    <img
                      key={n}
                      src={picture(media.path)}
                      alt={media.alt}
                      className={`rounded-lg bg-background p-[3px] ${media.width > media.height ? "w-[78px]" : "w-[39px]"}`}
                    />
                  ))}
              </div>
            )}
          </div>
          <span className="text-muted-foreground">{day(message.at, now)}</span>
        </li>
      ))}
    </ol>
  );
}
