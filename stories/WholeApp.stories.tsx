import preview from '../.storybook/preview';
import { Do, Whole } from './Playground';

const meta = preview.meta({
  title: 'The whole app',
  component: Whole,
  argTypes: {
    scene: {
      control: 'select',
      options: [
        'inbox',
        'wide',
        'pull-request',
        'thread',
        'updated',
        'not-picked-up',
        'answered',
        'empty',
        'many',
        'kinds',
        'video',
        'mixed',
        'loose',
      ],
    },
    actions: { table: { disable: true } },
  },
});

/** ⌘ , opens the settings, ? all keys. */
export const Inbox = meta.story({ args: { scene: 'inbox' } });
/** One question of every kind that isn't in the inbox. */
export const EveryKind = meta.story({
  name: 'Every kind',
  args: { scene: 'kinds' },
});
export const WidePictures = meta.story({
  name: 'Wide pictures',
  args: { scene: 'wide' },
});
/** Space opens the video, ← and → go on to the pictures and back, P pauses it. */
export const PicturesAndVideo = meta.story({
  name: 'Pictures and a video',
  args: { scene: 'mixed' },
});
export const PullRequest = meta.story({
  name: 'Pull request',
  args: { scene: 'pull-request' },
});
/** The session changed its question while it was open. */
export const Updated = meta.story({ args: { scene: 'updated' } });
export const Answered = meta.story({ args: { scene: 'answered' } });
export const NotPickedUp = meta.story({
  name: 'Unclaimed',
  args: { scene: 'not-picked-up' },
});
/** Long names, long texts and more questions than fit. */
export const ManyQuestions = meta.story({
  name: 'Many questions',
  args: { scene: 'many' },
});
export const Empty = meta.story({ args: { scene: 'empty' } });

/** Pressed in like a key, the toast is thrown, the row closes. Undo brings it all back. */
export const InMotion = meta.story({
  name: 'In motion',
  render: () => (
    <Whole
      scene="inbox"
      actions={({ pigeon, hooks, again }) => (
        <>
          <Do
            onClick={() => {
              const { selected, inbox } = pigeon.get();
              const thread = inbox!.waiting.find(
                ({ number }) => number === selected,
              );
              if (thread)
                pigeon.send(thread.question.options.at(-1)?.id ?? null);
            }}
          >
            Answer
          </Do>
          <Do onClick={() => pigeon.undo()}>Undo</Do>
          <Do onClick={() => hooks.arrive()}>New question</Do>
          <Do onClick={() => hooks.arrive(true)}>New and blocked</Do>
          <Do onClick={again}>All questions back</Do>
        </>
      )}
    />
  ),
});
