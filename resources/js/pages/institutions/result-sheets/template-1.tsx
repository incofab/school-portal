import {
  Avatar,
  Divider,
  HStack,
  Spacer,
  Text,
  VStack,
} from '@chakra-ui/react';
import React from 'react';
import { Div } from '@/components/semantic';
import startCase from 'lodash/startCase';
import useSharedProps from '@/hooks/use-shared-props';
import '@/../../public/style/result-sheet.css';
import ImagePaths from '@/util/images';
import ResultUtil, { ResultProps, useResultSetting } from '@/util/result-util';
import ResultSheetLayout, {
  ClosingDate,
  getMaxObtainableScore,
  NextTermDate,
  SchoolStamp,
} from './result-sheet-layout';
import DisplayTermResultEvaluation from '@/components/display-term-result-evaluation-component';
import { roundNumber } from '@/util/util';

export default function Template1(props: ResultProps) {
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
    showExamResult,
  } = props;
  const { currentInstitution } = useSharedProps();
  const {
    hidePosition,
    displayGrade,
    displayResult,
    displaySubjectGrade,
    displaySubjectComment,
    displayClassPosition,
    displayStudentCount,
    displayStudentName,
    displayStudentId,
    displayClass,
    displaySession,
    displayTerm,
    displaySchoolLogo,
    displayTotaling,
    displayHeight,
  } = useResultSetting();
  const titles = ResultUtil.getClassificationGroupTitles(classification);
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

  function VerticalText({ text }: { text: string }) {
    return <Text className="vertical-header">{text}</Text>;
  }
  const resultDetail = [
    { label: 'Total Score', value: termResult.total_score },
    {
      label: 'Maximum Total Score',
      value: getMaxObtainableScore(props),
    },
    { label: 'Average Score', value: termResult.average },
    { label: 'Class Average Score', value: classResultInfo.average },
  ];

  function LabelText({
    label,
    text,
  }: {
    label: string;
    text: string | number | undefined;
  }) {
    return (
      <Div>
        <Text as={'span'} fontWeight={'semibold'}>
          {label}:
        </Text>
        <Text as={'span'} ml={3}>
          {text}
        </Text>
      </Div>
    );
  }

  // const svgCode = `<svg xmlns='http://www.w3.org/2000/svg' width='140' height='100' opacity='0.08' viewBox='0 0 100 100' transform='rotate(45)'><text x='0' y='50' font-size='18' fill='%23000'>${currentInstitution.name}</text></svg>`;
  // const backgroundStyle = {
  //   backgroundImage: `url("data:image/svg+xml;charset=utf-8,${encodeURIComponent(
  //     svgCode
  //   )}")`,
  //   backgroundRepeat: 'repeat',
  //   backgroundColor: 'white',
  // };
  return (
    <ResultSheetLayout resultProps={props}>
      <Div
        mx={'auto'}
        width={'900px'}
        px={3}
        id="result-sheet"
        position={'relative'}
      >
        <VStack align={'stretch'}>
          <HStack background={'#FAFAFA'} p={2}>
            {displaySchoolLogo && (
              <Avatar
                size={'2xl'}
                name="Institution logo"
                src={currentInstitution.photo ?? ImagePaths.default_school_logo}
              />
            )}
            <VStack spacing={1} align={'stretch'} width={'full'}>
              <Text fontSize={'2xl'} fontWeight={'bold'} textAlign={'center'}>
                {currentInstitution.name}
              </Text>
              <Text
                textAlign={'center'}
                fontSize={'18px'}
                whiteSpace={'nowrap'}
              >
                {currentInstitution.address}
                <br /> {currentInstitution.email} | {currentInstitution.phone}
              </Text>
              <Text
                fontWeight={'semibold'}
                textAlign={'center'}
                fontSize={'18px'}
              >
                {displaySession && `${academicSession?.title} - `}
                {displayTerm &&
                  `${termResult.for_mid_term ? 'Mid ' : ''}${startCase(
                    termResult.term
                  )} Term Result`}
              </Text>
            </VStack>
            <Avatar
              size={'2xl'}
              name={`${titles.student} logo`}
              src={student.user?.photo_url}
            />
          </HStack>
          <HStack>
            {displayStudentName && (
              <LabelText label="Name" text={student?.user?.full_name} />
            )}
            {displayStudentId && (
              <LabelText label={`${titles.student} ID`} text={student.code} />
            )}
            <Spacer />
            <LabelText label="Gender" text={student.user?.gender} />
          </HStack>
          <HStack mt={1}>
            {displayClass && (
              <LabelText label="Class" text={classification.title} />
            )}
            {displayClassPosition && (
              <>
                <Spacer />
                <LabelText
                  label="Position"
                  text={`${termResult.position} ${ResultUtil.getPositionSuffix(
                    termResult.position
                  )}`}
                />
              </>
            )}
            {displayGrade && (
              <LabelText
                label="Grade"
                text={
                  ResultUtil.getGrade(termResult.average, resultCommentTemplate)
                    .grade
                }
              />
            )}
            <Spacer />
            {displayStudentCount && (
              <LabelText
                label={`No of ${titles.students} in Class`}
                text={classResultInfo.num_of_students}
              />
            )}
          </HStack>
          {displayHeight && (
            <HStack>
              <LabelText label="Height" text={termResult.height} />
              <Spacer />
              <LabelText label="Weight" text={termResult.weight} />
            </HStack>
          )}
          <HStack>
            <ClosingDate resultProps={props} />
            <Spacer />
            <NextTermDate resultProps={props} />
          </HStack>
          <div className="table-container">
            <table className="result-table" width={'100%'}>
              <thead>
                <tr>
                  <th>Subjects</th>
                  {displayResult &&
                    relevantAssessments.map((assessment) => (
                      <th key={assessment.id}>
                        <VerticalText text={startCase(assessment.title)} />
                      </th>
                    ))}
                  {displayResult && showExamResult && (
                    <th>
                      <VerticalText text="Exam" />
                    </th>
                  )}
                  {displayTotaling && (
                    <th>
                      <VerticalText text="Total" />
                    </th>
                  )}
                  {displaySubjectGrade && (
                    <th>
                      <VerticalText text="Grade" />
                    </th>
                  )}
                  {!hidePosition && (
                    <th>
                      <VerticalText text="Position" />
                    </th>
                  )}
                  {displayTotaling && (
                    <th>
                      <VerticalText text="Class Average" />
                    </th>
                  )}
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
                      <td>{courseResult.course?.title}</td>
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
                      {displayTotaling && <td>{courseResult.result}</td>}
                      {/* <td>{courseResult.grade}</td> */}
                      {displaySubjectGrade && <td>{grade}</td>}
                      {!hidePosition && <td>{courseResult.position}</td>}
                      {displayTotaling && (
                        <td>
                          {
                            courseResultInfoData[courseResult.course_id]
                              ?.average
                          }
                        </td>
                      )}
                      {/* <td>{ResultUtil.getRemark(courseResult.grade)}</td> */}
                      {displaySubjectComment && <td>{remark}</td>}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <Spacer height={'10px'} />
          <Div>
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
          </Div>
          <Spacer height={'10px'} />
          <HStack align={'stretch'} justify={'space-between'}>
            <Div>
              {displayTotaling && (
                <table className="result-analysis-table">
                  <tbody>
                    {resultDetail.map(({ label, value }) => (
                      <tr key={label}>
                        <td style={{ width: '250px' }}>{label}</td>
                        <td>{roundNumber(value, 2)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
              <table
                className="result-analysis-table"
                width={'100%'}
                style={{ marginTop: '5px' }}
              >
                <thead>
                  <tr>
                    <th colSpan={3}>Keys</th>
                  </tr>
                  <tr>
                    <td>Score</td>
                    <td>Grade</td>
                    <td>Remark</td>
                  </tr>
                </thead>
                <tbody>
                  {resultCommentTemplate.map((item) => {
                    const { grade } = item;
                    return (
                      <tr key={grade}>
                        <td>{`${item.min}-${item.max}`}</td>
                        <td>{item.grade_label}</td>
                        <td>{grade}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </Div>
            <Div>
              {learningEvaluations.length > 0 && (
                <>
                  <Div flex={3}>
                    <DisplayTermResultEvaluation
                      termResult={termResult}
                      learningEvaluations={learningEvaluations}
                    />
                  </Div>
                  <Div>
                    <b>Number Rating:</b> 5 = Excellent, 4 = Good, 3 = Average,
                    2 = Below Average, 1 = Unsatisfactory
                  </Div>
                  <Div>
                    <b>Letter Rating:</b> A = Excellent, B = Good, C = Average,
                    D = Below Average, E = Unsatisfactory
                  </Div>
                </>
              )}
              <SchoolStamp
                mt={2}
                textAlign={'center'}
                opacity={0.5}
                position={'absolute'}
                bottom={0}
                right={50}
              />
            </Div>
          </HStack>
        </VStack>
        {/* <Div
          textAlign={'center'}
          position={'absolute'}
          bottom={150}
          right={0}
          opacity={0.5}
        >
          <SchoolStamp />
        </Div> */}
      </Div>
    </ResultSheetLayout>
  );
}
