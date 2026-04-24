# Agility Proxy

Tiny Express service that forwards HTTP requests to Agility Credit's API (`api.agc-dev.com` in sandbox, `api.agilitycredit.com` in prod). Deploy on Railway so our Vercel serverless functions can egress through a stable IP that Agility whitelists.

## Env vars

| Name | Required | Default | Purpose |
|---|---|---|---|
| `PROXY_SECRET` | yes | — | Shared secret. Callers must send `X-Proxy-Secret` header matching this. |
| `AGILITY_TARGET_URL` | no | `https://api.agc-dev.com` | Where to forward to. Flip to `https://api.agilitycredit.com` for prod. |
| `PORT` | no | 3000 | Listen port (Railway injects automatically) |

## Routes

- `GET /` → health check
- `GET /ip` → returns the proxy's current egress IP (for Agility whitelisting)
- Everything else → forwarded verbatim to `AGILITY_TARGET_URL{path}` with all headers (except `X-Proxy-Secret` and `host`)

## Deploy to Railway (~5 min)

Prerequisites: you're logged into Brad's Railway account, and you have the `railway` CLI installed (`npm i -g @railway/cli` if not).

```bash
cd "Documents/CLAUDE/Client Projects/Kevin Brad - SPS/agility-proxy"
railway login --browserless   # follow the prompts, login as Brad
railway init                  # create a new project, pick a name like "agility-proxy"
railway variables set PROXY_SECRET=$(node -e "console.log(require('crypto').randomBytes(16).toString('hex'))")
railway variables set AGILITY_TARGET_URL=https://api.agc-dev.com
railway up                    # deploys
railway domain                # generates a public URL (e.g. agility-proxy-production.up.railway.app)
```

Note the public URL and the value of `PROXY_SECRET` — we need both on the Vercel side.

## After deploying

1. Visit `https://<your-railway-url>/ip` — gives the current egress IP. Send this to Brad to whitelist in Agility.
2. Set these env vars in Vercel (project `project-67hhj`):
   - `AGILITY_BASE_URL=https://<your-railway-url>`
   - `AGILITY_PROXY_SECRET=<the PROXY_SECRET value>`
3. Redeploy Vercel so the dispatcher picks up the new env vars.
4. Send a test lead email — Agility calls now route through the proxy.

## Free-tier caveat

Railway's Static Outbound IP feature is Pro-only. On free/trial plans, your egress IP is stable *while the container keeps running* but Railway can reassign it on redeploys or their own infra moves. For production, upgrade to Pro ($5/mo) and toggle **Settings → Networking → Enable Static IPs** for a guaranteed fixed IP.
