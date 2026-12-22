import React, { useState } from 'react';
import {
  Checkbox,
  FormControl,
  FormLabel,
  HStack,
  Input,
  SimpleGrid,
  Stack,
  Text,
  VStack,
} from '@chakra-ui/react';
import { Inertia } from '@inertiajs/inertia';
import DashboardLayout from '@/layout/dashboard-layout';
import Slab, { SlabBody, SlabHeading } from '@/components/slab';
import { BrandButton, LinkButton } from '@/components/buttons';
import DataSelect from '@/components/dropdown-select/data-select';
import useInstitutionRoute from '@/hooks/use-institution-route';
import useMyToast from '@/hooks/use-my-toast';
import useSharedProps from '@/hooks/use-shared-props';
import useWebForm from '@/hooks/use-web-form';
import { ResultSheetTemplate } from '@/types/models';
import {
  InstitutionSettingType,
  ResultSettingType,
  ResultSheetType,
  TermType,
} from '@/types/types';

export interface ResultSettingsData {
  [key: string]: string | boolean;
}

interface Props {
  resultSheetTemplates: ResultSheetTemplate[];
}

const displayOptions: { key: ResultSettingType; label: string }[] = [
  { key: ResultSettingType.DisplayResult, label: 'Subject results' },
  { key: ResultSettingType.DisplayGrade, label: 'Overall grade' },
  {
    key: ResultSettingType.DisplaySubjectGrade,
    label: 'Subject grades',
  },
  {
    key: ResultSettingType.DisplaySubjectPosition,
    label: 'Subject positions',
  },
  { key: ResultSettingType.DisplayClassPosition, label: 'Class position' },
  { key: ResultSettingType.DisplayHeight, label: 'Height and weight' },
  { key: ResultSettingType.DisplayTotaling, label: 'Totals and averages' },
  {
    key: ResultSettingType.DisplayStudentCount,
    label: 'Number of students in class',
  },
  {
    key: ResultSettingType.DisplaySubjectComment,
    label: 'Subject comments',
  },
];

const headerOptions: { key: ResultSettingType; label: string }[] = [
  { key: ResultSettingType.DisplaySchoolLogo, label: 'School logo' },
  { key: ResultSettingType.DisplayStudentName, label: 'Student name' },
  { key: ResultSettingType.DisplayStudentId, label: 'Student ID' },
  { key: ResultSettingType.DisplayClass, label: 'Class' },
  { key: ResultSettingType.DisplaySession, label: 'Academic session' },
  { key: ResultSettingType.DisplayTerm, label: 'Term' },
];

export function getResultSettingsData(
  saved: Record<string, unknown> = {},
  templates: ResultSheetTemplate[] = []
): ResultSettingsData {
  const byType = (type: ResultSheetType) =>
    templates.find((template) => template.result_type === type)?.slug ?? '';
  const fullTermTemplate = byType(ResultSheetType.FullTerm);
  const sessionTemplate = byType(ResultSheetType.Session);
  const termTemplate = (key: ResultSettingType, type: ResultSheetType) => {
    const value = saved[key];
    return typeof value === 'string' &&
      templates.some((item) => item.slug === value && item.result_type === type)
      ? value
      : type === ResultSheetType.Session
      ? sessionTemplate
      : fullTermTemplate;
  };

  const data: ResultSettingsData = {
    [ResultSettingType.Template]: termTemplate(
      ResultSettingType.Template,
      ResultSheetType.FullTerm
    ),
    [ResultSettingType.TemplateFirstTerm]: termTemplate(
      ResultSettingType.TemplateFirstTerm,
      ResultSheetType.FullTerm
    ),
    [ResultSettingType.TemplateSecondTerm]: termTemplate(
      ResultSettingType.TemplateSecondTerm,
      ResultSheetType.FullTerm
    ),
    [ResultSettingType.TemplateThirdTerm]: termTemplate(
      ResultSettingType.TemplateThirdTerm,
      ResultSheetType.FullTerm
    ),
    [ResultSettingType.TemplateMidTerm]: termTemplate(
      ResultSettingType.TemplateMidTerm,
      ResultSheetType.FullTerm
    ),
    [ResultSettingType.TemplateSession]: termTemplate(
      ResultSettingType.TemplateSession,
      ResultSheetType.Session
    ),
    [ResultSettingType.AccentColor]:
      typeof saved[ResultSettingType.AccentColor] === 'string'
        ? String(saved[ResultSettingType.AccentColor])
        : '#1f4e79',
  };

  for (const option of [...displayOptions, ...headerOptions]) {
    data[option.key] =
      saved[option.key] === undefined ? true : Boolean(saved[option.key]);
  }

  return data;
}

