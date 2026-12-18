export const openApiSpec = {
  openapi: '3.0.3',
  info: {
    title: 'InterviewIQ Pro API',
    version: '1.0.0',
    description:
      'Production REST + SSE API for InterviewIQ Pro (includes all 11 baseline endpoints plus /api/v1 advanced capabilities).',
  },
  servers: [{ url: '/', description: 'Current Server' }],
  components: {
    securitySchemes: {
      cookieAuth: {
        type: 'apiKey',
        in: 'cookie',
        name: 'access_token',
      },
      bearerAuth: {
        type: 'http',
        scheme: 'bearer',
        bearerFormat: 'JWT',
      },
    },
  },
  paths: {
    '/health': {
      get: { summary: 'Liveness check', responses: { '200': { description: 'OK' } } },
    },
    '/ready': {
      get: {
        summary: 'Readiness check (DB & config)',
        responses: { '200': { description: 'Ready' } },
      },
    },
    '/api/auth/google': {
      post: {
        summary: 'Google / Firebase ID token sign-in (baseline)',
        responses: { '200': { description: 'Authenticated session + CSRF token' } },
      },
    },
    '/api/auth/logout': {
      get: {
        summary: 'Clear auth session cookies (baseline)',
        responses: { '200': { description: 'Logged out' } },
      },
    },
    '/api/v1/auth/register': {
      post: {
        summary: 'Email & password registration',
        responses: { '201': { description: 'Created' } },
      },
    },
    '/api/v1/auth/login': {
      post: {
        summary: 'Email & password login',
        responses: { '200': { description: 'Authenticated' } },
      },
    },
    '/api/v1/auth/demo': {
      post: {
        summary: 'Demo login (disabled in production unless ALLOW_DEMO_LOGIN=true)',
        responses: { '200': { description: 'Demo session' } },
      },
    },
    '/api/v1/auth/refresh': {
      post: { summary: 'Rotate refresh token', responses: { '200': { description: 'Refreshed' } } },
    },
    '/api/user/current-user': {
      get: {
        summary: 'Get authenticated user profile & CSRF token (baseline)',
        responses: { '200': { description: 'Current user' } },
      },
    },
    '/api/v1/user/dashboard': {
      get: {
        summary: 'Dashboard metrics, score trends, badges & weak areas',
        responses: { '200': { description: 'Dashboard data' } },
      },
    },
    '/api/v1/user/ledger': {
      get: {
        summary: 'Credit transaction ledger',
        responses: { '200': { description: 'Credit ledger' } },
      },
    },
    '/api/v1/user/export': {
      get: {
        summary: 'GDPR user data export (JSON)',
        responses: { '200': { description: 'Export JSON' } },
      },
    },
    '/api/v1/user/account': {
      delete: {
        summary: 'GDPR account & interview deletion',
        responses: { '200': { description: 'Deleted' } },
      },
    },
    '/api/interview/resume': {
      post: {
        summary: 'Upload PDF/DOCX resume, extract text/OCR, structure & ATS score (baseline)',
        responses: { '200': { description: 'Parsed resume + ATS' } },
      },
    },
    '/api/v1/resume/ats-score': {
      post: {
        summary: 'Compute ATS score breakdown',
        responses: { '200': { description: 'ATS score' } },
      },
    },
    '/api/v1/resume/jd-match': {
      post: {
        summary: 'Compare resume against Job Description',
        responses: { '200': { description: 'Skill gap match' } },
      },
    },
    '/api/interview/generate-questions': {
      post: {
        summary: 'Deduct credits atomically & generate personalized questions (baseline)',
        responses: { '201': { description: 'Interview created' } },
      },
    },
    '/api/interview/submit-answer': {
      post: {
        summary: 'Submit timed answer with RAG evaluation & optional follow-up (baseline)',
        responses: { '200': { description: 'Answer scored' } },
      },
    },
    '/api/interview/finish': {
      post: {
        summary: 'Finalize interview score, readiness band & badges (baseline)',
        responses: { '200': { description: 'Completed' } },
      },
    },
    '/api/interview/get-interview': {
      get: {
        summary: 'List user interview history (baseline)',
        responses: { '200': { description: 'Interviews list' } },
      },
    },
    '/api/interview/report/{id}': {
      get: {
        summary: 'Get full interview report by ID (baseline)',
        responses: { '200': { description: 'Report' } },
      },
    },
    '/api/v1/interview/{id}/coach-chat': {
      post: {
        summary: 'SSE streaming dialogic AI career coach scoped to session',
        responses: { '200': { description: 'text/event-stream' } },
      },
    },
    '/api/v1/interview/{id}/rewrite': {
      post: {
        summary: 'Rewrite answer in concise/executive/STAR style',
        responses: { '200': { description: 'Rewritten answer' } },
      },
    },
    '/api/v1/code/run': {
      post: {
        summary: 'Run code against sample test cases via Judge0/sandbox',
        responses: { '200': { description: 'Execution results' } },
      },
    },
    '/api/v1/code/submit': {
      post: {
        summary: 'Run code against all test cases including hidden tests',
        responses: { '200': { description: 'Execution results' } },
      },
    },
    '/api/payment/order': {
      post: {
        summary: 'Create Razorpay order for credit pack (baseline)',
        responses: { '201': { description: 'Order created' } },
      },
    },
    '/api/payment/verify': {
      post: {
        summary: 'Verify Razorpay HMAC-SHA256 signature & credit idempotently (baseline)',
        responses: { '200': { description: 'Verified' } },
      },
    },
    '/api/payment/webhook': {
      post: {
        summary: 'Verified Razorpay webhook handler',
        responses: { '200': { description: 'Received' } },
      },
    },
    '/api/v1/plans': {
      get: {
        summary: 'Fetch dynamic credit packs & mode credit costs',
        responses: { '200': { description: 'Plans' } },
      },
    },
    '/api/v1/admin/overview': {
      get: {
        summary: 'Admin platform analytics, revenue, and LLM costs',
        responses: { '200': { description: 'Analytics overview' } },
      },
    },
  },
};
