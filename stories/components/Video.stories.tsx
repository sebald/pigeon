import preview from '../../.storybook/preview';
import light from '../../design/examples/harbor-light.mp4';
import { Video } from '../../src/components/Video';

const meta = preview.meta({
  title: 'Components/Content/Video',
  component: Video,
  args: {
    src: light,
    alt: 'The lighthouse at night, its light comes on',
    style: { width: 720, height: 342 },
    opener: {
      type: 'button',
      className: 'grid w-full cursor-zoom-in overflow-hidden rounded-picture',
    },
  },
  decorators: [
    Story => (
      <div className="m-8 flex h-[342px] w-[720px] rounded-picture bg-muted">
        <Story />
      </div>
    ),
  ],
});

/** Like a picture. It plays in full size, see "Full size". */
export const Ready = meta.story({});
export const CantBePlayed = meta.story({
  name: "Can't be played",
  args: { src: 'data:video/mp4;base64,AAAA' },
});
