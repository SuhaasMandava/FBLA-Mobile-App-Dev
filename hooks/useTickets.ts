import { useContext } from 'react';
import { TicketContext, TicketContextValue } from '../context/TicketContext';

export function useTickets(): TicketContextValue {
  const ctx = useContext(TicketContext);
  if (!ctx) throw new Error('useTickets must be used within a TicketProvider');
  return ctx;
}
