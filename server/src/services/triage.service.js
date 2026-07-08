// Phase 1: returns hardcoded response with correct schema.
// Phase 2: will be replaced with actual LLM call using Structured Outputs.
export async function triageBugReport(bugReport) {
  return {
    category: 'backend',
    severity: 'high',
    summary: 'Checkout submission fails silently due to a server-side 500 error.',
    suggested_fix: "Check server logs for the checkout endpoint's 500 error; likely an unhandled exception in the payment or order-creation logic.",
  };
}
