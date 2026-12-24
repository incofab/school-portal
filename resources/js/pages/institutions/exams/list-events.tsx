import React from 'react';
import { Assessment, CourseTeacher, Event } from '@/types/models';
import {
  Alert,
  AlertDescription,
  AlertIcon,
  AlertTitle,
  HStack,
  IconButton,
  Icon,
  Stack,
  Text,
} from '@chakra-ui/react';
import DashboardLayout from '@/layout/dashboard-layout';
import { Inertia } from '@inertiajs/inertia';
import ServerPaginatedTable from '@/components/server-paginated-table';
import { PaginationResponse } from '@/types/types';
import { CloudArrowDownIcon, PencilIcon } from '@heroicons/react/24/outline';
import Slab, { SlabBody, SlabHeading } from '@/components/slab';
import { LinkButton } from '@/components/buttons';
import { ServerPaginatedTableHeader } from '@/components/server-paginated-table';
import useInstitutionRoute from '@/hooks/use-institution-route';
import { InertiaLink } from '@inertiajs/inertia-react';
import {
  CheckBadgeIcon,
  PaperAirplaneIcon,
  StopCircleIcon,
  TrashIcon,
} from '@heroicons/react/24/solid';
import useWebForm from '@/hooks/use-web-form';
import useMyToast from '@/hooks/use-my-toast';
import DestructivePopover from '@/components/destructive-popover';
import DateTimeDisplay from '@/components/date-time-display';
import { dateTimeFormat } from '@/util/util';
import TransferEventResultModal from '@/components/modals/transfer-event-result-modal';
import { useModalValueToggle } from '@/hooks/use-modal-toggle';
import { InstitutionPermission } from '@/types/permissions';
import PermissionGate from '@/components/permission-gate';
import useIsAdmin from '@/hooks/use-is-admin';
import useIsTeacher from '@/hooks/use-is-teacher';
import startCase from 'lodash/startCase';
import ListEmptyState from '@/components/list-empty-state';

interface Props {
  events: PaginationResponse<Event>;
  assessments: Assessment[];
  courseTeacher?: CourseTeacher;
}

