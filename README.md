<p align="center">
  <img src="src/assets/brand/entregai-logo-horizontal.svg" alt="entregaí" height="64" />
</p>

<p align="center"><strong>Chegou. Organizou. Retirou.</strong></p>

# entregaí

SaaS brasileiro de gestão de encomendas em condomínios: recebimento com foto,
localização física, aviso ao morador e retirada segura por QR Code, PIN ou
conferência presencial. Multi-condomínio, com isolamento garantido no banco
de dados (Row Level Security).

> **Status: fundação (fase 1).** Veja [o que está pronto e o que falta](#status-da-fase-1).

## Stack

| Camada | Tecnologia |
| --- | --- |
| Frontend | React 19, TypeScript (strict), Vite 8, React Router 8, Tailwind CSS 4, shadcn/ui (Radix), Lucide |
| Formulários | React Hook Form + Zod |
| Backend | Supabase: PostgreSQL, Auth, Storage, Edge Functions (Deno) |
| Testes | Vitest + Testing Library (unitários) e PostgreSQL real (RLS/integração) |
| Qualidade | ESLint (typescript-eslint, react-hooks com regras do React Compiler) |

Não existe backend Node separado: as regras de negócio sensíveis vivem no
PostgreSQL (RLS, triggers e funções RPC) e nas Edge Functions.

## Início rápido

```bash
npm install
npm run dev          # http://localhost:5173
```

Sem `.env.local`, o app abre em **modo prévia**: navegação completa com
**dados fictícios**, somente leitura, com faixa amarela de aviso. O modo prévia
só existe em desenvolvimento (ou com `VITE_ENABLE_PREVIEW=true`).

Para usar com o Supabase, siga [docs/configuracao.md](docs/configuracao.md).

## Scripts

| Comando | O que faz |
| --- | --- |
| `npm run dev` | Servidor de desenvolvimento |
| `npm run build` | Typecheck + build de produção |
| `npm run lint` | ESLint |
| `npm run typecheck` | `tsc -b` em modo strict |
| `npm test` | Testes unitários (jsdom) |
| `npm run test:db` | Testes de banco: sobe um PostgreSQL temporário, aplica as migrations e valida RLS, fluxos e segurança |
| `npm run test:all` | Todos os testes |
| `npm run check` | lint + typecheck + testes + build |
| `npm run functions:check` | Typecheck das Edge Functions (Deno) |
| `npm run brand:build` | Regenera os SVGs da marca |
| `npm run db:types` | Gera tipos a partir do Supabase local (`supabase start` necessário) |

`npm run test:db` precisa do PostgreSQL 15+ instalado (`initdb`/`pg_ctl`) **ou**
da variável `TEST_DATABASE_URL` apontando para um servidor descartável.

## Estrutura

```
src/
  assets/brand/        SVGs oficiais da marca
  components/
    ui/                componentes base (padrão shadcn/ui)
    layout/            shell, sidebar, navegação por área
    brand/             <Logo/> e <BrandSymbol/>
    common/            estados, tabelas, formulários
    dashboard/         cards de indicadores
    packages/          lista, detalhes, timeline, QR, scanner
  pages/
    auth/ admin/ reception/ resident/ packages/ public/
  contexts/            AuthProvider (sessão, vínculos, condomínio ativo)
  hooks/               useQuery, useMutation, useApi…
  services/            contrato da API + implementação Supabase + prévia
  lib/ types/ utils/   validação, status, tipos do banco, formatação
supabase/
  migrations/          SQL versionado (tabelas, RLS, fluxos, retenção)
  functions/           Edge Functions (e-mail, retenção)
  seed.sql             dados FICTÍCIOS para ambiente local
  config.jsonc         configuração do Supabase CLI
tests/
  db/                  testes de RLS e regras de negócio em PostgreSQL real
  unit/                testes de componentes e rotas
docs/                  arquitetura, segurança/LGPD, banco, configuração, decisões
scripts/               gerador da marca
```

## Status da fase 1

| Item | Situação |
| --- | --- |
| Identidade visual, logo SVG (7 versões), design system | ✅ pronto |
| Layouts: administração, portaria (tablet), morador (mobile) | ✅ pronto |
| Banco multi-tenant, RLS, transições, histórico imutável, retirada segura, auditoria, retenção | ✅ pronto e **testado em PostgreSQL real** |
| Telas ligadas ao Supabase (login, recebimento, retirada, cadastros, notificações in-app) | ✅ implementadas · ⚠️ **ainda não testadas contra um projeto Supabase real** (nenhum projeto foi conectado) |
| E-mail (Edge Function + Resend) | ⚠️ implementado, **inativo até configurar provedor** |
| Convite de usuários (criar logins pelo painel) | ⏳ próxima etapa |
| Relatórios por período, WhatsApp, push | ⏳ futuro |

Detalhes em [docs/roadmap.md](docs/roadmap.md).

## Documentação

- [Arquitetura](docs/arquitetura.md)
- [Banco de dados](docs/banco-de-dados.md)
- [Segurança e LGPD](docs/seguranca-e-lgpd.md)
- [Configuração do Supabase e ambientes](docs/configuracao.md)
- [Decisões técnicas](docs/decisoes-tecnicas.md)
- [Identidade visual](docs/identidade-visual.md)
- [Roadmap e pendências](docs/roadmap.md)
