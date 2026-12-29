import { useLayoutEffect, useRef, useState, type MouseEvent } from "react";
import { usePigeon } from "../context";
import { EARLIER, TITLE } from "../focus";
import { caps } from "../keys";
import { isPixelArt, shots, type Shot } from "../pictures";
import { looksBack, TOO_SOON_MS } from "../state";
import { textsOf, type TextOption } from "../texts";
import { chosenWords, clock, day, partSaid, said } from "../text";
import type { Answer, Media, Option, Question, Round, Thread } from "../types.gen";
import { Edge } from "./Edge";
import { Details, Draft, Facts } from "./Extras";
import { Folded } from "./Folded";
import { CheckIcon, HistoryIcon, MoreIcon } from "./Icons";
import { Key } from "./Key";
import { Button } from "./ui/button";
import { EarlierVideo } from "./Video";

/** px. As far apart two clicks may be and still be one double click. */
const SAME_PLACE = 12;

/** Back to the question. The second of two clicks would land on whatever lies there now: an answer, a picture, the list. It goes nowhere. */
function useBack() {
  const { pigeon } = usePigeon();
  return ({ detail, clientX, clientY }: MouseEvent) => {
    pigeon.dispatch({ type: "lookBack", on: false, pressedAt: Date.now() });
    // A click with the keyboard has no count and no place.
    if (detail === 0) return;
    const stop = new AbortController();
    const swallow = (event: globalThis.MouseEvent) => {
      if (Math.hypot(event.clientX - clientX, event.clientY - clientY) >= SAME_PLACE) return;
      event.preventDefault();
      event.stopImmediatePropagation();
    };
    // The press too: it is what moves the focus. Only a click with the keyboard has no count.
    addEventListener("pointerdown", swallow, { capture: true, signal: stop.signal });
    addEventListener("mousedown", swallow, { capture: true, signal: stop.signal });
    addEventListener("click", (event) => event.detail > 0 && swallow(event), { capture: true, signal: stop.signal });
    setTimeout(() => stop.abort(), TOO_SOON_MS);
  };
}

/** Says that the question came back, and leads to what was answered before. Without earlier answers there is none. */
export function EarlierButton({ thread }: { thread: Thread }) {
  const { pigeon, state } = usePigeon();
  const back = useBack();
  const count = thread.rounds.length;
  if (count === 0) return null;
  const on = looksBack(state);
  return (
    <button
      id={EARLIER}
      type="button"
      aria-expanded={on}
      // As high as it can be without making the line higher. What can be pressed goes a bit further.
      className="pressable relative -my-1 inline-flex min-h-7 items-center gap-1.5 rounded-full bg-muted px-2.5 text-small font-medium before:absolute before:-inset-1 hover:bg-secondary hover:text-foreground aria-expanded:bg-secondary aria-expanded:text-foreground"
      // A click with the keyboard has no count.
      onClick={(event) => (on ? back(event) : pigeon.dispatch({ type: "lookBack", on: true, byKey: event.detail === 0 }))}
    >
      <HistoryIcon />
      {count} earlier {count === 1 ? "answer" : "answers"}
    </button>
  );
}

