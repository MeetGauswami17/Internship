# TicketDesk — AI Support Ticket System

TicketDesk is a full-stack AI-powered customer support ticket management system built using React, TypeScript, Supabase and Google Gemini.

Customers can submit support tickets without logging in, while support agents can manage tickets, review AI-generated reasoning, assign tickets and communicate through comments.

## Screenshots

### Submit Ticket
![Submit Ticket](image-link)

### Agent Dashboard
![Agent Dashboard](image-link)

### Ticket Details and AI Reasoning
![Ticket Details](image-link)

## Features

- Public ticket submission with form validation.
- AI-powered ticket categorization and priority detection.
- Agent authentication using Supabase Auth.
- Dashboard with filtering, priority ordering and ticket management.
- Ticket assignment, status updates, comments and AI reasoning history.

## Tech Stack

| Technology | Purpose |
|---|---|
| React | Frontend UI |
| TypeScript | Type-safe development |
| Tailwind CSS | Responsive styling |
| Vite | Development and build tool |
| Supabase | Database and authentication |
| Supabase Edge Functions | Server-side AI processing |
| Google Gemini | AI ticket triage |
| Vercel | Frontend deployment |

## Project Structure

```text
support-tickets/
├── src/
│   ├── components/
│   ├── context/
│   ├── data/
│   ├── lib/
│   ├── pages/
│   └── types/
├── supabase/
│   └── functions/
│       └── triage-ticket/
├── .env.example
├── qa-checklist.md
├── package.json
└── README.md
```

## Prerequisites

- Node.js and npm
- Git
- Supabase account
- Google Gemini API key
- Supabase CLI
- Vercel account for deployment

## Local Setup

### 1. Clone the repository

```bash
git clone https://github.com/MeetGauswami17/Internship.git
cd Internship/support-tickets
```

### 2. Install dependencies

```bash
npm install
```

### 3. Configure Supabase

Create a Supabase project and configure the following tables:

- agents
- tickets
- ticket_comments
- ai_logs

Run the project's database table creation SQL in the Supabase SQL Editor.

Enable Email authentication under Supabase Authentication.

For local development, email confirmation can be disabled.

### 4. Configure environment variables

Create a `.env` file in the project root.

```env
VITE_SUPABASE_URL=your_supabase_project_url
VITE_SUPABASE_PUBLISHABLE_KEY=your_supabase_publishable_key
```

Get these values from your Supabase project settings.

Never commit the `.env` file to GitHub.

### 5. Configure the Gemini API secret

Log in to the Supabase CLI:

```bash
npx supabase login
```

Link the Supabase project:

```bash
npx supabase link --project-ref YOUR_PROJECT_REF
```

Set the Gemini API key:

```bash
npx supabase secrets set GEMINI_API_KEY=YOUR_GEMINI_API_KEY
```

### 6. Deploy the Edge Function

```bash
npx supabase functions deploy triage-ticket
```

The Edge Function handles AI triage on the server so the Gemini API key is not exposed in the frontend.

### 7. Start the application

```bash
npm run dev
```

Open the local URL displayed in the terminal.

### 8. Production build

```bash
npm run build
```

## Application Routes

| Route | Purpose |
|---|---|
| `/` | Submit a support ticket |
| `/login` | Agent login and signup |
| `/dashboard` | Agent dashboard |
| `/ticket/:id` | Ticket details and management |

## Demo Workflow

1. Open the Submit Ticket page.
2. Enter customer details and submit a ticket.
3. Review the AI triage result.
4. Sign in as a support agent.
5. Open the dashboard and review ticket priorities.
6. Open a ticket and read its AI reasoning.
7. Add a comment and assign the ticket to yourself.
8. Resolve the ticket and verify it using the dashboard filter.

## AI Triage

The AI classifies tickets into four categories:

- Billing
- Technical
- Account
- Other

It also assigns one of four priorities:

- Low
- Medium
- High
- Urgent

The AI reasoning is stored in `ai_logs` so agents can understand the decision and review previous triage results.

If AI triage fails, the ticket remains saved and the application displays a pending message.

## Architecture and Decisions

### Supabase

Supabase provides PostgreSQL, authentication and Edge Functions in one platform, reducing backend setup complexity.

### Agent Identity

The agent profile uses the same ID as the authenticated Supabase user to maintain a consistent identity.

### Server-Side AI Processing

Gemini requests run inside an Edge Function to keep the API key away from the browser.

### AI Audit Trail

AI decisions are stored in `ai_logs` to make ticket classification explainable and traceable.

### Priority Ordering

Urgent tickets appear first so agents can focus on the most important customer issues.

### Responsive Design

Tailwind CSS is used to support mobile, tablet and desktop layouts.

## Development Decisions and Limitations

- Row Level Security (RLS) is disabled in the learning environment for simpler database development.
- Email confirmation is disabled during development to simplify agent testing.
- Production deployment requires appropriate RLS policies and authentication restrictions.
- AI triage depends on the availability of the Gemini API.
- AI-generated classifications may require manual review by an agent.

## Quality Assurance

Testing includes:

- Form validation and email normalization.
- Long ticket descriptions.
- Duplicate submission prevention.
- Agent authentication and protected routes.
- Dashboard filtering and priority ordering.
- Ticket assignment and comments.
- Responsive layouts and keyboard navigation.
- Production build verification.

See [QA Checklist](qa-checklist.md) for the testing checklist.

## Deployment

The frontend is designed for deployment on Vercel using the Vite framework preset.

Required environment variables:

- `VITE_SUPABASE_URL`
- `VITE_SUPABASE_PUBLISHABLE_KEY`

The Supabase Edge Function must be deployed separately.

## Author

Developed as a full-stack internship project at Ascendtis IT Solutions.