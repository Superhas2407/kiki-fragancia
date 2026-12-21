import { createClient } from '@sanity/client'

// Same-origin, read-only published store configuration. No external exchange
// rate is guessed if the store configuration can't be verified.
const client = createClient({
  projectId: process.env.VITE_SANITY_PROJECT_ID || '7j25mwk7',
  dataset: process.env.VITE_SANITY_DATASET || 'production',
  apiVersion: '2024-01-01',
  useCdn: false,
})
const headers = {'Cache-Control':'no-store, max-age=0','X-Content-Type-Options':'nosniff'}
export default {
  async fetch(request) {
    if (request.method !== 'GET') return Response.json({error:'Method not allowed'},{status:405,headers:{...headers,Allow:'GET'}})
    try {
      const doc = await client.fetch('*[_id == "kiki-ajustes"][0]{ tasaManual }')
      const rate = Number(doc?.tasaManual)
      if (!Number.isFinite(rate) || rate <= 0) return Response.json({rate:null},{headers})
      return Response.json({rate},{headers})
    } catch (error) {
      console.error('[retail-rate] store configuration unavailable',error?.statusCode || error?.name)
      return Response.json({rate:null},{status:503,headers})
    }
  }
}
