import { ResultPublication } from '@/types/models';
import React from 'react';
import DashboardLayout from '@/layout/dashboard-layout';
import Slab, { SlabBody, SlabHeading } from '@/components/slab';
import useInstitutionRoute from '@/hooks/use-institution-route';
import ServerPaginatedTable, {
  ServerPaginatedTableHeader,
} from '@/components/server-paginated-table';
import { dateTimeFormat, formatAsCurrency } from '@/util/util';
import DateTimeDisplay from '@/components/date-time-display';
import { PaginationResponse } from '@/types/types';
import { LinkButton } from '@/components/buttons';
import startCase from 'lodash/startCase';
import { Divider, HStack, Text, Tooltip, VStack } from '@chakra-ui/react';

interface Props {
  resultPublications: PaginationResponse<ResultPublication>;
}

export default function ListResultPublications({ resultPublications }: Props) {
  const { instRoute } = useInstitutionRoute();

  const headers: ServerPaginatedTableHeader<ResultPublication>[] = [
    {
      label: 'Staff',
      render: (row) => `${row.staff?.first_name} ${row.staff?.last_name}`,
    },
    {
      label: 'Session',
      value: 'academic_session.title',
    },
    {
      label: 'Term',
      render: (row) => startCase(row.term),
    },
    {
      label: 'No Of Students',
      value: 'num_of_students',
    },
    {
      label: 'No Of Results',
      value: 'num_of_results',
    },
    {
      label: 'Structure',
      render: (row) => startCase(row.payment_structure),
    },
    {
      label: 'Amount',
      render: (row) => {
        const transactions = row.transactions ?? [];
        if (!transactions.length) return null;
        const total = transactions.reduce(
          (amount, transaction) => amount + Number(transaction.amount ?? 0),
          0
        );

        if (transactions.length === 1) {
          return formatAsCurrency(total);
        }

        return (
          <VStack align="stretch" spacing={1} minW="220px">
            {transactions.map((transaction) => {
              const institutionName =
                transaction.institution?.name ??
                `Institution ${transaction.institution_id}`;

              return (
                <HStack
                  key={transaction.id}
                  justify="space-between"
                  spacing={3}
                >
                  <Tooltip label={institutionName} placement="top">
                    <Text flex="1" minW={0} maxW="180px" noOfLines={1}>
                      {institutionName}
                    </Text>
                  </Tooltip>
                  <Text whiteSpace="nowrap">
                    {formatAsCurrency(transaction.amount)}
                  </Text>
                </HStack>
              );
            })}
            <Divider />
            <HStack justify="space-between" spacing={3}>
              <Text color="gray.500" fontSize="xs">
                Total ({transactions.length} charges)
              </Text>
              <Text fontWeight="semibold" whiteSpace="nowrap">
                {formatAsCurrency(total)}
              </Text>
            </HStack>
          </VStack>
        );
      },
    },
    {
      label: 'Date',
      render: (row) => (
        <small>
          <DateTimeDisplay
            dateTime={row.created_at}
            dateTimeformat={dateTimeFormat}
          />
        </small>
      ),
    },
  ];

  return (
    <DashboardLayout>
      <Slab>
        <SlabHeading
          title="Result Publications"
          rightElement={
            <LinkButton
              href={instRoute('result-publications.create')}
              title={'Publish Result'}
            />
          }
        />
        <SlabBody>
          <ServerPaginatedTable
            scroll={true}
            headers={headers}
            data={resultPublications.data}
            keyExtractor={(row) => row.id}
            paginator={resultPublications}
            hideSearchField={true}
          />
        </SlabBody>
      </Slab>
    </DashboardLayout>
  );
}
