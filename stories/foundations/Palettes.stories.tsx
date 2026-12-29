import preview from '../../.storybook/preview';
import type { Theme } from './css';
import { EDGE, Page } from './parts';
import { aboutHue, tokens } from './tokens';

const meta = preview.meta({ title: 'Foundations/Palettes' });

const { steps, roles, valuesIn } = tokens;
const usersOf = (theme: Theme, step: string) =>
  roles
    .filter(({ name }) => valuesIn[theme][name]!.includes(`var(--${step})`))
    .map(({ name }) => name)
    .join(', ');

/** The raw steps. */
export const Palettes = meta.story({
  name: 'Palettes',
  render: () => (
    <Page
      title="Palettes"
      about="The raw steps. The app never uses one directly, only the colour roles that point to it. They are named beside each step, for light and for dark."
    >
      <div className="mt-8 grid grid-cols-[repeat(auto-fit,minmax(min(15rem,100%),1fr))] gap-x-6 gap-y-10">
        {[...new Set(steps.map(({ hue }) => hue))].map(hue => (
          <section key={hue} aria-label={hue}>
            <h2 className="font-heading text-dialog font-bold first-letter:uppercase">
              {hue}
            </h2>
            <p className="min-h-[1.5em] text-small text-muted-foreground">
              {aboutHue(hue)}
            </p>
            <ol role="list" className="mt-3">
              {steps
                .filter(step => step.hue === hue)
                .map(({ name, step, value }) => {
                  const light = usersOf('light', name);
                  const dark = usersOf('dark', name);
                  return (
                    <li key={name} className="group flex gap-3">
                      <span
                        aria-hidden
                        className={`min-h-14 w-16 shrink-0 group-first:rounded-t-field group-last:rounded-b-field ${EDGE}`}
                        style={{ background: `var(--${name})` }}
                      />
                      <div className="min-w-0 py-1.5 text-small text-muted-foreground">
                        <p>
                          <b className="mr-1.5 font-semibold text-foreground">
                            {step}
                          </b>{' '}
                          {value}
                        </p>
                        {light && <p>Light: {light}</p>}
                        {dark && <p>Dark: {dark}</p>}
                      </div>
                    </li>
                  );
                })}
            </ol>
          </section>
        ))}
      </div>
    </Page>
  ),
});
