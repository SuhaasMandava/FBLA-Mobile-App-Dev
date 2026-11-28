import { RouteProp, useNavigation, useRoute } from '@react-navigation/native';
import { useState } from 'react';
import { useController } from 'react-hook-form';
import { View } from 'react-native';
import { Avatar } from '../components/Avatar';
import { Button } from '../components/Button';
import { TICKET_ICONS } from '../components/categoryIcons';
import { ChoiceChips } from '../components/ChoiceChips';
import { ControlledDateTimeField } from '../components/ControlledDateTimeField';
import { ControlledTextField } from '../components/ControlledTextField';
import { EmptyState } from '../components/EmptyState';
import { FieldMessage } from '../components/FieldMessage';
import { Icon } from '../components/Icon';
import { InlineBanner } from '../components/InlineBanner';
import { ListRow } from '../components/ListRow';
import { ListSection } from '../components/ListSection';
import { SectionHeader } from '../components/SectionHeader';
import { Sheet } from '../components/Sheet';
import { TicketPhotoField } from '../components/TicketPhotoField';
import { useAuth } from '../hooks/useAuth';
import { useDiscardGuard } from '../hooks/useDiscardGuard';
import { useTheme } from '../hooks/useTheme';
import { useTicketForm } from '../hooks/useTicketForm';
import { useTickets } from '../hooks/useTickets';
import { useTrip } from '../hooks/useTrip';
import { TICKET_KIND_LABELS, TICKET_KINDS, Ticket, TicketModel } from '../models/TicketModel';
import { TripMember, TripModel } from '../models/TripModel';
import { confirmDestructive } from '../utils/confirm';
import { RootNavigation, RootStackParamList } from './types';

/** Add or edit one ticket. The route's `ticketId` selects edit mode. */
export default function TicketFormScreen() {
  const navigation = useNavigation<RootNavigation>();
  const { activeTrip } = useTrip();
  const { userId } = useAuth();
  const { tickets } = useTickets();
  const { params } = useRoute<RouteProp<RootStackParamList, 'TicketForm'>>();
  const ticket = params?.ticketId ? tickets.find((t) => t.id === params.ticketId) : undefined;

  // Opened for a ticket that's gone (deleted on another phone) or with no trip selected.
  if (!activeTrip || (params?.ticketId && !ticket)) {
    return (
      <EmptyState title="This ticket is gone" body="Someone may have removed it. Go back and pull down to refresh.">
        <Button label="Go Back" variant="tinted" onPress={() => navigation.goBack()} />
      </EmptyState>
    );
  }
  if (ticket && !TicketModel.canManage(ticket, activeTrip, userId)) {
    return (
      <EmptyState title="You can't change this ticket" body="Only whoever added it, or the trip organizer, can edit or delete it.">
        <Button label="Go Back" variant="tinted" onPress={() => navigation.goBack()} />
      </EmptyState>
    );
  }
  return <TicketForm key={ticket?.id ?? 'new'} ticket={ticket} />;
}

const kindOptions = TICKET_KINDS.map((value) => ({
  value,
  label: TICKET_KIND_LABELS[value],
  icon: TICKET_ICONS[value],
}));

function TicketForm({ ticket }: { ticket?: Ticket }) {
  const navigation = useNavigation<RootNavigation>();
  const { spacing } = useTheme();
  const [done, setDone] = useState<'saved' | 'deleted' | null>(null);
  const form = useTicketForm({ ticket, onDone: (deleted) => setDone(deleted ? 'deleted' : 'saved') });
  // After a delete the ticket's own screen underneath has nothing to show, so go back to the list.
  useDiscardGuard(
    form.control,
    done !== null,
    () => (done === 'deleted' ? navigation.popToTop() : navigation.goBack()),
    form.photo.changed,
  );

  const kind = useController({ control: form.control, name: 'kind' });
  const holder = useController({ control: form.control, name: 'holderId' });
  const nameOf = (member: TripMember) => (member.userId === form.userId ? 'You' : TripModel.memberName(member));
  const choice = (id: string) => ({
    trailing: holder.field.value === id ? ('check' as const) : undefined,
    selected: holder.field.value === id,
    onPress: () => holder.field.onChange(id),
  });

  const confirmDelete = () =>
    confirmDestructive({
      title: `Delete "${ticket?.title}"?`,
      message: 'It will be removed for everyone on the trip.',
      confirmLabel: 'Delete Ticket',
      onConfirm: form.remove,
    });

  return (
    <Sheet
      subtitle="Everyone on the trip can see this ticket, including its code."
      footer={
        <>
          <Button
            label={ticket ? 'Save Changes' : 'Add Ticket'}
            onPress={form.submit}
            loading={form.submitting}
            disabled={form.deleting}
          />
          {ticket && form.canDelete ? (
            <Button
              label="Delete Ticket"
              variant="destructive"
              icon="trash-outline"
              onPress={confirmDelete}
              loading={form.deleting}
              disabled={form.submitting}
            />
          ) : null}
        </>
      }
    >
      <ControlledTextField
        control={form.control}
        name="title"
        label="Name"
        placeholder="e.g. Flight to Orlando, Park day pass"
        autoCapitalize="sentences"
        returnKeyType="next"
      />

      <View style={{ gap: spacing.xs }}>
        <SectionHeader title="Type" />
        <ChoiceChips label="Type" options={kindOptions} value={kind.field.value} onChange={kind.field.onChange} />
      </View>

      <ControlledDateTimeField
        control={form.control}
        name="day"
        mode="date"
        label="Date"
        helper="Up to a week before or after the trip."
        minDate={form.dateWindow.start}
        maxDate={form.dateWindow.end}
      />
      <ControlledDateTimeField
        control={form.control}
        name="time"
        mode="time"
        label="Time (optional)"
        placeholder="No time set"
        clearable
      />

      <ControlledTextField
        control={form.control}
        name="code"
        label="Confirmation code (optional)"
        placeholder="e.g. ABC123"
        autoCapitalize="characters"
        autoCorrect={false}
        returnKeyType="next"
      />
      <TicketPhotoField
        uri={form.photo.uri}
        hasPhoto={form.photo.hasPhoto}
        loading={form.photo.loading}
        error={form.photo.error}
        onChoose={form.photo.choose}
        onTake={form.photo.take}
        onRemove={form.photo.remove}
      />
      <ControlledTextField
        control={form.control}
        name="seat"
        label="Seat or gate (optional)"
        placeholder="e.g. Gate B12, seat 14C"
        returnKeyType="next"
      />
      <ControlledTextField
        control={form.control}
        name="location"
        label="Where (optional)"
        placeholder="e.g. Terminal 2"
        autoCapitalize="words"
        returnKeyType="next"
      />

      <ListSection header="Who Is It For?">
        <ListRow leading={<Icon name="people-outline" size={24} color="labelSecondary" />} title="Everyone" {...choice('')} />
        {form.members.map((member) => (
          <ListRow
            key={member.userId}
            leading={<Avatar name={member.displayName} size={32} />}
            title={nameOf(member)}
            {...choice(member.userId)}
          />
        ))}
        {form.departedHolder ? <ListRow title={form.departedHolder.name} {...choice(form.departedHolder.id)} /> : null}
      </ListSection>
      <FieldMessage error={holder.fieldState.error?.message} />

      <ControlledTextField
        control={form.control}
        name="notes"
        label="Notes (optional)"
        placeholder="Anything to remember on the day"
        multiline
        autoCapitalize="sentences"
      />

      {form.submitError ? <InlineBanner tone="error" message={form.submitError} /> : null}
    </Sheet>
  );
}
