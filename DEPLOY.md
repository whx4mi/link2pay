# Deploy — GitHub → Vercel

## 1. Pegar a Service Role Key do Supabase
Projeto **Link2Pay** já criado (ref `kiljjvheasxinbzlguyd`, região sa-east-1).

1. Acesse https://supabase.com/dashboard/project/kiljjvheasxinbzlguyd/settings/api-keys
2. Copie a **`service_role`** (secret). Ela será `SUPABASE_SERVICE_ROLE_KEY`.
3. O `SUPABASE_URL` é `https://kiljjvheasxinbzlguyd.supabase.co`.

> A tabela `orders` já está criada, com RLS ativo (acesso só server-side).

## 2. Subir pro GitHub
No terminal, dentro da pasta do projeto:

```bash
git init
git add .
git commit -m "Link2Pay: Supabase storage + deploy"
git branch -M main
# crie um repo vazio em https://github.com/new (ex: link2pay)
git remote add origin https://github.com/SEU_USUARIO/link2pay.git
git push -u origin main
```

> O `.gitignore` já protege `.env*`, `node_modules`, `.next` e a pasta-lixo `{app`.
> Apague a pasta `{app` manualmente no Explorer quando puder (ela não atrapalha).

## 3. Conectar na Vercel
1. https://vercel.com/new → **Import** o repo `link2pay`.
2. Framework: **Next.js** (detectado automaticamente). Não mude nada no build.
3. Em **Environment Variables**, adicione todas (Production):

| Variável | Valor |
|---|---|
| `MP_ACCESS_TOKEN` | Access Token de produção do Mercado Pago |
| `MP_WEBHOOK_SECRET` | sua chave secreta do webhook |
| `JWT_SECRET` | string aleatória forte |
| `ADMIN_EMAIL` | seu email de login |
| `ADMIN_PASSWORD_HASH` | hash gerado por `node scripts/hash-password.js SUA_SENHA` |
| `RESEND_API_KEY` | API key do Resend |
| `NOTIFY_EMAIL` | email que recebe as confirmações |
| `SUPABASE_URL` | `https://kiljjvheasxinbzlguyd.supabase.co` |
| `SUPABASE_SERVICE_ROLE_KEY` | service_role copiada no passo 1 |
| `NEXT_PUBLIC_URL` | URL final do app (ex: `https://link2pay.vercel.app`) |

4. **Deploy**.

## 4. Pós-deploy
1. Pegue a URL final da Vercel e ajuste `NEXT_PUBLIC_URL` (redeploy se mudou).
2. No Mercado Pago → Webhooks: aponte para `https://SUA_URL/api/webhook`, evento `payment`.
3. Teste: faça login, crie um pedido, gere o link, pague no sandbox/produção e confira o email.

## Redeploy automático
A partir daqui, todo `git push` na branch `main` redeploya sozinho na Vercel.
