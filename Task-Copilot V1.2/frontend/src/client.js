const TOKEN = new URLSearchParams(window.location.search).get('token') || ''

export async function request(path, options = {}) {
  const res = await fetch(`/api/${path}`, { ...options, headers: { 'X-Task-Token': TOKEN, 'Content-Type': 'application/json', ...(options.headers || {}) } })
  const data = await res.json()
  if (!res.ok) throw new Error(data.error || '操作失败')
  return data
}
