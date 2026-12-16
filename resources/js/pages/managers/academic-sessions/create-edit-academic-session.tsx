import React from 'react';
import ManagerDashboardLayout from '@/layout/managers/manager-dashboard-layout';
import CenteredBox from '@/components/centered-box';
import Slab, { SlabBody, SlabHeading } from '@/components/slab';
import { AcademicSession } from '@/types/models';
import useWebForm from '@/hooks/use-web-form';
import useMyToast from '@/hooks/use-my-toast';
import { Inertia } from '@inertiajs/inertia';
import route from '@/util/route';
import { FormControl, FormLabel, Switch, Text, VStack } from '@chakra-ui/react';
import { preventNativeSubmit } from '@/util/util';
import InputForm from '@/components/forms/input-form';
import { FormButton } from '@/components/buttons';
import EnumSelect from '@/components/dropdown-select/enum-select';
import { TermType } from '@/types/types';

interface Props {
  academicSession?: AcademicSession;
}

export default function CreateEditAcademicSession({ academicSession }: Props) {
  const { handleResponseToast } = useMyToast();
  const webForm = useWebForm({
    title: academicSession?.title ?? '',
    order_index: String(academicSession?.order_index ?? 100),
    is_active: academicSession?.is_active ?? false,
    current_term: academicSession?.current_term ?? '',
  });

  const submit = async () => {
    const res = await webForm.submit((data, web) => {
      return academicSession
        ? web.put(
            route('managers.academic-sessions.update', [academicSession]),
            {
              ...data,
              order_index: Number(data.order_index),
            }
          )
        : web.post(route('managers.academic-sessions.store'), {
            ...data,
            order_index: Number(data.order_index),
          });
    });

    if (!handleResponseToast(res)) {
      return;
    }

    Inertia.visit(route('managers.academic-sessions.index'));
  };

  return (
    <ManagerDashboardLayout>
      <CenteredBox>
        <Slab>
          <SlabHeading
            title={`${academicSession ? 'Update' : 'Create'} Academic Session`}
          />
          <SlabBody>
            <VStack
              spacing={4}
              as="form"
              onSubmit={preventNativeSubmit(submit)}
              align="stretch"
            >
              <InputForm form={webForm as any} formKey="title" title="Title" />
              <InputForm
                form={webForm as any}
                formKey="order_index"
                title="Order Index"
                type="number"
              />
              <FormControl>
                <FormLabel>Current term</FormLabel>
                <EnumSelect
                  enumData={TermType}
                  additionalEnumData={{ none: '' }}
                  selectValue={webForm.data.current_term}
                  onChange={(option: any) =>
                    webForm.setValue('current_term', option?.value ?? '')
                  }
                />
                <Text fontSize="sm" color="gray.500" mt={1}>
                  Setting a term here marks this session as the platform’s
                  current academic context.
                </Text>
              </FormControl>
              <FormControl>
                <FormLabel>Active</FormLabel>
                <Switch
                  isChecked={webForm.data.is_active}
                  onChange={(e) =>
                    webForm.setValue('is_active', e.currentTarget.checked)
                  }
                  colorScheme="brand"
                />
              </FormControl>
              <FormControl>
                <FormButton isLoading={webForm.processing} />
              </FormControl>
            </VStack>
          </SlabBody>
        </Slab>
      </CenteredBox>
    </ManagerDashboardLayout>
  );
}