/** How it came to the open question: every round, the oldest first, and "Now" at the end. One of them is open. */
export function EarlierPage({ thread, waiting }: { thread: Thread; waiting: boolean }) {
  const { state, now } = usePigeon();
  const back = useBack();
  const rounds = thread.rounds.toReversed();
  const [open, setOpen] = useState<number | null>(rounds.length - 1);
  const list = useRef<HTMLOListElement>(null);
  /** Where the clicked line was, so that it stays under the pointer when another one above it closes. */
  const kept = useRef<{ line: Element; top: number } | null>(null);

  // The newest one as far as it fits, but always its first line.
  useLayoutEffect(() => {
    const newest = list.current!.children[rounds.length - 1]!;
    newest.scrollIntoView({ block: "nearest" });
    newest.querySelector("button")!.scrollIntoView({ block: "nearest" });
  }, []);

  useLayoutEffect(() => {
    if (!kept.current) return;
    const { line, top } = kept.current;
    kept.current = null;
    const off = () => line.getBoundingClientRect().top - top;
    line.closest("[data-page]")!.scrollTop += off();
    // In one column the window scrolls.
    scrollBy({ top: off(), behavior: "instant" });
  }, [open]);

  return (
    <>
      <div className="shrink-0 px-10 pt-2 pb-2 small:px-5 narrow:sticky narrow:top-0 narrow:z-10 narrow:bg-background">
        <Button className="pr-2.5 pl-3 text-left small:pr-2.5" onClick={back}>
          <MoreIcon className="size-3.5 rotate-180" />
          {waiting ? "Back to the open question" : "Back to the last answer"}
          <Key caps={caps("close", state.settings)} />
        </Button>
      </div>
      <section
        id={TITLE}
        tabIndex={-1}
        data-page
        aria-label={`Earlier answers to “${thread.question.title}”`}
        className="scrolls @container relative min-h-0 flex-1 scroll-py-4 overflow-y-auto px-10 pb-8 outline-none small:px-5 narrow:scroll-mt-14 narrow:overflow-visible narrow:[&_:is(button,video)]:scroll-mt-20"
      >
        <Edge side="top" className="narrow:hidden!" />
        <h1 className="sr-only">Earlier answers</h1>
        <ol ref={list} aria-label="All answers, the oldest first" className="max-w-[56rem] pt-1">
          {rounds.map((round, i) => (
            <Step key={round.answer.revision} when={day(round.answer.at, now)} at={round.answer.at} open={i === open}>
              <button
                type="button"
                aria-expanded={i === open}
                className={LINE}
                onClick={(event) => {
                  kept.current = { line: event.currentTarget, top: event.currentTarget.getBoundingClientRect().top };
                  setOpen(i === open ? null : i);
                }}
              >
                <Said title={round.question.title} question={round.question} answer={round.answer} open={i === open} />
                {i !== open && <Small round={round} />}
                <MoreIcon className={`size-3.5 text-muted-foreground ${i === open ? "rotate-90" : ""}`} />
              </button>
              {i === open && <Whole round={round} />}
            </Step>
          ))}
          <Step when={waiting ? "Now" : day(thread.answer?.at ?? thread.askedAt, now)} last>
            <button type="button" className={LINE} onClick={back}>
              {!waiting && thread.answer ? (
                <Said title={thread.question.title} question={thread.question} answer={thread.answer} open={false} />
              ) : (
                <span className="min-w-0 flex-1 wrap-break-word">
                  <span className="block font-semibold">{thread.question.title}</span>
                  <span className="line-clamp-2 text-muted-foreground">{thread.question.context}</span>
                </span>
              )}
              <span className="shrink-0 text-small text-muted-foreground">Go back</span>
            </button>
          </Step>
        </ol>
        <Edge side="bottom" className="narrow:hidden!" />
      </section>
    </>
  );
}

const LINE = "pressable -ml-2.5 flex w-[calc(100%+0.625rem)] items-center gap-3 rounded-field px-2.5 py-1.5 text-left hover:bg-muted";

type StepProps = { when: string; at?: string; open?: boolean; last?: boolean; children: React.ReactNode };

/** A point on the way, with its day on the left. Where that leaves too little room, the day stands above. */
const Step = ({ when, at, open = false, last = false, children }: StepProps) => (
  <li
    className={`relative grid grid-cols-[4.5rem_0.625rem_minmax(0,1fr)] gap-x-4 @max-[34rem]:grid-cols-[0.625rem_minmax(0,1fr)] ${last ? "" : "pb-2"}`}
  >
    <span className={`pt-2 text-right text-small @max-[34rem]:col-start-2 @max-[34rem]:text-left ${last ? "font-semibold" : "text-muted-foreground"}`}>
      {when}
      {open && at && <span className="block @max-[34rem]:inline"><span className="hidden @max-[34rem]:inline">, </span>{clock(at)}</span>}
    </span>
    <span aria-hidden className="relative @max-[34rem]:col-start-1 @max-[34rem]:row-span-2 @max-[34rem]:row-start-1">
      {!last && <span className="absolute top-4 -bottom-6 left-1/2 w-0.5 -translate-x-1/2 bg-secondary" />}
      <span
        className={`absolute top-[0.8125rem] size-2.5 rounded-full ${last ? "border-2 border-foreground bg-background" : open ? "bg-foreground" : "bg-muted-foreground"}`}
      />
    </span>
    <div className="min-w-0 @max-[34rem]:col-start-2">{children}</div>
  </li>
);

