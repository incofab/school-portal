import React, { useEffect, useState } from 'react';
import {
  Checkbox,
  Divider,
  FormControl,
  HStack,
  Icon,
  IconButton,
  Input,
  Spacer,
  Stack,
  Text,
  VStack,
} from '@chakra-ui/react';
import DashboardLayout from '@/layout/dashboard-layout';
import useWebForm from '@/hooks/use-web-form';
import { preventNativeSubmit } from '@/util/util';
import { Inertia } from '@inertiajs/inertia';
import { Course, Event } from '@/types/models';
import Slab, { SlabBody, SlabHeading } from '@/components/slab';
import CenteredBox from '@/components/centered-box';
import { BrandButton, FormButton } from '@/components/buttons';
import InputForm from '@/components/forms/input-form';
import useMyToast from '@/hooks/use-my-toast';
import useInstitutionRoute from '@/hooks/use-institution-route';
import FormControlBox from '@/components/forms/form-control-box';
import { addHours, format, isValid } from 'date-fns';
import ClassificationGroupSelect from '@/components/selectors/classification-group-select';
import AcademicSessionSelect from '@/components/selectors/academic-session-select';
import { EventType, TermType } from '@/types/types';
import EnumSelect from '@/components/dropdown-select/enum-select';
import { Div } from '@/components/semantic';
import MySelect from '@/components/dropdown-select/my-select';
import { PlusIcon, TrashIcon } from '@heroicons/react/24/outline';
import useSharedProps from '@/hooks/use-shared-props';

const dateTimeInputFormat = "yyyy-MM-dd'T'HH:mm";

interface Props {
  event?: Event;
  courses: Course[];
}

