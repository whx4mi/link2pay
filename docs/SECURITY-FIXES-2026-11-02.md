# Correções de segurança — 2026-11-02

Este documento registra as correções dos 10 problemas únicos encontrados no scan Codex Security
`a94f0eb8-77e6-4309-89a6-d0c1a99a64a6`, executado sobre a revisão `be8d9f3`.

## Correções implementadas

1. **Preço e descrição do checkout público**
   - A vitrine envia somente `product id + quantidade`.
   - A API resolve nome, preço, disponibilidade, loja e estado ativo diretamente no catálogo.
   - IDs ausentes, duplicados, de outra loja, inativos ou esgotados são rejeitados.
   - O fluxo manual e o pagamento de valor aberto permanecem separados e compatíveis.

2. **Replay do webhook de cobrança**
   - A migração 012 cria uma chave única por evento Mercado Pago.
   - Reclamação do evento, lock da loja, extensão do acesso, vínculo da assinatura e evento de
     auditoria são aplicados na mesma transação SQL.
   - Reentregas retornam sucesso sem conceder novos dias.

3. **Revogação de administrador bootstrap**
   - Uma linha persistida `active=false` sempre nega acesso, mesmo se o email continuar em
     `ADMIN_EMAILS`.
   - Erros de leitura de `platform_admins` também falham fechados.
   - O fallback por email só funciona quando a consulta foi bem-sucedida e não existe linha.

4. **Confirmação de entrega e pagamento na entrega**
   - A confirmação pública do cliente altera apenas o estado da entrega.
   - Somente o lojista autenticado pode liquidar financeiramente o pedido.
   - O painel ganhou a ação `Registrar pagamento` para pedidos COD já concluídos pelo cliente.

5. **Abuso cumulativo do checkout anônimo**
   - A migração 012 instala um rate limiter atômico e distribuído por cliente/loja e por loja.
   - O limite é aplicado antes de preferência MP, gravação de pedido e envio de email.
   - Falha do armazenamento de limite produz `503`; excesso produz `429` com `Retry-After`.
   - O endpoint público deixou de aceitar `customer_email` oculto, removendo um vetor de spam de lembrete.

6. **Bypass de suspensão/expiração em APIs**
   - Produtos, categorias, uploads, pedidos, despacho e atualização de loja verificam
     `hasAccess` dentro da própria API.
   - `GET /api/store`, onboarding inicial e rotas de cobrança continuam disponíveis para
     recuperação legítima da assinatura.

7. **Injeção de fórmula em CSV**
   - Valores texto iniciados por `=`, `+`, `-`, `@` ou controles perigosos recebem neutralização
     antes do quoting CSV.
   - Valores numéricos reais continuam numéricos.

8. **Injeção HTML em emails**
   - Todos os nomes, itens, contatos, IDs e URLs dinâmicos são codificados para o contexto HTML.
   - Assuntos removem CR/LF e links aceitam somente `http`/`https`.

9. **Chave mestra publicada**
   - O valor literal foi removido de `DEPLOY.md` e substituído por geração aleatória.
   - `ENCRYPTION_KEY_PREVIOUS` permite transição sem indisponibilidade.
   - `scripts/rotate-encryption-key.js` recriptografa tokens com compare-and-swap para não
     sobrescrever um token alterado simultaneamente pelo lojista.

10. **Autenticação fail-open do cron**
    - Ausência de `CRON_SECRET` retorna `503` antes de qualquer acesso privilegiado.
    - Segredo inválido ou ausente retorna `401`.
    - Somente `Authorization: Bearer ...` é aceito; segredo em query string foi removido.

## Arquivos e componentes principais

- políticas puras: `lib/accessPolicy.ts`, `lib/orderPolicy.ts`, `lib/publicCheckout.ts`,
  `lib/outputEncoding.ts`, `lib/serverSecrets.ts`;
- migração: `scripts/migrations/012-security-hardening.sql`;
- rotação: `lib/crypto.ts` e `scripts/rotate-encryption-key.js`;
- testes: `tests/security-hardening.test.ts`;
- procedimentos operacionais: `DEPLOY.md` e `docs/PLANO-DE-TESTES.md`.

## Passos obrigatórios de implantação

1. Executar `scripts/migrations/012-security-hardening.sql` no Supabase **antes** do deploy.
2. Alterar o agendador externo para enviar `Authorization: Bearer CRON_SECRET`.
3. Gerar uma nova `ENCRYPTION_KEY`, manter a antiga temporariamente em
   `ENCRYPTION_KEY_PREVIOUS` e executar:

   ```bash
   node scripts/rotate-encryption-key.js --dry-run
   node scripts/rotate-encryption-key.js
   ```

4. Validar checkout e webhook de venda, então remover `ENCRYPTION_KEY_PREVIOUS`.
5. Remover `ADMIN_EMAILS` do ambiente depois de confirmar o owner em `platform_admins`.
6. Coordenar separadamente a limpeza do segredo no histórico Git. Reescrever histórico não
   substitui a rotação da chave.

## Verificação executada

- `node --test --test-isolation=none --experimental-strip-types tests/security-hardening.test.ts`
  — **9/9 testes passaram**.
- Typecheck estrito dos helpers e testes de segurança — **passou**.
- Transpilação sintática de todos os arquivos TypeScript/TSX alterados — **27/27 passaram**.
- `npm run build` em ambiente com as dependências restauradas e a suíte `e2e` local/ignorada
  excluída do typecheck principal — **passou**, incluindo compilação, tipos e 30 páginas.
- `git diff --check` — **passou**.

## Compatibilidade e dependências após o primeiro deploy

O primeiro build remoto expôs dois problemas adicionais e foi interrompido antes de publicar:

- a suíte `e2e/` possui `package.json` próprio, mas era incluída pelo `tsconfig.json` da aplicação;
  ela agora fica fora do typecheck de produção;
- o Next.js 14 estava fora de suporte e acumulava vulnerabilidades conhecidas. A aplicação foi
  atualizada para Next.js `15.5.28`, React `19.2.0` e versões corrigidas dos SDKs diretos.

As APIs assíncronas de `params` e `cookies()` foram adaptadas ao Next.js 15. O repositório passou
a versionar `package-lock.json` para tornar instalações e builds reproduzíveis. As dependências
transitivas `postcss`, `nanoid` e `source-map-js` foram fixadas nas primeiras versões que corrigem
os avisos vigentes, sem usar `npm audit fix --force`.

Verificação adicional em 3 de novembro de 2026:

- `npm audit` — **0 vulnerabilidades**;
- `npm run test:security` — **9/9 testes passaram**;
- `npm run build` com Next.js `15.5.28` — **passou**, incluindo tipos e 30 páginas.

O Vercel CLI não disponibiliza variáveis marcadas como secretas por `env run`. A rotação real deve
receber `SUPABASE_SERVICE_ROLE_KEY`, `ENCRYPTION_KEY` e `ENCRYPTION_KEY_PREVIOUS` diretamente no
ambiente temporário do processo local, sem gravá-las em `.env.example` ou no histórico Git.

Não foi executado teste de integração contra o Supabase de produção. A RPC transacional, o rate
limiter e a rotação real devem ser validados durante os passos operacionais acima.