/** What was asked, small, and what the user said to it. Closed it is cut after two lines. */
function Said({ title, question, answer, open }: { title: string; question: Question; answer: Answer; open: boolean }) {
  const chosen = chosenWords(question, answer);
  const { note } = answer;
  return (
    <span className="min-w-0 flex-1 wrap-break-word">
      <span className="block text-small text-muted-foreground">{title}</span>
      {open ? (
        <>
          {chosen && <span className="block font-semibold">{chosen}</span>}
          {note && <span className={`block max-w-[76ch] whitespace-pre-line ${chosen || note.length > 80 ? "" : "font-semibold"}`}>“{note}”</span>}
        </>
      ) : (
        <span className="line-clamp-2 font-semibold">
          {said(chosen, note)}
        </span>
      )}
    </span>
  );
}

/** The chosen picture, for finding a round again. What it shows is said beside it. */
function Small({ round }: { round: Round }) {
  const media = round.question.options.find((o) => o.id === round.answer.option)?.media;
  const { picture } = usePigeon();
  if (media?.kind !== "image") return null;
  return (
    <span className="grid size-[42px] shrink-0 place-items-center overflow-hidden rounded-[0.75rem] bg-secondary">
      <img src={picture(media.path)} alt="" className={`size-full ${isPixelArt(media) ? "object-contain p-1" : "object-cover"}`} />
    </span>
  );
}

/** The question as it was, with its own pictures. Nothing in it can be chosen. */
function Whole({ round: { question, answer } }: { round: Round }) {
  const all = shots(question);
  const texts = textsOf(question);
  const inWords = question.options.filter((option) => !option.media && !option.text);
  const taken = [answer.option, ...(answer.options ?? [])];
  return (
    <div className="glides pt-1 pb-3">
      {question.context && <p className="max-w-[76ch] whitespace-pre-line text-muted-foreground">{question.context}</p>}
      {question.options.length > 0 && answer.option === null && answer.options === null && (
        <p className="mt-1 text-muted-foreground">You chose none of these and wrote instead.</p>
      )}
      {all.length > 0 && <Pictures all={all} taken={answer.option} />}
      {texts.length > 0 && <Texts texts={texts} taken={answer.option} />}
      {question.text && <Draft text={question.text} />}
      {inWords.length > 0 && (
        <ul aria-label="Answers" className="mt-2 max-w-[47.5rem]">
          {inWords.map((option) => (
            <Choice key={option.id} option={option} yours={taken.includes(option.id)} />
          ))}
        </ul>
      )}
      {question.parts.length > 0 && (
        <dl className="mt-2 max-w-[47.5rem]">
          {question.parts.map((part, i) => (
            <div key={i} className="py-1.5">
              <dt className="text-muted-foreground">{part.title}</dt>
              <dd className="font-semibold">{answer.parts[i] && partSaid(part, answer.parts[i])}</dd>
            </div>
          ))}
        </dl>
      )}
      {question.facts.length > 0 && <Facts facts={question.facts} />}
      <Details question={question} />
    </div>
  );
}

const Choice = ({ option: { button, explanation }, yours }: { option: Option; yours: boolean }) => (
  <li className="flex gap-2.5 py-1.5">
    <span className="mt-0.5 w-4.5 shrink-0">{yours && <CheckIcon className="size-4.5 text-answered" />}</span>
    <span className="min-w-0 wrap-break-word">
      <span className={yours ? "font-semibold" : "text-muted-foreground"}>{button}</span>
      {yours && <span className="sr-only">, your answer</span>}
      {explanation && <span className="block text-small text-muted-foreground">{explanation}</span>}
    </span>
  </li>
);

