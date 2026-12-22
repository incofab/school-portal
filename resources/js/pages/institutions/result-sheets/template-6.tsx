import {
  Avatar,
  BoxProps,
  Divider,
  HStack,
  Icon,
  Img,
  Spacer,
  Text,
  VStack,
  Wrap,
  WrapItem,
} from '@chakra-ui/react';
import React, { PropsWithChildren } from 'react';
import { Div } from '@/components/semantic';
import startCase from 'lodash/startCase';
import useSharedProps from '@/hooks/use-shared-props';
import '@/../../public/style/result-sheet.css';
import '@/style/template-6.css';
import ImagePaths from '@/util/images';
import DisplayTermResultEvaluation from '@/components/display-term-result-evaluation-component';
import ResultUtil, { ResultProps, useResultSetting } from '@/util/result-util';
import DataTable, { TableHeader } from '@/components/data-table';
import { CourseResult } from '@/types/models';
import ResultSheetLayout from './result-sheet-layout';
import { formatAsDate, ucFirst } from '@/util/util';
import { EnvelopeIcon, MapIcon, PhoneIcon } from '@heroicons/react/24/solid';
import { LabelText } from '@/components/result-helper-components';

export default function Template6(props: ResultProps) {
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
    displayResult,
    displaySubjectGrade,
    displaySubjectComment,
    displayTotaling,
    displayClassPosition,
    displayGrade,
    displaySchoolLogo,
    displayTerm,
    displaySession,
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
      label: `${titles.students} in Class`,
      value: classResultInfo.num_of_students,
    },
    // { label: 'Average Score', value: termResult.average },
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
    {
      label: 'Term',
      value: startCase(termResult.term),
    },
    ...(nextTermResumptionDate
      ? [
          {
            label: 'Next Term Begins',
            value: formatAsDate(nextTermResumptionDate),
          },
        ]
      : []),
    { label: 'Height', value: termResult.height },
    { label: 'Weight', value: termResult.weight },
    { label: 'Attendance', value: termResult.attendance_count },
    {
      label: 'No of Times School Held',
      value: termDetail?.expected_attendance_count,
    },
    ...(termDetail?.start_date
      ? [{ label: 'Opening Date', value: formatAsDate(termDetail?.start_date) }]
      : []),
    ...(termDetail?.end_date
      ? [{ label: 'Closing Date', value: formatAsDate(termDetail?.end_date) }]
      : []),
  ];

  function LocalLabelText({
    label,
    text,
  }: {
    label: string;
    text: string | number | undefined | React.ReactNode;
  }) {
    return (
      <Div className="cell" width={'full'} minWidth={'200px'}>
        <Text as={'span'} textTransform={'uppercase'} width={'120px'}>
          {label.toUpperCase()}:
        </Text>
        <Text as={'span'} ml={3}>
          {text}
        </Text>
      </Div>
    );
  }

  const svgCode = `<svg xmlns='http://www.w3.org/2000/svg' width='140' height='100' opacity='0.08' viewBox='0 0 100 100' transform='rotate(45)'><text x='0' y='50' font-size='18' fill='%23000'>${currentInstitution.name}</text></svg>`;
  const backgroundStyle = {
    backgroundImage: `url("data:image/svg+xml;charset=utf-8,${encodeURIComponent(
      svgCode
    )}")`,
    backgroundRepeat: 'repeat',
    backgroundColor: 'white',
  };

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
    {
      label: 'Subject',
      render: (row: CourseResult) => (
        <Div className="cell">{row.course?.title}</Div>
      ),
    },
    ...(displayResult
      ? relevantAssessments.map((assessment) => ({
          label: assessment.title,
          render: (courseResult: CourseResult) => (
            <Div className="cell">
              {String(
                ResultUtil.getAssessmentValue(courseResult, assessment, '')
              )}
            </Div>
          ),
        }))
      : []),
    ...(displayResult && showExamResult
      ? [
          {
            label: 'Exam',
            value: 'exam',
            render: (row: CourseResult) => (
              <Div className="cell">{row.exam}</Div>
            ),
          },
        ]
      : []),
    ...(displayTotaling
      ? [
          {
            label: 'Total',
            value: 'result',
            render: (row: CourseResult) => (
              <Div className="cell">{row.result}</Div>
            ),
          },
        ]
      : []),
    ...(displaySubjectGrade
      ? [
          {
            label: 'Grade',
            render: (courseResult: CourseResult) => (
              <Div className="cell">
                {String(
                  ResultUtil.getGrade(
                    courseResult.result,
                    resultCommentTemplate
                  ).grade
                )}
              </Div>
            ),
          },
        ]
      : []),
    ...(!hidePosition
      ? [
          {
            label: 'Position',
            render: (courseResult: CourseResult) => (
              <Div className="cell">
                {ResultUtil.formatPosition(courseResult.position)}
              </Div>
            ),
          },
        ]
      : []),
    ...(displayTotaling
      ? [
          {
            label: 'Average',
            render: (courseResult: CourseResult) => (
              <Div className="cell">
                {String(courseResultInfoData[courseResult.course_id]?.average)}
              </Div>
            ),
          },
        ]
      : []),
    ...(displaySubjectComment
      ? [
          {
            label: 'Remark',
            render: (courseResult: CourseResult) => (
              <Div className="cell">
                {String(
                  ResultUtil.getGrade(
                    courseResult.result,
                    resultCommentTemplate
                  ).remark
                )}
              </Div>
            ),
          },
        ]
      : []),
  ];

  function Header() {
    return (
      <Div className="result-sheet-header">
        <HStack
          p={2}
          align={'stretch'}
          width={'100%'}
          justifyContent={'space-between'}
        >
          {displaySchoolLogo && (
            <Avatar
              size={'2xl'}
              name="Institution logo"
              src={currentInstitution.photo ?? ImagePaths.default_school_logo}
            />
          )}
          <VStack
            width={'full'}
            align={'stretch'}
            textAlign={'center'}
            spacing={1}
          >
            <Text
              as={'p'}
              whiteSpace={'nowrap'}
              fontWeight={'bold'}
              fontSize={'18px'}
            >
              {currentInstitution.name?.toUpperCase()}
            </Text>
            <Text as={'p'} whiteSpace={'nowrap'}>
              <Icon as={MapIcon} /> {currentInstitution.address}
            </Text>
            <Text as={'p'} whiteSpace={'nowrap'}>
              <Icon as={PhoneIcon} /> {currentInstitution.phone} &nbsp;{' '}
              <Icon as={EnvelopeIcon} /> {currentInstitution.email}
            </Text>
            <Text
              textTransform={'uppercase'}
              textAlign={'center'}
              fontSize={'14px'}
              fontWeight={'bold'}
              as={'p'}
            >
              {displayTerm && `${ucFirst(termResult.term)} Term Report Sheet`}
              {displayTerm && displaySession && ' | '}
              {displaySession && `${academicSession.title} Session`}
            </Text>
          </VStack>
          <Avatar
            size={'2xl'}
            name={`${titles.student} Logo`}
            src={student.user?.photo}
          />
        </HStack>
        {/* <Divider height={2} backgroundColor={'#550d98'} opacity={1} /> */}
        <Div>
          <Wrap spacing={1} align={'stretch'} fontSize={'16px'}>
            {resultSummary1
              .filter((item) => shouldDisplayHeaderDetail(item.label))
              .map((item) => (
                <WrapItem flex={1} key={'summary1' + item.label}>
                  <LocalLabelText label={item.label} text={item.value} />
                </WrapItem>
              ))}
          </Wrap>
        </Div>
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
          <Header />
          <Div className="table-container">
            <DataTable
              scroll={true}
              headers={resultTableHeaders}
              data={courseResults}
              keyExtractor={(row) => row.id}
              hideSearchField={true}
              tableProps={{ className: 'result-table' }}
            />
          </Div>
          <Div className="cell" my={2}>
            <HStack>
              <LabelText label={'Total'} text={`${termResult.total_score}`} />
              <Spacer />
              <LabelText
                label={`${titles.student} Average`}
                text={`${termResult.average}`}
              />
            </HStack>
            <HStack mt={0}>
              <LabelText
                label={'Overall Grade'}
                text={String(
                  ResultUtil.getGrade(termResult.average, resultCommentTemplate)
                    .grade
                )}
              />
              <Spacer />
              <LabelText
                label={'Class Average'}
                text={`${classResultInfo.average}`}
              />
            </HStack>
          </Div>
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
                    <th>
                      <div>Range (%)</div>
                    </th>
                    <th>
                      <div>Remark</div>
                    </th>
                    <th>
                      <div>Letter Grade</div>
                    </th>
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
                        <td>
                          <div>{`${item.min} - ${item.max}`}</div>
                        </td>
                        <td>
                          <div>{grade_label}</div>
                        </td>
                        <td>
                          <div>{grade}</div>
                        </td>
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
        </Div>
      </Div>
    </ResultSheetLayout>
  );
}
