import preview from '../../.storybook/preview';
import * as Icons from '../../src/components/Icons';

const meta = preview.meta({ title: 'Foundations/Icons' });

const { agentIcons: _agents, KINDS, FILTER_ICONS, SIGNS, ...named } = Icons;
/** Hugeicons, stroke rounded. The signs on keys are icons too. */
export const All = meta.story({
  name: 'Icons',
  render: () => (
    <ul className="grid grid-cols-[repeat(auto-fill,minmax(8rem,1fr))] gap-6 p-8 text-center text-small text-muted-foreground">
      {Object.entries({ ...named, ...KINDS, ...FILTER_ICONS, ...SIGNS }).map(
        ([name, Icon]) => (
          <li key={name} className="grid justify-items-center gap-2">
            <Icon className="size-6 text-foreground" />
            {name}
          </li>
        ),
      )}
    </ul>
  ),
});
