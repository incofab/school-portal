import React, { useMemo, useState } from 'react';
import {
  Box,
  FormControl,
  FormLabel,
  SimpleGrid,
  Stack,
  Text,
  Textarea,
  VStack,
} from '@chakra-ui/react';
import { Inertia } from '@inertiajs/inertia';
import Slab, { SlabBody, SlabHeading } from '@/components/slab';
import { BrandButton, LinkButton } from '@/components/buttons';
import DashboardLayout from '@/layout/dashboard-layout';
import { Div } from '@/components/semantic';
import useInstitutionRoute from '@/hooks/use-institution-route';
import useMyToast from '@/hooks/use-my-toast';
import useWebForm from '@/hooks/use-web-form';
import {
  ClassResultInfo,
  ResultCommentTemplate,
  TermResult,
} from '@/types/models';
import ResultUtil from '@/util/result-util';
import { roundNumber } from '@/util/util';
import startCase from 'lodash/startCase';

interface Props {
  classResultInfo: ClassResultInfo;
  termResults: TermResult[];
  resultCommentTemplate: ResultCommentTemplate[];
}

interface StudentComments {
  term_result_id: number;
  teacher_comment: string;
  principal_comment: string;
}

export default function RecordClassResultComments({
  classResultInfo,
  termResults,
  resultCommentTemplate,
}: Props) {
  const { instRoute } = useInstitutionRoute();
  const { handleResponseToast } = useMyToast();
  const initialComments = useMemo(
    () =>
      Object.fromEntries(
        termResults.map((result) => [
          result.id,
          {
            term_result_id: result.id,
            teacher_comment:
              ResultUtil.getTeachersComment(
                result.average,
                resultCommentTemplate,
                result.teacher_comment
              ) ?? '',
            principal_comment:
              ResultUtil.getPrincipalsComment(
                result.average,
                resultCommentTemplate,
                result.principal_comment
              ) ?? '',
          },
        ])
      ),
    [termResults, resultCommentTemplate]
  );
  const [drafts, setDrafts] =
    useState<Record<number, StudentComments>>(initialComments);
  const [savedDrafts, setSavedDrafts] =
    useState<Record<number, StudentComments>>(initialComments);
  const form = useWebForm({ comments: [] as Partial<StudentComments>[] });

  const changedComments = termResults.flatMap((result) => {
    const current = drafts[result.id];
    const saved = savedDrafts[result.id];
    const changed: Partial<StudentComments> = {
      term_result_id: result.id,
    };
    if (current.teacher_comment !== saved.teacher_comment) {
      changed.teacher_comment = current.teacher_comment;
    }
    if (current.principal_comment !== saved.principal_comment) {
      changed.principal_comment = current.principal_comment;
    }
    return Object.keys(changed).length > 1 ? [changed] : [];
  });

  const updateComment = (
    id: number,
    field: 'teacher_comment' | 'principal_comment',
    value: string
  ) => {
    setDrafts((current) => ({
      ...current,
      [id]: { ...current[id], [field]: value },
    }));
  };

  const save = async () => {
    if (!changedComments.length) return;
    const response = await form.submit((data, web) =>
      web.post(
        instRoute('class-result-info.save-comments', [classResultInfo.id]),
        { comments: changedComments }
      )
    );
    if (!handleResponseToast(response)) return;
    setSavedDrafts((current) => {
      const next = { ...current };
      changedComments.forEach((comment) => {
        const id = comment.term_result_id!;
        next[id] = { ...drafts[id] };
      });
      return next;
    });
    Inertia.reload({ only: ['termResults'] });
  };

  const info = classResultInfo;
  const commentTitles = ResultUtil.getClassificationGroupTitles(
    info.classification
  );
  const highestAverage = Math.max(
    ...termResults.map((result) => Number(result.average ?? 0)),
    0
  );
  const termLabel = `${startCase(info.term)} ${
    info.for_mid_term ? 'Mid-' : ''
  }Term`;

  return (
    <DashboardLayout>
      <Div>
        <VStack align="stretch" spacing={4}>
          <Slab>
            <SlabHeading
              title="Record Class Comments"
              rightElement={
                <Stack direction={{ base: 'column', sm: 'row' }}>
                  <LinkButton
                    href={instRoute('class-result-info.index')}
                    title="Back to Class Results"
                    variant="outline"
                    w={{ base: 'full', sm: 'auto' }}
                  />
                  <BrandButton
                    title="Save Changes"
                    onClick={save}
                    isLoading={form.processing}
                    isDisabled={!changedComments.length}
                    w={{ base: 'full', sm: 'auto' }}
                  />
                </Stack>
              }
            />
            <SlabBody>
              <Text color="gray.600">
                {info.classification?.title} · {info.academic_session?.title} ·{' '}
                {termLabel}
              </Text>
            </SlabBody>
          </Slab>

          {termResults.length ? (
            termResults.map((result) => (
              <Slab key={result.id} px={{ base: 4, md: 6 }}>
                <SlabHeading
                  title={result.student?.user?.full_name || 'Student'}
                  rightElement={
                    result.student?.code ? (
                      <Text fontSize="sm" color="gray.500">
                        {result.student.code}
                      </Text>
                    ) : undefined
                  }
                />
                <SlabBody>
                  <VStack align="stretch" spacing={5}>
                    <SimpleGrid columns={{ base: 2, md: 4 }} spacing={3}>
                      {[
                        {
                          label: 'Student Average',
                          value: `${roundNumber(result.average, 2)}%`,
                        },
                        {
                          label: 'Class Mean Average',
                          value: `${roundNumber(info.average, 2)}%`,
                        },
                        {
                          label: 'Highest Student Average',
                          value: `${roundNumber(highestAverage, 2)}%`,
                        },
                        {
                          label: 'Class Position',
                          value: `${result.position} of ${termResults.length}`,
                        },
                      ].map((stat) => (
                        <Box
                          key={stat.label}
                          borderWidth="1px"
                          borderRadius="md"
                          px={3}
                          py={2}
                          minW={0}
                        >
                          <Text color="gray.500" fontSize="xs">
                            {stat.label}
                          </Text>
                          <Text
                            fontWeight="semibold"
                            fontSize={{ base: 'md', md: 'lg' }}
                          >
                            {stat.value}
                          </Text>
                        </Box>
                      ))}
                    </SimpleGrid>

                    <SimpleGrid columns={{ base: 1, lg: 2 }} spacing={4}>
                      <FormControl>
                        <FormLabel>
                          {commentTitles.headOfSchoolPossessive} Comment
                        </FormLabel>
                        <Textarea
                          aria-label={`${
                            commentTitles.headOfSchoolPossessive
                          } Comment for ${
                            result.student?.user?.full_name ?? 'student'
                          }`}
                          value={drafts[result.id]?.principal_comment ?? ''}
                          onChange={(event) =>
                            updateComment(
                              result.id,
                              'principal_comment',
                              event.target.value
                            )
                          }
                          minH="120px"
                          resize="vertical"
                        />
                      </FormControl>
                      <FormControl>
                        <FormLabel>
                          {commentTitles.headOfClassPossessive} Comment
                        </FormLabel>
                        <Textarea
                          aria-label={`${
                            commentTitles.headOfClassPossessive
                          } Comment for ${
                            result.student?.user?.full_name ?? 'student'
                          }`}
                          value={drafts[result.id]?.teacher_comment ?? ''}
                          onChange={(event) =>
                            updateComment(
                              result.id,
                              'teacher_comment',
                              event.target.value
                            )
                          }
                          minH="120px"
                          resize="vertical"
                        />
                      </FormControl>
                    </SimpleGrid>
                  </VStack>
                </SlabBody>
              </Slab>
            ))
          ) : (
            <Slab>
              <Text>No term results are available for this class yet.</Text>
            </Slab>
          )}

          {termResults.length > 0 && (
            <Stack direction={{ base: 'column', sm: 'row' }} justify="flex-end">
              <BrandButton
                title="Save Changes"
                onClick={save}
                isLoading={form.processing}
                isDisabled={!changedComments.length}
                w={{ base: 'full', sm: 'auto' }}
              />
            </Stack>
          )}
        </VStack>
      </Div>
    </DashboardLayout>
  );
}
