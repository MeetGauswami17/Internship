
import supabase from "./supabaseClient";

export const TICKET_STATUS = {
  OPEN: "open",
  IN_PROGRESS: "in_progress",
  RESOLVED: "resolved",
} as const;

export async function triageTicket(ticketId: string): Promise<void> {
  const { error } = await supabase.functions.invoke("triage-ticket", {
    body: { ticketId },
  });

  if (error) throw error;
}
