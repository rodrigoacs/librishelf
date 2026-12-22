# Respostas dos formulários das lojas (rascunho)

Confira cada resposta antes de enviar: quem declara é o dono da conta.

## Geral

| Campo | Resposta |
|---|---|
| Categoria | Livros (App Store) / Livros e referências (Play) |
| Site e suporte | https://librishelf.com |
| Política de privacidade | https://librishelf.com/privacy |
| Anúncios | Não |
| Idade mínima da conta | 13 anos (Termos) |
| Conteúdo de usuários | Sim: resenhas, listas, apresentação e foto. Há denúncia, bloqueio e moderação |
| Compras no app | iPhone: sim. Android: não |
| Criptografia (Apple) | Só HTTPS e a do sistema: isenta |

## Dados coletados

Nada é usado para rastreamento nem publicidade.

| Dado | Ligado à conta | Para quê | Apple | Google |
|---|---|---|---|---|
| E-mail | Sim | Conta e e-mails do serviço | Contact Info → Email | Informações pessoais → E-mail |
| Nome de usuário | Sim | Conta e página pública | Identifiers → User ID | Informações pessoais → IDs de usuário |
| Livros, notas, anotações, resenhas | Sim | Funcionamento | User Content → Other | Atividade no app → Outro conteúdo gerado |
| Fotos enviadas (perfil, capas, exemplares) | Sim | Funcionamento | User Content → Photos | Fotos e vídeos → Fotos |
| Nome de quem pegou um livro | Sim | Empréstimos | User Content → Other | Atividade no app → Outro conteúdo gerado |
| Compras do Pro | Sim | Liberar o Pro | Purchases | Informações financeiras → Histórico de compras |
| Código do aparelho para avisos | Sim | Avisos, se ativados | Identifiers → Device ID | IDs do dispositivo |
| Último acesso | Sim | Saber quantas contas estão em uso | Usage Data → Other | Atividade no app → Interações |
| Erros do app | Não | Corrigir falhas | Diagnostics → Other | Informações e desempenho → Diagnóstico |

A imagem da câmera é lida no aparelho e não é enviada.

Google: dados criptografados em trânsito, sim. Exclusão, sim: em Conta → Excluir
conta, no app e em https://librishelf.com/settings.

## Nota para a revisão da Apple

Preencha o acesso com uma conta de teste com livros, criada só para isso.

> Librishelf is a personal book library. Sign in with the test account above.
>
> Native features: barcode scanning with the camera (tap +, then the camera icon),
> offline access to the library, push notifications for follow requests and loan
> due dates (Account → Phone notifications), system share sheet and universal links.
>
> Librishelf Pro is sold in the app with In-App Purchase (Account → plan). Users who
> bought Pro on our website can also access it here, under guideline 3.1.3(b).
> There are no links to outside purchases.
>
> User content: readers can report reviews and profiles and block other readers.
> Account deletion: Account → Delete account.

## Antes de enviar

- [ ] `APPLE_SANDBOX=true` no servidor durante a revisão
- [ ] Conta de teste criada, com livros, sem Pro
- [ ] Produtos enviados junto com a primeira versão
- [ ] Termos revistos para a venda pela Apple
