
import { Link, useNavigate } from "react-router-dom";
import type { Ticket } from "../../types/database";
import {
  CATEGORY_COLORS,
  PRIORITY_COLORS,
  STATUS_COLORS,
} from "../../data/constants";

interface TicketTableProps {
  tickets: Ticket[];
}

function TicketTable({ tickets }: TicketTableProps) {
  const navigate = useNavigate();

  return (
    <div className="overflow-x-auto rounded-xl border border-slate-700 bg-slate-900">
      <table className="w-full min-w-[850px] table-fixed text-left text-sm">
        <thead className="border-b border-slate-700 bg-slate-800/70 text-xs uppercase text-slate-400">
          <tr>
            <th className="w-[25%] px-5 py-3 font-medium">
              Subject
            </th>
            <th className="w-[22%] px-5 py-3 font-medium">
              Customer
            </th>
            <th className="w-[13%] px-5 py-3 font-medium">
              Category
            </th>
            <th className="w-[13%] px-5 py-3 font-medium">
              Priority
            </th>
            <th className="w-[13%] px-5 py-3 font-medium">
              Status
            </th>
            <th className="w-[14%] px-5 py-3 font-medium">
              Created
            </th>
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
                <span
                  className={`inline-flex whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-medium ${
                    CATEGORY_COLORS[ticket.category]
                  }`}
                >
                  {ticket.category}
                </span>
              </td>

              <td className="px-5 py-2.5">
                <span
                  className={`inline-flex whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-medium ${
                    PRIORITY_COLORS[ticket.priority]
                  }`}
                >
                  {ticket.priority}
                </span>
              </td>

              <td className="px-5 py-2.5">
                <span
                  className={`inline-flex whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-medium ${
                    STATUS_COLORS[ticket.status]
                  }`}
                >
                  {ticket.status}
                </span>
              </td>

              <td className="whitespace-nowrap px-5 py-2.5 text-xs text-slate-400">
                {new Date(ticket.created_at).toLocaleDateString()}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export default TicketTable;
