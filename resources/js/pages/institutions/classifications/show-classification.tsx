import React from 'react';
import {
  Button,
  ButtonProps,
  HStack,
  SimpleGrid,
  Text,
  Textarea,
  VStack,
} from '@chakra-ui/react';
import { Inertia } from '@inertiajs/inertia';
import { InertiaLink } from '@inertiajs/inertia-react';
import DashboardLayout from '@/layout/dashboard-layout';
import Slab, { SlabBody, SlabHeading } from '@/components/slab';
import { LinkButton } from '@/components/buttons';
import GenericModal from '@/components/generic-modal';
import MigrateClassStudentsModal from '@/components/modals/migrate-class-students-modal';
import PermissionGate from '@/components/permission-gate';
import useInstitutionPermissions from '@/hooks/use-institution-permissions';
import useInstitutionRoute from '@/hooks/use-institution-route';
import useIsAdmin from '@/hooks/use-is-admin';
import { useModalValueToggle } from '@/hooks/use-modal-toggle';
import useMyToast from '@/hooks/use-my-toast';
import useSharedProps from '@/hooks/use-shared-props';
import useWebForm from '@/hooks/use-web-form';
import ResultUtil from '@/util/result-util';
import { Classification } from '@/types/models';
import { InstitutionUserStatus } from '@/types/types';
import { InstitutionPermission } from '@/types/permissions';

interface Props {
  classification: Classification;
}

type ActionLinkProps = {
  href: string;
  title: string;
  description: string;
  colorScheme: ButtonProps['colorScheme'];
  variant?: ButtonProps['variant'];
};

type ActionButtonProps = Omit<ActionLinkProps, 'href'> & {
  onClick(): void;
  isLoading?: boolean;
};

