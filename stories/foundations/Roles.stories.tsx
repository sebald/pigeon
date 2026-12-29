import preview from '../../.storybook/preview';
import { pointsTo, roleOf, type Theme, type Token } from './css';
import { Both, BothHead, EDGE, Name, Page, Part, ROW } from './parts';
import { hexOf, inWords, purposeOf, tokens } from './tokens';

const meta = preview.meta({ title: 'Foundations/Colour roles' });

const { roles, aliases, valuesIn } = tokens;
const isOnlyAName = ({ name }: Token) =>
  (['light', 'dark'] as const).every(theme => pointsTo(valuesIn[theme][name]!));

function Swatch({ name, theme }: { name: string; theme: Theme }) {
  const words = inWords(valuesIn[theme][name]!);
  const hex = hexOf(theme, name);
  return (
    <div className="flex items-center gap-3 narrow:flex-col narrow:items-start narrow:gap-1.5">
      {/* On the surface, for the ones one can see through. */}
      <span
        aria-hidden
        className="size-9 shrink-0 overflow-hidden rounded-full bg-background"
      >
        <span
          className={`block size-full rounded-full ${EDGE}`}
          style={{ background: `var(--${name})` }}
        />
      </span>
      <p className="min-w-0 text-small">
        {words}
        {hex && hex !== words && (
          <span className="block text-muted-foreground">{hex}</span>
        )}
      </p>
    </div>
  );
}

function List({ of }: { of: Token[] }) {
  return (
    <>
      <BothHead />
      <ul role="list" className="grid gap-2 narrow:gap-5">
        {of.map(token => (
          <li key={token.name} className={ROW}>
            <Name of={token.name}>{purposeOf(token)}</Name>
            <Both>{theme => <Swatch name={token.name} theme={theme} />}</Both>
          </li>
        ))}
      </ul>
    </>
  );
}

/** What each colour is for. */
export const Roles = meta.story({
  name: 'Colour roles',
  render: () => (
    <Page
      title="Colour roles"
      about="Each colour has one meaning, and there is always a word with it. The code uses these names, never a step of a palette."
    >
      <Part title="Roles">
        <List of={roles} />
      </Part>
      <Part
        title="Made from them"
        about="Under the pointer and pressed, a button or a row takes a little of the colour of the text."
      >
        <List of={aliases.filter(token => !isOnlyAName(token))} />
      </Part>
      <Part
        title="Other names for them"
        about="The components also use the names of shadcn/ui. They add no colour of their own."
      >
        <dl className="grid grid-cols-[repeat(auto-fill,minmax(min(20rem,100%),1fr))] gap-x-6 gap-y-3">
          {aliases.filter(isOnlyAName).map(({ name }) => {
            const [light, dark] = [
              roleOf(tokens, name, 'light'),
              roleOf(tokens, name, 'dark'),
            ];
            return (
              <div key={name}>
                <dt className="font-semibold">{name}</dt>
                <dd className="text-small text-muted-foreground">
                  {light === dark ? light : `${light}, in dark ${dark}`}
                </dd>
              </div>
            );
          })}
        </dl>
      </Part>
    </Page>
  ),
});
