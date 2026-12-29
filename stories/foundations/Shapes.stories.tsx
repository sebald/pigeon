import preview from '../../.storybook/preview';
import { Both, Name, Page, Part } from './parts';
import { purposeOf, smallListWidth, tokens } from './tokens';

const meta = preview.meta({ title: 'Foundations/Shapes' });

const { radii, shadows, lengths } = tokens;
const px = (value: string) =>
  value.endsWith('rem')
    ? `${parseFloat(value) * 16} px (${value})`
    : value.replace('px', ' px');

/** Corners, shadows and the few fixed lengths. */
export const Shapes = meta.story({
  name: 'Shapes',
  render: () => (
    <Page
      title="Shapes"
      about="Round everywhere, and flat. Areas are told apart by grey tones, not by lines or shadows. Spacing has no names of its own: the app uses Tailwind's steps of 4 px."
    >
      <Part title="Corners">
        <ul
          role="list"
          className="grid grid-cols-[repeat(auto-fill,minmax(min(11.5rem,100%),1fr))] gap-6"
        >
          {radii
            .toSorted((a, b) => parseFloat(a.value) - parseFloat(b.value))
            .map(token => (
              <li key={token.name}>
                <span
                  aria-hidden
                  className="mb-3 block h-24 bg-secondary"
                  style={{ borderRadius: token.value }}
                />
                <Name of={token.name}>{purposeOf(token)}</Name>
                <p className="text-small text-muted-foreground">
                  {px(token.value)}
                </p>
              </li>
            ))}
        </ul>
      </Part>
      <Part
        title="Shadows"
        about="Only under what lies on top of something else. In dark a shadow is hardly seen, so a toast is also lighter than the page."
      >
        <ul role="list" className="grid grid-cols-1 gap-8">
          {shadows.map(token => (
            <li
              key={token.name}
              className="grid grid-cols-3 items-center gap-3 narrow:grid-cols-1"
            >
              <Name of={token.name}>{purposeOf(token)}</Name>
              <Both className="bg-background! p-8!">
                {theme => (
                  <p
                    className="grid min-h-14 place-items-center rounded-button px-4 font-semibold"
                    style={{
                      background: 'var(--toast)',
                      boxShadow: `var(--${token.name})`,
                    }}
                  >
                    {theme === 'light' ? 'Light' : 'Dark'}
                  </p>
                )}
              </Both>
            </li>
          ))}
        </ul>
      </Part>
      <Part title="Lengths">
        <ul role="list" className="grid grid-cols-1 gap-5">
          {lengths.map(token => (
            <li key={token.name}>
              <Name of={token.name}>{purposeOf(token)}</Name>
              <p className="text-small text-muted-foreground">
                {px(token.value)}
                {token.name === 'list-width' &&
                  smallListWidth &&
                  `, in a small window ${px(smallListWidth)}`}
              </p>
              <span
                aria-hidden
                className="mt-1.5 block h-3 max-w-full rounded-key bg-muted-foreground"
                style={{ width: token.value }}
              />
            </li>
          ))}
        </ul>
      </Part>
    </Page>
  ),
});