export default function ResultSettings({ resultSheetTemplates }: Props) {
  const { instRoute } = useInstitutionRoute();
  const { handleResponseToast } = useMyToast();
  const { resultSetting } = useSharedProps();
  const webForm = useWebForm(
    getResultSettingsData(resultSetting, resultSheetTemplates)
  );

  const setBoolean = (key: ResultSettingType, value: boolean) =>
    webForm.setValue(key, value);
  const templatesByType = (type: ResultSheetType) =>
    resultSheetTemplates.filter((template) => template.result_type === type);
  const fullTermTemplates = templatesByType(ResultSheetType.FullTerm);
  const sessionTemplates = templatesByType(ResultSheetType.Session);
  const midTermTemplates = fullTermTemplates;
  const termSelectors = [
    {
      term: 'First term',
      termType: TermType.First,
      key: ResultSettingType.TemplateFirstTerm,
    },
    {
      term: 'Second term',
      termType: TermType.Second,
      key: ResultSettingType.TemplateSecondTerm,
    },
    {
      term: 'Third term',
      termType: TermType.Third,
      key: ResultSettingType.TemplateThirdTerm,
    },
  ];
  const [previewTemplate, setPreviewTemplate] = useState(() => {
    const saved = getResultSettingsData(resultSetting, resultSheetTemplates);
    return String(
      saved[ResultSettingType.TemplateFirstTerm] ??
        resultSheetTemplates[0]?.slug ??
        ''
    );
  });
  const previewHref = previewTemplate
    ? instRoute('result-sheets.dummy', { template: previewTemplate })
    : '#';

  const save = async () => {
    const response = await webForm.submit((data, web) =>
      web.post(instRoute('settings.store'), {
        key: InstitutionSettingType.Result,
        value: data,
        type: 'array',
      })
    );
    if (!handleResponseToast(response)) return;
    Inertia.reload({ only: ['settings'] });
  };

  const templateSelect = (
    label: string,
    key: ResultSettingType,
    templates: ResultSheetTemplate[]
  ) => (
    <FormControl key={key}>
      <FormLabel>{label}</FormLabel>
      <DataSelect
        data={{ main: templates, label: 'name', value: 'slug' }}
        selectValue={String(webForm.data[key] ?? '')}
        onChange={(option: any) => webForm.setValue(key, option?.value ?? '')}
        isClearable={false}
      />
    </FormControl>
  );

  return (
    <DashboardLayout>
      <Slab>
        <SlabHeading
          title="Result settings"
          rightElement={
            <HStack>
              <LinkButton
                title="Back to institution settings"
                href={instRoute('settings.create')}
                variant="outline"
              />
              <BrandButton
                title="Save result settings"
                onClick={save}
                isLoading={webForm.processing}
              />
            </HStack>
          }
        />
        <SlabBody>
          <VStack align="stretch" spacing={7}>
            <section>
              <Text fontWeight="bold" mb={3}>
                Preview a result template
              </Text>
              <HStack align="end" spacing={3}>
                <FormControl maxW="lg">
                  <FormLabel>Template to preview</FormLabel>
                  <DataSelect
                    data={{
                      main: resultSheetTemplates.map((template) => ({
                        ...template,
                        name: `${template.name} · ${
                          template.result_type === ResultSheetType.Session
                            ? 'Session'
                            : template.result_type === ResultSheetType.MidTerm
                            ? 'Mid-term'
                            : template.term
                            ? `${template.term} term`
                            : 'Full-term'
                        }`,
                      })),
                      label: 'name',
                      value: 'slug',
                    }}
                    selectValue={previewTemplate}
                    onChange={(option: any) =>
                      setPreviewTemplate(option?.value ?? '')
                    }
                    isClearable={false}
                  />
                </FormControl>
                <LinkButton
                  title="Preview selected template"
                  href={previewHref}
                  target="_blank"
                  isDisabled={!previewTemplate}
                />
              </HStack>
              <Text color="gray.500" fontSize="sm" mt={2}>
                Preview uses your saved display settings. Session templates
                include sample results for all three terms.
              </Text>
            </section>
            <section>
              <Text fontWeight="bold" mb={3}>
                Result templates
              </Text>
              <SimpleGrid columns={{ base: 1, md: 2 }} spacing={4}>
                {templateSelect(
                  'Mid-term template',
                  ResultSettingType.TemplateMidTerm,
                  midTermTemplates
                )}
                {templateSelect(
                  'Session result template',
                  ResultSettingType.TemplateSession,
                  sessionTemplates
                )}
                {termSelectors.map(({ term, termType, key }) =>
                  templateSelect(
                    `${term} full-term template`,
                    key,
                    fullTermTemplates.filter(
                      (template) => !template.term || template.term === termType
                    )
                  )
                )}
              </SimpleGrid>
            </section>

            <section>
              <Text fontWeight="bold" mb={3}>
                Result details
              </Text>
              <SimpleGrid columns={{ base: 1, sm: 2, lg: 3 }} spacing={3}>
                {displayOptions.map(({ key, label }) => (
                  <Checkbox
                    key={key}
                    isChecked={Boolean(webForm.data[key])}
                    onChange={(event) => setBoolean(key, event.target.checked)}
                  >
                    {label}
                  </Checkbox>
                ))}
              </SimpleGrid>
            </section>

            <section>
              <Text fontWeight="bold" mb={3}>
                Header details
              </Text>
              <SimpleGrid columns={{ base: 1, sm: 2, lg: 3 }} spacing={3}>
                {headerOptions.map(({ key, label }) => (
                  <Checkbox
                    key={key}
                    isChecked={Boolean(webForm.data[key])}
                    onChange={(event) => setBoolean(key, event.target.checked)}
                  >
                    {label}
                  </Checkbox>
                ))}
              </SimpleGrid>
            </section>

            <section>
              <Text fontWeight="bold" mb={3}>
                Template colour
              </Text>
              <Stack
                direction={{ base: 'column', sm: 'row' }}
                align="center"
                spacing={3}
              >
                <Input
                  aria-label="Result template accent colour"
                  type="color"
                  width={{ base: 'full', sm: '72px' }}
                  height="44px"
                  p={1}
                  value={String(webForm.data[ResultSettingType.AccentColor])}
                  onChange={(event) =>
                    webForm.setValue(
                      ResultSettingType.AccentColor,
                      event.target.value
                    )
                  }
                />
                <Text color="gray.500" fontSize="sm">
                  Used for result headings, table headers, and accents.
                </Text>
              </Stack>
            </section>

            <HStack justify="flex-end">
              <BrandButton
                title="Save result settings"
                onClick={save}
                isLoading={webForm.processing}
              />
            </HStack>
          </VStack>
        </SlabBody>
      </Slab>
    </DashboardLayout>
  );
}
