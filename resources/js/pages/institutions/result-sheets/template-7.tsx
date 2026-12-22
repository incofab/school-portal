// File: template-7.tsx
import {
  Avatar,
  Divider,
  Flex,
  HStack,
  Img,
  Spacer,
  Text,
  VStack,
  Wrap,
  WrapItem,
} from '@chakra-ui/react';
import React from 'react';
import { Div } from '@/components/semantic';
import startCase from 'lodash/startCase';
import useSharedProps from '@/hooks/use-shared-props';
import '@/../../public/style/result-sheet.css';
// import '@/style/template-7.css'; // You’ll create this
import ImagePaths from '@/util/images';
import DisplayTermResultEvaluation from '@/components/display-term-result-evaluation-component';
import ResultUtil, { ResultProps, useResultSetting } from '@/util/result-util';
import DataTable, { TableHeader } from '@/components/data-table';
import { Assessment, CourseResult } from '@/types/models';
import ResultSheetLayout from './result-sheet-layout';
import { formatAsDate } from '@/util/util';
import { LabelText } from '@/components/result-helper-components';

export default function Template7(props: ResultProps) {
  const {
    termResult,
    courseResults,
    classResultInfo,
    academicSession,
    classification,
    student,
    assessments,
    resultCommentTemplate,
    courseResultInfoData,
    signed_url,
    learningEvaluations,
    termDetail,
    showExamResult,
  } = props;
  const { currentInstitution, stamp } = useSharedProps();
  const {
    hidePosition,
    shouldDisplayHeaderDetail,
    displayClassPosition,
    displayGrade,
    displaySchoolLogo,
    displayTerm,
    displaySession,
    displayResult,
    displaySubjectGrade,
    displaySubjectComment,
    displayTotaling,
  } = useResultSetting();
  const titles = ResultUtil.getClassificationGroupTitles(classification);
  const nextTermResumptionDate =
    classResultInfo.next_term_resumption_date ??
    termDetail?.next_term_resumption_date;
  const relevantAssessments = ResultUtil.getRelevantAssessments(
    assessments,
    courseResults
  );

  const resultSummary = [
    { label: 'Name', value: student.user?.full_name },
    { label: 'Class', value: termResult.classification?.title },
    { label: 'Portal ID', value: student.code },
    {
      label: `No of ${titles.students} in Class`,
      value: classResultInfo.num_of_students,
    },
    {
      label: 'Term',
      value: startCase(termResult.term),
    },
    { label: 'Session', value: academicSession.title },
    { label: 'Height', value: termResult.height },
    { label: 'Weight', value: termResult.weight },
    ...(displayClassPosition
      ? [
          {
            label: 'Position',
            value: ResultUtil.formatPosition(termResult.position),
          },
        ]
      : []),
    ...(displayGrade
      ? [
          {
            label: 'Overall Grade',
            value: ResultUtil.getGrade(
              termResult.average,
              resultCommentTemplate
            ).grade,
          },
        ]
      : []),
    ...(termDetail?.start_date
      ? [
          {
            label: 'Opening Date',
            value: formatAsDate(termDetail?.start_date),
          },
        ]
      : []),
    ...(nextTermResumptionDate
      ? [
          {
            label: 'Next Term Begins',
            value: formatAsDate(nextTermResumptionDate),
          },
        ]
      : []),
  ];

  const resultTableHeaders: TableHeader<CourseResult>[] = [
    { label: 'Subject', value: 'course.title' },
    ...(displayResult
      ? relevantAssessments.map((a: Assessment) => ({
          label: a.title,
          render: (cr: CourseResult) =>
            String(ResultUtil.getAssessmentValue(cr, a, '')),
        }))
      : []),
    ...(displayResult && showExamResult
      ? [{ label: 'Exam', value: 'exam' }]
      : []),
    ...(displayTotaling ? [{ label: 'Total', value: 'result' }] : []),
    ...(displaySubjectGrade
      ? [
          {
            label: 'Grade',
            render: (cr: CourseResult) =>
              ResultUtil.getGrade(cr.result, resultCommentTemplate).grade,
          },
        ]
      : []),
    ...(!hidePosition
      ? [
          {
            label: 'Position',
            render: (cr: CourseResult) =>
              ResultUtil.formatPosition(cr.position),
          },
        ]
      : []),
    ...(displayTotaling
      ? [
          {
            label: 'Average',
            render: (cr: CourseResult) =>
              String(courseResultInfoData[cr.course_id]?.average ?? ''),
          },
          {
            label: 'Highest',
            render: (cr: CourseResult) =>
              String(courseResultInfoData[cr.course_id]?.max_score ?? ''),
          },
          {
            label: 'Lowest',
            render: (cr: CourseResult) =>
              String(courseResultInfoData[cr.course_id]?.min_score ?? ''),
          },
        ]
      : []),
    ...(displaySubjectComment
      ? [
          {
            label: 'Remark',
            render: (cr: CourseResult) =>
              ResultUtil.getGrade(cr.result, resultCommentTemplate).remark ??
              '',
          },
        ]
      : []),
  ];

  const principalComment = ResultUtil.getPrincipalsComment(
    termResult.average,
    resultCommentTemplate,
    termResult.principal_comment
  );
  const teacherComment = ResultUtil.getTeachersComment(
    termResult.average,
    resultCommentTemplate,
    termResult.teacher_comment
  );

  function Header() {
    return (
      <Div
        className="result-sheet-header"
        bgGradient="linear(to-r, #777777, #AAAAAA)"
        color="white"
        p={5}
        borderRadius="md"
        mb={5}
      >
        <Flex justify="space-between" align="center">
          {displaySchoolLogo && (
            <Avatar
              size="xl"
              name="School Logo"
              src={currentInstitution.photo ?? ImagePaths.default_school_logo}
            />
          )}
          <VStack spacing={0}>
            <Text fontSize="2xl" fontWeight="bold">
              {currentInstitution.name}
            </Text>
            <Text>{currentInstitution.subtitle}</Text>
            <Text>{currentInstitution.address}</Text>
            <Text>
              {currentInstitution.phone} | {currentInstitution.email}
            </Text>
          </VStack>
          <Avatar
            size="xl"
            name={titles.student}
            src={student.user?.photo ?? ''}
          />
        </Flex>
        <Text
          textAlign="center"
          fontWeight="bold"
          fontSize="lg"
          mt={3}
          textTransform="uppercase"
        >
          {displayTerm && `${startCase(termResult.term)} Term Report Sheet`}
          {displayTerm && displaySession && ' - '}
          {displaySession && academicSession.title}
        </Text>
      </Div>
    );
  }

  return (
    <ResultSheetLayout resultProps={props}>
      <Div mx="auto" width="900px" px={3} position="relative" id="result-sheet">
        <Header />
        <Wrap spacing={3} mb={4}>
          {resultSummary
            .filter((item) => shouldDisplayHeaderDetail(item.label))
            .map((item) => (
              <WrapItem key={item.label} flex={1}>
                <LabelText label={item.label} text={item.value} />
              </WrapItem>
            ))}
        </Wrap>
        <Div className="table-container">
          <DataTable
            scroll
            headers={resultTableHeaders}
            data={courseResults}
            keyExtractor={(row) => row.id}
            hideSearchField
            tableProps={{ className: 'result-table' }}
          />
        </Div>
        <Spacer height={5} />
        <DisplayTermResultEvaluation
          termResult={termResult}
          learningEvaluations={learningEvaluations}
        />
        <Divider my={4} />
        <HStack align="stretch" spacing={5}>
          <VStack align="start" spacing={2}>
            {teacherComment && (
              <Text>
                <strong>{titles.headOfClassPossessive} Comment:</strong>{' '}
                {teacherComment}
              </Text>
            )}
            {principalComment && (
              <Text>
                <strong>{titles.headOfSchoolPossessive} Comment:</strong>{' '}
                {principalComment}
              </Text>
            )}
            {stamp && <Img src={stamp} alt="Stamp" boxSize="100px" />}
          </VStack>
          {resultCommentTemplate && resultCommentTemplate.length > 0 && (
            <table className="keys-table" style={{ textAlign: 'center' }}>
              <thead>
                <tr>
                  <th>Range (%)</th>
                  <th>Remark</th>
                  <th>Grade</th>
                </tr>
              </thead>
              <tbody>
                {resultCommentTemplate.map((item) => (
                  <tr key={item.grade}>
                    <td>{`${item.min} - ${item.max}`}</td>
                    <td>{item.grade_label}</td>
                    <td>{item.grade}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </HStack>
      </Div>
    </ResultSheetLayout>
  );
}
