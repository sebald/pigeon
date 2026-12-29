import preview from '../../.storybook/preview';
import { CheckIcon, ProblemIcon } from '../../src/components/Icons';
import type { Theme } from './css';
import { Both, BothHead, EDGE, Page, Part, ROW } from './parts';
import { capOf, contrastOf } from './tokens';
import { SIGNS, TEXT, type Pair } from './words';

const meta = preview.meta({ title: 'Foundations/Contrast' });

function Result({
  pair,
  theme,
  least,
}: {
  pair: Pair;
  theme: Theme;
  least: number;
}) {
  const ratio = contrastOf(theme, pair);
  const enough = ratio >= least;
  const Icon = enough ? CheckIcon : ProblemIcon;
  return (
    <div className="flex items-center gap-3 narrow:flex-col narrow:items-start narrow:gap-1.5">
      <span
        aria-hidden
        className={`grid h-9 w-14 shrink-0 place-items-center rounded-full ${EDGE}`}
        style={{
          background: `var(--${pair.back})`,
          color: `var(--${pair.front})`,
        }}
      >
        {/* No letters where they could hardly be read. */}
        {least < 4.5 || !enough ? (
          <span className="size-4 rounded-full border-4 border-current" />
        ) : pair.key ? (
          <span
            className="rounded-key px-1 font-mono text-key leading-[1.171875rem] font-medium"
            style={{ background: capOf(pair.front) }}
          >
            A
          </span>
        ) : (
          <span className="font-semibold">Aa</span>
        )}
      </span>
      <p className="text-small">
        {/* Never rounded up, 4.499 is not enough. */}
        <span className="font-semibold tabular-nums">
          {(Math.floor(ratio * 100) / 100).toFixed(2)} to 1
        </span>
        <span className="flex items-center gap-1 text-muted-foreground">
          <Icon className="size-3.5" /> {enough ? 'Enough' : 'Too low'}
        </span>
      </p>
    </div>
  );
}

function Pairs({ of, least }: { of: Pair[]; least: number }) {
  return (
    <>
      <BothHead />
      <ul role="list" className="grid gap-2 narrow:gap-5">
        {of.map(pair => (
          <li key={`${pair.front} ${pair.back} ${pair.where}`} className={ROW}>
            <div className="min-w-0 narrow:col-span-full">
              <h3 className="font-semibold">
                {pair.front} on {pair.back}
              </h3>
              <p className="text-small text-pretty text-muted-foreground">
                {pair.where}
              </p>
            </div>
            <Both>
              {theme => <Result pair={pair} theme={theme} least={least} />}
            </Both>
          </li>
        ))}
      </ul>
    </>
  );
}

/** Worked out from the colours as they are now. */
export const Contrast = meta.story({
  name: 'Contrast',
  render: () => (
    <Page
      title="Contrast"
      about="The colours that lie on each other in the app, measured as they are now. WCAG 2.2 AA asks for 4.5 to 1 for text, and 3 to 1 for signs, rings and the focus."
    >
      {TEXT.map(({ title, pairs }) => (
        <Part key={title} title={title} about="At least 4.5 to 1.">
          <Pairs of={pairs} least={4.5} />
        </Part>
      ))}
      <Part title="Signs, rings and the focus" about="At least 3 to 1.">
        <Pairs of={SIGNS} least={3} />
      </Part>
    </Page>
  ),
});