export default function ListEvents({
  events,
  assessments,
  courseTeacher,
}: Props) {
  const { instRoute } = useInstitutionRoute();
  const deleteForm = useWebForm({});
  const endExamsForm = useWebForm({});
  const { handleResponseToast } = useMyToast();
  const isAdmin = useIsAdmin();
  const isTeacher = useIsTeacher();
  const canManageEvents = isAdmin || isTeacher;
  const canManageEventCourses = canManageEvents;
  const canViewExams = canManageEvents;
  const canTransferResults = canManageEvents;
  const canViewStaffActions =
    canManageEvents ||
    canManageEventCourses ||
    canViewExams ||
    canTransferResults;
  const transferEventResultModalToggle = useModalValueToggle<Event>();

  function handleTransferEventResult(row: Event) {
    const eventCourseablesCount = row.event_courseables_count ?? 0;

    if (eventCourseablesCount > 1) {
      Inertia.visit(instRoute('events.transfer-results-multiple', [row.id]));
      return;
    }

    transferEventResultModalToggle.open(row);
  }

  async function deleteItem(obj: Event) {
    const res = await deleteForm.submit((data, web) =>
      web.delete(instRoute('events.destroy', [obj.id]))
    );
    handleResponseToast(res);
    Inertia.reload({ only: ['events'] });
  }

  async function endEventExams(event: Event) {
    const res = await endExamsForm.submit((data, web) =>
      web.post(instRoute('events.end-exams', [event.id]))
    );
    handleResponseToast(res);
    Inertia.reload({ only: ['events'] });
  }

  const headers: ServerPaginatedTableHeader<Event>[] = [
    {
      label: 'Title',
      value: 'title',
    },
    {
      label: 'Code',
      value: 'code',
    },
    {
      label: 'Duration',
      value: 'duration',
    },
    {
      label: 'Starts at',
      value: 'starts_at',
      render: (row) => (
        <DateTimeDisplay
          dateTime={row.starts_at}
          dateTimeformat={dateTimeFormat}
        />
      ),
    },
    {
      label: 'Term',
      render: (row) => (row.term ? startCase(String(row.term)) : '—'),
    },
    // {
    //   label: 'Section',
    //   render: (row) => row.class_division?.title ?? '—',
    // },
    {
      label: 'Week',
      render: (row) => row.week_number ?? '—',
    },
    {
      label: 'View Corrections',
      render: (row) => (row.show_corrections ? 'Yes' : 'No'),
    },
    {
      label: 'Selectable Subjects',
      value: 'event_courseables_count',
    },
    {
      label: 'Num of Subjects',
      value: 'num_of_subjects',
    },
    ...(canTransferResults
      ? [
          {
            label: 'Transferred At',
            render: (row: Event) => {
              return (
                <>
                  {row.transferred_at && (
                    <Icon as={CheckBadgeIcon} color={'brand'} />
                  )}
                  <IconButton
                    aria-label={row.transferred_at ? 'Upload Again' : 'Upload'}
                    icon={<Icon as={PaperAirplaneIcon} />}
                    variant={'ghost'}
                    colorScheme={'brand'}
                    onClick={() => handleTransferEventResult(row)}
                    ml={2}
                  />
                </>
              );
            },
          },
        ]
      : []),
    {
      label: 'Action',
      render: (row: Event) => (
        <HStack>
          {canViewStaffActions && (
            <>
              <PermissionGate permissions={InstitutionPermission.NaturalAccess}>
                <LinkButton
                  href={instRoute('event-courseables.index', [row.id])}
                  variant={'link'}
                  title="Content"
                />
              </PermissionGate>
              <PermissionGate permissions={InstitutionPermission.NaturalAccess}>
                <DestructivePopover
                  label={`End all unfinished exams for “${row.title}”? Submitted answers will be scored and the exams will be closed.`}
                  onConfirm={() => endEventExams(row)}
                  isLoading={endExamsForm.processing}
                  positiveButtonLabel="End exams"
                >
                  <IconButton
                    aria-label="End all unfinished exams"
                    icon={<Icon as={StopCircleIcon} />}
                    variant="ghost"
                    colorScheme="red"
                    title="End all unfinished exams"
                  />
                </DestructivePopover>
              </PermissionGate>
              <PermissionGate permissions={InstitutionPermission.NaturalAccess}>
                <LinkButton
                  href={instRoute('exams.index', [row.id])}
                  variant={'link'}
                  title="Exams"
                />
              </PermissionGate>
              <PermissionGate permissions={InstitutionPermission.NaturalAccess}>
                <>
                  <IconButton
                    aria-label={'Edit Event'}
                    icon={<Icon as={PencilIcon} />}
                    as={InertiaLink}
                    href={instRoute('events.edit', [row.id])}
                    variant={'ghost'}
                    colorScheme={'brand'}
                  />
                  <DestructivePopover
                    label={'Download the exams of this event'}
                    onConfirm={(onClose) => {
                      window.location.href = instRoute('events.download', [
                        row.id,
                      ]);
                      onClose();
                    }}
                    positiveButtonLabel="Download"
                  >
                    <IconButton
                      aria-label={'Download event exams'}
                      icon={<Icon as={CloudArrowDownIcon} />}
                      variant={'ghost'}
                      colorScheme={'green'}
                    />
                  </DestructivePopover>
                  <DestructivePopover
                    label={'Delete this event'}
                    onConfirm={() => deleteItem(row)}
                    isLoading={deleteForm.processing}
                  >
                    <IconButton
                      aria-label={'Delete event'}
                      icon={<Icon as={TrashIcon} />}
                      variant={'ghost'}
                      colorScheme={'red'}
                    />
                  </DestructivePopover>
                </>
              </PermissionGate>
            </>
          )}
          <LinkButton
            href={instRoute('events.show', [row.id])}
            variant={'link'}
            title="View"
          />
        </HStack>
      ),
    },
  ];

  return (
    <DashboardLayout>
      {canManageEvents && (
        <Alert
          status="info"
          variant="left-accent"
          mb={2}
          borderRadius="md"
          alignItems="flex-start"
        >
          <AlertIcon mt={1} />
          <Stack
            direction={{ base: 'column', lg: 'row' }}
            justify="space-between"
            align={{ base: 'flex-start', lg: 'center' }}
            spacing={3}
            w="full"
          >
            <div>
              <AlertTitle>To run CBT Exams without internet</AlertTitle>
              <AlertDescription>
                We have provided you a guide on how to use EduManager&apos;s
                Offline CBT App to run your exams without internet connection,
                Goto this setup guide page for a step by step explanation on to
                conduct offline CBT exams.
              </AlertDescription>
            </div>
            <InertiaLink href={instRoute('events.offline-cbt.setup-guide')}>
              <Text
                colorScheme="brand"
                fontWeight={'bold'}
                size={'sm'}
                textDecoration={'underline'}
              >
                Offline CBT Guide
              </Text>
            </InertiaLink>
          </Stack>
        </Alert>
      )}
      <Slab>
        <SlabHeading
          title="List Events"
          rightElement={
            <PermissionGate permissions={InstitutionPermission.NaturalAccess}>
              <LinkButton href={instRoute('events.create')} title={'New'} />
            </PermissionGate>
          }
        />
        <SlabBody>
          <ServerPaginatedTable
            scroll={true}
            headers={headers}
            data={events.data}
            keyExtractor={(row) => row.id}
            paginator={events}
            hideSearchField={true}
            emptyState={
              <ListEmptyState
                title="No school events yet"
                description="Events group exams and other school activities under a shared schedule. Create an event first, then add its exams or activities for the session."
                action={
                  <PermissionGate
                    permissions={InstitutionPermission.NaturalAccess}
                  >
                    <LinkButton
                      href={instRoute('events.create')}
                      title="Create event"
                    />
                  </PermissionGate>
                }
              />
            }
          />
        </SlabBody>
        {transferEventResultModalToggle.state && (
          <TransferEventResultModal
            courseTeacher={courseTeacher}
            event={transferEventResultModalToggle.state}
            assessments={assessments}
            {...transferEventResultModalToggle.props}
            onSuccess={() => Inertia.reload({ only: ['events'] })}
          />
        )}
      </Slab>
    </DashboardLayout>
  );
}
