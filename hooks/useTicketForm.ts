import { useState } from 'react';
import { AccessibilityInfo } from 'react-native';
import { useForm } from 'react-hook-form';
import {
  emptyTicketForm,
  ticketDateWindow,
  TicketFormValues,
  ticketToFormValues,
  validateTicketForm,
} from '../models/TicketForm';
import { NewTicket, Ticket, TicketModel } from '../models/TicketModel';
import { PhotoChange } from '../models/TicketPhoto';
import { getErrorMessage } from '../services/errors';
import { PhotoPickerService } from '../services/PhotoPickerService';
import { todayISO } from '../utils/dates';
import { createResolver } from '../utils/formResolver';
import { personName } from '../utils/names';
import { useAuth } from './useAuth';
import { useTicketPhoto } from './useTicketPhoto';
import { useTickets } from './useTickets';
import { useTrip } from './useTrip';

interface Options {
  /** The ticket being edited; leave out to add a new one. */
  ticket?: Ticket;
  /** Runs once the ticket is saved, or deleted (`deleted` is true). */
  onDone: (deleted: boolean) => void;
}

/** Form state and save/delete logic for adding or editing a ticket, checked against the active trip. */
export function useTicketForm({ ticket, onDone }: Options) {
  const { activeTrip } = useTrip();
  const { userId } = useAuth();
  const { addTicket, updateTicket, deleteTicket, setPhoto } = useTickets();
  const members = activeTrip?.members ?? [];
  const range = { start: activeTrip?.startDate ?? '', end: activeTrip?.endDate ?? '' };
  const [openedWith] = useState(ticket); // what "unchanged" means, even if another phone edits it meanwhile
  const context = { range, memberIds: members.map((m) => m.userId), original: openedWith };

  // A new ticket starts on today during the trip, otherwise on the first day.
  const today = todayISO();
  const startingDay = today >= range.start && today <= range.end ? today : range.start;

  const form = useForm<TicketFormValues, unknown, NewTicket>({
    defaultValues: ticket ? ticketToFormValues(ticket) : emptyTicketForm(startingDay),
    resolver: createResolver((values) => validateTicketForm(values, context)),
    reValidateMode: 'onChange',
  });
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [deleting, setDeleting] = useState(false);
  // A photo choice waits for Save, like everything else on the form.
  const [photoChange, setPhotoChange] = useState<PhotoChange>({ kind: 'keep' });
  const [photoError, setPhotoError] = useState<string | null>(null);
  const [picking, setPicking] = useState(false);
  // Set once a new ticket is saved, so trying again after a failed photo doesn't add it twice.
  const [createdId, setCreatedId] = useState<string | null>(null);
  const savedPhoto = useTicketPhoto(ticket?.photoPath ?? null);

  // The saved holder, if they've left the trip since: still shown, so saving doesn't silently reassign it.
  const holderId = openedWith?.holderId ?? null;
  const departedHolder =
    activeTrip && holderId && !context.memberIds.includes(holderId)
      ? { id: holderId, name: personName(activeTrip, holderId, userId) }
      : null;

  const fail = (message: string) => {
    setSubmitError(message);
    AccessibilityInfo.announceForAccessibility(message);
  };

  const pick = async (from: 'choose' | 'take') => {
    setPhotoError(null);
    setPicking(true);
    try {
      const photo = await PhotoPickerService[from]();
      if (photo) setPhotoChange({ kind: 'replace', photo });
    } catch (e) {
      const message = getErrorMessage(e);
      setPhotoError(message);
      AccessibilityInfo.announceForAccessibility(message);
    } finally {
      setPicking(false);
    }
  };

  const submit = form.handleSubmit(
    async (data) => {
      setSubmitError(null);
      let id = ticket?.id ?? createdId;
      if (id) {
        const result = await updateTicket(id, data);
        if (!result.ok) return fail(result.error);
      } else {
        const result = await addTicket(data);
        if (!result.ok) return fail(result.error);
        id = result.id;
        setCreatedId(id);
      }
      const photo = await setPhoto(id, photoChange);
      if (!photo.ok) return fail(`The ticket was saved, but its photo wasn't. ${photo.error}`);
      onDone(false);
    },
    (errors) => {
      const first = Object.values(errors)[0]?.message;
      if (typeof first === 'string') AccessibilityInfo.announceForAccessibility(first);
    },
  );

  const keeping = photoChange.kind === 'keep';
  const photo = {
    uri: photoChange.kind === 'replace' ? photoChange.photo.uri : keeping ? savedPhoto.uri : null,
    hasPhoto: photoChange.kind === 'replace' || (keeping && !!ticket?.photoPath),
    loading: picking || (keeping && savedPhoto.loading),
    error: photoError ?? (keeping ? savedPhoto.error : null),
    changed: !keeping,
    choose: () => void pick('choose'),
    take: PhotoPickerService.canTakePhoto ? () => void pick('take') : undefined,
    remove: () => {
      setPhotoError(null);
      setPhotoChange(ticket?.photoPath ? { kind: 'remove' } : { kind: 'keep' });
    },
  };

  /** Delete the ticket being edited. Returns after calling onDone, or after showing why it failed. */
  const remove = async () => {
    if (!ticket || deleting) return;
    setSubmitError(null);
    setDeleting(true);
    const result = await deleteTicket(ticket.id);
    setDeleting(false);
    if (result.ok) onDone(true);
    else fail(result.error);
  };

  return {
    control: form.control,
    members,
    departedHolder,
    userId,
    dateWindow: ticketDateWindow(range),
    canDelete: ticket && activeTrip ? TicketModel.canManage(ticket, activeTrip, userId) : false,
    photo,
    submit,
    remove,
    submitting: form.formState.isSubmitting,
    deleting,
    submitError,
  };
}