export default function CreateOrUpdateEvent({ event, courses }: Props) {
  const { handleResponseToast } = useMyToast();
  const { instRoute } = useInstitutionRoute();
  const { currentAcademicSessionId, currentTerm, lockTermSession } =
    useSharedProps();
  const [eventCourseableData, setEventCourseableData] = useState<
    EventCourseableData[]
  >([]);
  const webForm = useWebForm({
    title: event?.title ?? '',
    // description: event?.description ?? '',
    duration: event?.duration ?? '',
    status: event?.status ?? '',
    starts_at: event?.starts_at
      ? format(new Date(event.starts_at), dateTimeInputFormat)
      : '',
    expires_at: event?.expires_at
      ? format(new Date(event.expires_at), dateTimeInputFormat)
      : '',
    academic_session_id: event?.academic_session_id ?? currentAcademicSessionId,
    term: event?.term ?? currentTerm,
    class_division_id: event?.class_division_id ?? '',
    week_number: event?.week_number ?? '',
    num_of_subjects: event?.num_of_subjects ?? 1,
    type: event?.type ?? EventType.StudentTest,
    classification_id: event?.classification_id ?? '',
    classification_group_id: event?.classification_group_id ?? '',
    show_corrections: event?.show_corrections ?? false,
  });
  const forStudents = webForm.data.type === EventType.StudentTest;
  const formatDateTimeInput = (value: string) => {
    const date = new Date(value);
    return value && isValid(date) ? format(date, dateTimeInputFormat) : '';
  };

  const updateStartTime = (value: string) => {
    if (!value) {
      webForm.setValue('starts_at', '');
      return;
    }

    const startsAt = new Date(value);
    if (!isValid(startsAt)) return;

    webForm.setData({
      ...webForm.data,
      starts_at: format(startsAt, dateTimeInputFormat),
      expires_at: format(addHours(startsAt, 2), dateTimeInputFormat),
    });
  };

  const updateEndTime = (value: string) => {
    if (!value) {
      webForm.setValue('expires_at', '');
      return;
    }

    const expiresAt = new Date(value);
    if (isValid(expiresAt)) {
      webForm.setValue('expires_at', format(expiresAt, dateTimeInputFormat));
    }
  };
  const submit = async () => {
    const res = await webForm.submit((data, web) => {
      return event
        ? web.put(instRoute('events.update', [event]), data)
        : web.post(instRoute('events.store'), {
            ...data,
            event_courseables: eventCourseableData.map((item) => ({
              courseable_type: item.courseable_type,
              courseable_id: item.courseable_id,
            })),
          });
    });
    if (!handleResponseToast(res)) {
      return;
    }
    Inertia.visit(instRoute('events.index'));
  };

  function addEventCourseable(newEventCourseableData: EventCourseableData) {
    if (
      eventCourseableData.find(
        (item) =>
          item.courseable_id === newEventCourseableData.courseable_id &&
          item.courseable_type === newEventCourseableData.courseable_type
      )
    ) {
      return;
    }
    setEventCourseableData([...eventCourseableData, newEventCourseableData]);
  }

  function deleteEventCourseable(
    selectedEventCourseableData: EventCourseableData
  ) {
    const rem = eventCourseableData.filter((item) => {
      if (item.courseable_id !== selectedEventCourseableData.courseable_id) {
        return true;
      }
      if (
        item.courseable_type !== selectedEventCourseableData.courseable_type
      ) {
        return true;
      }
      return false;
    });

    setEventCourseableData(rem);
  }

  return (
    <DashboardLayout>
      <CenteredBox>
        <Slab>
          <SlabHeading title={`${event ? 'Update' : 'Create'} Event`} />
          <SlabBody>
            <VStack
              spacing={4}
              as={'form'}
              onSubmit={preventNativeSubmit(submit)}
            >
              <InputForm
                form={webForm as any}
                formKey="title"
                title="Event title"
                isRequired
              />
              <InputForm
                form={webForm as any}
                formKey="duration"
                title="Duration [mins]"
                isRequired
              />
              {/* <InputForm
                form={webForm as any}
                formKey="num_of_subjects"
                title="Num of Subjects"
                type="number"
                min={1}
                max={4}
                isRequired
              /> */}
              <Stack
                direction={{ base: 'column', md: 'row' }}
                spacing={4}
                w="full"
                align="start"
              >
                <FormControlBox
                  title="Start time"
                  form={webForm as any}
                  formKey="starts_at"
                  isRequired
                  flex={1}
                  minW={0}
                >
                  <Input
                    type="datetime-local"
                    max="9999-12-31T23:59"
                    value={formatDateTimeInput(webForm.data.starts_at)}
                    onChange={(e) => updateStartTime(e.currentTarget.value)}
                  />
                </FormControlBox>
                <FormControlBox
                  title="End time (optional)"
                  form={webForm as any}
                  formKey="expires_at"
                  flex={1}
                  minW={0}
                >
                  <Input
                    type="datetime-local"
                    max="9999-12-31T23:59"
                    min={formatDateTimeInput(webForm.data.starts_at)}
                    value={formatDateTimeInput(webForm.data.expires_at)}
                    onChange={(e) => updateEndTime(e.currentTarget.value)}
                  />
                  <Text fontSize="sm" color="gray.600" mt={1}>
                    Defaults to two hours after the start time. Clear it for no
                    end time.
                  </Text>
                </FormControlBox>
              </Stack>
              <FormControlBox
                title="Event Type"
                form={webForm as any}
                formKey="type"
              >
                <EnumSelect
                  enumData={EventType}
                  selectValue={webForm.data.type}
                  isClearable={true}
                  onChange={(e: any) => webForm.setValue('type', e?.value)}
                />
              </FormControlBox>
              <FormControlBox
                title="Academic Session"
                form={webForm as any}
                formKey="academic_session_id"
              >
                <AcademicSessionSelect
                  selectValue={webForm.data.academic_session_id}
                  isMulti={false}
                  isClearable={true}
                  onChange={(e: any) =>
                    webForm.setValue('academic_session_id', e?.value)
                  }
                  isDisabled={lockTermSession}
                />
              </FormControlBox>
              <HStack align="start" spacing={3} w="full">
                <FormControlBox
                  title="Term"
                  form={webForm as any}
                  formKey="term"
                  flex={1}
                  minW={0}
                >
                  <EnumSelect
                    enumData={TermType}
                    selectValue={webForm.data.term}
                    isMulti={false}
                    isClearable={true}
                    onChange={(e: any) => webForm.setValue('term', e?.value)}
                    isDisabled={lockTermSession}
                  />
                </FormControlBox>
                {/* <FormControlBox
                  title="Section"
                  form={webForm as any}
                  formKey="class_division_id"
                  flex={1}
                  minW={0}
                >
                  <ClassDivisionSelect
                    selectValue={webForm.data.class_division_id}
                    isMulti={false}
                    isClearable={true}
                    onChange={(e: any) =>
                      webForm.setValue('class_division_id', e?.value)
                    }
                  />
                </FormControlBox> */}
              </HStack>
              <InputForm
                form={webForm as any}
                formKey="week_number"
                title="Week Number [optional]"
                type="text"
                inputMode="text"
                placeholder="e.g. 1A1B or 6B"
              />
              {forStudents && (
                <FormControlBox
                  title="Class Group"
                  form={webForm as any}
                  formKey="classification_group_id"
                >
                  <ClassificationGroupSelect
                    selectValue={webForm.data.classification_group_id}
                    isMulti={false}
                    isClearable={true}
                    onChange={(e: any) =>
                      webForm.setData({
                        ...webForm.data,
                        classification_group_id: e?.value,
                        classification_id: '',
                      })
                    }
                  />
                </FormControlBox>
              )}
              {!event && (
                <Div
                  border={'3px solid'}
                  borderColor={'brand.50'}
                  borderRadius={'5px'}
                  w={'100%'}
                  p={3}
                  ps={5}
                >
                  <CreateEventCourseable
                    courses={courses}
                    add={addEventCourseable}
                    remove={deleteEventCourseable}
                    eventCourseablesData={eventCourseableData}
                  />
                </Div>
              )}
              <FormControl>
                <Checkbox
                  isChecked={webForm.data.show_corrections}
                  onChange={(e) =>
                    webForm.setValue(
                      'show_corrections',
                      e.currentTarget.checked
                    )
                  }
                  size={'md'}
                  colorScheme="brand"
                >
                  Allow students to view corrections after the exam
                </Checkbox>
              </FormControl>
              <FormControl>
                <FormButton isLoading={webForm.processing} />
              </FormControl>
            </VStack>
          </SlabBody>
        </Slab>
      </CenteredBox>
    </DashboardLayout>
  );
}

