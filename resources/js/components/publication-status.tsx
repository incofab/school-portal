import React from 'react';
import { HStack, TableCellProps, Text, Wrap, WrapItem } from '@chakra-ui/react';
import { AcademicSession, InstitutionSetting } from '@/types/models';

export type PublicationStatus =
  | 'current'
  | 'previous'
  | 'overdue'
  | 'never'
  | 'unknown';

export interface PublicationPeriod {
  academic_session_id: number;
  term: string;
}

interface PriceListInfo {
  type: string;
  payment_structure: string;
}

interface PublicationStatusInput {
  publication_periods?: PublicationPeriod[];
  price_lists?: PriceListInfo[];
  institution_group?: { price_lists?: PriceListInfo[] };
  institution_settings?: InstitutionSetting[];
  institutions?: { publication_periods?: PublicationPeriod[] }[];
}

const statusStyles: Record<
  PublicationStatus,
  { background: string; color: string; label: string }
> = {
  current: {
    background: 'green.100',
    color: 'green.800',
    label: 'Published this',
  },
  previous: {
    background: 'blue.100',
    color: 'blue.800',
    label: 'Published last',
  },
  overdue: {
    background: 'orange.100',
    color: 'orange.800',
    label: 'Older publication',
  },
  never: { background: 'red.100', color: 'red.800', label: 'Never published' },
  unknown: {
    background: 'gray.100',
    color: 'gray.700',
    label: 'Plan unavailable',
  },
};

export function publicationStatusCellProps(
  value: PublicationStatus
): TableCellProps {
  const style = statusStyles[value];
  return { backgroundColor: style.background, color: style.color };
}

function getPaymentStructure(input: PublicationStatusInput) {
  const priceLists = input.price_lists ?? input.institution_group?.price_lists;
  return priceLists?.find((priceList) => priceList.type === 'result-checking')
    ?.payment_structure;
}

function resolvePublicationStatus(
  input: PublicationStatusInput,
  sessions: AcademicSession[],
  currentSessionId?: number,
  currentTerm?: string
): PublicationStatus {
  const paymentStructure = getPaymentStructure(input);
  const periodType =
    paymentStructure === 'per-session' ||
    paymentStructure === 'per-student-per-session'
      ? 'session'
      : paymentStructure === 'per-term' ||
        paymentStructure === 'per-student-per-term'
      ? 'term'
      : null;
  const sortedSessions = [...sessions].sort(
    (left, right) => left.order_index - right.order_index || left.id - right.id
  );
  const activeSession = [...sessions]
    .sort((left, right) => right.id - left.id)
    .find((session) => session.is_active);
  const fallbackSession = [...sessions].sort(
    (left, right) => right.id - left.id
  )[0];
  const effectiveSessionId =
    currentSessionId ?? activeSession?.id ?? fallbackSession?.id;

  if (!periodType || effectiveSessionId == null) return 'unknown';

  const currentSessionIndex = sortedSessions.findIndex(
    (session) => session.id === effectiveSessionId
  );
  if (currentSessionIndex < 0) return 'unknown';
  const effectiveTerm =
    currentTerm ??
    sortedSessions.find((session) => session.id === effectiveSessionId)
      ?.current_term ??
    'first';
  const currentTermIndex = ['first', 'second', 'third'].indexOf(effectiveTerm);
  const currentPeriods = input.publication_periods ?? [];
  const hasCurrent = currentPeriods.some(
    (period) =>
      period.academic_session_id === effectiveSessionId &&
      (periodType === 'session' || period.term === effectiveTerm)
  );
  if (hasCurrent) return 'current';

  let previousSessionId: number | undefined;
  let previousTerm: string | undefined;
  if (periodType === 'session') {
    previousSessionId =
      currentSessionIndex > 0
        ? sortedSessions[currentSessionIndex - 1]?.id
        : undefined;
  } else if (currentTermIndex > 0) {
    previousSessionId = effectiveSessionId;
    previousTerm = ['first', 'second', 'third'][currentTermIndex - 1];
  } else if (currentTermIndex === 0 && currentSessionIndex > 0) {
    previousSessionId = sortedSessions[currentSessionIndex - 1]?.id;
    previousTerm = 'third';
  }
  const hasPrevious = currentPeriods.some(
    (period) =>
      period.academic_session_id === previousSessionId &&
      (periodType === 'session' || period.term === previousTerm)
  );
  if (hasPrevious) return 'previous';

  return currentPeriods.length > 0 ? 'overdue' : 'never';
}

export function institutionPublicationStatus(
  input: PublicationStatusInput,
  sessions: AcademicSession[]
): PublicationStatus {
  const settings = input.institution_settings ?? [];
  const currentSession = settings.find(
    (setting) => setting.key === 'current-academic-session'
  )?.value;
  const currentTerm = settings.find(
    (setting) => setting.key === 'current-term'
  )?.value;

  return resolvePublicationStatus(
    input,
    sessions,
    currentSession ? Number(currentSession) : undefined,
    currentTerm
  );
}

export function institutionGroupPublicationStatus(
  input: PublicationStatusInput,
  sessions: AcademicSession[]
): PublicationStatus {
  const publicationPeriods = (input.institutions ?? []).flatMap(
    (institution) => institution.publication_periods ?? []
  );
  const uniquePeriods = publicationPeriods.filter(
    (period, index, all) =>
      all.findIndex(
        (candidate) =>
          candidate.academic_session_id === period.academic_session_id &&
          candidate.term === period.term
      ) === index
  );

  return resolvePublicationStatus(
    { ...input, publication_periods: uniquePeriods },
    sessions
  );
}

export function PublicationStatusLegend() {
  const legendItems = [
    { status: 'current', text: 'Published for the current term or session' },
    { status: 'previous', text: 'Published for the previous term or session' },
    { status: 'overdue', text: 'Has older publication history' },
    { status: 'never', text: 'Has never published results' },
    { status: 'unknown', text: 'Publication plan or period is unavailable' },
  ] as const;

  return (
    <Wrap spacing={3} mt={4} aria-label="Publication status legend">
      {legendItems.map(({ status, text }) => {
        const style = statusStyles[status];
        return (
          <WrapItem key={status}>
            <HStack
              spacing={2}
              px={2}
              py={1}
              borderRadius="md"
              backgroundColor={style.background}
              color={style.color}
            >
              <Text fontSize="xs" fontWeight="semibold">
                {status === 'current'
                  ? 'Green'
                  : status === 'previous'
                  ? 'Blue'
                  : status === 'overdue'
                  ? 'Orange'
                  : status === 'never'
                  ? 'Red'
                  : 'Gray'}
              </Text>
              <Text fontSize="xs">{text}</Text>
            </HStack>
          </WrapItem>
        );
      })}
    </Wrap>
  );
}
