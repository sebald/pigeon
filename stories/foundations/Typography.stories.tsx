import preview from '../../.storybook/preview';
import { Page, Part } from './parts';
import { tokens } from './tokens';
import { FONTS, SIZES, WEIGHTS } from './words';

const meta = preview.meta({ title: 'Foundations/Typography' });

const { fonts, sizes } = tokens;
const familyOf = (name: string) =>
  fonts.find(font => font.name === name)?.value;
/** "Figtree Variable", -apple-system, sans-serif: Figtree */
const nameOf = (name: string) =>
  (familyOf(name) ?? '').split(',')[0]!.replace(/"| Variable/g, '');
const weightName = (weight: number) =>
  Object.keys(WEIGHTS).find(name => WEIGHTS[name]!.weight === weight)!;
const px = (rem: string) => `${parseFloat(rem) * 16} px`;

/** Three typefaces, bundled with the app. */
export const Typography = meta.story({
  name: 'Typography',
  render: () => (
    <Page
      title="Typography"
      about="Three typefaces, bundled with the app and not loaded from the internet. Sizes are in rem, so all text can grow to 200 %."
    >
      <Part title="Typefaces">
        <ul role="list" className="grid grid-cols-3 gap-3 small:grid-cols-1">
          {fonts.map(({ name, value }) => (
            <li key={name} className="min-w-0 rounded-field bg-muted px-5 py-4">
              <h3
                className="text-title font-bold"
                style={{
                  fontFamily: value,
                  fontWeight: Math.max(...FONTS[name]!.weights),
                }}
              >
                {nameOf(name)}
              </h3>
              <p
                className="mt-1"
                style={{
                  fontFamily: value,
                  fontWeight: FONTS[name]!.weights[0],
                }}
              >
                ABCDEFGHIJKLMNOPQRSTUVWXYZ abcdefghijklmnopqrstuvwxyz 0123456789
                ?!&amp;
              </p>
              <p className="mt-3 text-small text-muted-foreground">
                {FONTS[name]!.use}
              </p>
              <p className="text-small text-muted-foreground">
                {name}, in {FONTS[name]!.weights.join(', ')}
              </p>
            </li>
          ))}
        </ul>
      </Part>
      <Part
        title="Sizes"
        about="Each as it is used most. The line height is a share of the size."
      >
        <ul role="list" className="grid gap-6">
          {sizes
            .toSorted((a, b) => parseFloat(b.value) - parseFloat(a.value))
            .map(({ name, value, line }) => {
              const { use, font, weight, sample } = SIZES[name]!;
              return (
                <li
                  key={name}
                  className="grid grid-cols-[minmax(0,1fr)_minmax(0,1fr)] items-center gap-x-6 gap-y-1 narrow:grid-cols-1"
                >
                  <p
                    style={{
                      fontFamily: familyOf(font),
                      fontSize: value,
                      lineHeight: line,
                      fontWeight: weight,
                    }}
                  >
                    {sample}
                  </p>
                  <div>
                    <h3 className="font-semibold">{name}</h3>
                    <p className="text-small text-muted-foreground">{use}</p>
                    <p className="text-small text-muted-foreground">
                      {px(value)} ({value}), line height {line}, {nameOf(font)}{' '}
                      {weight}
                    </p>
                  </div>
                </li>
              );
            })}
        </ul>
      </Part>
      <Part
        title="Weights"
        about="Bold only for the question, names and the recommendation."
      >
        <ul
          role="list"
          className="grid grid-cols-4 gap-6 small:grid-cols-2 narrow:grid-cols-1"
        >
          {Object.entries(WEIGHTS).map(([name, { weight, use }]) => (
            <li key={name}>
              {Object.keys(FONTS)
                .filter(font => FONTS[font]!.weights.includes(weight))
                .map(font => (
                  <p
                    key={font}
                    className="text-dialog"
                    style={{ fontFamily: familyOf(font), fontWeight: weight }}
                  >
                    {nameOf(font)}
                  </p>
                ))}
              <h3 className="mt-1 font-semibold">
                {weight}, {weightName(weight)}
              </h3>
              <p className="text-small text-muted-foreground">{use}</p>
            </li>
          ))}
        </ul>
      </Part>
    </Page>
  ),
});