export default function ShowClassification({ classification }: Props) {
  const { instRoute } = useInstitutionRoute();
  const { currentUser, currentAcademicSession, currentTerm } = useSharedProps();
  const { handleResponseToast } = useMyToast();
  const isAdmin = useIsAdmin();
  const form = useWebForm({});
  const migrateToggle = useModalValueToggle<Classification>();
  const suspendToggle = useModalValueToggle<Classification>();
  const { canManageLessonPlans, canManageTopics } = useInstitutionPermissions({
    canManageLessonPlans: InstitutionPermission.NaturalAccess,
    canManageTopics: InstitutionPermission.NaturalAccess,
  });
  const isFormTeacher = classification.form_teacher_id === currentUser?.id;
  const titles = ResultUtil.getClassificationGroupTitles(classification);

  async function updateStudentStatus(
    status: InstitutionUserStatus,
    statusMessage?: string
  ): Promise<boolean> {
    const response = await form.submit((data, web) =>
      web.post(instRoute('classifications.student-status', [classification]), {
        status,
        status_message: statusMessage,
      })
    );
    return handleResponseToast(response);
  }

  async function unsuspendStudents() {
    if (
      !window.confirm(
        `Unsuspend all ${titles.students} in ${classification.title}?`
      )
    ) {
      return;
    }
    await updateStudentStatus(InstitutionUserStatus.Active);
  }

  async function generateResultPins() {
    if (
      !window.confirm(
        `Generate result checker pins for the ${currentAcademicSession.title} Session and ${currentTerm} Term?`
      )
    ) {
      return;
    }
    const response = await form.submit((data, web) =>
      web.post(instRoute('pins.classifications.store', [classification]), data)
    );
    if (!handleResponseToast(response)) return;
    Inertia.visit(
      instRoute('pins.classification.student-pin-tiles', [classification])
    );
  }

  const academicActions: ActionLinkProps[] = [
    {
      href: instRoute('class-result-info.index', {
        classification: classification.id,
      }),
      title: 'Class Results',
      description: 'Review, calculate, and manage class results.',
      colorScheme: 'blue',
    },
    {
      href: instRoute('lesson-plans.index', {
        classification: classification.id,
      }),
      title: 'Lesson Plans',
      description: 'View lesson plans for this class.',
      colorScheme: 'purple',
      variant: 'outline',
    },
    {
      href: instRoute('inst-topics.index', {
        classificationGroup: classification.classification_group_id,
      }),
      title: 'Topics',
      description: 'Browse the class group learning topics.',
      colorScheme: 'cyan',
    },
    {
      href: instRoute('timetables.classTimetable', [classification]),
      title: 'Timetable',
      description: 'Open the class timetable.',
      colorScheme: 'teal',
      variant: 'outline',
    },
    {
      href: instRoute('lesson-notes.index', {
        classification: classification.id,
      }),
      title: 'Lesson Notes',
      description: 'View lesson notes for this class.',
      colorScheme: 'orange',
    },
  ];

  const studentActions: ActionLinkProps[] = [
    {
      href: instRoute('students.index', { classification: classification.id }),
      title: `View ${titles.students}`,
      description: `Open the full ${titles.students.toLowerCase()} list.`,
      colorScheme: 'green',
    },
    {
      href: instRoute('classifications.students', [classification]),
      title: `${titles.student} Tiles`,
      description: 'Browse a visual class register.',
      colorScheme: 'pink',
      variant: 'outline',
    },
    {
      href: instRoute('classifications.idcards', [classification]),
      title: `${titles.students} ID Cards`,
      description: 'View or print student ID cards.',
      colorScheme: 'blue',
    },
    {
      href: instRoute('guardians.classifications.create', [classification]),
      title: 'Record Guardians',
      description: 'Add guardian details for students in this class.',
      colorScheme: 'purple',
      variant: 'outline',
    },
    {
      href: instRoute('user-associations.create', [
        'classification',
        classification.id,
      ]),
      title: 'Add to Divisions',
      description: 'Organise this class into school divisions.',
      colorScheme: 'teal',
    },
  ];

  const resultPinActions: ActionLinkProps[] = [
    {
      href: instRoute('pins.classification.student-pin-tiles', [
        classification,
      ]),
      title: 'View Result Pins',
      description: 'Open existing result checker pins.',
      colorScheme: 'yellow',
      variant: 'outline',
    },
  ];

  return (
    <DashboardLayout>
      <VStack align="stretch" spacing={5}>
        <Slab>
          <SlabHeading
            title={classification.title}
            rightElement={
              <LinkButton
                href={instRoute('classifications.index')}
                title="Back to Classes"
                variant="outline"
              />
            }
          />
          <SlabBody>
            <Text color="gray.600">
              {classification.classification_group?.title ?? 'Class'} dashboard
            </Text>
          </SlabBody>
        </Slab>

        <ActionSection title="Teaching and Learning">
          <SimpleGrid columns={{ base: 1, sm: 2, xl: 3 }} spacing={3}>
            {academicActions.map((action) => {
              if (action.title === 'Class Results') {
                return isAdmin || isFormTeacher ? (
                  <PermissionGate
                    key={action.title}
                    permissions={InstitutionPermission.NaturalAccess}
                  >
                    <ActionLink {...action} />
                  </PermissionGate>
                ) : null;
              }
              if (action.title === 'Lesson Plans' && !canManageLessonPlans) {
                return null;
              }
              if (action.title === 'Topics' && !canManageTopics) return null;
              return <ActionLink key={action.title} {...action} />;
            })}
          </SimpleGrid>
        </ActionSection>

        {isAdmin && (
          <ActionSection title="Students and Families">
            <SimpleGrid columns={{ base: 1, sm: 2, xl: 3 }} spacing={3}>
              {studentActions.map((action) => (
                <ActionLink key={action.title} {...action} />
              ))}
              <ActionButton
                title={`Move ${titles.students}`}
                description="Move students to another class or alumni."
                colorScheme="orange"
                variant="outline"
                onClick={() => migrateToggle.open(classification)}
              />
            </SimpleGrid>
          </ActionSection>
        )}

        {isAdmin && (
          <ActionSection title="Class Administration">
            <SimpleGrid columns={{ base: 1, sm: 2, xl: 3 }} spacing={3}>
              <ActionLink
                href={instRoute('classifications.edit', [classification.id])}
                title="Edit Class"
                description="Update class details and class lead."
                colorScheme="blue"
                variant="outline"
              />
              <ActionButton
                title="Generate Result Pins"
                description={`Create pins for ${currentAcademicSession.title}, ${currentTerm} term.`}
                colorScheme="yellow"
                onClick={generateResultPins}
                isLoading={form.processing}
              />
              {resultPinActions.map((action) => (
                <ActionLink key={action.title} {...action} />
              ))}
              <ActionButton
                title={`Suspend ${titles.students}`}
                description="Pause student access to student-only areas."
                colorScheme="orange"
                variant="outline"
                onClick={() => suspendToggle.open(classification)}
              />
              <ActionButton
                title={`Unsuspend ${titles.students}`}
                description="Restore student access to the platform."
                colorScheme="green"
                variant="outline"
                onClick={unsuspendStudents}
              />
            </SimpleGrid>
          </ActionSection>
        )}
      </VStack>

      {migrateToggle.state && (
        <MigrateClassStudentsModal
          {...migrateToggle.props}
          classification={migrateToggle.state}
          onSuccess={() => Inertia.reload()}
        />
      )}
      {suspendToggle.state && (
        <BulkStudentSuspensionModal
          {...suspendToggle.props}
          classification={suspendToggle.state}
          isLoading={form.processing}
          onSuccess={(message) =>
            updateStudentStatus(InstitutionUserStatus.Suspended, message)
          }
        />
      )}
    </DashboardLayout>
  );
}

