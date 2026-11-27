# Arquitetura

## Visão geral

```
 Navegador (React SPA)                         Supabase
 ┌───────────────────────────┐   HTTPS   ┌──────────────────────────────────┐
 │ pages/  → hooks/useQuery  │──────────▶│ Auth (JWT)                       │
 │ services/supabase-api.ts  │           │ PostgREST ─▶ PostgreSQL          │
 │   (contrato EntregaiApi)  │           │   • RLS em todas as tabelas      │
 │ contexts/AuthProvider     │           │   • triggers (eventos, números)  │
 └───────────────────────────┘           │   • RPCs SECURITY DEFINER        │
                                         │ Storage (bucket privado)         │
   Agendador (pg_cron/externo) ─────────▶│ Edge Functions (Deno)            │
                                         │   send-notifications, run-retention
                                         └──────────────────────────────────┘
```

**Princípio:** o frontend organiza a experiência, mas **toda autorização é
decidida no banco**. Mesmo que alguém altere o JavaScript, o PostgreSQL recusa
leituras e escritas fora do escopo do usuário.

## Multi-tenant

- Cada condomínio é um *tenant*. Toda tabela operacional tem `condominium_id`.
- Chaves estrangeiras **compostas** (`(unit_id, building_id, condominium_id)`
  etc.) impedem, no nível do esquema, misturar registros de condomínios.
- Um usuário pode ter vários vínculos (`memberships`), inclusive papéis
  diferentes no mesmo condomínio. A interface trabalha com um **vínculo ativo**
  (condomínio + papel), escolhido em `/selecionar`.

## Papéis

| Papel | Onde vive | Acesso |
| --- | --- | --- |
| SUPERADMIN | `platform_admins` (gerida só pelo service role) | todos os condomínios |
| ADMIN | `memberships.role` | administração do próprio condomínio + portaria |
| RECEPTIONIST | `memberships.role` | operação da portaria |
| RESIDENT | `memberships.role` + `unit_residents.user_id` | encomendas das próprias unidades |

## Camada de dados no frontend

`src/services/api.ts` define o contrato `EntregaiApi`. Há duas implementações:

- `supabase-api.ts`: integração real (Auth, tabelas, RPCs, Storage com URLs assinadas).
- `preview-api.ts`: somente leitura com **dados fictícios**, ativada apenas em
  desenvolvimento quando o Supabase não está configurado. Toda escrita lança
  `PreviewModeError` — nada é simulado como se tivesse sido salvo.

Páginas usam `useQuery`/`useMutation` (hooks próprios e pequenos), sem
biblioteca extra de cache.

## Rotas

| Rota | Acesso | Tela |
| --- | --- | --- |
| `/entrar`, `/recuperar-senha`, `/redefinir-senha` | público | autenticação |
| `/marca` | público | identidade visual e download dos SVGs |
| `/selecionar` | autenticado | escolha de condomínio/perfil |
| `/admin` | ADMIN, SUPERADMIN | dashboard |
| `/admin/condominios` · `blocos` · `unidades` · `moradores` · `funcionarios` · `locais` · `relatorios` · `configuracoes` | ADMIN, SUPERADMIN | cadastros e gestão |
| `/admin/encomendas/:id` | ADMIN | detalhes |
| `/portaria` | RECEPTIONIST, ADMIN | painel operacional |
| `/portaria/receber` | idem | recebimento |
| `/portaria/retirada` | idem | QR Code, PIN, manual |
| `/portaria/pendentes` · `buscar` · `ocorrencias` · `historico` | idem | listas |
| `/portaria/encomendas/:id` | idem | detalhes + ações |
| `/morador` | RESIDENT | minhas encomendas |
| `/morador/encomendas/:id` | idem | detalhes, foto, QR/PIN |
| `/morador/autorizacoes` · `historico` · `notificacoes` | idem | — |

Páginas são carregadas sob demanda (`React.lazy`), e bibliotecas ficam em
chunks próprios (`vendor-react`, `vendor-supabase`, `vendor-ui`).

## Fluxo de recebimento

1. Portaria busca o morador ou escolhe bloco/unidade.
2. Foto (opcional) é reduzida no dispositivo e enviada ao bucket privado
   `package-photos/{condominio}/{ano}/{uuid}.jpg`.
3. `insert` em `packages` → trigger atribui número sequencial, força
   `received_by = auth.uid()` e horário do servidor.
4. Triggers geram o evento `CREATED` e as notificações in-app (e fila de
   e-mail, se habilitada no condomínio).

## Fluxo de retirada

1. Morador (ou portaria, para quem não tem smartphone) chama
   `create_pickup_authorization` → recebe **uma única vez** token (QR) e PIN.
2. Portaria lê o QR (câmera via `BarcodeDetector` ou leitor USB) →
   `lookup_pickup_token` mostra a encomenda sem consumir o código.
3. `confirm_pickup` valida no servidor (condomínio, expiração, uso único,
   tentativas), marca a autorização como usada e a encomenda como `DELIVERED`,
   registrando o funcionário responsável.
4. Alternativa `MANUAL`: conferência presencial de documento, com nome e
   descrição obrigatórios, registrada em nome do funcionário.
