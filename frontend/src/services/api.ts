export async function getHealth(): Promise<{ status: string; app: string }> {
  const res = await fetch('/api/health')
  if (!res.ok) throw new Error(`Error ${res.status}`)
  return res.json()
}
