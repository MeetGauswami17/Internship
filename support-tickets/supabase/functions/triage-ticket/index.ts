
import { corsHeaders } from "../_shared/cors.ts";
import { createClient } from "npm:@supabase/supabase-js@2";

// Step 01: Create Supabase client
const supabase = createClient(
  Deno.env.get("SUPABASE_URL")!,
  Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
);

// Step 03: Gemini model configuration
const GEMINI_MODEL = "gemini-3.5-flash-lite";

// Step 03: Build ticket triage prompt
function buildPrompt(subject: string, description: string): string {
  return `
You are an AI support ticket triage assistant for TicketDesk.

Analyze the customer support ticket below.

TICKET SUBJECT:
${subject}

TICKET DESCRIPTION:
${description}

YOUR TASK:

1. Choose exactly one category:
   - billing
   - technical
   - account
   - other

2. Choose exactly one priority:
   - low
   - medium
   - high
   - urgent

PRIORITY GUIDELINES:

- urgent: The customer has lost money or the product is unusable.
- high: The customer is blocked from completing an important task, but has a workaround.
- medium: The issue is annoying but does not completely block the customer.
- low: A general question or cosmetic issue.

RULES:

- Use only the information provided in the ticket.
- Do not invent missing information.
- If the category is unclear, choose other.
- If the priority is unclear, choose medium.
- Angry language alone does not automatically mean urgent.
- Consider the actual customer problem.
- Provide reasoning in 1-2 sentences.

OUTPUT REQUIREMENTS:

Return ONLY valid JSON.
Do not include markdown or additional explanations.

Use exactly this JSON structure:

{
  "category": "billing",
  "priority": "medium",
  "reasoning": "Brief explanation of the decision."
}
`;
}

export default {
  fetch: async (req: Request): Promise<Response> => {
    if (req.method === "OPTIONS") {
      return new Response("ok", {
        headers: corsHeaders,
      });
    }

    try {
      const { ticketId } = await req.json();

      if (!ticketId) {
        return new Response(
          JSON.stringify({ error: "ticketId is required" }),
          {
            status: 400,
            headers: {
              ...corsHeaders,
              "Content-Type": "application/json",
            },
          },
        );
      }

      const geminiKey = Deno.env.get("GEMINI_API_KEY");

      if (!geminiKey) {
        return new Response(
          JSON.stringify({
            error: "AI is not configured on the server",
          }),
          {
            status: 500,
            headers: {
              ...corsHeaders,
              "Content-Type": "application/json",
            },
          },
        );
      }

      // Step 02: Load ticket from Supabase
      const { data: ticket, error: ticketError } = await supabase
        .from("tickets")
        .select("*")
        .eq("id", ticketId)
        .maybeSingle();

      if (ticketError) {
        throw ticketError;
      }

      if (!ticket) {
        return new Response(
          JSON.stringify({ error: "Ticket not found" }),
          {
            status: 404,
            headers: {
              ...corsHeaders,
              "Content-Type": "application/json",
            },
          },
        );
      }

      // Step 03: Build prompt
      const prompt = buildPrompt(
        ticket.subject,
        ticket.description,
      );

      // Step 03: Send prompt to Gemini
      const response = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${GEMINI_MODEL}:generateContent`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "x-goog-api-key": geminiKey,
          },
          body: JSON.stringify({
            contents: [
              {
                parts: [
                  {
                    text: prompt,
                  },
                ],
              },
            ],
            generationConfig: {
              responseMimeType: "application/json",
              temperature: 0.2,
            },
          }),
        },
      );

      if (!response.ok) {
        return new Response(
          JSON.stringify({
            error: `Gemini error ${response.status}`,
          }),
          {
            status: 502,
            headers: {
              ...corsHeaders,
              "Content-Type": "application/json",
            },
          },
        );
      }

      // Extract Gemini response
      const payload = await response.json();

      const text =
        payload.candidates?.[0]?.content?.parts?.[0]?.text ?? "";

      // Step 04: Validate Gemini response

const CATEGORIES = ["billing", "technical", "account", "other"];
const PRIORITIES = ["low", "medium", "high", "urgent"];

function parseTriage(text: string) {
  try {
    const parsed = JSON.parse(text);

    let category = CATEGORIES.includes(parsed.category)
      ? parsed.category
      : "other";

    let priority = PRIORITIES.includes(parsed.priority)
      ? parsed.priority
      : "medium";

    let reasoning =
      typeof parsed.reasoning === "string" &&
      parsed.reasoning.trim() !== ""
        ? parsed.reasoning
        : "AI answer was unclear - safe defaults applied.";

    if (!CATEGORIES.includes(parsed.category)) {
      reasoning += " Invalid category corrected to other.";
    }

    if (!PRIORITIES.includes(parsed.priority)) {
      reasoning += " Invalid priority corrected to medium.";
    }

    return { category, priority, reasoning };
  } catch {
    return {
      category: "other",
      priority: "medium",
      reasoning: "AI response could not be parsed - safe defaults applied.",
    };
  }
}

const triage = parseTriage(text);

// Update ticket in Supabase
const { error: updateError } = await supabase
  .from("tickets")
  .update({
    category: triage.category,
    priority: triage.priority,
  })
  .eq("id", ticketId);

if (updateError) {
  throw updateError;
}

// Insert AI decision into ai_logs
const { error: logError } = await supabase
  .from("ai_logs")
  .insert({
    ticket_id: ticketId,
    ai_category: triage.category,
    ai_priority: triage.priority,
    ai_reasoning: triage.reasoning,
  });

if (logError) {
  throw logError;
}

// Return final triage decision
return new Response(
  JSON.stringify({
    ok: true,
    triage,
  }),
  {
    headers: {
      ...corsHeaders,
      "Content-Type": "application/json",
    },
  },
);
    } catch (err) {
      return new Response(
        JSON.stringify({ error: String(err) }),
        {
          status: 500,
          headers: {
            ...corsHeaders,
            "Content-Type": "application/json",
          },
        },
      );
    }
  },
};
