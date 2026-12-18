import React from 'react';
import { Classification } from '@/types/models';
import {
  Button,
  HStack,
  IconButton,
  Icon,
  Text,
  Textarea,
  Menu,
  MenuButton,
  MenuList,
  MenuItem,
  VStack,
} from '@chakra-ui/react';
import DashboardLayout from '@/layout/dashboard-layout';
import { Inertia } from '@inertiajs/inertia';
import ServerPaginatedTable from '@/components/server-paginated-table';
import { InstitutionUserStatus, PaginationResponse } from '@/types/types';
import { PencilIcon } from '@heroicons/react/24/outline';
import Slab, { SlabBody, SlabHeading } from '@/components/slab';
import { LinkButton } from '@/components/buttons';
import { ServerPaginatedTableHeader } from '@/components/server-paginated-table';
import useInstitutionRoute from '@/hooks/use-institution-route';
import { InertiaLink } from '@inertiajs/inertia-react';
import { EllipsisVerticalIcon, TrashIcon } from '@heroicons/react/24/solid';
import useWebForm from '@/hooks/use-web-form';
import useMyToast from '@/hooks/use-my-toast';
import DestructivePopover from '@/components/destructive-popover';
import useIsAdmin from '@/hooks/use-is-admin';
import useModalToggle, { useModalValueToggle } from '@/hooks/use-modal-toggle';
import MigrateClassStudentsModal from '@/components/modals/migrate-class-students-modal';
import UploadClassificationModal from '@/components/modals/upload-classification-modal';
import DisplayUserFullname from '@/domain/institutions/users/display-user-fullname';
import useSharedProps from '@/hooks/use-shared-props';
import GenericModal from '@/components/generic-modal';
import useInstitutionPermissions from '@/hooks/use-institution-permissions';
import { InstitutionPermission } from '@/types/permissions';
import PermissionGate from '@/components/permission-gate';
import ResultUtil from '@/util/result-util';
import ListEmptyState from '@/components/list-empty-state';

interface Props {
  classifications: PaginationResponse<Classification>;
}

