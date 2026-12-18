
import { corsHeaders } from "../_shared/cors.ts";
import { createClient } from "npm:@supabase/supabase-js@2";

const supabase = createClient(
  Deno.env.get("SUPABASE_URL")!,
  Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
);

const GEMINI_MODEL = "gemini-3.5-flash-lite";

const CATEGORIES = ["billing", "technical", "account", "other"];
const PRIORITIES = ["low", "medium", "high", "urgent"];

const FALLBACK = {
  category: "other",
  priority: "medium",
  reasoning: "AI triage is pending. Safe default values have been applied.",
};

function jsonResponse(
  body: Record<string, unknown>,
  status = 200,
): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      ...corsHeaders,
      "Content-Type": "application/json",
    },
  });
}

function buildPrompt(subject: string, description: string): string {
  return `
You are an AI support ticket triage assistant for TicketDesk.

Analyze this customer support ticket.

SUBJECT:
${subject}

DESCRIPTION:
${description}

Choose exactly one category:
billing, technical, account, other.

Choose exactly one priority:
low, medium, high, urgent.

PRIORITY GUIDELINES:
- urgent: Customer has lost money or the product is unusable.
- high: Customer is blocked from an important task but has a workaround.
- medium: Issue is annoying but does not completely block the customer.
- low: General question or cosmetic issue.

RULES:
- Use only the information provided.
- Do not invent missing information.
- If category is unclear, choose other.
- If priority is unclear, choose medium.
- Angry language alone does not mean urgent.
- Provide reasoning in 1-2 sentences.

Return ONLY valid JSON in this exact structure:
{
  "category": "billing",
  "priority": "medium",
  "reasoning": "Brief explanation of the decision."
}
`;
}

function parseTriage(text: string) {
  try {
    const parsed = JSON.parse(text);

    const validCategory = CATEGORIES.includes(parsed.category);
    const validPriority = PRIORITIES.includes(parsed.priority);

    const validReasoning =
      typeof parsed.reasoning === "string" &&
      parsed.reasoning.trim().length > 0;

    return {
      valid: validCategory && validPriority && validReasoning,
      triage: {
        category: validCategory ? parsed.category : "other",
        priority: validPriority ? parsed.priority : "medium",
        reasoning: validReasoning
          ? parsed.reasoning.trim()
          : FALLBACK.reasoning,
      },
    };
  } catch {
    return {
      valid: false,
      triage: { ...FALLBACK },
    };
  }
}

async function saveFallbackAndLog(ticketId: string) {
  const { error: updateError } = await supabase
    .from("tickets")
    .update({
      category: FALLBACK.category,
      priority: FALLBACK.priority,
    })
    .eq("id", ticketId);

  if (updateError) throw updateError;

  const { error: logError } = await supabase
    .from("ai_logs")
    .insert({
      ticket_id: ticketId,
      ai_category: FALLBACK.category,
      ai_priority: FALLBACK.priority,
      ai_reasoning: FALLBACK.reasoning,
    });

  if (logError) throw logError;
}

async function saveSuccessfulTriage(
  ticketId: string,
  triage: {
    category: string;
    priority: string;
    reasoning: string;
  },
) {
  const { error: updateError } = await supabase
    .from("tickets")
    .update({
      category: triage.category,
      priority: triage.priority,
    })
    .eq("id", ticketId);

  if (updateError) throw updateError;

  const { error: logError } = await supabase
    .from("ai_logs")
    .insert({
      ticket_id: ticketId,
      ai_category: triage.category,
      ai_priority: triage.priority,
      ai_reasoning: triage.reasoning,
    });

  if (logError) throw logError;
}

export default {
  fetch: async (req: Request): Promise<Response> => {
    if (req.method === "OPTIONS") {
      return new Response("ok", { headers: corsHeaders });
    }

    if (req.method !== "POST") {
      return jsonResponse({ error: "Method not allowed" }, 405);
    }

    let ticketId: string;

    try {
      const body = await req.json();
      ticketId = body?.ticketId;

      if (typeof ticketId !== "string" || !ticketId.trim()) {
        return jsonResponse({
          error: "ticketId is required",
        }, 400);
      }
    } catch {
      return jsonResponse({ error: "Invalid JSON request body" }, 400);
    }

    try {
      // Step 1: Find the ticket.
      const { data: ticket, error: ticketError } = await supabase
        .from("tickets")
        .select("id, subject, description")
        .eq("id", ticketId)
        .maybeSingle();

      if (ticketError) throw ticketError;

      if (!ticket) {
        return jsonResponse({ error: "Ticket not found" }, 404);
      }

      // Step 2: Check Gemini configuration.
      const geminiKey = Deno.env.get("GEMINI_API_KEY");

      if (!geminiKey) {
        await saveFallbackAndLog(ticketId);

        return jsonResponse({
          ok: false,
          triageFailed: true,
          error: "AI is not configured on the server",
        }, 502);
      }

      // Step 3: Call Gemini.
      let response: Response;

      try {
        response = await fetch(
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
                      text: buildPrompt(
                        ticket.subject,
                        ticket.description,
                      ),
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
      } catch (error) {
        console.error("Gemini request failed:", error);

        await saveFallbackAndLog(ticketId);

        return jsonResponse({
          ok: false,
          triageFailed: true,
          error: "Gemini service could not be reached",
        }, 502);
      }

      if (!response.ok) {
        console.error("Gemini API error:", response.status);

        await saveFallbackAndLog(ticketId);

        return jsonResponse({
          ok: false,
          triageFailed: true,
          error: `Gemini API request failed with status ${response.status}`,
        }, 502);
      }

      // Step 4: Validate Gemini response.
      let payload: any;

      try {
        payload = await response.json();
      } catch {
        await saveFallbackAndLog(ticketId);

        return jsonResponse({
          ok: false,
          triageFailed: true,
          error: "Gemini returned an invalid response",
        }, 502);
      }

      const text =
        payload.candidates?.[0]?.content?.parts?.[0]?.text ?? "";

      const result = parseTriage(text);

      if (!result.valid) {
        console.error("Invalid Gemini triage output");

        await saveFallbackAndLog(ticketId);

        return jsonResponse({
          ok: false,
          triageFailed: true,
          error: "Gemini returned an invalid triage decision",
        }, 502);
      }

      // Step 5: Save the actual AI decision and log.
      await saveSuccessfulTriage(ticketId, result.triage);

      // Step 6: Return the real decision.
      return jsonResponse({
        ok: true,
        triageFailed: false,
        triage: result.triage,
      });
    } catch (error) {
      console.error("Triage function failed:", error);

      return jsonResponse({
        ok: false,
        error: "Ticket triage could not be completed",
      }, 500);
    }
  },
};