interface EventCourseableData {
  course: Course;
  courseable_type?: string;
  courseable_id?: number;
  title?: string;
}

function CreateEventCourseable({
  courses,
  eventCourseablesData,
  add,
  remove,
}: {
  courses: Course[];
  add: (newEventCourseableData: EventCourseableData) => void;
  remove: (newEventCourseableData: EventCourseableData) => void;
  eventCourseablesData: EventCourseableData[];
}) {
  const [data, setData] = useState<EventCourseableData>();
  const { toastError } = useMyToast();

  useEffect(() => {
    if (data?.courseable_id && data?.courseable_type) {
      submit();
    }
  }, [`${data?.courseable_type}:${data?.courseable_id}`]);

  const submit = async () => {
    if (!data?.course || !data.courseable_id) {
      return toastError('Please select a subject and session');
    }
    add(data);
  };

  return (
    <CenteredBox>
      <Text fontSize={'lg'} fontWeight={'semibold'}>
        Add Subject
      </Text>
      <Divider my={1} />
      <Stack
        direction={{ base: 'column', md: 'row' }}
        spacing={4}
        align={'stretch'}
        verticalAlign={'centered'}
      >
        <Div minW={'200px'}>
          <MySelect
            isMulti={false}
            selectValue={data?.course}
            getOptions={() =>
              courses.map((course) => {
                return {
                  label: course.title,
                  value: course,
                };
              })
            }
            onChange={(e: any) => setData({ course: e.value })}
          />
        </Div>
        {data?.course?.sessions && (
          <Div minW={'200px'}>
            <MySelect
              refreshKey={String(data.course.id)}
              isMulti={false}
              selectValue={data?.courseable_id}
              getOptions={() =>
                data.course.sessions.map((courseSession) => {
                  return {
                    label: courseSession.session,
                    value: courseSession.id + '',
                  };
                })
              }
              onChange={(e: any) => {
                setData({
                  ...data,
                  courseable_id: e.value,
                  courseable_type: 'course-session',
                  title: `${data.course.code} - ${e.label}`,
                });
              }}
            />
          </Div>
        )}
        <BrandButton
          leftIcon={<Icon as={PlusIcon} />}
          title="Add"
          mt={1}
          type={'button'}
          onClick={submit}
        />
      </Stack>
      <br />
      <VStack align={'stretch'} spacing={2}>
        {eventCourseablesData.map((eventCourseableData) => (
          <HStack
            align={'stretch'}
            key={`${eventCourseableData.course.id}:${eventCourseableData.courseable_id}`}
            border={'1px solid'}
            borderRadius={'5px'}
            py={1}
            px={2}
          >
            <Text key={eventCourseableData.course.id} mt={1}>
              {eventCourseableData.title}
            </Text>
            <Spacer />
            <IconButton
              aria-label={'Delete subject'}
              icon={<Icon as={TrashIcon} />}
              variant={'ghost'}
              colorScheme={'red'}
              onClick={() => remove(eventCourseableData)}
            />
          </HStack>
        ))}
      </VStack>
    </CenteredBox>
  );
}
