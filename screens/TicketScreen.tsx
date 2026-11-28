import { RouteProp, useNavigation, useRoute } from '@react-navigation/native';
import { StyleSheet, View } from 'react-native';
import { AppText } from '../components/AppText';
import { Button } from '../components/Button';
import { Card } from '../components/Card';
import { TICKET_ICONS } from '../components/categoryIcons';
import { EmptyState } from '../components/EmptyState';
import { Icon } from '../components/Icon';
import { InlineBanner } from '../components/InlineBanner';
import { ListRow } from '../components/ListRow';
import { ListSection } from '../components/ListSection';
import { Sheet } from '../components/Sheet';
import { TicketPhotoCard } from '../components/TicketPhotoCard';
import { useAuth } from '../hooks/useAuth';
import { useTheme } from '../hooks/useTheme';
import { useTicketPhoto } from '../hooks/useTicketPhoto';
import { useTickets } from '../hooks/useTickets';
import { useTrip } from '../hooks/useTrip';
import { isSampleTicket, sampleTickets } from '../models/SampleTickets';
import { TICKET_KIND_LABELS, TicketModel } from '../models/TicketModel';
import { formatClockTime, formatDayHeading } from '../utils/dates';
import { RootNavigation, RootStackParamList } from './types';

/** One ticket, laid out to be read at a gate: the code large, then where and which seat. */
export default function TicketScreen() {
  const navigation = useNavigation<RootNavigation>();
  const { spacing } = useTheme();
  const { activeTrip } = useTrip();
  const { userId } = useAuth();
  const { tickets } = useTickets();
  const { params } = useRoute<RouteProp<RootStackParamList, 'Ticket'>>();
  const sample = isSampleTicket(params.ticketId);
  const ticket = activeTrip
    ? (sample ? sampleTickets(activeTrip) : tickets).find((t) => t.id === params.ticketId)
    : undefined;
  const photo = useTicketPhoto(ticket?.photoPath ?? null);

  // Deleted (perhaps on another phone), or no trip selected.
  if (!activeTrip || !ticket) {
    return (
      <EmptyState title="This ticket is gone" body="Someone may have removed it. Go back and pull down to refresh.">
        <Button label="Go Back" variant="tinted" onPress={() => navigation.goBack()} />
      </EmptyState>
    );
  }

  const when = `${formatDayHeading(ticket.day)}${ticket.time ? ` · ${formatClockTime(ticket.time)}` : ''}`;
  const holder = TicketModel.holderLabel(activeTrip, ticket.holderId, userId);
  const canManage = !sample && TicketModel.canManage(ticket, activeTrip, userId);

  return (
    <Sheet
      footer={
        canManage ? (
          <Button
            label="Edit Ticket"
            icon="create-outline"
            onPress={() => navigation.navigate('TicketForm', { ticketId: ticket.id })}
          />
        ) : undefined
      }
    >
      {sample ? <InlineBanner tone="warning" message="This is a made-up sample. It isn't a real booking." /> : null}

      <Card variant="hero">
        <View style={[styles.inline, { gap: spacing.xs }]}>
          <Icon name={TICKET_ICONS[ticket.kind]} size={20} color="heroAccent" />
          <AppText variant="subheadStrong" color="onHeroSecondary">
            {TICKET_KIND_LABELS[ticket.kind]}
          </AppText>
        </View>
        <AppText variant="title1" color="onHero" accessibilityRole="header">
          {ticket.title}
        </AppText>
        <AppText variant="callout" color="onHero" tabular>
          {when}
        </AppText>
        <View
          accessible
          // Read one character at a time, the way it gets typed or checked.
          accessibilityLabel={
            ticket.code ? `Confirmation code ${ticket.code.split('').join(' ')}` : 'No confirmation code saved'
          }
          style={{ marginTop: spacing.sm, gap: spacing.xxs }}
        >
          <AppText variant="caption" color="onHeroSecondary">
            CONFIRMATION CODE
          </AppText>
          <AppText variant={ticket.code ? 'code' : 'callout'} color="onHero" selectable>
            {ticket.code ?? 'None saved'}
          </AppText>
        </View>
      </Card>

      {ticket.photoPath ? (
        <TicketPhotoCard
          title={ticket.title}
          uri={photo.uri}
          loading={photo.loading}
          error={photo.error}
          onRetry={photo.retry}
        />
      ) : null}

      <ListSection header="Details">
        <ListRow leading={<Icon name="person-outline" size={22} color="accent" />} title="For" value={holder} />
        {ticket.location ? (
          <ListRow leading={<Icon name="location-outline" size={22} color="accent" />} title="Where" subtitle={ticket.location} />
        ) : null}
        {ticket.seat ? (
          <ListRow leading={<Icon name="pricetag-outline" size={22} color="accent" />} title="Seat or gate" subtitle={ticket.seat} />
        ) : null}
        {ticket.notes ? (
          <ListRow leading={<Icon name="document-text-outline" size={22} color="accent" />} title="Notes" subtitle={ticket.notes} />
        ) : null}
      </ListSection>

      {!sample && !canManage ? (
        <AppText variant="footnote" color="labelSecondary" align="center">
          Only whoever added this ticket, or the trip organizer, can change it.
        </AppText>
      ) : null}
    </Sheet>
  );
}

const styles = StyleSheet.create({
  inline: { flexDirection: 'row', alignItems: 'center' },
});
