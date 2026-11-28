import { useNavigation } from '@react-navigation/native';
import { useLayoutEffect } from 'react';
import { Button } from '../components/Button';
import { TICKET_ICONS } from '../components/categoryIcons';
import { EmptyState } from '../components/EmptyState';
import { HeaderButton } from '../components/HeaderButton';
import { Icon } from '../components/Icon';
import { InlineBanner } from '../components/InlineBanner';
import { ListRow } from '../components/ListRow';
import { ListSection } from '../components/ListSection';
import { OfflineBanner } from '../components/OfflineBanner';
import { Screen } from '../components/Screen';
import { SkeletonList } from '../components/Skeleton';
import { useAuth } from '../hooks/useAuth';
import { useTickets } from '../hooks/useTickets';
import { useTrip } from '../hooks/useTrip';
import { sampleTickets } from '../models/SampleTickets';
import { TICKET_KIND_LABELS, Ticket, TicketModel } from '../models/TicketModel';
import { formatClockTime, formatDayHeading, todayISO } from '../utils/dates';
import { TabScreenNavigation } from './types';

/** The active trip's tickets and bookings, soonest first, so the one you need is at the top. */
export default function TicketsScreen() {
  const navigation = useNavigation<TabScreenNavigation>();
  const { activeTrip } = useTrip();
  const { userId } = useAuth();
  const { tickets, loading, error, refresh } = useTickets();

  useLayoutEffect(() => {
    navigation.setOptions({
      headerRight: activeTrip
        ? () => <HeaderButton icon="add" accessibilityLabel="Add ticket" onPress={() => navigation.navigate('TicketForm')} />
        : undefined,
    });
  }, [navigation, activeTrip]);

  if (!activeTrip) {
    return (
      <EmptyState title="No trip selected" body="Create or join a trip to keep its tickets in one place.">
        <Button label="Create Trip" icon="add" onPress={() => navigation.navigate('CreateTrip')} />
        <Button label="Join with Code" variant="tinted" onPress={() => navigation.navigate('JoinTrip')} />
      </EmptyState>
    );
  }
  if (loading && tickets.length === 0) {
    return (
      <Screen>
        <SkeletonList rows={4} label="Loading tickets" />
      </Screen>
    );
  }

  const row = (ticket: Ticket) => {
    const when = `${formatDayHeading(ticket.day)}${ticket.time ? ` · ${formatClockTime(ticket.time)}` : ''}`;
    const holder = TicketModel.holderLabel(activeTrip, ticket.holderId, userId);
    return (
      <ListRow
        key={ticket.id}
        leading={<Icon name={TICKET_ICONS[ticket.kind]} size={24} color="accent" />}
        overline={when}
        title={ticket.title}
        subtitle={[
          `For ${holder === 'You' || holder === 'Everyone' ? holder.toLowerCase() : holder}`,
          ticket.seat,
          ticket.photoPath ? 'Photo' : null,
        ]
          .filter(Boolean)
          .join(' · ')}
        trailing="chevron"
        accessibilityLabel={`${TICKET_KIND_LABELS[ticket.kind]}, ${ticket.title}, ${when}, for ${holder}${ticket.photoPath ? ', has a photo' : ''}`}
        accessibilityHint="Shows the ticket and its code"
        onPress={() => navigation.navigate('Ticket', { ticketId: ticket.id })}
      />
    );
  };
  const { upcoming, past } = TicketModel.split(tickets, todayISO());

  return (
    <Screen refreshing={loading} onRefresh={refresh}>
      <OfflineBanner />
      {error ? <InlineBanner tone="error" message={error} action={{ label: 'Try Again', onPress: refresh }} /> : null}

      {tickets.length === 0 ? (
        <>
          <ListSection
            header="Sample Tickets"
            footer="Made-up examples to show how this tab works. They go away once someone adds a real ticket."
          >
            {sampleTickets(activeTrip).map(row)}
          </ListSection>
          <Button label="Add Ticket" icon="add" onPress={() => navigation.navigate('TicketForm')} />
        </>
      ) : (
        <>
          {upcoming.length > 0 ? <ListSection header={`Coming Up · ${upcoming.length}`}>{upcoming.map(row)}</ListSection> : null}
          {past.length > 0 ? <ListSection header={`Past · ${past.length}`}>{past.map(row)}</ListSection> : null}
        </>
      )}
    </Screen>
  );
}
