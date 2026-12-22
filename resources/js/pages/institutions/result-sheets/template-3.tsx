import {
  Avatar,
  Divider,
  Flex,
  HStack,
  Img,
  Spacer,
  Text,
  VStack,
} from '@chakra-ui/react';
import React from 'react';
import { Div } from '@/components/semantic';
import startCase from 'lodash/startCase';
import useSharedProps from '@/hooks/use-shared-props';
import '@/../../public/style/result-sheet.css';
import '@/../../public/style/result/template-3.css';
import ImagePaths from '@/util/images';
import ResultUtil, { ResultProps, useResultSetting } from '@/util/result-util';
import DisplayTermResultEvaluation from '@/components/display-term-result-evaluation-component';
import ResultSheetLayout, {
  getMaxObtainableScore,
} from './result-sheet-layout';
import { formatAsDate } from '@/util/util';

export default function Template3(props: ResultProps) {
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

  const resultSummary1 = [
    { label: 'Name', value: student.user?.full_name },
    {
      label: `No of ${titles.students} in Class`,
      value: classResultInfo.num_of_students,
    },
    {
      label: 'Total Marks Obtainable',
      value: getMaxObtainableScore(props),
    },
    { label: 'Class Average', value: classResultInfo.average },
    { label: 'Height', value: termResult.height },
    { label: 'Weight', value: termResult.weight },
    { label: 'Portal Id', value: student.code },
    ...(termDetail?.end_date
      ? [{ label: 'Closing Date', value: formatAsDate(termDetail.end_date) }]
      : []),
  ];
  const resultSummary2 = [
    { label: 'Total Marks Obtained', value: termResult.total_score },
    { label: 'Class', value: classification.title },
    {
      label: 'Term',
      value: `${termResult.term} Term`,
    },
    { label: 'Session', value: `${academicSession.title} Session` },
    { label: 'Average', value: termResult.average },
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
            label: 'Grade',
            value: ResultUtil.getGrade(
              termResult.average,
              resultCommentTemplate
            ).grade,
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

  /** @deprecated */
  function getGrade(score: number) {
    let grade = '';
    let remark = '';
    let label = '';
    let comment = '';
    if (score < 40) {
      grade = 'F';
      remark = 'Fail';
      label = '0 - 39';
      comment = 'Progressing';
    } else if (score < 45) {
      grade = 'E';
      remark = 'Poor Pass';
      label = '40 - 44';
      comment =
        'Your performance has improved quite well. But you still have a lot of catching up to do';
    } else if (score < 50) {
      grade = 'D';
      remark = 'Pass';
      label = '45 - 49';
      comment =
        'You have a lot of potential within but only needs to be more serious and less playful. If you are more disciplined, I believe the grades will improve';
    } else if (score < 55) {
      grade = 'C6';
      remark = 'Credit';
      label = '50 - 54';
      comment =
        'I am impressed with the performance. It shows you are taking your studies seriously';
    } else if (score < 60) {
      grade = 'C4';
      remark = 'Credit';
      label = '55 - 59';
      comment =
        'I am impressed with this performance. It shows you are taking your studies seriously';
    } else if (score < 65) {
      grade = 'B3';
      remark = 'Good';
      label = '60 - 64';
      comment = 'A good performance';
    } else if (score < 70) {
      grade = 'B2';
      remark = 'Very Good';
      label = '65 - 69';
      comment = 'A very good performance';
    } else if (score < 80) {
      grade = 'B1';
      remark = 'Very Good';
      label = '70 - 79';
      comment = 'A very good performance';
    } else if (score < 90) {
      grade = 'A2';
      remark = 'Excellent';
      label = '80 - 89';
      comment = 'An intelligent and excellent performance';
    } else {
      grade = 'A1';
      remark = 'Distinction';
      label = '90 - 100';
      comment = 'A very brilliant and clever performance';
    }
    return [grade, remark, label, comment];
  }

  function LabelText({
    label,
    text,
  }: {
    label: string;
    text: string | number | undefined | React.ReactNode;
  }) {
    return (
      <Div fontWeight={'bold'}>
        <Text as={'span'} textTransform={'uppercase'}>
          {label}:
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

  return (
    <ResultSheetLayout resultProps={props}>
      <Div
        mx={'auto'}
        width={'900px'}
        px={3}
        position={'relative'}
        id="result-sheet"
      >
        <VStack align={'stretch'}>
          <HStack background={'#FCFCFC'} p={2}>
            {displaySchoolLogo && (
              <Avatar
                size={'2xl'}
                name="Institution logo"
                src={currentInstitution.photo ?? ImagePaths.default_school_logo}
              />
            )}
            <VStack
              spacing={1}
              align={'stretch'}
              width={'full'}
              textAlign={'center'}
            >
              <Text
                fontSize={'2xl'}
                fontWeight={'extrabold'}
                textAlign={'center'}
                color={'#ff7900'}
                textShadow={'2px 2px #000'}
                textTransform={'uppercase'}
                whiteSpace={'nowrap'}
              >
                {currentInstitution.name}
              </Text>
              <Text
                fontSize={'md'}
                fontWeight={'bold'}
                textAlign={'center'}
                color={'black'}
                textTransform={'uppercase'}
                whiteSpace={'nowrap'}
              >
                {currentInstitution.caption}
              </Text>
              <Text
                fontSize={'2xl'}
                fontWeight={'extrabold'}
                textAlign={'center'}
                color={'#0097df'}
                textTransform={'uppercase'}
                whiteSpace={'nowrap'}
              >
                {currentInstitution.subtitle}
              </Text>
            </VStack>
          </HStack>
          <Flex
            flexDirection={'row'}
            justifyContent={'space-between'}
            fontSize={'sm'}
          >
            <VStack spacing={0} align={'left'}>
              {resultSummary1
                .filter((item) => shouldDisplayHeaderDetail(item.label))
                .map((item) => (
                  <LabelText
                    label={item.label}
                    text={item.value}
                    key={item.label}
                  />
                ))}
            </VStack>
            <VStack spacing={0} align={'left'}>
              {resultSummary2
                .filter((item) => shouldDisplayHeaderDetail(item.label))
                .map((item) => (
                  <LabelText
                    label={item.label}
                    text={item.value}
                    key={item.label}
                  />
                ))}
            </VStack>
          </Flex>
          <div className="table-container">
            <table
              className="result-table"
              width={'100%'}
              style={{ borderColor: '#5b9bd5' }}
            >
              <thead
                style={{
                  background: 'red.800',
                  color: '#3f3f3f',
                  fontWeight: 'bold',
                  textTransform: 'uppercase',
                  fontSize: '12px',
                }}
              >
                <tr>
                  <th
                    style={{
                      background: '#5b9bd5',
                      color: '#fff',
                    }}
                  >
                    Subject
                  </th>
                  {displayResult &&
                    relevantAssessments.map((assessment) => (
                      <th key={assessment.id}>{startCase(assessment.title)}</th>
                    ))}
                  {displayResult && showExamResult && <th>Exam</th>}
                  {displayTotaling && <th>Total</th>}
                  {!hidePosition && <th>Pos</th>}
                  {displaySubjectGrade && <th>Grade</th>}
                  {displayTotaling && <th>Highest</th>}
                  {displayTotaling && <th>Lowest</th>}
                  {displaySubjectComment && <th>Subject Comment</th>}
                </tr>
              </thead>
              <tbody>
                {courseResults.map((courseResult) => {
                  const { grade, remark } = ResultUtil.getGrade(
                    courseResult.result,
                    resultCommentTemplate
                  );
                  return (
                    <tr key={courseResult.id}>
                      <td style={{ fontWeight: 'bold' }}>
                        {courseResult.course?.title}
                      </td>
                      {displayResult &&
                        relevantAssessments.map((assessment) => (
                          <td key={assessment.id}>
                            {ResultUtil.getAssessmentValue(
                              courseResult,
                              assessment,
                              '-'
                            )}
                          </td>
                        ))}
                      {displayResult && showExamResult && (
                        <td>{courseResult.exam}</td>
                      )}
                      {displayTotaling && (
                        <td style={{ fontWeight: 'bold' }}>
                          {courseResult.result}
                        </td>
                      )}
                      {!hidePosition && <td>{courseResult.position}</td>}
                      {displaySubjectGrade && (
                        <td style={{ fontWeight: 'bold' }}>{grade}</td>
                      )}
                      {displayTotaling && (
                        <td>
                          {
                            courseResultInfoData[courseResult.course_id]
                              .max_score
                          }
                        </td>
                      )}
                      {displayTotaling && (
                        <td>
                          {
                            courseResultInfoData[courseResult.course_id]
                              .min_score
                          }
                        </td>
                      )}
                      {displaySubjectComment && <td>{remark}</td>}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <Spacer height={'10px'} />
          {teacherComment && (
            <>
              <HStack align={'stretch'}>
                <Text fontWeight={'semibold'} size={'xs'}>
                  {titles.headOfClassPossessive} comment:{' '}
                </Text>
                <Text>{teacherComment}</Text>
              </HStack>
              <Divider />
            </>
          )}
          {principalComment && (
            <>
              <HStack align={'stretch'}>
                <Text fontWeight={'semibold'} size={'xs'}>
                  {titles.headOfSchoolPossessive} comment:{' '}
                </Text>
                <Text>{principalComment}</Text>
              </HStack>
              <Divider />
            </>
          )}
          <br />
          <Flex flexDirection={'row'} justifyContent={'space-between'}>
            {resultCommentTemplate && resultCommentTemplate.length > 0 && (
              <div style={{ minWidth: '240px' }}>
                <table className="keys-table">
                  <thead>
                    <tr>
                      <th colSpan={3}>
                        <Text textAlign={'center'}>Key to Grades</Text>
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {/* {[100, 89, 79, 69, 64, 59, 54, 49, 44, 39].map((item) => { */}
                    {resultCommentTemplate.map((item) => {
                      const { grade, grade_label } = item;
                      // const [grade, remark, label] = getGrade(item);
                      return (
                        <tr key={item.id}>
                          <td>{`${item.min} - ${item.max}`}</td>
                          <td>{grade_label}</td>
                          <td>{grade}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
            <Div textAlign={'center'} mx={2}>
              <Img src={stamp} alt="School stamp" display={'inline-block'} />
            </Div>
            <DisplayTermResultEvaluation
              termResult={termResult}
              learningEvaluations={learningEvaluations}
            />
          </Flex>
        </VStack>
      </Div>
    </ResultSheetLayout>
  );
}
