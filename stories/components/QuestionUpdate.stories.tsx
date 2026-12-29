import preview from '../../.storybook/preview';
import { QuestionUpdate } from '../../src/components/QuestionUpdate';

const meta = preview.meta({
  title: 'Components/Content/Question update',
  component: QuestionUpdate,
});

const notes = [
  {
    title: 'What does the tutorial start with?',
    note: 'Start with the problem.',
  },
  { title: 'How long should it be?', note: 'About 90 seconds.' },
];

export const OneNote = meta.story({
  args: {
    change: 'I shortened the tutorial.',
    recent: true,
    notes: notes.slice(0, 1),
  },
});
export const SeveralNotes = meta.story({
  args: { change: 'I reordered the questions.', recent: false, notes },
});
