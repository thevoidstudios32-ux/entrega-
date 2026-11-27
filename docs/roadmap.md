# Roadmap e pendências

## Configurações pendentes (dependem de você)

- [x] Projeto Supabase `entregai` criado (ref `qpwpwglhcgdqqutbhrsf`, região sa-east-1) com as 10 migrations aplicadas.
- [ ] Criar o primeiro usuário e torná-lo SUPERADMIN.
- [ ] Desativar cadastro público e ajustar senha mínima no painel de Auth.
- [ ] Definir domínio e URLs de redirecionamento de senha.
- [ ] (Opcional) Provedor de e-mail (Resend) + domínio remetente verificado.
- [ ] `ENTREGAI_CRON_SECRET` e agendamentos (e-mail e retenção).
- [ ] Repositório remoto no GitHub (o repositório local já existe).
- [ ] Textos jurídicos: termos de uso e aviso de privacidade (LGPD).

## Próxima etapa recomendada (fase 2)

1. **Validação ponta a ponta com Supabase real** (local via Docker ou projeto
   de homologação): login, recebimento com foto, QR/PIN, notificações; testes
   E2E com Playwright.
2. **Convite de usuários**: Edge Function com service role para convidar
   moradores/funcionários (`auth.admin.inviteUserByEmail`) e criar vínculos.
3. **Edição e desativação** de cadastros (blocos, unidades, moradores, locais, vínculos).
4. **Relatórios** por período, transportadora e unidade; exportação CSV.
5. **Direitos do titular (LGPD)**: exportação e eliminação a pedido.
6. Lembretes automáticos de encomendas paradas.

## Futuro

- WhatsApp Business API, push notifications (PWA).
- Planos e assinatura por condomínio (billing).
- Etiquetas impressas com QR interno para localizar pacotes.
