import { Classification, ResultCommentTemplate } from '@/types/models';
import React from 'react';
import { Div } from '@/components/semantic';
import SessionResultTemplate1, {
  SessionResultProps,
} from './session-result-template-1';

type ClassSessionResult = Omit<SessionResultProps, 'resultCommentTemplate'>;

interface Props {
  classSessionResults: ClassSessionResult[];
  classification: Classification;
  resultCommentTemplate: ResultCommentTemplate[];
  resultTemplate: string;
}

export default function ClassSessionResults({
  classSessionResults,
  classification,
  resultCommentTemplate,
  resultTemplate,
}: Props) {
  const templates = {
    'template-9': SessionResultTemplate1,
  };
  const Template =
    templates[resultTemplate as keyof typeof templates] ??
    SessionResultTemplate1;

  return (
    <Div>
      <Div>
        <Div fontWeight={'bold'} fontSize={'2xl'} mb={1}>
          {classification.title} Session Results
        </Div>
      </Div>
      {classSessionResults.map((sessionResultProps) => (
        <Template
          key={sessionResultProps.sessionResult.id}
          sessionResult={sessionResultProps.sessionResult}
          termResultDetails={sessionResultProps.termResultDetails}
          resultCommentTemplate={resultCommentTemplate}
        />
      ))}
    </Div>
  );
}
