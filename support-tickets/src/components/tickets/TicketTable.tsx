
import { Link, useNavigate } from "react-router-dom";
import type { Ticket, TicketStatus } from "../../types/database";
import {
  CATEGORY_COLORS,
  PRIORITY_COLORS,
  STATUS_COLORS,
} from "../../data/constants";
import { TICKET_STATUS } from "../../lib/triage";

interface TicketTableProps {
  tickets: Ticket[];
  onTicketStatusChange: (
    ticketId: string,
    status: TicketStatus
  ) => void;
}

function TicketTable({
  tickets,
  onTicketStatusChange,
}: TicketTableProps) {
  const navigate = useNavigate();

  return (
    <div className="overflow-x-auto rounded-xl border border-slate-700 bg-slate-900">
      <table className="w-full min-w-[950px] table-fixed text-left text-sm">
        <thead className="border-b border-slate-700 bg-slate-800/70 text-xs uppercase text-slate-400">
          <tr>
            <th className="w-[23%] px-5 py-3 font-medium">Subject</th>
            <th className="w-[20%] px-5 py-3 font-medium">Customer</th>
            <th className="w-[12%] px-5 py-3 font-medium">Category</th>
            <th className="w-[12%] px-5 py-3 font-medium">Priority</th>
            <th className="w-[12%] px-5 py-3 font-medium">Status</th>
            <th className="w-[12%] px-5 py-3 font-medium">Created</th>
            <th className="w-[9%] px-5 py-3 font-medium">Action</th>
          </tr>
        </thead>

        <tbody className="divide-y divide-slate-800">
          {tickets.map((ticket) => (
            <tr
              key={ticket.id}
              onClick={() => navigate(`/ticket/${ticket.id}`)}
              className="cursor-pointer transition-colors hover:bg-slate-800/50"
            >
              <td className="px-5 py-2.5 font-medium text-white">
                <Link
                  to={`/ticket/${ticket.id}`}
                  title={ticket.subject}
                  className="block max-w-xs truncate rounded-sm hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 focus-visible:ring-offset-2 focus-visible:ring-offset-slate-900"
                  onClick={(event) => event.stopPropagation()}
                >
                  {ticket.subject}
                </Link>
              </td>

              <td className="px-5 py-2.5">
                <p className="truncate text-slate-200">
                  {ticket.customer_name}
                </p>
                <p className="mt-0.5 truncate text-xs text-slate-400">
                  {ticket.customer_email}
                </p>
              </td>

              <td className="px-5 py-2.5">
                <span className={`inline-flex whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-medium ${CATEGORY_COLORS[ticket.category]}`}>
                  {ticket.category}
                </span>
              </td>

              <td className="px-5 py-2.5">
                <span className={`inline-flex whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-medium ${PRIORITY_COLORS[ticket.priority]}`}>
                  {ticket.priority}
                </span>
              </td>

              <td className="px-5 py-2.5">
                <span className={`inline-flex whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-medium ${STATUS_COLORS[ticket.status]}`}>
                  {ticket.status}
                </span>
              </td>

              <td className="whitespace-nowrap px-5 py-2.5 text-xs text-slate-400">
                {new Date(ticket.created_at).toLocaleDateString()}
              </td>

              <td className="px-5 py-2.5">
                {ticket.status === TICKET_STATUS.OPEN && (
                  <button
                    type="button"
                    onClick={(event) => {
                      event.stopPropagation();
                      onTicketStatusChange(
                        ticket.id,
                        TICKET_STATUS.IN_PROGRESS
                      );
                    }}
                    className="rounded-md bg-blue-600 px-3 py-1.5 text-xs font-medium text-white transition-colors hover:bg-blue-500 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-400"
                  >
                    Start
                  </button>
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export default TicketTable;
