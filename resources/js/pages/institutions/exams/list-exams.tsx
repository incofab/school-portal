import React from 'react';
import { Event, Exam } from '@/types/models';
import { HStack, IconButton, Icon, Text } from '@chakra-ui/react';
import DashboardLayout from '@/layout/dashboard-layout';
import { Inertia } from '@inertiajs/inertia';
import ServerPaginatedTable from '@/components/server-paginated-table';
import { PaginationResponse } from '@/types/types';
import Slab, { SlabBody, SlabHeading } from '@/components/slab';
import { LinkButton } from '@/components/buttons';
import { ServerPaginatedTableHeader } from '@/components/server-paginated-table';
import useInstitutionRoute from '@/hooks/use-institution-route';
import { StopCircleIcon, TrashIcon } from '@heroicons/react/24/solid';
import useWebForm from '@/hooks/use-web-form';
import useMyToast from '@/hooks/use-my-toast';
import DestructivePopover from '@/components/destructive-popover';
import tokenUserUtil from '@/util/token-user-util';
import { InstitutionPermission } from '@/types/permissions';
import useModalToggle from '@/hooks/use-modal-toggle';
import ExamTableFilters from '@/components/table-filters/exam-table-filters';
import PermissionGate from '@/components/permission-gate';
import useIsAdmin from '@/hooks/use-is-admin';
import useIsTeacher from '@/hooks/use-is-teacher';

interface Props {
  exams: PaginationResponse<Exam>;
  event: Event;
}

export default function ListExams({ exams, event }: Props) {
  const { instRoute } = useInstitutionRoute();
  const deleteForm = useWebForm({});
  const endExamForm = useWebForm({});
  const examFilterToggle = useModalToggle();
  const { handleResponseToast } = useMyToast();
  const isAdmin = useIsAdmin();
  const isTeacher = useIsTeacher();
  const canManageExams = isAdmin || isTeacher;
  const canManageExamCourses = canManageExams;
  const canViewExamActivity = canManageExams;

  async function deleteItem(obj: Exam) {
    const res = await deleteForm.submit((data, web) =>
      web.delete(instRoute('exams.destroy', [obj.id]))
    );
    handleResponseToast(res);
    Inertia.reload({ only: ['exams'] });
  }

  async function endExam(exam: Exam) {
    const res = await endExamForm.submit((data, web) =>
      web.post(instRoute('exams.end', [event.id, exam.id]))
    );
    handleResponseToast(res);
    Inertia.reload({ only: ['exams'] });
  }

  const headers: ServerPaginatedTableHeader<Exam>[] = [
    {
      label: 'Title',
      render: (row) =>
        String(tokenUserUtil(row.examable).getName() ?? row.external_reference),
    },
    {
      label: 'Num of Subjects',
      value: 'exam_courseables_count',
    },
    {
      label: 'Exam No',
      value: 'exam_no',
    },
    {
      label: 'Score',
      value: 'score',
    },
    {
      label: 'Class',
      render: (row) => tokenUserUtil(row.examable).getClassName(),
    },
    {
      label: 'Status',
      value: 'status',
    },
    ...(canManageExams || canManageExamCourses || canViewExamActivity
      ? [
          {
            label: 'Action',
            render: (row: Exam) => (
              <HStack>
                <PermissionGate
                  permissions={InstitutionPermission.NaturalAccess}
                >
                  <LinkButton
                    href={instRoute('exam-courseables.index', [row.id])}
                    variant={'link'}
                    title="Detail"
                  />
                </PermissionGate>
                <PermissionGate
                  permissions={InstitutionPermission.NaturalAccess}
                >
                  <LinkButton
                    href={instRoute('events.attempt-activity', [event.id])}
                    variant={'link'}
                    title="Activity"
                  />
                </PermissionGate>
                <PermissionGate
                  permissions={InstitutionPermission.NaturalAccess}
                >
                  {row.status !== 'ended' && (
                    <DestructivePopover
                      label={`End ${
                        tokenUserUtil(row.examable).getName() ??
                        row.external_reference
                      }’s exam? Submitted answers will be scored and the exam will be closed.`}
                      onConfirm={() => endExam(row)}
                      isLoading={endExamForm.processing}
                      positiveButtonLabel="End exam"
                    >
                      <IconButton
                        aria-label="End student exam"
                        icon={<Icon as={StopCircleIcon} />}
                        variant="ghost"
                        colorScheme="red"
                        title="End exam"
                      />
                    </DestructivePopover>
                  )}
                </PermissionGate>
                <PermissionGate
                  permissions={InstitutionPermission.NaturalAccess}
                >
                  <DestructivePopover
                    label={'Delete this exam'}
                    onConfirm={() => deleteItem(row)}
                    isLoading={deleteForm.processing}
                  >
                    <IconButton
                      aria-label={'Delete exam'}
                      icon={<Icon as={TrashIcon} />}
                      variant={'ghost'}
                      colorScheme={'red'}
                    />
                  </DestructivePopover>
                </PermissionGate>
              </HStack>
            ),
          },
        ]
      : []),
  ];

  return (
    <DashboardLayout>
      <Slab>
        <SlabHeading>
          <Text as={'div'} size={'md'} fontWeight={'medium'}>
            {event.title}
          </Text>
          <Text as={'div'} size={'sm'}>
            List Exams
          </Text>
        </SlabHeading>
        <SlabBody>
          <ServerPaginatedTable
            scroll={true}
            headers={headers}
            data={exams.data}
            keyExtractor={(row) => row.id}
            paginator={exams}
            hideSearchField={true}
            validFilters={['classification']}
            onFilterButtonClick={examFilterToggle.open}
          />
        </SlabBody>
      </Slab>
      <ExamTableFilters {...examFilterToggle.props} />
    </DashboardLayout>
  );
}
