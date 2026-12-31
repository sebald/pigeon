import preview from '../../.storybook/preview';
import { Key } from '../../src/components/Key';
import { Button } from '../../src/components/ui/button';
import {
  InputGroup,
  InputGroupAddon,
  InputGroupText,
  InputGroupTextarea,
} from '../../src/components/ui/input-group';

const meta = preview.meta({
  title: 'Components/Input/InputGroup',
  component: InputGroup,
});

/** Like the note field beside the answers. The words on the right come once something is written. */
export const Inline = meta.story({
  name: 'Inline',
  render: () => (
    <div className="max-w-xl p-8">
      <InputGroup layout="inline">
        <InputGroupTextarea
          layout="inline"
          aria-label="Your note"
          placeholder="Write a note or an answer"
        />
        <InputGroupAddon align="inline-end">
          <InputGroupText>
            <Key caps={['Esc']} /> to the answers
          </InputGroupText>
        </InputGroupAddon>
      </InputGroup>
    </div>
  ),
});

/** Like the field of a question that can only be answered in one's own words. */
export const Stacked = meta.story({
  name: 'Stacked',
  render: () => (
    <div className="max-w-xl p-8">
      <InputGroup layout="stacked">
        <InputGroupTextarea
          layout="stacked"
          aria-label="Answer"
          placeholder="Write your answer"
        />
        <InputGroupAddon align="block-end">
          <Button keys={['↵']}>Send</Button>
        </InputGroupAddon>
      </InputGroup>
    </div>
  ),
});