function ActionSection({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}) {
  return (
    <Slab>
      <SlabHeading title={title} />
      <SlabBody>{children}</SlabBody>
    </Slab>
  );
}

function ActionLink({
  href,
  title,
  description,
  colorScheme,
  variant = 'solid',
}: ActionLinkProps) {
  return (
    <Button
      as={InertiaLink}
      href={href}
      colorScheme={colorScheme}
      variant={variant}
      minH="88px"
      h="auto"
      w="full"
      justifyContent="flex-start"
      textAlign="left"
      whiteSpace="normal"
      px={4}
      py={3}
    >
      <VStack align="flex-start" spacing={1}>
        <Text fontWeight="semibold">{title}</Text>
        <Text fontWeight="normal" fontSize="xs" opacity={0.85}>
          {description}
        </Text>
      </VStack>
    </Button>
  );
}

function ActionButton({
  title,
  description,
  colorScheme,
  variant = 'solid',
  isLoading,
  onClick,
}: ActionButtonProps) {
  return (
    <Button
      colorScheme={colorScheme}
      variant={variant}
      minH="88px"
      h="auto"
      w="full"
      justifyContent="flex-start"
      textAlign="left"
      whiteSpace="normal"
      px={4}
      py={3}
      onClick={onClick}
      isLoading={isLoading}
    >
      <VStack align="flex-start" spacing={1}>
        <Text fontWeight="semibold">{title}</Text>
        <Text fontWeight="normal" fontSize="xs" opacity={0.85}>
          {description}
        </Text>
      </VStack>
    </Button>
  );
}

interface BulkStudentSuspensionModalProps {
  classification: Classification;
  isLoading: boolean;
  isOpen: boolean;
  onClose(): void;
  onSuccess(message: string): Promise<boolean>;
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
    if (await onSuccess(statusMessage)) onClose();
  }

  return (
    <GenericModal
      props={{ isOpen, onClose }}
      headerContent={`Suspend ${titles.students} in ${classification.title}`}
      bodyContent={
        <VStack align="stretch" spacing={3}>
          <Text>
            This will suspend all {titles.students} currently in{' '}
            {classification.title}. They will not be able to access{' '}
            {titles.student.toLowerCase()}-only areas until they are
            unsuspended.
          </Text>
          <Textarea
            value={statusMessage}
            onChange={(event) => setStatusMessage(event.currentTarget.value)}
            placeholder={`Suspension message shown to affected ${titles.students.toLowerCase()}`}
          />
        </VStack>
      }
      footerContent={
        <HStack spacing={2}>
          <Button variant="ghost" onClick={onClose}>
            Close
          </Button>
          <Button colorScheme="red" onClick={submit} isLoading={isLoading}>
            Suspend {titles.students}
          </Button>
        </HStack>
      }
    />
  );
}