export default function ListClassification({ classifications }: Props) {
  const { instRoute } = useInstitutionRoute();
  const { currentTerm, currentAcademicSession, currentUser } = useSharedProps();
  const deleteForm = useWebForm({});
  const form = useWebForm({});
  const { handleResponseToast } = useMyToast();
  const isAdmin = useIsAdmin();
  const { canViewReports, canManageLessonPlans, canManageTopics } =
    useInstitutionPermissions({
      canViewReports: InstitutionPermission.NaturalAccess,
      canManageLessonPlans: InstitutionPermission.NaturalAccess,
      canManageTopics: InstitutionPermission.NaturalAccess,
    });
  const canViewActions =
    canViewReports || canManageLessonPlans || canManageTopics;
  const migrateClassStudentsModalToggle = useModalValueToggle<Classification>();
  const suspendStudentsModalToggle = useModalValueToggle<Classification>();
  const uploadClassModalToggle = useModalToggle();

  async function deleteItem(obj: Classification) {
    const res = await deleteForm.submit((data, web) =>
      web.delete(instRoute('classifications.destroy', [obj.id]))
    );
    handleResponseToast(res);
    Inertia.reload({ only: ['classifications'] });
  }

  async function generateResultPin(classification: Classification) {
    if (
      !window.confirm(
        `Generate result checker pins for the ${currentAcademicSession.title} Session and ${currentTerm} Term`
      )
    ) {
      return;
    }
    const res = await form.submit((data, web) =>
      web.post(instRoute('pins.classifications.store', [classification]), data)
    );

    if (!handleResponseToast(res)) return;

    Inertia.visit(
      instRoute('pins.classification.student-pin-tiles', [classification])
    );
  }

  async function updateStudentStatus(
    classification: Classification,
    status: InstitutionUserStatus,
    statusMessage?: string
  ): Promise<boolean> {
    const res = await form.submit((data, web) =>
      web.post(instRoute('classifications.student-status', [classification]), {
        status,
        status_message: statusMessage,
      })
    );

    if (!handleResponseToast(res)) return false;

    Inertia.reload({ only: ['classifications'] });
    return true;
  }

  function unsuspendStudents(classification: Classification) {
    const titles = ResultUtil.getClassificationGroupTitles(classification);

    if (
      !window.confirm(
        `Unsuspend all ${titles.students} in ${classification.title}?`
      )
    ) {
      return;
    }

    updateStudentStatus(classification, InstitutionUserStatus.Active);
  }

  function isFormTeacher(classification: Classification) {
    return classification.form_teacher_id === currentUser?.id;
  }

  const headers: ServerPaginatedTableHeader<Classification>[] = [
    {
      label: 'Order',
      value: 'order',
    },
    {
      label: 'Group',
      value: 'classification_group.title',
    },
    {
      label: 'Title',
      value: 'title',
      render: (row) => (
        <Text
          as={InertiaLink}
          href={instRoute('classifications.show', [row.id])}
          whiteSpace="nowrap"
          color="brand.600"
          fontWeight="medium"
          _hover={{ textDecoration: 'underline' }}
        >
          {row.title}
        </Text>
      ),
    },
    {
      label: 'Class Size',
      value: 'students_count',
    },
    {
      label: 'Same Num of Subjects',
      render: (row) => (row.has_equal_subjects ? 'Yes' : 'No'),
    },
    {
      label: 'Class Lead',
      render: (row) => (
        <VStack align={'start'} spacing={0}>
          <Text fontSize={'xs'} color={'gray.500'}>
            {ResultUtil.getClassificationGroupTitles(row).headOfClass}
          </Text>
          <DisplayUserFullname user={row.form_teacher} />
        </VStack>
      ),
    },
    ...(canViewActions
      ? [
          {
            label: 'Action',
            render: (row: Classification) => (
              <HStack spacing={3}>
                <PermissionGate
                  permissions={InstitutionPermission.NaturalAccess}
                >
                  {isAdmin || isFormTeacher(row) ? (
                    <LinkButton
                      title="Results"
                      href={instRoute('class-result-info.index', {
                        classification: row.id,
                      })}
                      variant={'link'}
                    />
                  ) : null}
                </PermissionGate>
                <PermissionGate
                  permissions={InstitutionPermission.NaturalAccess}
                >
                  <LinkButton
                    title="List Lesson Plans"
                    href={instRoute('lesson-plans.index', {
                      classification: row.id,
                    })}
                    variant={'link'}
                  />
                </PermissionGate>
                <PermissionGate
                  permissions={InstitutionPermission.NaturalAccess}
                >
                  <LinkButton
                    title="List Topics"
                    href={instRoute('inst-topics.index', {
                      classificationGroup: row.classification_group_id,
                    })}
                    variant={'link'}
                  />
                </PermissionGate>
                {isAdmin && (
                  <IconButton
                    aria-label={'Edit Class'}
                    icon={<Icon as={PencilIcon} />}
                    as={InertiaLink}
                    href={instRoute('classifications.edit', [row.id])}
                    variant={'ghost'}
                    colorScheme={'brand'}
                  />
                )}
                {/*                 
                <BrandButton
                  title="Move Students"
                  onClick={() => migrateClassStudentsModalToggle.open(row)}
                /> */}
                {isAdmin && (
                  <DestructivePopover
                    label={'Delete this class'}
                    onConfirm={() => deleteItem(row)}
                    isLoading={deleteForm.processing}
                  >
                    <IconButton
                      aria-label={'Delete Class'}
                      icon={<Icon as={TrashIcon} />}
                      variant={'ghost'}
                      colorScheme={'red'}
                    />
                  </DestructivePopover>
                )}
                {/*                 
                <LinkButton
                  title="Student Tiles"
                  href={instRoute('classifications.students', [row])}
                  variant={'link'}
                /> */}
                {isAdmin && (
                  <Menu>
                    <MenuButton
                      as={IconButton}
                      aria-label={'open file menu'}
                      icon={<Icon as={EllipsisVerticalIcon} />}
                      size={'sm'}
                      variant={'ghost'}
                    />
                    <MenuList>
                      <MenuItem
                        as={InertiaLink}
                        href={instRoute('timetables.classTimetable', [row])}
                      >
                        Timetable
                      </MenuItem>
                      <MenuItem
                        as={InertiaLink}
                        href={instRoute('classifications.students', [row])}
                      >
                        {ResultUtil.getClassificationGroupTitles(row).student}{' '}
                        Tiles
                      </MenuItem>
                      <MenuItem
                        as={InertiaLink}
                        href={instRoute('classifications.idcards', [row])}
                      >
                        {ResultUtil.getClassificationGroupTitles(row).students}{' '}
                        ID Cards
                      </MenuItem>

                      <MenuItem
                        onClick={() =>
                          migrateClassStudentsModalToggle.open(row)
                        }
                      >
                        Move{' '}
                        {ResultUtil.getClassificationGroupTitles(row).students}
                      </MenuItem>
                      <MenuItem onClick={() => generateResultPin(row)}>
                        Generate Result Pins
                      </MenuItem>
                      <MenuItem
                        onClick={() => suspendStudentsModalToggle.open(row)}
                      >
                        Suspend{' '}
                        {ResultUtil.getClassificationGroupTitles(row).students}
                      </MenuItem>
                      <MenuItem onClick={() => unsuspendStudents(row)}>
                        Unsuspend{' '}
                        {ResultUtil.getClassificationGroupTitles(row).students}
                      </MenuItem>
                      <MenuItem
                        as={InertiaLink}
                        href={instRoute('user-associations.create', [
                          'classification',
                          row.id,
                        ])}
                      >
                        Add to Divisions
                      </MenuItem>
                      <MenuItem
                        as={InertiaLink}
                        href={instRoute(
                          'pins.classification.student-pin-tiles',
                          [row]
                        )}
                      >
                        View Result Pins
                      </MenuItem>
                      <MenuItem
                        as={InertiaLink}
                        href={instRoute('guardians.classifications.create', [
                          row,
                        ])}
                      >
                        Record Guardians
                      </MenuItem>
                      <MenuItem
                        as={InertiaLink}
                        href={instRoute('students.index', {
                          classification: row.id,
                        })}
                      >
                        View{' '}
                        {ResultUtil.getClassificationGroupTitles(row).students}
                      </MenuItem>
                      <MenuItem
                        as={InertiaLink}
                        href={instRoute('lesson-notes.index', {
                          classification: row.id,
                        })}
                      >
                        Lesson Notes
                      </MenuItem>
                    </MenuList>
                  </Menu>
                )}
              </HStack>
            ),
          },
        ]
      : []),
  ];

  return (
    <DashboardLayout>
      <Slab>
        <SlabHeading
          title="List Classes"
          rightElement={
            <HStack>
              {isAdmin && (
                <>
                  <LinkButton
                    href={instRoute('classifications.create')}
                    title={'New'}
                  />
                  <LinkButton
                    title="Multi Create"
                    href={instRoute('classifications.multi-create')}
                  />
                </>
              )}
            </HStack>
          }
        />
        <SlabBody>
          <ServerPaginatedTable
            scroll={true}
            headers={headers}
            data={classifications.data}
            keyExtractor={(row) => row.id}
            paginator={classifications}
            emptyState={
              <ListEmptyState
                title="No classes added yet"
                description="Create classes to organise students by level or group, such as Primary 4, JSS 2, or Science Class. You can then assign students, subjects, and class teachers."
                action={
                  isAdmin ? (
                    <LinkButton
                      href={instRoute('classifications.create')}
                      title="Create class"
                    />
                  ) : undefined
                }
              />
            }
          />
        </SlabBody>
      </Slab>
      <UploadClassificationModal
        {...uploadClassModalToggle.props}
        onSuccess={() => Inertia.reload()}
      />
      {migrateClassStudentsModalToggle.state && (
        <MigrateClassStudentsModal
          {...migrateClassStudentsModalToggle.props}
          classification={migrateClassStudentsModalToggle.state}
          onSuccess={() => Inertia.reload({ only: ['classifications'] })}
        />
      )}
      {suspendStudentsModalToggle.state && (
        <BulkStudentSuspensionModal
          {...suspendStudentsModalToggle.props}
          classification={suspendStudentsModalToggle.state}
          isLoading={form.processing}
          onSuccess={(statusMessage) =>
            updateStudentStatus(
              suspendStudentsModalToggle.state!,
              InstitutionUserStatus.Suspended,
              statusMessage
            )
          }
        />
      )}
    </DashboardLayout>
  );
}

