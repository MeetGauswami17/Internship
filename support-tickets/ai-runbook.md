
# TicketDesk AI Triage Runbook

## 1. Pipeline Overview

The TicketDesk AI triage pipeline automatically analyzes newly submitted customer support tickets using Google's Gemini API.

Pipeline flow:

1. Customer submits a support ticket.
2. Ticket is saved in Supabase.
3. Frontend invokes the `triage-ticket` Edge Function.
4. Edge Function retrieves the ticket.
5. Gemini analyzes the ticket.
6. Ticket category and priority are updated.
7. AI result is recorded in `ai_logs`.

The Gemini API key is stored securely in Supabase Edge Function Secrets and is never exposed in the frontend.

## 2. Failure Modes and Expected Behavior

### A. Invalid Ticket ID

Scenario: The Edge Function receives an invalid or nonexistent ticket ID.

- Invalid UUID format: HTTP 400 Bad Request.
- Valid UUID that does not exist: HTTP 404 Not Found.
- User sees an error if the function is invoked from the application.
- Database: No ticket data is changed.

### B. Very Large Ticket Description

Scenario: A customer submits a description containing approximately 20,000 characters.

- Expected behavior: Gemini attempts to process the description.
- User sees the normal AI triage result if processing succeeds.
- Database: The ticket and AI result are saved normally.

Previously recorded test result: A 20,000-character description was tested successfully.

### C. Invalid Gemini API Key

Scenario: The Gemini API key is incorrect or invalid.

- HTTP response: 502 Bad Gateway, provided fallback database operations succeed.
- User sees the honest pending AI triage message.
- Developer can inspect the error in Supabase Edge Function logs.
- Database: The original ticket remains saved with fallback category `other` and priority `medium`.

The valid Gemini API key must be restored after testing.

### D. Double Submission

Scenario: A customer clicks the Submit button multiple times.

- Frontend uses `isSaving` to disable the Submit button.
- A synchronous `submittingRef` guard prevents repeated submissions through the same form.
- One normal form submission should create one ticket and one AI log.

### E. AI Processing Failure

Scenario: Gemini cannot complete ticket classification.

- User sees an honest AI triage pending message.
- Developer can inspect the function error in Supabase logs.
- Database: The ticket remains saved with category `other`, priority `medium`, and fallback reasoning.

### F. Repeated AI Processing

Scenario: The same ticket is processed again.

- The Edge Function checks for an existing AI log for that ticket.
- If one exists, the latest log is updated.
- Otherwise, a new AI log is inserted.

This prevents additional log entries during sequential retries. Simultaneous independent requests are not guaranteed to be deduplicated without a database uniqueness constraint.

## 3. Manual AI Triage Retry

An agent or developer can manually retry AI triage using the deployed Supabase Edge Function.

Deployed endpoint:

`https://sgbsusviqyxqwdexvsbd.supabase.co/functions/v1/triage-ticket`

Windows Command Prompt example:

```cmd
curl.exe -i -X POST "https://sgbsusviqyxqwdexvsbd.supabase.co/functions/v1/triage-ticket" ^
  -H "Content-Type: application/json" ^
  -H "apikey: YOUR_SUPABASE_PUBLISHABLE_KEY" ^
  -H "Authorization: Bearer YOUR_SUPABASE_PUBLISHABLE_KEY" ^
  -d "{\"ticketId\":\"YOUR_EXISTING_TICKET_UUID\"}"
```

Replace:

- `YOUR_SUPABASE_PUBLISHABLE_KEY` with the project's publishable key.
- `YOUR_EXISTING_TICKET_UUID` with an existing ticket UUID.

This invokes the deployed function for the specified ticket.

An agent-side retry button is a possible future enhancement and is not included in this implementation.

## 4. Contract-Word Fallback Rules

Allowed categories:

- billing
- technical
- account
- other

Allowed priorities:

- low
- medium
- high
- urgent

When AI processing fails or cannot provide a valid classification, the system uses:

- Category: `other`
- Priority: `medium`
- Reasoning: `AI triage is pending. Safe default values have been applied.`

These fallback values ensure that tickets remain available to agents even when Gemini is unavailable.

## 5. Testing Checklist

| Test | Expected result |
|---|---|
| Malformed ticket UUID | HTTP 400 |
| Valid but nonexistent ticket UUID | HTTP 404 |
| Valid ticket submission | Ticket and AI result saved |
| Invalid Gemini API key | HTTP 502 and fallback values saved |
| AI processing failure | Original ticket preserved |
| Rapid repeated form submission | Duplicate form submissions prevented |
| Sequential retry of the same ticket | Existing latest AI log updated |
| Large ticket description | Gemini processing attempted |

Record the actual result after performing each test.

## 6. Security Notes

- Gemini API keys are stored in Supabase Secrets.
- API keys must not be committed to GitHub.
- The deployed Edge Function handles AI requests.
- Database values must follow the defined category and priority contract.
- Failed AI processing must not result in losing the original customer ticket.
- The Supabase service role key must never be exposed in frontend code.

## 7. Conclusion

The TicketDesk AI triage pipeline saves customer tickets, processes them using Gemini, validates AI responses, and maintains fallback values when AI processing fails.

The frontend protects against repeated form submissions, and the Edge Function reuses the latest AI log during sequential retries.
