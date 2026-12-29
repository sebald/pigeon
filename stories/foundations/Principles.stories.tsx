import { useState, type ReactNode } from 'react';

import preview from '../../.storybook/preview';
import { Grow } from '../../src/components/Grow';
import { CheckIcon } from '../../src/components/Icons';
import { Key } from '../../src/components/Key';
import { Button } from '../../src/components/ui/button';
import { Page, Part } from './parts';
import { PRINCIPLES, type PrincipleTitle } from './principles';

const meta = preview.meta({ title: 'Foundations/Design principles' });

function Growing() {
  const [more, setMore] = useState(false);
  return (
    <div className="grid w-full max-w-60 justify-items-center gap-3">
      <Grow className="w-full rounded-field bg-background" inner="px-4 py-3">
        <p>The first line</p>
        {more && <p>The second line pushes the rest along</p>}
      </Grow>
      <Button onClick={() => setMore(!more)}>
        {more ? 'One line less' : 'One line more'}
      </Button>
    </div>
  );
}

/** Only where seeing it helps. The words beside it say the same. */
const EXAMPLES: Partial<Record<PrincipleTitle, ReactNode>> = {
  'One colour, one meaning': (
    <>
      <span className="rounded-full bg-recommend-soft px-[9px] py-px text-tag font-bold text-recommend">
        Recommended
      </span>
      <span className="rounded-full bg-blocked px-[9px] py-px text-tag font-bold text-on-blocked">
        Blocked
      </span>
      <span className="flex items-center gap-1 rounded-full bg-background px-[9px] py-px text-tag font-bold text-answered">
        <CheckIcon className="size-3.5" /> You chose this
      </span>
    </>
  ),
  'The keyboard comes first': (
    <>
      <Button variant="default">
        Use B <Key caps={['⌘', '↵']} />
      </Button>
      <Button>
        Use A <Key caps={['A']} />
      </Button>
    </>
  ),
  'No answer by accident': (
    <Button variant="default">
      Yes, merge it <Key caps={['⌘', '⇧', '↵']} />
    </Button>
  ),
  'Motion has a reason': <Growing />,
};

/** What every decision about Pigeon goes back to. */
export const Principles = meta.story({
  name: 'Design principles',
  render: () => (
    <Page
      title="Design principles"
      about="What to go by when something new is designed. Each one quotes the document it comes from, where there is more about it."
    >
      {PRINCIPLES.map(({ title, from, means }) => (
        <Part key={title} title={title}>
          <div className="grid grid-cols-[minmax(0,3fr)_minmax(0,2fr)] items-start gap-x-8 gap-y-4 small:grid-cols-1">
            <div className="grid max-w-[47.5rem] gap-3">
              {from.map(({ file, section, quote }) => (
                <figure key={quote}>
                  <blockquote className="font-semibold text-pretty">
                    “{quote}”
                  </blockquote>
                  <figcaption className="text-small text-muted-foreground">
                    {file}, “{section}”
                  </figcaption>
                </figure>
              ))}
              <ul className="grid list-disc gap-1 pl-5">
                {means.map(line => (
                  <li key={line} className="text-pretty">
                    {line}
                  </li>
                ))}
              </ul>
            </div>
            {EXAMPLES[title] && (
              <div
                role="group"
                aria-label={`Example: ${title}`}
                className="flex min-h-28 flex-wrap items-center justify-center gap-3 rounded-field bg-muted p-5"
              >
                {EXAMPLES[title]}
              </div>
            )}
          </div>
        </Part>
      ))}
    </Page>
  ),
});
