-- ==========================================
-- TicketDesk - Demo Seed Data
-- ==========================================

BEGIN;

-- ==========================================
-- 1. DEMO AGENTS
-- ==========================================

INSERT INTO agents (id, name, email, role)
VALUES
(
  'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
  'Ravi Patel',
  'ravi.agent@example.com',
  'agent'
),
(
  'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',
  'Priya Shah',
  'priya.agent@example.com',
  'agent'
)
ON CONFLICT (id) DO NOTHING;

-- ==========================================
-- 2. DEMO TICKETS
-- ==========================================

INSERT INTO tickets (
  id,
  customer_name,
  customer_email,
  subject,
  description,
  category,
  priority,
  status,
  assigned_to
)
VALUES

-- Ticket 1: High Priority Billing
(
  '11111111-1111-4111-8111-111111111111',
  'Ravi Kumar',
  'ravi@example.com',
  'Payment charged twice',
  'I was charged twice for my subscription payment. Please investigate and refund the duplicate transaction.',
  'billing',
  'high',
  'open',
  NULL
),

-- Ticket 2: Urgent Technical
(
  '22222222-2222-4222-8222-222222222222',
  'Anjali Mehta',
  'anjali@example.com',
  'Application not working',
  'The application is completely unavailable. Our entire team is unable to access the service.',
  'technical',
  'urgent',
  'in_progress',
  'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'
),

-- Ticket 3: Medium Account
(
  '33333333-3333-4333-8333-333333333333',
  'Jay Sharma',
  'jay@example.com',
  'Unable to access account',
  'I am unable to access my account even after entering the correct login credentials.',
  'account',
  'medium',
  'open',
  NULL
),

-- Ticket 4: Low Other
(
  '44444444-4444-4444-8444-444444444444',
  'Neha Joshi',
  'neha@example.com',
  'Request for product information',
  'I would like to receive more information about the available product features and future updates.',
  'other',
  'low',
  'open',
  NULL
),

-- Ticket 5: Resolved Billing
(
  '55555555-5555-4555-8555-555555555555',
  'Amit Desai',
  'amit@example.com',
  'Invoice download issue',
  'The invoice download was not working earlier. The issue has now been resolved by the support team.',
  'billing',
  'medium',
  'resolved',
  'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb'
),

-- Ticket 6: Technical Issue
(
  '66666666-6666-4666-8666-666666666666',
  'Kiran Vyas',
  'kiran@example.com',
  'Slow application performance',
  'The application has become very slow during normal usage. Pages take several seconds to load.',
  'technical',
  'high',
  'in_progress',
  'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb'
)

ON CONFLICT (id) DO NOTHING;

-- ==========================================
-- 3. DEMO TICKET COMMENTS
-- ==========================================

INSERT INTO ticket_comments (
  id,
  ticket_id,
  agent_id,
  comment
)
VALUES

(
  'a1111111-1111-4111-8111-111111111111',
  '22222222-2222-4222-8222-222222222222',
  'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
  'We are investigating the service interruption.'
),

(
  'a2222222-2222-4222-8222-222222222222',
  '22222222-2222-4222-8222-222222222222',
  NULL,
  'The issue is affecting our entire team.'
),

(
  'a3333333-3333-4333-8333-333333333333',
  '55555555-5555-4555-8555-555555555555',
  'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',
  'The invoice download issue has been fixed.'
),

(
  'a4444444-4444-4444-8444-444444444444',
  '66666666-6666-4666-8666-666666666666',
  'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',
  'We are reviewing the application performance issue.'
)

ON CONFLICT (id) DO NOTHING;

-- ==========================================
-- 4. DEMO AI TRIAGE LOGS
-- ==========================================

INSERT INTO ai_logs (
  id,
  ticket_id,
  ai_category,
  ai_priority,
  ai_reasoning
)
VALUES

(
  'f1111111-1111-4111-8111-111111111111',
  '11111111-1111-4111-8111-111111111111',
  'billing',
  'high',
  'The customer reports a duplicate payment. This is a billing issue with direct financial impact and requires high-priority attention.'
),

(
  'f2222222-2222-4222-8222-222222222222',
  '22222222-2222-4222-8222-222222222222',
  'technical',
  'urgent',
  'The application is unavailable to an entire team. The widespread service interruption requires immediate attention.'
),

(
  'f3333333-3333-4333-8333-333333333333',
  '33333333-3333-4333-8333-333333333333',
  'account',
  'medium',
  'The customer cannot access their account. The issue affects account access and should be investigated by a support agent.'
)

ON CONFLICT (id) DO NOTHING;

COMMIT;