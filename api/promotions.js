import { createClient } from '@sanity/client'

// Read-only public data; no token, user-controlled query, or writes.
const QUERY = String.raw`*[_type == "promotion" && !(_id in path("drafts.**")) && !(_id in path("versions.**")) && active == true] {
  _id, name, "id": slug.current, count, priceUSD, active, startsAt, endsAt, conditions,
  "productIds": eligibleProducts[]->id
}`
const client = createClient({
  projectId: process.env.VITE_SANITY_PROJECT_ID || '7j25mwk7',
  dataset: process.env.VITE_SANITY_DATASET || 'production',
  apiVersion: '2024-01-01',
  useCdn: false,
})
const headers = { 'Cache-Control': 'no-store, max-age=0', 'X-Content-Type-Options': 'nosniff' }
export default {
  async fetch(request) {
    if (request.method !== 'GET') return Response.json({ error: 'Method not allowed' }, { status: 405, headers: { ...headers, Allow: 'GET' } })
    try {
      const result = await client.fetch(QUERY)
      if (!Array.isArray(result)) throw new Error('Invalid promotions query response')
      return Response.json(result, { headers })
    } catch (error) {
      console.error('[promotions] public Sanity query failed', error?.statusCode || error?.name)
      return Response.json({ error: 'Promotions unavailable' }, { status: 503, headers })
    }
  },
}
