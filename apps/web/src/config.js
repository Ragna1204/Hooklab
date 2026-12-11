export const apiBaseUrl =
  import.meta.env.VITE_API_BASE_URL ||
  import.meta.env.API_BASE_URL ||
  '/api'

export const publicWebhookBaseUrl =
  import.meta.env.VITE_PUBLIC_WEBHOOK_BASE_URL ||
  import.meta.env.PUBLIC_WEBHOOK_BASE_URL ||
  'http://localhost:5000'
