# Configuração

## 0. Projeto de produção (já criado)

- Projeto `entregai`, ref `qpwpwglhcgdqqutbhrsf`, região `sa-east-1`, migrations aplicadas.
- O frontend já aponta para ele (valores públicos em `src/lib/env.ts`); não é preciso `.env`.
- `npm run dev:preview` abre a interface com dados fictícios, sem banco.
- Hospedagem SPA: `vercel.json` e `public/_redirects` reescrevem rotas para `index.html`.

## 1. Desenvolvimento local com Supabase CLI (requer Docker)

```bash
npx supabase start          # sobe Postgres, Auth, Storage, Studio
npx supabase db reset       # aplica migrations + seed.sql (dados FICTÍCIOS)
cp .env.example .env.local  # preencha com a URL e a anon key exibidas
npm run dev
```

Contas do seed (somente local, senha `EntregaiDemo2026`):
`plataforma@`, `sindica@`, `portaria@`, `morador@demo.example.com`.

> O seed cria usuários diretamente em `auth.users`/`auth.identities`, padrão
> comum no desenvolvimento local. Ele foi validado em SQL contra o esquema
> simulado dos testes, mas **ainda não contra um GoTrue real**.

## 2. Projeto Supabase (nuvem)

1. Crie o projeto (região `sa-east-1` — São Paulo, recomendado para LGPD/latência).
2. `npx supabase link --project-ref <ref>` e `npx supabase db push`.
3. **Não** rode o `seed.sql` em produção.
4. Em *Authentication → URL Configuration*: Site URL e redirect
   `https://<seu-dominio>/redefinir-senha`.
5. Em *Authentication → Providers → Email*: desative cadastro público.
6. Crie o primeiro SUPERADMIN pelo SQL Editor:
   ```sql
   insert into public.platform_admins (user_id) values ('<uuid do usuário>');
   ```
7. Variáveis do frontend (Vercel/local):
   ```
   VITE_SUPABASE_URL=https://<ref>.supabase.co
   VITE_SUPABASE_ANON_KEY=<chave pública/publishable>
   ```

## 3. Edge Functions e segredos

```bash
npx supabase secrets set ENTREGAI_CRON_SECRET=<mínimo 32 caracteres aleatórios>
# E-mail (opcional; sem isso nada é enviado):
npx supabase secrets set RESEND_API_KEY=<chave> ENTREGAI_EMAIL_FROM="entregaí <avisos@seudominio.com.br>"
npx supabase functions deploy send-notifications
npx supabase functions deploy run-retention
```

Agendamento sugerido (pg_cron + pg_net no SQL Editor; guarde o segredo no Vault):

```sql
select cron.schedule('entregai-email', '*/2 * * * *', $$
  select net.http_post(
    url := 'https://<ref>.supabase.co/functions/v1/send-notifications',
    headers := jsonb_build_object('x-cron-secret', (select decrypted_secret from vault.decrypted_secrets where name = 'entregai_cron_secret'))
  ) $$);

select cron.schedule('entregai-retention', '17 3 * * *', $$
  select net.http_post(
    url := 'https://<ref>.supabase.co/functions/v1/run-retention',
    headers := jsonb_build_object('x-cron-secret', (select decrypted_secret from vault.decrypted_secrets where name = 'entregai_cron_secret'))
  ) $$);
```

## 4. Testes de banco

`npm run test:db` sobe um PostgreSQL 15+ temporário (binários `initdb`/`pg_ctl`)
e aplica `tests/db/supabase-stub.sql` (papéis, `auth.uid()`, `storage` mínimos)
+ todas as migrations. Alternativa: `TEST_DATABASE_URL=postgres://...`.

## 5. Hospedagem (Vercel — futuro)

SPA estática: build `npm run build`, saída `dist/`. Configure *rewrite* de
todas as rotas para `/index.html`. Nenhum deploy foi feito nesta fase.
