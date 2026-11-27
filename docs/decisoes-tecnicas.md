# Decisões técnicas

| # | Decisão | Motivo |
| --- | --- | --- |
| 1 | **Regras de autorização no PostgreSQL** (RLS + RPC), sem backend Node | Requisito de segurança real; uma única fonte de verdade; menos infraestrutura |
| 2 | **FKs compostas com `condominium_id`** | Isolamento garantido pelo esquema, não só por políticas |
| 3 | **Funções de autorização em schema `private`** (`SECURITY DEFINER`, `search_path=''`) | Evita recursão de RLS em `memberships` sem expor funções privilegiadas pela API |
| 4 | **Status alterado somente via RPC** (GRANT por coluna) | Garante validação de transição, registro de evento e autor |
| 5 | **Histórico append-only** com trigger que bloqueia UPDATE/DELETE | Rastreabilidade; o histórico não se perde ao mudar status |
| 6 | **Hash de token e PIN**; falhas retornadas como JSON | Segredos nunca em claro; contadores de tentativa persistem |
| 7 | **SUPERADMIN em `platform_admins`** (fora de `memberships`) | Papel de plataforma não pertence a um condomínio; gerido só pelo service role |
| 8 | **Moradores sem conta** (`unit_residents.user_id` opcional) + retirada MANUAL/PIN impresso | Inclusão de quem não usa smartphone |
| 9 | **Contrato `EntregaiApi`** com implementação de prévia | Permite revisar a UI sem backend sem simular gravações |
| 10 | **Tipos do banco escritos à mão** no formato do gerador | Não havia Supabase acessível; substituir por `supabase gen types` quando houver |
| 11 | **Testes de RLS em PostgreSQL real** com stub mínimo do Supabase | Docker indisponível; valida políticas de verdade (não mocks) |
| 12 | **Logo gerado por script** (geometria + contornos da Nunito via opentype.js) | SVG vetorial editável, reprodutível e sem depender de fonte instalada |
| 13 | **Nunito auto-hospedada** (`@fontsource-variable`) | Sem requisições ao Google Fonts (privacidade/LGPD) |
| 14 | **Sem React Query** — hooks `useQuery`/`useMutation` próprios | Escopo atual não justifica dependência extra; pode ser adotado depois |
| 15 | **TypeScript 6.0** (não 7) | `typescript-eslint` ainda não suporta TS 7 |
| 16 | **Leitura de QR via `BarcodeDetector`** nativo + campo para leitor USB | Sem biblioteca de visão computacional; leitores USB são comuns em portarias |
| 17 | **Edge Functions protegidas por `x-cron-secret`** | Funcionam com qualquer agendador e independem do formato das chaves de API |
| 18 | `config.jsonc` gerado pelo Supabase CLI 3.x | Formato atual do CLI; a chave `functions.*.verify_jwt` deve ser conferida no primeiro `supabase start` |
