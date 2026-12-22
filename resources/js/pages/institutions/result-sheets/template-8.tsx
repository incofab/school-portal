import {
  Avatar,
  Box,
  SimpleGrid,
  Divider,
  HStack,
  Img,
  Spacer,
  Text,
  VStack,
  Table,
  Thead,
  Tbody,
  Tr,
  Th,
  Td,
  Badge,
  Card,
  CardBody,
} from '@chakra-ui/react';
import React from 'react';
import { Div } from '@/components/semantic';
import startCase from 'lodash/startCase';
import useSharedProps from '@/hooks/use-shared-props';
import '@/../../public/style/result-sheet.css';
import ImagePaths from '@/util/images';
import DisplayTermResultEvaluation from '@/components/display-term-result-evaluation-component';
import ResultUtil, { ResultProps, useResultSetting } from '@/util/result-util';
import ResultSheetLayout from './result-sheet-layout';
import DateTimeDisplay from '@/components/date-time-display';
import { dateFormat, formatAsDate } from '@/util/util';

export default function Template8(props: ResultProps) {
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
    displaySubjectComment,
    displaySchoolLogo,
    displayStudentName,
    displayStudentId,
    displayClass,
    displaySession,
    displayTerm,
    displayTotaling,
    displayClassPosition,
    displayGrade,
    displayStudentCount,
    accentColor,
    displayResult,
    displaySubjectGrade,
    displayHeight,
  } = useResultSetting();
  const titles = ResultUtil.getClassificationGroupTitles(classification);
  const nextTermResumptionDate =
    classResultInfo.next_term_resumption_date ??
    termDetail?.next_term_resumption_date;

  const relevantAssessments = ResultUtil.getRelevantAssessments(
    assessments,
    courseResults
  );

  // Color Theme
  const themeColor = accentColor;
  const themeLight = 'teal.50';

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

  function SummaryCard({
    label,
    value,
  }: {
    label: string;
    value: React.ReactNode;
  }) {
    return (
      <Card variant={'outline'} borderColor={themeColor}>
        <CardBody p={3} textAlign={'center'}>
          <Text
            fontSize={'xs'}
            textTransform={'uppercase'}
            color={'gray.500'}
            fontWeight={'bold'}
          >
            {label}
          </Text>
          <Text fontSize={'md'} fontWeight={'bold'} color={themeColor}>
            {value}
          </Text>
        </CardBody>
      </Card>
    );
  }

  return (
    <ResultSheetLayout resultProps={props}>
      <Div
        mx="auto"
        width="900px"
        px={0}
        position="relative"
        id="result-sheet"
        bg="white"
      >
        {/* Header Section */}
        <HStack
          align="stretch"
          spacing={0}
          mb={6}
          borderBottomWidth={4}
          borderBottomColor={themeColor}
        >
          {/* Left: Institution Branding */}
          <Box
            bg={themeColor}
            color="white"
            px={6}
            py={4}
            flex={1}
            borderTopRightRadius={0}
          >
            <VStack align="start" spacing={3}>
              <HStack spacing={3}>
                {displaySchoolLogo && (
                  <Avatar
                    size="xl"
                    name="School Logo"
                    src={
                      currentInstitution.photo ?? ImagePaths.default_school_logo
                    }
                    bg="white"
                    p={1}
                  />
                )}
                <VStack align="start" spacing={0}>
                  <Text fontSize="2xl" fontWeight="black" lineHeight={1}>
                    {currentInstitution.name}
                  </Text>
                  <Text fontSize="sm" opacity={0.9}>
                    {currentInstitution.address}
                  </Text>
                  <Text fontSize="xs" opacity={0.8}>
                    {currentInstitution.email}
                  </Text>
                </VStack>
              </HStack>
              {displaySession && (
                <Badge
                  colorScheme="white"
                  variant="outline"
                  px={2}
                  py={1}
                  fontSize="xs"
                >
                  {academicSession.title} Session
                </Badge>
              )}
            </VStack>
          </Box>

          {/* Right: Student Info */}
          <Box flex={1} px={6} py={4} bg={themeLight}>
            <HStack w={'full'} spacing={2}>
              <Spacer />
              <VStack align="end" spacing={1}>
                {displayTerm && (
                  <Text fontSize="2xl" fontWeight="bold" color="gray.700">
                    {startCase(termResult.term)} Term Report
                  </Text>
                )}
                {displayStudentName && (
                  <Text fontSize="xl" fontWeight="bold" textAlign="right">
                    {student.user?.full_name}
                  </Text>
                )}
                <Text fontSize="sm" color="gray.600">
                  {displayClass && classification.title}
                  {displayClass && displayStudentId && ' | '}
                  {displayStudentId && student.code}
                </Text>
              </VStack>
              <Avatar
                size="xl"
                name={`${titles.student} Photo`}
                src={student.user?.photo ?? ''}
                borderColor={themeColor}
                borderWidth={2}
                mb={2}
              />
            </HStack>
          </Box>
        </HStack>

        {/* Summary Cards */}
        <SimpleGrid columns={4} spacing={4} px={6} mb={6}>
          {displayTotaling && (
            <SummaryCard label="Total Score" value={termResult.total_score} />
          )}
          {displayTotaling && (
            <SummaryCard label="Average" value={`${termResult.average}`} />
          )}
          {displayGrade && (
            <SummaryCard
              label="Overall Grade"
              value={
                ResultUtil.getGrade(termResult.average, resultCommentTemplate)
                  .grade
              }
            />
          )}
          {displayClassPosition && (
            <SummaryCard
              label="Position"
              value={ResultUtil.formatPosition(termResult.position)}
            />
          )}
          {displayStudentCount && (
            <SummaryCard
              label={`${titles.students} in Class`}
              value={classResultInfo.num_of_students}
            />
          )}
          {displayHeight && (
            <>
              <SummaryCard label="Height" value={termResult.height ?? '-'} />
              <SummaryCard label="Weight" value={termResult.weight ?? '-'} />
            </>
          )}
          {termDetail?.end_date && (
            <SummaryCard
              label="Closing Date"
              value={formatAsDate(termDetail?.end_date)}
            />
          )}
          {nextTermResumptionDate && (
            <SummaryCard
              label="Next Term Begins"
              value={formatAsDate(nextTermResumptionDate)}
            />
          )}
        </SimpleGrid>

        {/* Resumption Date Banner if exists */}
        {classResultInfo.next_term_resumption_date && (
          <Box
            mx={6}
            mb={6}
            p={2}
            bg="orange.50"
            borderLeftWidth={4}
            borderLeftColor="orange.400"
          >
            <Text fontSize="sm" fontWeight="medium" color="orange.800">
              Next Term Begins:{' '}
              <DateTimeDisplay
                as={'span'}
                dateTime={classResultInfo.next_term_resumption_date}
                dateTimeformat={dateFormat}
                fontWeight={'bold'}
              />
            </Text>
          </Box>
        )}

        {/* Results Table */}
        <Box px={6} mb={6}>
          <Table size="sm" variant="striped" colorScheme="teal">
            <Thead bg={themeColor}>
              <Tr>
                <Th color="white" borderTopLeftRadius="md">
                  Subject
                </Th>
                {displayResult &&
                  relevantAssessments.map((a) => (
                    <Th key={a.id} isNumeric color="white">
                      {a.title}
                    </Th>
                  ))}
                {displayResult && showExamResult && (
                  <Th isNumeric color="white">
                    Exam
                  </Th>
                )}
                {displayResult && (
                  <Th isNumeric color="white">
                    Total
                  </Th>
                )}
                {displaySubjectGrade && <Th color="white">Grade</Th>}
                {!hidePosition && (
                  <Th isNumeric color="white">
                    Pos
                  </Th>
                )}
                {displayResult && (
                  <Th isNumeric color="white">
                    Avg
                  </Th>
                )}
                {displaySubjectComment && (
                  <Th color="white" borderTopRightRadius="md">
                    Subject Comment
                  </Th>
                )}
              </Tr>
            </Thead>
            <Tbody>
              {courseResults.map((result) => {
                const { grade, remark } = ResultUtil.getGrade(
                  result.result,
                  resultCommentTemplate
                );
                return (
                  <Tr key={result.id}>
                    <Td fontWeight="medium">{result.course?.title}</Td>
                    {displayResult &&
                      relevantAssessments.map((a) => (
                        <Td key={a.id} isNumeric>
                          {ResultUtil.getAssessmentValue(result, a, '-')}
                        </Td>
                      ))}
                    {displayResult && showExamResult && (
                      <Td isNumeric>{result.exam}</Td>
                    )}
                    {displayResult && (
                      <Td isNumeric fontWeight="bold">
                        {result.result}
                      </Td>
                    )}
                    {displaySubjectGrade && (
                      <Td>
                        <Badge colorScheme={ResultUtil.getGradeColor(grade)}>
                          {grade}
                        </Badge>
                      </Td>
                    )}
                    {!hidePosition && (
                      <Td isNumeric>
                        {ResultUtil.formatPosition(result.position)}
                      </Td>
                    )}
                    {displayResult && (
                      <Td isNumeric color="gray.500">
                        {courseResultInfoData[result.course_id]?.average ?? '-'}
                      </Td>
                    )}
                    {displaySubjectComment && <Td fontSize="xs">{remark}</Td>}
                  </Tr>
                );
              })}
            </Tbody>
          </Table>
        </Box>

        {/* Learning Evaluations & Comments */}
        <Box px={6}>
          <DisplayTermResultEvaluation
            termResult={termResult}
            learningEvaluations={learningEvaluations}
          />

          <Divider my={6} borderColor="gray.300" />

          <SimpleGrid columns={2} spacing={8}>
            <VStack align="stretch" spacing={4}>
              {teacherComment && (
                <>
                  <Box>
                    <Text fontWeight="bold" color={themeColor} mb={1}>
                      {titles.headOfClassPossessive} Remark
                    </Text>
                    <Text fontSize="sm" fontStyle="italic" minH="40px">
                      {teacherComment}
                    </Text>
                  </Box>
                  <Divider />
                </>
              )}
              {principalComment && (
                <Box>
                  <Text fontWeight="bold" color={themeColor} mb={1}>
                    {titles.headOfSchoolPossessive} Remark
                  </Text>
                  <Text fontSize="sm" fontStyle="italic" minH="40px">
                    {principalComment}
                  </Text>
                </Box>
              )}
              <Box mt={2}>
                {stamp && (
                  <Img src={stamp} alt="Stamp" maxH="80px" opacity={0.8} />
                )}
              </Box>
            </VStack>

            {/* Grading Keys */}
            {resultCommentTemplate && resultCommentTemplate.length > 0 && (
              <Box bg="gray.50" p={4} borderRadius="md">
                <Text fontWeight="bold" mb={2} fontSize="sm">
                  Grading System
                </Text>
                <Table size="xs" variant="simple">
                  <Thead>
                    <Tr>
                      <Th>Range</Th>
                      <Th>Grade</Th>
                      <Th>Remark</Th>
                    </Tr>
                  </Thead>
                  <Tbody>
                    {resultCommentTemplate.map((item) => (
                      <Tr key={item.id}>
                        <Td>
                          {item.min} - {item.max}
                        </Td>
                        <Td fontWeight="bold">{item.grade}</Td>
                        <Td>{item.grade_label}</Td>
                      </Tr>
                    ))}
                  </Tbody>
                </Table>
              </Box>
            )}
          </SimpleGrid>
        </Box>
        <Spacer height="40px" />
      </Div>
    </ResultSheetLayout>
  );
}
