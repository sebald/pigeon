import preview from '../../.storybook/preview';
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

export const Inline = meta.story({
  name: 'Inline',
  render: () => (
    <div className="max-w-xl p-8">
      <InputGroup layout="inline">
        <InputGroupTextarea
          layout="inline"
          aria-label="Note"
          placeholder="Write a note or an answer"
        />
        <InputGroupAddon align="inline-end">
          <InputGroupText>Esc to the answers</InputGroupText>
        </InputGroupAddon>
      </InputGroup>
    </div>
  ),
});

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
          <Button>Send</Button>
        </InputGroupAddon>
      </InputGroup>
    </div>
  ),
});
