import { useState } from 'react';

import preview from '../../.storybook/preview';
import { CheckboxBox, CheckboxCard } from '../../src/components/ui/checkbox';
import {
  Questionnaire,
  QuestionnaireChoice,
  QuestionnaireChoiceDescription,
  QuestionnaireChoiceLabel,
  QuestionnaireChoices,
  questionnaireChoiceVariants,
  QuestionnaireDescription,
  QuestionnaireItem,
  QuestionnaireTitle,
} from '../../src/components/ui/questionnaire';

const meta = preview.meta({
  title: 'Components/Input/Questionnaire',
  component: Questionnaire,
});

function Play() {
  const [picked, setPicked] = useState<string[]>(['a']);
  const toggle = (id: string, next: boolean) =>
    setPicked(prev => (next ? [...prev, id] : prev.filter(x => x !== id)));
  return (
    <div className="p-8">
      <Questionnaire>
        <ol>
          <QuestionnaireItem>
            <QuestionnaireTitle>Choose one or more</QuestionnaireTitle>
            <QuestionnaireDescription>
              Built on shadcn Questionnaire + Base UI Checkbox.
            </QuestionnaireDescription>
            <QuestionnaireChoices>
              <li>
                <QuestionnaireChoice highlighted>
                  <span className="min-w-0 flex-1">
                    <QuestionnaireChoiceLabel>
                      Single choice
                    </QuestionnaireChoiceLabel>
                    <QuestionnaireChoiceDescription>
                      Recommended option with tinted surface.
                    </QuestionnaireChoiceDescription>
                  </span>
                </QuestionnaireChoice>
              </li>
              <li>
                <CheckboxCard
                  checked={picked.includes('a')}
                  onChange={next => toggle('a', next)}
                  className={questionnaireChoiceVariants({ surface: 'muted' })}
                >
                  <CheckboxBox checked={picked.includes('a')} />
                  <span className="min-w-0 flex-1">
                    <QuestionnaireChoiceLabel>
                      Multi-select choice
                    </QuestionnaireChoiceLabel>
                    <QuestionnaireChoiceDescription>
                      Backed by @base-ui/react Checkbox.
                    </QuestionnaireChoiceDescription>
                  </span>
                </CheckboxCard>
              </li>
            </QuestionnaireChoices>
          </QuestionnaireItem>
        </ol>
      </Questionnaire>
    </div>
  );
}

export const Default = meta.story({
  name: 'Questionnaire',
  render: () => <Play />,
});
