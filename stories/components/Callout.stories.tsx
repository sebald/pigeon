import preview from '../../.storybook/preview';
import { Callout } from '../../src/components/Callout';

const meta = preview.meta({
  title: 'Components/Content/Callout',
  component: Callout,
  argTypes: {
    variant: {
      control: 'inline-radio',
      options: ['note', 'info', 'warning', 'success', 'error'],
    },
  },
  decorators: [
    Story => (
      <div className="bg-background p-5">
        <div className="max-w-md">
          <Story />
        </div>
      </div>
    ),
  ],
});

export const Note = meta.story({
  args: {
    variant: 'note',
    title: 'Note',
    children: 'Only you can see this draft.',
  },
});
export const Info = meta.story({
  args: {
    variant: 'info',
    title: 'Info',
    children: 'A new version is available.',
  },
});
export const Warning = meta.story({
  args: {
    variant: 'warning',
    title: 'Warning',
    children: 'Closing this window will discard your draft.',
  },
});
export const Success = meta.story({
  args: {
    variant: 'success',
    title: 'Success',
    children: 'Your answer was sent.',
  },
});
export const Error = meta.story({
  args: {
    variant: 'error',
    title: 'Error',
    children: 'Your answer couldn’t be sent. Try again.',
  },
});
