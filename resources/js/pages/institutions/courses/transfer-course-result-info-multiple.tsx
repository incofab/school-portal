import React, { useRef, useState } from 'react';
import {
  Box,
  Button,
  Checkbox,
  Divider,
  FormControl,
  FormLabel,
  HStack,
  SimpleGrid,
  Spinner,
  Text,
  VStack,
} from '@chakra-ui/react';
import { Inertia } from '@inertiajs/inertia';
import DashboardLayout from '@/layout/dashboard-layout';
import Slab, { SlabBody, SlabHeading } from '@/components/slab';
import { Assessment, CourseResultInfo } from '@/types/models';
import { TermType } from '@/types/types';
import useInstitutionRoute from '@/hooks/use-institution-route';
import useSharedProps from '@/hooks/use-shared-props';
import useWebForm, { useWeb } from '@/hooks/use-web-form';
import useMyToast from '@/hooks/use-my-toast';
import FormControlBox from '@/components/forms/form-control-box';
import MySelect from '@/components/dropdown-select/my-select';
import ClassificationSelect from '@/components/selectors/classification-select';
import AcademicSessionSelect from '@/components/selectors/academic-session-select';
import startCase from 'lodash/startCase';

interface Props {
  courseResultInfos: CourseResultInfo[];
  assessments: Assessment[];
  filters: {
    classification_id: number | null;
    academic_session_id: number | null;
    term: string | null;
    for_mid_term: boolean;
  };
}

type AssessmentMap = Record<string, (string | number)[]>;

function filterAssessments(
  assessments: Assessment[],
  term: string,
  forMidTerm: boolean,
  classificationId: number
) {
  return assessments.filter(
    (assessment) =>
      (assessment.term === null || assessment.term === term) &&
      (assessment.for_mid_term === null ||
        assessment.for_mid_term === forMidTerm) &&
      (!assessment.classifications?.length ||
        assessment.classifications.some((item) => item.id === classificationId))
  );
}

