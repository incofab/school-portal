import {
  BoxProps,
  Divider,
  Flex,
  HStack,
  Img,
  Spacer,
  Text,
  VStack,
} from '@chakra-ui/react';
import React, { PropsWithChildren } from 'react';
import { Div } from '@/components/semantic';
import startCase from 'lodash/startCase';
import useSharedProps from '@/hooks/use-shared-props';
import '@/../../public/style/result-sheet.css';
import '@/style/template-5.css';
import DisplayTermResultEvaluation from '@/components/display-term-result-evaluation-component';
import ResultUtil, { ResultProps, useResultSetting } from '@/util/result-util';
import DataTable, { TableHeader } from '@/components/data-table';
import { CourseResult } from '@/types/models';
import ResultSheetLayout, {
  getWebsite,
  SchoolLogo,
  StudentPassport,
} from './result-sheet-layout';
import { formatAsDate } from '@/util/util';
import { TermType } from '@/types/types';

const PDF_URL = import.meta.env.VITE_PDF_URL;
export default function Template5(props: ResultProps) {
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
    subjectCumulativeAverages,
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
    displayResult,
    displaySubjectGrade,
    displaySubjectComment,
    displayTotaling,
    displaySchoolLogo,
  } = useResultSetting();
  const titles = ResultUtil.getClassificationGroupTitles(classification);
  const nextTermResumptionDate =
    classResultInfo.next_term_resumption_date ??
    termDetail?.next_term_resumption_date;

  const relevantAssessments = ResultUtil.getRelevantAssessments(
    assessments,
    courseResults
  );

  const resultSummary1 = [
    { label: 'Name', value: student.user?.full_name },
    { label: 'Class', value: termResult.classification?.title },
    {
      label: `No of ${titles.students} in Class`,
      value: classResultInfo.num_of_students,
    },
    { label: 'Average Score', value: termResult.average },
    ...(displayClassPosition
      ? [
          {
            label: 'Position in Class',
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
    ...(termDetail?.end_date
      ? [{ label: 'Closing Date', value: formatAsDate(termDetail.end_date) }]
      : []),
  ];
  const resultSummary2 = [
    {
      label: 'Term',
      value: startCase(termResult.term),
    },
    { label: 'Session', value: academicSession.title },
    { label: 'Portal Id', value: student.code },
    { label: 'Height', value: termResult.height },
    { label: 'Weight', value: termResult.weight },
    ...(nextTermResumptionDate
      ? [
          {
            label: 'Next Term Begins',
            value: formatAsDate(nextTermResumptionDate),
          },
        ]
      : []),
  ];

  function LabelText({
    label,
    text,
  }: {
    label: string;
    text: string | number | undefined | React.ReactNode;
  }) {
    return (
      <Div>
        <Text as={'span'} textTransform={'uppercase'} width={'120px'}>
          {label.toUpperCase()}:
        </Text>
        <Text as={'span'} ml={3}>
          {text}
        </Text>
      </Div>
    );
  }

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

  const resultTableHeaders: TableHeader<CourseResult>[] = [
    { label: 'Subject', value: 'course.title' },
    ...(displayResult
      ? relevantAssessments.map((assessment) => ({
          label: assessment.title,
          render: (courseResult: CourseResult) =>
            String(ResultUtil.getAssessmentValue(courseResult, assessment, '')),
        }))
      : []),
    ...(displayResult && showExamResult
      ? [
          {
            label: 'Exam',
            value: 'exam',
          },
        ]
      : []),
    ...(displayTotaling
      ? [
          {
            label: 'Tot.',
            value: 'result',
          },
        ]
      : []),
    ...(displaySubjectGrade
      ? [
          {
            label: 'Grade',
            render: (courseResult: CourseResult) =>
              String(
                ResultUtil.getGrade(courseResult.result, resultCommentTemplate)
                  .grade
              ),
          },
        ]
      : []),
    ...(hidePosition
      ? []
      : [
          {
            label: 'Pos',
            render: (courseResult: CourseResult) =>
              ResultUtil.formatPosition(courseResult.position),
          },
        ]),
    ...(displayTotaling
      ? [
          {
            label: 'Avg',
            render: (courseResult: CourseResult) =>
              String(courseResultInfoData[courseResult.course_id]?.average),
          },
          ...(classResultInfo.term == TermType.Third
            ? [
                {
                  label: 'Cumm. Avg',
                  render: (courseResult: CourseResult) =>
                    subjectCumulativeAverages[courseResult.course_id] ===
                    undefined
                      ? ''
                      : String(
                          subjectCumulativeAverages[courseResult.course_id]
                        ),
                },
              ]
            : []),
          {
            label: 'Highest',
            render: (courseResult: CourseResult) =>
              String(courseResultInfoData[courseResult.course_id]?.max_score),
          },
          {
            label: 'Lowest',
            render: (courseResult: CourseResult) =>
              String(courseResultInfoData[courseResult.course_id]?.min_score),
          },
        ]
      : []),
    ...(displaySubjectComment
      ? [
          {
            label: 'Remark',
            render: (courseResult: CourseResult) =>
              String(
                ResultUtil.getGrade(courseResult.result, resultCommentTemplate)
                  .remark
              ),
          },
        ]
      : []),
  ];
  function Header() {
    return (
      <Div className="result-sheet-header">
        <Text
          fontWeight={'bold'}
          fontSize={'2xl'}
          textAlign={'center'}
          color={'#00008b'}
        >
          {currentInstitution.name}
        </Text>
        <Text fontWeight={'normal'} textAlign={'center'}>
          {currentInstitution.subtitle}
        </Text>
        <HStack
          p={2}
          align={'stretch'}
          width={'100%'}
          justifyContent={'space-between'}
        >
          {displaySchoolLogo && <SchoolLogo />}
          <Div mt={5} width={'full'}>
            <Text as={'span'} whiteSpace={'nowrap'}>
              Postal Address:
            </Text>
            <Text as={'span'}>{currentInstitution.address}</Text>
          </Div>
          <Div width={'full'}>
            <Spacer height={5} />
            <VStack
              width={'full'}
              align={'stretch'}
              textAlign={'right'}
              spacing={0}
            >
              <Text whiteSpace={'nowrap'}>
                Email: {currentInstitution.email}
              </Text>
              <Text whiteSpace={'nowrap'}>
                Website: {getWebsite(currentInstitution)}
              </Text>
              <Text whiteSpace={'nowrap'}>
                Phone: {currentInstitution.phone}
              </Text>
            </VStack>
          </Div>
          <StudentPassport student={student} title={titles.student} />
        </HStack>
        <Divider height={2} backgroundColor={'#550d98'} opacity={1} />
        <Flex
          flexDirection={'row'}
          justifyContent={'space-between'}
          fontSize={'lg'}
        >
          <VStack spacing={1} align={'left'} fontSize={'16px'}>
            {resultSummary1
              .filter((item) => shouldDisplayHeaderDetail(item.label))
              .map((item) => (
                <LabelText
                  label={item.label}
                  text={item.value}
                  key={'summary1' + item.label}
                />
              ))}
          </VStack>
          <VStack spacing={1} align={'left'} fontSize={'16px'}>
            {resultSummary2
              .filter((item) => shouldDisplayHeaderDetail(item.label))
              .map((item) => (
                <LabelText
                  label={item.label}
                  text={item.value}
                  key={'summary2' + item.label}
                />
              ))}
          </VStack>
        </Flex>
        <Text
          textTransform={'uppercase'}
          textAlign={'center'}
          fontSize={'18px'}
        >
          Performance Report Sheet
        </Text>
      </Div>
    );
  }

  function A4Page({ children, ...props }: PropsWithChildren & BoxProps) {
    return (
      <Div className="a4-page" {...props}>
        <Header />
        <Div>{children}</Div>
      </Div>
    );
  }

  return (
    <ResultSheetLayout resultProps={props}>
      <Div
        mx={'auto'}
        width={'900px'}
        px={3}
        position={'relative'}
        id={'result-sheet'}
      >
        <Div>
          {/* <A4Page> */}
          <Header />
          <div className="table-container">
            <DataTable
              scroll={true}
              headers={resultTableHeaders}
              data={courseResults}
              keyExtractor={(row) => row.id}
              hideSearchField={true}
              tableProps={{ className: 'result-table' }}
            />
            <br />
          </div>
          {/* </A4Page>
            <A4Page> */}
          <DisplayTermResultEvaluation
            termResult={termResult}
            learningEvaluations={learningEvaluations}
          />
          <br />
          <div
            style={{
              minWidth: '240px',
              display: 'flex',
              flexDirection: 'row',
              justifyContent: 'space-between',
            }}
          >
            {resultCommentTemplate && resultCommentTemplate.length > 0 && (
              <table
                className="keys-table"
                style={{ textAlign: 'center', minWidth: '300px' }}
              >
                <thead>
                  <tr>
                    <th>Range (%)</th>
                    <th>Remark</th>
                    <th>Letter Grade</th>
                    {/* <th>Point Grade</th> */}
                  </tr>
                </thead>
                <tbody>
                  {/* {[90, 89, 69, 59, 49, 39].map((item) => { */}
                  {resultCommentTemplate.map((item) => {
                    const { grade, grade_label } = item;
                    // ResultUtil.getGrade(item, resultCommentTemplate);
                    return (
                      <tr key={grade}>
                        <td>{`${item.min} - ${item.max}`}</td>
                        <td>{grade_label}</td>
                        <td>{grade}</td>
                        {/* <td>{pointsGrade}</td> */}
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            )}
            <Div ml={3} width={'full'}>
              {teacherComment && (
                <>
                  <HStack align={'stretch'} width={'full'}>
                    <Text
                      fontWeight={'semibold'}
                      size={'xs'}
                      whiteSpace={'nowrap'}
                    >
                      {titles.headOfClassPossessive} comment:{' '}
                    </Text>
                    <Text>{teacherComment}</Text>
                  </HStack>
                  <Divider />
                </>
              )}
              {principalComment && (
                <>
                  <HStack align={'stretch'} width={'full'}>
                    <Text
                      fontWeight={'semibold'}
                      size={'xs'}
                      whiteSpace={'nowrap'}
                    >
                      {titles.headOfSchoolPossessive} comment:{' '}
                    </Text>
                    <Text>{principalComment}</Text>
                  </HStack>
                  <Divider />
                </>
              )}
              {stamp && (
                <Div textAlign={'end'}>
                  <Img
                    src={stamp}
                    alt="School stamp"
                    display={'inline-block'}
                  />
                </Div>
              )}
            </Div>
          </div>
          {/* </A4Page> */}
        </Div>
      </Div>
    </ResultSheetLayout>
  );
}