/** The chosen one can be read right away, the others unfold. */
function Texts({ texts, taken }: { texts: TextOption[]; taken: string | null }) {
  const name = (id: string) => (id === "today" ? "As it was" : id);
  return (
    <div className="mt-4 max-w-[47.5rem]">
      {texts.filter(({ id }) => id === taken).map(({ id, text }) => (
        <figure key={id} className="mb-3 pl-1.5">
          <div className="rounded-picture bg-muted outline-3 outline-offset-3 outline-answered">
            <p className={READING}>{text}</p>
          </div>
          <figcaption className="pt-3.5 pl-0.5">
            <b className="font-semibold">{name(id)}</b>
            <span className="ml-2 font-semibold text-answered">You chose this</span>
          </figcaption>
        </figure>
      ))}
      {texts.filter(({ id }) => id !== taken).map(({ id, text, explanation }) => (
        <Folded key={id} title={explanation ? `${name(id)}: ${explanation}` : name(id)}>
          <p className={`mb-2 rounded-picture bg-muted ${READING}`}>{text}</p>
        </Folded>
      ))}
    </div>
  );
}
const READING = "px-5 py-4 wrap-break-word whitespace-pre-line [unicode-bidi:plaintext]";

/** The chosen one is large, the others beside it are small. If none was chosen, all are the same. */
function Pictures({ all, taken }: { all: Shot[]; taken: string | null }) {
  const mine = all.find(({ option }) => option !== null && option.id === taken);
  if (!mine) {
    return (
      <div className="mt-3 flex flex-wrap gap-5">
        {all.map((shot, i) => <Then key={i} shot={shot} size={all.length > 1 && !isPixelArt(shot.media) ? "middle" : "large"} />)}
      </div>
    );
  }
  return (
    <div className="mt-4 flex flex-wrap items-start gap-5 pl-1.5">
      <Then shot={mine} size="large" yours />
      {all.filter((shot) => shot !== mine).map((shot, i) => <Then key={i} shot={shot} size="small" />)}
    </div>
  );
}

/** px. Pixel art of 118 is shown as it was drawn or twice as large. */
const HIGH = { large: 236, middle: 150, small: 118 };

function Then({ shot: { media, option, label }, size, yours = false }: { shot: Shot; size: keyof typeof HIGH; yours?: boolean }) {
  const caption = option?.id === "today" ? null : option?.caption;
  // Two words of a caption fit below it, also if the picture is narrow.
  return (
    <figure className="max-w-full">
      <div className={`grid w-fit max-w-full place-items-center overflow-hidden rounded-picture bg-muted ${yours ? "outline-3 outline-offset-3 outline-answered" : ""}`}>
        <Old media={media} high={HIGH[size]} />
      </div>
      {option && (
        <figcaption className={`pt-2.5 pl-0.5 wrap-break-word ${yours ? "pt-3.5" : ""}`} style={{ maxWidth: Math.max(160, widthOf(media, HIGH[size])) }}>
          <b className="font-semibold">{option.id === "today" ? "As it was" : label}</b>
          {yours && <span className="ml-2 font-semibold text-answered">You chose this</span>}
          {caption && <span className="block text-muted-foreground">{caption}</span>}
        </figcaption>
      )}
    </figure>
  );
}

/** Pixel art only by whole numbers, the nearest, so that one pixel more doesn't halve it. Everything else never larger than it is. */
const scaleOf = (media: Media, high: number) => (isPixelArt(media) ? Math.max(1, Math.round(high / media.height)) : Math.min(1, high / media.height));
const widthOf = (media: Media, high: number) => media.width * scaleOf(media, high);

function Old({ media, high }: { media: Media; high: number }) {
  const { picture } = usePigeon();
  const src = picture(media.path);
  if (media.kind === "video") {
    // Its controls need some room.
    const width = widthOf(media, Math.max(high, HIGH.middle));
    return <div className="max-w-full" style={{ width, aspectRatio: `${media.width} / ${media.height}` }}><EarlierVideo src={src} alt={media.alt} className="size-full" /></div>;
  }
  const pixels = isPixelArt(media);
  return (
    <img
      src={src}
      alt={media.alt}
      style={{ width: widthOf(media, high), aspectRatio: `${media.width} / ${media.height}` }}
      className={pixels ? "mx-5 my-3 max-w-[calc(100%-2.5rem)] [image-rendering:pixelated]" : "max-w-full"}
    />
  );
}