interface BulkStudentSuspensionModalProps {
  classification: Classification;
  isLoading: boolean;
  isOpen: boolean;
  onClose(): void;
  onSuccess(statusMessage: string): Promise<boolean>;
}

function BulkStudentSuspensionModal({
  classification,
  isLoading,
  isOpen,
  onClose,
  onSuccess,
}: BulkStudentSuspensionModalProps) {
  const [statusMessage, setStatusMessage] = React.useState('');
  const titles = ResultUtil.getClassificationGroupTitles(classification);

  async function submit() {
    if (await onSuccess(statusMessage)) {
      onClose();
    }
  }

  return (
    <GenericModal
      props={{ isOpen, onClose }}
      headerContent={`Suspend ${titles.students} in ${classification.title}`}
      bodyContent={
        <VStack align={'stretch'} spacing={3}>
          <Text>
            This will suspend all {titles.students} currently in{' '}
            {classification.title}. They will not be able to access{' '}
            {titles.student.toLowerCase()}-only areas until they are
            unsuspended.
          </Text>
          <Textarea
            value={statusMessage}
            onChange={(e) => setStatusMessage(e.currentTarget.value)}
            placeholder={`Suspension message shown to affected ${titles.students.toLowerCase()}`}
          />
        </VStack>
      }
      footerContent={
        <HStack spacing={2}>
          <Button variant={'ghost'} onClick={onClose}>
            Close
          </Button>
          <Button colorScheme={'red'} onClick={submit} isLoading={isLoading}>
            Suspend {titles.students}
          </Button>
        </HStack>
      }
    />
  );
}
