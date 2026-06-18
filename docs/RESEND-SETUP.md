# Configuração do Resend (e-mails do Link2Pay)

Guia para ativar o envio de e-mails em produção quando houver um domínio próprio do projeto.

O Resend é usado para os e-mails transacionais: aviso de **novo pedido** ao lojista, **pagamento confirmado** (lojista e cliente), **recibo** ao cliente e **lembrete** de pagamento em aberto. Tudo está em `lib/email.ts`.

---

## Variáveis de ambiente (Vercel → Settings → Environment Variables)

| Variável | Obrigatória | Exemplo | Observação |
|---|---|---|---|
| `RESEND_API_KEY` | Sim | `re_xxxxxxxxxxxx` | Chave de envio criada no Resend. |
| `EMAIL_FROM` | Recomendada | `Link2Pay <avisos@seudominio.com.br>` | Remetente. Precisa usar um domínio verificado no Resend. Se ausente, o código usa `Link2Pay <onboarding@resend.dev>` (modo teste). |

> Toda alteração de variável exige **redeploy** no Vercel para entrar em vigor.

---

## Passo 1 — Criar a API key

1. Painel do Resend → **API Keys** → **Create API Key**.
2. Nome: `link2pay`. Permissão: **Sending access**.
3. Copie o valor `re_...` (aparece só uma vez).
4. No Vercel, adicione `RESEND_API_KEY` com esse valor (ambiente **Production**) e faça redeploy.

---

## Passo 2 — Verificar o domínio (produção)

O Resend só envia a partir de um domínio que você possui e verifica. O subdomínio do Vercel (`link2pay.vercel.app`) **não serve**, pois não há acesso ao DNS do `vercel.app`.

1. Resend → **Domains → Add Domain**.
2. Informe o domínio. Recomendado um **subdomínio** dedicado a e-mails, ex.: `avisos.seudominio.com.br` (isola a reputação de envio do domínio principal).
3. O Resend gera os registros DNS:
   - **DKIM** — registro(s) `TXT` (autenticidade do remetente).
   - **SPF** — registro `TXT` + um `MX` (IPs autorizados e retorno de bounce).
   - (Opcional) **DMARC** — `TXT` recomendado para reputação.
4. Adicione esses registros no painel do registrador do domínio (Registro.br, Cloudflare, GoDaddy, etc.), exatamente como o Resend mostrar.
5. Volte ao Resend e clique **Verify DNS Records**. A verificação pode levar de minutos a ~72h (depende da propagação do DNS). Status alvo: **verified**.

---

## Passo 3 — Apontar o remetente

Depois do domínio **verified**:

1. No Vercel, defina `EMAIL_FROM` = `Link2Pay <avisos@seudominio.com.br>` — o e-mail **tem que pertencer ao domínio verificado**.
2. Redeploy.

A partir daí os e-mails saem do seu domínio, com boa entregabilidade.

---

## Como testar antes de ter domínio

Sem `EMAIL_FROM`, o sistema usa `onboarding@resend.dev` (remetente de teste do Resend).

- **Limitação:** o modo teste só entrega no e-mail da **sua própria conta Resend**.
- Para validar o fluxo, ajuste o `notify_email` de uma loja de teste para o e-mail da conta Resend e gere um pedido na vitrine.

---

## Onde isso é usado no código

- `lib/email.ts` — todas as funções de envio; remetente vem da constante `FROM` (lê `EMAIL_FROM`).
- `app/api/public/checkout/route.ts` — dispara `sendNewOrderEmail` ao lojista quando entra um pedido pela vitrine.
- `app/api/webhook/route.ts` — dispara confirmação de pagamento (lojista + recibo do cliente) quando o MP aprova.
- `app/api/cron/route.ts` — lembrete de pagamento em aberto.

> Se `RESEND_API_KEY` não estiver setada ou o domínio não estiver verificado, o envio falha **silenciosamente** (o pedido/pagamento continua funcionando; só o e-mail não sai). Os erros ficam no log de runtime do Vercel.

---

## Checklist rápido

- [ ] `RESEND_API_KEY` no Vercel (Production) + redeploy
- [ ] Domínio adicionado no Resend
- [ ] Registros DKIM + SPF (+ DMARC) no DNS do registrador
- [ ] Domínio com status **verified**
- [ ] `EMAIL_FROM` no Vercel apontando para o domínio verificado + redeploy
- [ ] Pedido de teste gerado e e-mail recebido

---

## Solução de problemas

- **Domínio não verifica:** confira se os registros DNS estão idênticos aos do Resend (sem espaços/aspas extras) e aguarde a propagação. Ver `resend.com/knowledge-base/what-if-my-domain-is-not-verifying`.
- **E-mail não chega, mas não há erro visível:** veja os logs de runtime do Vercel; confirme `RESEND_API_KEY` setada e `EMAIL_FROM` batendo com o domínio verificado.
- **Caindo em spam:** adicione o registro **DMARC** e use um subdomínio dedicado (`avisos.`), evitando o domínio raiz.
