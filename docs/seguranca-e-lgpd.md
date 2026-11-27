# Segurança e LGPD

## Camadas de proteção

1. **Privilégios de tabela (GRANT)** — o papel `anon` não acessa nenhuma
   tabela. O papel `authenticated` recebe apenas as operações e **colunas**
   necessárias (ex.: não pode atualizar `packages.status` diretamente nem ler
   `pickup_authorizations.token_hash`).
2. **Row Level Security** — habilitado em todas as tabelas. Cada política
   verifica o vínculo do usuário com o condomínio da linha.
3. **FKs compostas** — impedem referências cruzadas entre condomínios mesmo
   que uma política falhe.
4. **RPCs SECURITY DEFINER** — operações sensíveis (mudar status, emitir e
   validar códigos) com verificação explícita de papel, `search_path` vazio e
   permissão de EXECUTE apenas para `authenticated`.
5. **Triggers** — validação de transições, campos imutáveis, histórico
   automático e imutável, `received_by` definido pelo servidor.

## Funções auxiliares (schema `private`, não exposto pela API)

| Função | Retorna verdadeiro se… |
| --- | --- |
| `is_superadmin()` | usuário está em `platform_admins` |
| `has_role(condo, roles[])` | possui vínculo ATIVO com um dos papéis no condomínio (não arquivado) |
| `is_condo_member/admin/staff(condo)` | combinações acima (+ superadmin) |
| `is_unit_resident(unit)` | é morador ativo da unidade **e** tem vínculo RESIDENT ativo |
| `can_view_profile(id)` | é o próprio, superadmin, equipe do mesmo condomínio ou morador da mesma unidade |

São `SECURITY DEFINER` apenas para consultar `memberships`/`platform_admins`
sem recursão de RLS; respondem somente sobre o **próprio** `auth.uid()`.

## Matriz de acesso (resumo)

| Tabela | SELECT | INSERT/UPDATE/DELETE |
| --- | --- | --- |
| condominiums | membros | INSERT: superadmin · UPDATE: admin (status só superadmin) |
| memberships | o próprio vínculo; admin do condomínio | admin do condomínio |
| buildings | membros | admin |
| units, unit_residents | equipe; morador da unidade | admin |
| storage_locations | equipe | admin |
| packages | equipe; morador da unidade | INSERT/UPDATE (colunas limitadas): equipe |
| package_events | equipe; morador da unidade | INSERT apenas `NOTE` pela equipe; nunca UPDATE/DELETE |
| pickup_authorizations | equipe; morador (sem colunas de hash) | somente via RPC |
| notification_logs | destinatário; admin | destinatário marca `read_at` |
| audit_logs | admin; superadmin | somente triggers |

Todos esses cenários estão cobertos por `tests/db/*.test.ts`.

## Retirada (QR Code e PIN)

- Token: 256 bits de `gen_random_bytes`; armazenado apenas `sha256(token)`.
- PIN: 6 dígitos aleatórios; armazenado `sha256(salt ‖ pin)` com salt de 16 bytes.
- Valores em claro aparecem **uma única vez** para quem emitiu.
- Uso único, expiração configurável (5 min a 14 dias; padrão 3 dias), uma
  autorização ativa por encomenda (reemitir revoga a anterior).
- PIN: bloqueio após N tentativas (padrão 5) por código.
- Funcionário: bloqueio após 10 falhas em 15 minutos (proteção contra força
  bruta). Falhas são **retornadas** (não lançadas) para que contadores e
  auditoria persistam.
- O QR Code sozinho não autoriza nada: `confirm_pickup` exige um funcionário
  autenticado do **mesmo** condomínio.

> Limitação conhecida: um PIN de 6 dígitos tem baixa entropia; o hash protege
> contra exposição casual, e a defesa real é o limite de tentativas + expiração.
> Evolução sugerida: *pepper* guardado no Supabase Vault.

## Autenticação

- Supabase Auth com e-mail e senha; `enable_signup = false` (contas criadas
  pelo condomínio), senha mínima de 10 caracteres com letras e números,
  limites de taxa do Auth ativos.
- **Bloqueio de conta no servidor** (Auth Hook *Password Verification Attempt*,
  `public.hook_password_verification_attempt`): 5 senhas erradas em 15 minutos
  bloqueiam a conta por 15 minutos, inclusive para a senha correta. Precisa ser
  ativado em *Authentication → Hooks*.
- **Convites** (`private.access_invites`): papéis só são concedidos quando o
  e-mail convidado é **confirmado** no Supabase Auth.
- Bloqueio local adicional de 1 minuto após 5 falhas no formulário (camada de UX).
- Recuperação de senha sem revelar se o e-mail existe.
- Nenhuma chave privada no frontend: apenas `VITE_SUPABASE_URL` e a chave pública.

## Arquivos

- Bucket `package-photos` **privado**, limite de 5 MB, apenas JPEG/PNG/WEBP.
- Upload permitido só para a equipe, na pasta do próprio condomínio.
- Leitura: equipe do condomínio ou morador da unidade da encomenda.
- Acesso por **URL assinada de 5 minutos**.

## Auditoria

`audit_logs` registra INSERT/UPDATE/DELETE em condomínios, vínculos,
moradores, blocos, unidades e locais, com autor e **nomes** das colunas
alteradas (sem valores pessoais). Tentativas de retirada inválidas geram
`PICKUP_FAILED_ATTEMPT` / `PICKUP_TOKEN_NOT_FOUND`.

## LGPD

| Requisito | Como é atendido |
| --- | --- |
| Minimização | documento apenas com 4 últimos dígitos; campos opcionais; auditoria sem valores |
| Finalidade | dados usados só para gestão de encomendas e avisos |
| Retenção | `apply_retention()` anonimiza encomendas finalizadas após `retention_days_delivered` (padrão 365) e apaga fotos; notificações após `retention_days_notifications` (padrão 180) |
| Segurança | RLS, criptografia em trânsito (HTTPS) e em repouso (Supabase), hashes de segredos |
| Isolamento | nenhum dado atravessa condomínios (testado) |
| Direitos do titular | **pendente**: fluxo de exportação/eliminação a pedido (próxima etapa) |
| Bases legais e aviso de privacidade | **pendente**: texto jurídico a ser definido pelo controlador (condomínio) e pela empresa |

## Backups e recuperação

- Supabase faz backups diários automáticos (planos pagos) e oferece PITR
  (Point-in-Time Recovery) como adicional — **recomendado para produção**.
- As migrations versionadas permitem recriar o esquema do zero.
- Recomendações: habilitar PITR, testar restauração trimestralmente em um
  projeto separado e manter exportações (`pg_dump`) criptografadas fora do provedor.
