import React, { CSSProperties, PropsWithChildren } from 'react';
import { ResultProps, useResultSetting } from '@/util/result-util';
import { formatAsDate } from '@/util/util';
import PagePrintLayout from '@/domain/institutions/page-print-layout';
import { LabelText } from '@/components/result-helper-components';
import useSharedProps from '@/hooks/use-shared-props';
import { Div } from '@/components/semantic';
import { Avatar, BoxProps, Img } from '@chakra-ui/react';
import ImagePaths from '@/util/images';
import { Institution, Student } from '@/types/models';
interface Props {
  useBgStyle?: boolean;
  resultProps: ResultProps;
}

export default function ResultSheetLayout({
  children,
  resultProps,
  useBgStyle,
}: Props & PropsWithChildren) {
  const filename = `${resultProps.student.user?.full_name}-result-${resultProps.termResult.term}-${resultProps.termResult.id}.pdf`;
  const { accentColor } = useResultSetting();
  return (
    <PagePrintLayout
      useBgStyle={useBgStyle}
      filename={filename}
      signed_url={resultProps.signed_url}
      contentId={'result-sheet'}
    >
      <div
        data-result-sheet
        style={{ '--result-accent-color': accentColor } as CSSProperties}
      >
        {children}
      </div>
    </PagePrintLayout>
  );
}

export function ClosingDate({ resultProps }: { resultProps: ResultProps }) {
  return resultProps.termDetail?.end_date ? (
    <LabelText
      label="Closing Date"
      text={formatAsDate(resultProps.termDetail.end_date)}
    />
  ) : null;
}

export function OpeningDate({ resultProps }: { resultProps: ResultProps }) {
  return resultProps.termDetail?.start_date ? (
    <LabelText
      label="Opening Date"
      text={formatAsDate(resultProps.termDetail.start_date)}
    />
  ) : null;
}

export function NextTermDate({ resultProps }: { resultProps: ResultProps }) {
  const nextTermResumptionDate =
    resultProps.classResultInfo.next_term_resumption_date ??
    resultProps.termDetail?.next_term_resumption_date;
  return nextTermResumptionDate ? (
    <LabelText
      label="Next Term Begins"
      text={formatAsDate(nextTermResumptionDate)}
    />
  ) : null;
}

export function SchoolStamp({ ...props }: BoxProps) {
  const { stamp } = useSharedProps();
  return (
    <Div {...props}>
      <Img src={stamp} alt="School stamp" display={'inline-block'} />
    </Div>
  );
}

export function SchoolLogo() {
  const { currentInstitution } = useSharedProps();
  return (
    <Avatar
      size={'2xl'}
      name="Institution logo"
      src={currentInstitution.photo ?? ImagePaths.default_school_logo}
    />
  );
}

export function StudentPassport({
  student,
  title = 'Student',
}: {
  student: Student;
  title?: string;
}) {
  return <Avatar size="xl" name={title} src={student.user?.photo ?? ''} />;
}

export function getWebsite(institution: Institution) {
  const website = institution.website ?? institution.institution_group?.website;
  return website ? `https://${website}` : '';
}

export function getMaxObtainableScore(resultProps: ResultProps) {
  const { classification, courseResults, classResultInfo } = resultProps;
  return classification.has_equal_subjects
    ? classResultInfo.max_obtainable_score
    : courseResults.length * 100;
}
