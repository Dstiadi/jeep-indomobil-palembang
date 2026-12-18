/**
 * Cloudflare Pages Function — Health Check Endpoint
 * Route: GET /api/health
 */
export async function onRequestGet({ env }) {
  const sheetsConfigured = Boolean(
    env.GOOGLE_SERVICE_ACCOUNT_EMAIL &&
    env.GOOGLE_PRIVATE_KEY &&
    env.GOOGLE_SPREADSHEET_ID
  );
  const emailConfigured = Boolean(
    (env.RESEND_API_KEY || env.BREVO_API_KEY) &&
    (env.NOTIFY_EMAIL || 'sales.stellantispalembang@gmail.com')
  );

  return new Response(
    JSON.stringify({
      status: 'ok',
      platform: 'Cloudflare Pages Functions',
      integrations: {
        googleSheetsApi: sheetsConfigured,
        emailNotification: emailConfigured,
        turnstile: Boolean(env.TURNSTILE_SECRET_KEY)
      }
    }),
    {
      status: 200,
      headers: {
        'Content-Type': 'application/json; charset=utf-8',
        'Cache-Control': 'no-store'
      }
    }
  );
}
