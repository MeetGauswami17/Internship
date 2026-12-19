# TicketDesk AI Triage Runbook

## 1. Pipeline Overview

The TicketDesk AI triage pipeline automatically analyzes newly submitted customer support tickets using Google's Gemini API.

**Pipeline flow:**

```text
Customer submits ticket
        |
        v
Ticket saved in Supabase
        |
        v
Frontend invokes triage-ticket Edge Function
        |
        v
Edge Function retrieves ticket
        |
        v
Gemini analyzes ticket
        |
        v
Ticket category and priority updated
        |
        v
AI result recorded in ai_logs
```

The pipeline uses Supabase Edge Functions to securely communicate with Gemini. The Gemini API key is stored in Supabase Secrets and is never exposed in the frontend.

## 2. Failure Modes and Expected Behavior

### A. Invalid Ticket ID

**Scenario:** The Edge Function receives a ticket ID that does not exist.

- HTTP response: 404 Not Found.
- User sees: The ticket cannot be processed.
- Developer sees: A clean JSON error response.
- Database: No ticket data is changed.

### B. Very Large Ticket Description

**Scenario:** A customer submits a description containing approximately 20,000 characters.

- Expected behavior: Gemini processes the long description.
- User sees: The normal AI triage result.
- Developer sees: The function response and processing duration.
- Database: The ticket and AI result are saved normally.

**Test result:** Successfully tested with a 20,000-character description. No trimming was required.

### C. Invalid Gemini API Key

**Scenario:** The Gemini API key is incorrect or invalid.

- HTTP response: 502 Bad Gateway.
- User sees: The honest pending AI triage note.
- Developer sees: An API authentication failure in the function logs.
- Database: The original ticket remains saved with fallback category `other` and priority `medium`.

The real Gemini API key must be restored after testing.

### D. Double Submission

**Scenario:** A customer clicks the Submit button multiple times.

- User sees: The submission remains protected while saving.
- Developer sees: Only one submission and one AI processing request.
- Database: One ticket and one corresponding AI log entry.

The frontend `isSaving` state prevents repeated submissions.

### E. AI Processing Failure

**Scenario:** Gemini cannot complete ticket classification.

- User sees: A pending AI triage message.
- Developer sees: The function error in the Supabase logs.
- Database: The ticket remains saved with category `other`, priority `medium`, and pending reasoning.

## 3. Manual AI Triage Retry

An agent or developer can manually retry AI triage using the deployed Supabase Edge Function.

**Command:**

```cmd

curl.exe -i -X POST "https://sgbsusviqyxqwdexvsbd.supabase.co/functions/v1/triage-ticket" ^
  -H "Content-Type: application/json" ^
  -H "apikey: sb_publishable_40A5OTP6zbNvNIWL-q8leA_WoEvTZHk" ^
  -H "Authorization: Bearer sb_publishable_40A5OTP6zbNvNIWL-q8leA_WoEvTZHk" ^
  -d "{\"ticketId\":\"0cea3be7-4f5d-4577-b121-27d69fb873b1\"}"
```

Replace the placeholders with the actual Supabase publishable key and ticket UUID.

This invokes the deployed function for the specified ticket.

An agent-side retry button is a possible future enhancement and is not included in this implementation.

## 4. Contract-Word Fallback Rules

The system uses fixed database-compatible values for AI classification.

**Allowed categories:**
- billing
- technical
- account
- other

**Allowed priorities:**
- low
- medium
- high
- urgent

When AI processing fails or cannot provide a valid classification, the system uses:

- Category: `other`
- Priority: `medium`
- Reasoning: A pending AI triage message.

These fallback values exist to prevent invalid or unexpected AI responses from entering the database. They also ensure that tickets remain saved and available to agents even when Gemini is unavailable.

## 5. Final Testing Summary

| Test | Result |
|---|---|
| Broken ticket ID | Passed |
| 20,000-character description | Passed |
| Invalid Gemini API key | Tested |
| Double submission | Passed |
| Manual retry procedure | Documented |

## 6. Security Notes

- Gemini API keys are stored in Supabase Secrets.
- API keys must not be committed to GitHub.
- The deployed Edge Function handles AI requests.
- Database values must follow the defined category and priority contract.
- Failed AI processing must not result in losing the original customer ticket.

## 7. Conclusion

The TicketDesk AI triage pipeline has been tested against important failure scenarios. The system preserves customer tickets during AI failures, maintains valid fallback values, prevents duplicate submissions, and provides a documented manual retry procedure.