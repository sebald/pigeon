import { defineMain } from '@storybook/react-vite/node';

export default defineMain({
  framework: '@storybook/react-vite',
  stories: ['../stories/**/*.stories.tsx'],
  // The app itself, then from the ground up: what everything is made of, single parts, how they move, several parts for one task. Storybook always shows what is in no group first. The parts of a question are in the order they have on the screen.
  storySorts: [
    {
      order: [
        'The whole app',
        'Foundations',
        [
          'Design principles',
          'Palettes',
          'Colour roles',
          'Contrast',
          'Typography',
          'Shapes',
          'Icons',
        ],
        'Components',
        [
          'Actions',
          [
            'Button',
            'Answer buttons',
            'The note goes along',
            'Open the pictures',
            'Update button',
          ],
          'Input',
          ['Note field', 'Segmented', 'Switch', 'Three lists'],
          'Content',
          [
            'Status line',
            'Title',
            'Extras',
            'Video',
            'Count',
            'Key',
            'Hints',
            'Pigeon',
          ],
          'Containers',
          ['Dialog', 'Alert dialog', 'Collapsible', 'Folded', 'Edge'],
        ],
        'Motion',
        ['Motion values', 'Grow', 'Icons that move'],
        'Patterns',
        [
          'The inbox',
          ['Whole list', 'Empty inbox'],
          'Answering',
          [
            'Every kind',
            'Pictures',
            'Texts',
            'One text at a time',
            'Rows',
            'Parts',
            'Answered question',
            'Earlier answers',
          ],
          'Full size',
          [
            'Full size',
            'Bar in full size',
            'Answers in full size',
            'Text in full size',
          ],
          'Messages and dialogs',
          ['Toasts', 'Confirmation', 'Restart', 'Settings', 'All keys'],
        ],
      ],
    },
  ],
  addons: ['@storybook/addon-a11y'],
  core: { disableTelemetry: true, disableWhatsNewNotifications: true },
});
