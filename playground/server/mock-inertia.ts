import { createServer, type IncomingMessage, type ServerResponse } from 'node:http'

type PageObject = {
  component: string
  props: Record<string, unknown>
  url: string
  version: string
  flash: Record<string, unknown>
  rescuedProps: string[]
  rememberedState: Record<string, unknown>
}

const PORT = 13714

let flash: Record<string, unknown> = {}
let errors: Record<string, string> = {}

function pageFor(url: URL): PageObject {
  const path = url.pathname
  const component = path === '/' ? 'Home' : path === '/about' ? 'About' : path === '/form' ? 'Form' : 'NotFound'

  return {
    component,
    props: {
      errors,
      flash,
      ...(component === 'Home' ? { message: 'Hello from the mock Inertia server.' } : {}),
    },
    url: path + url.search,
    version: '1',
    flash,
    rescuedProps: [],
    rememberedState: {},
  }
}

function shell(page: PageObject): string {
  // A page object must never contain a literal </script>.
  const json = JSON.stringify(page).replaceAll('<', '\\u003C')

  return `<!doctype html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>drift playground</title>
    <style>
      body { font-family: ui-sans-serif, system-ui, sans-serif; margin: 2rem; color: #1f2937; }
      header { display: flex; gap: 1.5rem; align-items: baseline; margin-bottom: 2rem; }
      header nav { display: flex; gap: 1rem; }
      main { max-width: 40rem; }
      label { display: block; margin: 1rem 0 .25rem; }
      input { display: block; width: 100%; padding: .4rem; }
      .error { color: #b91c1c; margin: .25rem 0; }
      .success { color: #15803d; }
      [data-loading] { opacity: .5; }
    </style>
  </head>
  <body>
    <script data-page="app" type="application/json">${json}</script>
    <div id="app"></div>
    <script type="module" src="/src/app.tsx"></script>
  </body>
</html>`
}

async function readJson(req: IncomingMessage): Promise<Record<string, unknown>> {
  const chunks: Buffer[] = []
  for await (const chunk of req) chunks.push(chunk as Buffer)
  const text = Buffer.concat(chunks).toString('utf8')
  return text ? (JSON.parse(text) as Record<string, unknown>) : {}
}

function redirect(res: ServerResponse, location: string): void {
  res.writeHead(303, { Location: location })
  res.end()
}

const server = createServer(async (req, res) => {
  const url = new URL(req.url ?? '/', `http://localhost:${PORT}`)

  if (req.method === 'POST' && url.pathname === '/subscribe') {
    const body = await readJson(req)
    const email = typeof body.email === 'string' ? body.email : ''

    if (!email.includes('@')) {
      errors = { email: 'Enter a valid email address.' }
      flash = {}
      redirect(res, '/form')
    } else {
      errors = {}
      flash = { success: `Subscribed ${String(body.name || email)}.` }
      redirect(res, '/')
    }
    return
  }

  const page = pageFor(url)

  if (req.headers['x-inertia'] === 'true') {
    res.writeHead(200, { 'Content-Type': 'application/json', 'X-Inertia': 'true', Vary: 'X-Inertia' })
    res.end(JSON.stringify(page))
    return
  }

  res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' })
  res.end(shell(page))
})

server.listen(PORT, () => {
  console.log(`Mock Inertia server on http://localhost:${PORT}`)
})