export default function TransferCourseResultInfoMultiple({
  courseResultInfos,
  assessments,
  filters,
}: Props) {
  const { instRoute } = useInstitutionRoute();
  const { usesMidTermResult } = useSharedProps();
  const { handleResponseToast, toastError } = useMyToast();
  const [subjects, setSubjects] = useState(courseResultInfos);
  const [loadingSubjects, setLoadingSubjects] = useState(false);
  const requestSequence = useRef(0);
  const web = useWeb();
  const termOptions = Object.values(TermType).map((term) => ({
    label: startCase(term),
    value: term,
  }));

  const terms = Object.values(TermType);
  const sourceTermIndex = filters.term
    ? terms.indexOf(filters.term as TermType)
    : -1;
  const initialTargetTerm =
    sourceTermIndex >= 0
      ? terms[(sourceTermIndex + 1) % terms.length]
      : terms[0];
  const buildAssessmentMap = (
    term: string,
    forMidTerm: boolean,
    classificationId: number | null
  ): AssessmentMap => {
    const targetAssessments = classificationId
      ? filterAssessments(assessments, term, forMidTerm, classificationId)
      : [];
    return Object.fromEntries([
      ...targetAssessments.map((assessment) => [String(assessment.id), []]),
      ['exam', []],
    ]);
  };

  const webForm = useWebForm(() => ({
    classification_id: filters.classification_id,
    academic_session_id: filters.academic_session_id,
    source_term: filters.term ?? '',
    source_for_mid_term: filters.for_mid_term,
    term: initialTargetTerm,
    for_mid_term: false,
    course_result_info_ids: courseResultInfos.map((item) => item.id),
    assessment_map: buildAssessmentMap(
      initialTargetTerm,
      false,
      filters.classification_id
    ),
  }));

  const sourceAssessments =
    webForm.data.source_term && webForm.data.classification_id
      ? filterAssessments(
          assessments,
          webForm.data.source_term,
          webForm.data.source_for_mid_term,
          webForm.data.classification_id
        )
      : [];

  const ready = Boolean(
    webForm.data.classification_id &&
      webForm.data.academic_session_id &&
      webForm.data.source_term !== ''
  );
  const targetAssessments =
    ready && webForm.data.classification_id
      ? filterAssessments(
          assessments,
          webForm.data.term,
          webForm.data.for_mid_term,
          webForm.data.classification_id
        )
      : [];
  const sourceOptions = [
    ...sourceAssessments.map((item) => ({
      label: `${item.title} (Max ${item.max})`,
      value: item.id,
    })),
    { label: 'Exam', value: 'exam' },
  ];
  const selectedCount = webForm.data.course_result_info_ids.length;

  const updateFilters = async (next: Partial<typeof filters>) => {
    const values = {
      classification_id:
        next.classification_id !== undefined
          ? next.classification_id
          : webForm.data.classification_id,
      academic_session_id:
        next.academic_session_id !== undefined
          ? next.academic_session_id
          : webForm.data.academic_session_id,
      term:
        next.term !== undefined ? next.term : webForm.data.source_term || null,
      for_mid_term:
        next.for_mid_term !== undefined
          ? next.for_mid_term
          : webForm.data.source_for_mid_term,
    };
    const sourceTerm = values.term ?? '';
    const sourceTermIndex = sourceTerm
      ? terms.indexOf(sourceTerm as TermType)
      : -1;
    const targetTerm =
      next.term !== undefined && sourceTermIndex >= 0
        ? terms[(sourceTermIndex + 1) % terms.length]
        : webForm.data.term;

    webForm.setData({
      ...webForm.data,
      classification_id: values.classification_id,
      academic_session_id: values.academic_session_id,
      source_term: sourceTerm,
      source_for_mid_term: values.for_mid_term,
      term: targetTerm,
      course_result_info_ids: [],
      assessment_map: buildAssessmentMap(
        targetTerm,
        webForm.data.for_mid_term,
        values.classification_id
      ),
    });
    setSubjects([]);
    setLoadingSubjects(true);
    const requestId = ++requestSequence.current;
    try {
      const response = await web.get(
        instRoute('course-result-info.transfer-multiple.create'),
        {
          params: {
            ...values,
            classification_id: values.classification_id ?? '',
            academic_session_id: values.academic_session_id ?? '',
            term: values.term ?? '',
            for_mid_term: values.for_mid_term ? 1 : 0,
          },
          headers: { Accept: 'application/json' },
        }
      );
      if (requestId !== requestSequence.current) return;
      const updatedSubjects = response.data.courseResultInfos ?? [];
      setSubjects(updatedSubjects);
      webForm.setValue(
        'course_result_info_ids',
        updatedSubjects.map((item: CourseResultInfo) => item.id)
      );
    } catch {
      if (requestId === requestSequence.current) {
        toastError(
          'Could not load results for these filters. Please try again.'
        );
      }
    } finally {
      if (requestId === requestSequence.current) setLoadingSubjects(false);
    }
  };

  const onSubmit = async () => {
    const res = await webForm.submit((data, web) =>
      web.post(instRoute('course-result-info.transfer-multiple.store'), {
        course_result_info_ids: data.course_result_info_ids,
        term: data.term,
        for_mid_term: usesMidTermResult && data.for_mid_term,
        assessment_map: data.assessment_map,
      })
    );
    if (!handleResponseToast(res)) return;
    Inertia.visit(instRoute('course-result-info.index'));
  };

  return (
    <DashboardLayout>
      <Slab>
        <SlabHeading title="Transfer Results for Multiple Subjects" />
        <SlabBody>
          <VStack align="stretch" spacing={6}>
            <Text color="gray.600" fontSize="sm">
              Choose the source class and results. Then select the subjects and
              map their scores to the destination assessments.
            </Text>
            <SimpleGrid columns={{ base: 1, md: 2 }} spacing={4}>
              <FormControl>
                <FormLabel>Class</FormLabel>
                <ClassificationSelect
                  selectValue={webForm.data.classification_id ?? undefined}
                  isMulti={false}
                  isClearable
                  onChange={(option: any) =>
                    updateFilters({ classification_id: option?.value ?? null })
                  }
                />
              </FormControl>
              <FormControl>
                <FormLabel>Academic Session</FormLabel>
                <AcademicSessionSelect
                  selectValue={webForm.data.academic_session_id ?? undefined}
                  isMulti={false}
                  isClearable
                  onChange={(option: any) =>
                    updateFilters({
                      academic_session_id: option?.value ?? null,
                    })
                  }
                />
              </FormControl>
              <FormControl>
                <FormLabel>Source Term</FormLabel>
                <MySelect
                  selectValue={webForm.data.source_term}
                  isMulti={false}
                  isClearable
                  getOptions={() => termOptions}
                  onChange={(option: any) =>
                    updateFilters({ term: option?.value ?? null })
                  }
                />
              </FormControl>
              {usesMidTermResult && (
                <FormControl>
                  <FormLabel>Source Result Type</FormLabel>
                  <Checkbox
                    isChecked={webForm.data.source_for_mid_term}
                    onChange={(event) =>
                      updateFilters({
                        for_mid_term: event.currentTarget.checked,
                      })
                    }
                  >
                    Mid-Term Results
                  </Checkbox>
                </FormControl>
              )}
            </SimpleGrid>

            {ready && (
              <>
                <Box borderWidth="1px" borderRadius="lg" p={4}>
                  <Text fontWeight="semibold" mb={3}>
                    Destination
                  </Text>
                  <SimpleGrid columns={{ base: 1, md: 2 }} spacing={4}>
                    <FormControlBox
                      form={webForm as any}
                      title="Target Term"
                      formKey="term"
                    >
                      <MySelect
                        selectValue={webForm.data.term}
                        isMulti={false}
                        getOptions={() => termOptions}
                        onChange={(option: any) => {
                          const term = option?.value;
                          if (!term) return;
                          webForm.setData({
                            ...webForm.data,
                            term,
                            assessment_map: buildAssessmentMap(
                              term,
                              webForm.data.for_mid_term,
                              webForm.data.classification_id
                            ),
                          });
                        }}
                      />
                    </FormControlBox>
                    {usesMidTermResult && (
                      <FormControl>
                        <FormLabel>Target Result Type</FormLabel>
                        <Checkbox
                          isChecked={webForm.data.for_mid_term}
                          onChange={(event) => {
                            const forMidTerm = event.currentTarget.checked;
                            webForm.setData({
                              ...webForm.data,
                              for_mid_term: forMidTerm,
                              assessment_map: buildAssessmentMap(
                                webForm.data.term,
                                forMidTerm,
                                webForm.data.classification_id
                              ),
                            });
                          }}
                        >
                          Mid-Term Results
                        </Checkbox>
                      </FormControl>
                    )}
                  </SimpleGrid>
                </Box>

                <VStack align="stretch" spacing={3}>
                  <HStack justify="space-between" wrap="wrap">
                    <Box>
                      <Text fontWeight="semibold">Subjects</Text>
                      <Text fontSize="sm" color="gray.600">
                        {selectedCount} of {subjects.length} selected
                      </Text>
                    </Box>
                    <Checkbox
                      isChecked={
                        selectedCount === subjects.length && selectedCount > 0
                      }
                      isIndeterminate={
                        selectedCount > 0 && selectedCount < subjects.length
                      }
                      onChange={(event) =>
                        webForm.setValue(
                          'course_result_info_ids',
                          event.currentTarget.checked
                            ? subjects.map((item) => item.id)
                            : []
                        )
                      }
                    >
                      Select all
                    </Checkbox>
                  </HStack>
                  {loadingSubjects ? (
                    <HStack role="status" aria-live="polite" py={4}>
                      <Spinner size="sm" />
                      <Text fontSize="sm" color="gray.600">
                        Loading recorded results…
                      </Text>
                    </HStack>
                  ) : subjects.length === 0 ? (
                    <Box borderWidth="1px" borderRadius="md" p={5}>
                      <Text fontWeight="medium">No recorded results found</Text>
                      <Text fontSize="sm" color="gray.600">
                        Choose a class, session, term, and result type that has
                        recorded results.
                      </Text>
                    </Box>
                  ) : (
                    subjects.map((item) => {
                      const selected =
                        webForm.data.course_result_info_ids.includes(item.id);
                      return (
                        <Box
                          key={item.id}
                          borderWidth="1px"
                          borderRadius="md"
                          p={4}
                          bg={selected ? 'white' : 'gray.50'}
                        >
                          <HStack
                            justify="space-between"
                            align="flex-start"
                            spacing={3}
                          >
                            <Box>
                              <Text fontWeight="semibold">
                                {item.course?.title ?? 'Subject'}
                              </Text>
                              <Text fontSize="sm" color="gray.600">
                                {startCase(item.term)}{' '}
                                {item.for_mid_term ? 'Mid-Term' : 'Term'} →{' '}
                                {startCase(webForm.data.term)}{' '}
                                {webForm.data.for_mid_term
                                  ? 'Mid-Term'
                                  : 'Term'}
                              </Text>
                            </Box>
                            <Checkbox
                              isChecked={selected}
                              aria-label={`Include ${
                                item.course?.title ?? 'subject'
                              }`}
                              onChange={(event) =>
                                webForm.setValue(
                                  'course_result_info_ids',
                                  event.currentTarget.checked
                                    ? [
                                        ...webForm.data.course_result_info_ids,
                                        item.id,
                                      ]
                                    : webForm.data.course_result_info_ids.filter(
                                        (id) => id !== item.id
                                      )
                                )
                              }
                            >
                              Include
                            </Checkbox>
                          </HStack>
                        </Box>
                      );
                    })
                  )}
                </VStack>

                <Box borderWidth="1px" borderRadius="lg" p={4}>
                  <VStack align="stretch" spacing={3}>
                    <Box>
                      <Text fontWeight="semibold">Assessment Mapping</Text>
                      <Text fontSize="sm" color="gray.600">
                        The same mapping is applied to each selected subject.
                        Multiple source assessments can be combined and their
                        scores summed.
                      </Text>
                    </Box>
                    <Divider />
                    {[
                      ...targetAssessments.map((item) => ({
                        label: `${item.title} (Max ${item.max})`,
                        value: item.id,
                      })),
                      { label: 'Exam', value: 'exam' },
                    ].map((target) => (
                      <SimpleGrid
                        key={target.value}
                        columns={{ base: 1, md: 2 }}
                        spacing={3}
                        alignItems="center"
                      >
                        <Text fontWeight="medium">{target.label}</Text>
                        <MySelect
                          isMulti
                          selectValue={
                            webForm.data.assessment_map[String(target.value)] ??
                            []
                          }
                          getOptions={() => sourceOptions}
                          onChange={(values: any) =>
                            webForm.setValue('assessment_map', {
                              ...webForm.data.assessment_map,
                              [String(target.value)]: (values ?? []).map(
                                (value: any) => value.value
                              ),
                            })
                          }
                        />
                      </SimpleGrid>
                    ))}
                  </VStack>
                </Box>
              </>
            )}

            <HStack justify="flex-end" spacing={2}>
              <Button
                variant="ghost"
                onClick={() =>
                  Inertia.visit(instRoute('course-result-info.index'))
                }
              >
                Cancel
              </Button>
              <Button
                colorScheme="brand"
                onClick={onSubmit}
                isLoading={webForm.processing}
                isDisabled={!ready || selectedCount === 0}
              >
                Transfer{' '}
                {selectedCount
                  ? `${selectedCount} Subject${selectedCount === 1 ? '' : 's'}`
                  : 'Results'}
              </Button>
            </HStack>
          </VStack>
        </SlabBody>
      </Slab>
    </DashboardLayout>
  );
}
