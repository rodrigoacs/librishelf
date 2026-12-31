/**
 * Gera os e-mails em arquivos HTML para ver no navegador, sem enviar nada.
 *
 *   npm run email:preview            → grava em /tmp/librishelf-emails
 *   npm run email:preview -- ./saida → grava na pasta indicada
 */
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { resetPasswordEmail, verifyEmailEmail, emailChangedEmail, passwordChangedEmail, followDigestEmail, reviewReportEmail } from '../services/emailTemplates.js'
import { renewalReminderEmail, trialEndingEmail, trialEndedEmail, paymentConfirmedEmail, paymentDeclinedEmail, subscriptionCanceledEmail } from '../services/emailTemplates.js'
import { loanReminderEmail } from '../services/emailTemplates.js'
import { backupReadyEmail } from '../services/emailTemplates.js'

const outDir = path.resolve(process.argv[2] || path.join(os.tmpdir(), 'librishelf-emails'))
fs.mkdirSync(outDir, { recursive: true })

const base = process.env.APP_URL || 'https://librishelf.com'
const token = 'exemplo_de_token_com_43_caracteres_0123456789'
const inDays = days => new Date(Date.now() + days * 24 * 60 * 60 * 1000)

const emails = {
  'verificar-pt': verifyEmailEmail({ name: 'Rodrigo', link: `${base}/verify-email#token=${token}`, locale: 'pt' }),
  'verificar-en': verifyEmailEmail({ name: 'Rodrigo', link: `${base}/verify-email#token=${token}`, locale: 'en' }),
  'senha-pt': resetPasswordEmail({ name: 'Rodrigo', link: `${base}/reset-password#token=${token}`, locale: 'pt' }),
  'senha-en': resetPasswordEmail({ name: 'Rodrigo', link: `${base}/reset-password#token=${token}`, locale: 'en' }),
  'email-trocado-pt': emailChangedEmail({ name: 'Rodrigo', link: `${base}/forgot-password`, locale: 'pt', newEmail: 'ro•••@gmail.com' }),
  'senha-trocada-pt': passwordChangedEmail({ name: 'Rodrigo', link: `${base}/forgot-password`, locale: 'pt' }),
  'senha-trocada-en': passwordChangedEmail({ name: 'Rodrigo', link: `${base}/forgot-password`, locale: 'en' }),
  'seguidores-1-pt': followDigestEmail({ name: 'Rodrigo', link: `${base}/community?tab=requests`, locale: 'pt', hours: 6, unsubscribe: `${base}/unsubscribe#token=1.${token.slice(0, 32)}`, items: [{ kind: 'request', actor: 'jesteves' }] }),
  'seguidores-varios-pt': followDigestEmail({ name: 'Rodrigo', link: `${base}/community?tab=requests`, locale: 'pt', hours: 6, unsubscribe: `${base}/unsubscribe#token=1.${token.slice(0, 32)}`, items: [{ kind: 'request', actor: 'jesteves' }, { kind: 'request', actor: 'marina.lê' }, { kind: 'accepted', actor: 'caio_r' }] }),
  'seguidores-aceito-en': followDigestEmail({ name: 'Rodrigo', link: `${base}/community?tab=following`, locale: 'en', hours: 6, unsubscribe: `${base}/unsubscribe#token=1.${token.slice(0, 32)}`, items: [{ kind: 'accepted', actor: 'jesteves' }] }),
  'denuncia-pt': reviewReportEmail({ name: 'moderação', link: `${base}/moderation#token=12.${token.slice(0, 32)}`, locale: 'pt', author: 'jesteves', title: 'Silas e o Inverno', excerpt: 'Demorei a engrenar, mas depois não consegui largar.\n\nO final, com a revelação de que o narrador mentia, muda tudo.', reason: 'spoiler', note: 'Conta o final sem marcar como spoiler.', total: 3, hidden: true }),
  'renovacao-anual-pt': renewalReminderEmail({ name: 'Rodrigo', link: `${base}/pricing?offer=annual`, locale: 'pt', plan: 'annual', endsAt: inDays(7), amountCents: 4990 }),
  'renovacao-fundador-pt': renewalReminderEmail({ name: 'Rodrigo', link: `${base}/pricing?offer=founder_annual`, locale: 'pt', plan: 'founder_annual', endsAt: inDays(7), amountCents: 3990 }),
  'renovacao-fundador-en': renewalReminderEmail({ name: 'Rodrigo', link: `${base}/pricing?offer=founder_annual`, locale: 'en', plan: 'founder_annual', endsAt: inDays(7), amountCents: 3990 }),
  'teste-acabando-pt': trialEndingEmail({ name: 'Rodrigo', link: `${base}/pricing`, locale: 'pt', endsAt: inDays(3) }),
  'teste-acabou-pt': trialEndedEmail({ name: 'Rodrigo', link: `${base}/pricing`, locale: 'pt' }),
  'teste-acabou-en': trialEndedEmail({ name: 'Rodrigo', link: `${base}/pricing`, locale: 'en' }),
  'backup-pt': backupReadyEmail({ name: 'Rodrigo', link: `${base}/settings#settings-backup`, locale: 'pt', books: 312, createdAt: new Date(), keep: 5 }),
  'backup-en': backupReadyEmail({ name: 'Rodrigo', link: `${base}/settings#settings-backup`, locale: 'en', books: 1, createdAt: new Date(), keep: 5 }),
  'emprestimo-pt': loanReminderEmail({ name: 'Rodrigo', link: `${base}/loans`, locale: 'pt', title: 'Silas e o Inverno', borrower: 'Marina', dueOn: '2026-11-20' }),
  'emprestimo-en': loanReminderEmail({ name: 'Rodrigo', link: `${base}/loans`, locale: 'en', title: 'Silas and the Winter', borrower: 'Marina', dueOn: '2026-11-20' }),
  'assinatura-cancelada-pt': subscriptionCanceledEmail({ name: 'Rodrigo', link: `${base}/settings?section=plan`, locale: 'pt', activeUntil: inDays(20) }),
  'assinatura-cancelada-en': subscriptionCanceledEmail({ name: 'Rodrigo', link: `${base}/settings?section=plan`, locale: 'en' }),
  'pagamento-anual-pt': paymentConfirmedEmail({ name: 'Rodrigo', link: `${base}/settings`, locale: 'pt', plan: 'annual', amountCents: 4990, method: 'pix', endsAt: inDays(365) }),
  'pagamento-vitalicio-pt': paymentConfirmedEmail({ name: 'Rodrigo', link: `${base}/settings`, locale: 'pt', plan: 'founder_lifetime', amountCents: 14990, method: 'card', endsAt: null }),
  'pagamento-mensal-en': paymentConfirmedEmail({ name: 'Rodrigo', link: `${base}/settings`, locale: 'en', plan: 'monthly', amountCents: 690, method: 'card', endsAt: inDays(33) }),
  'recusado-avulso-pt': paymentDeclinedEmail({ name: 'Rodrigo', link: `${base}/pricing?offer=annual`, locale: 'pt', plan: 'annual', amountCents: 4990 }),
  'recusado-mensal-pt': paymentDeclinedEmail({ name: 'Rodrigo', link: `${base}/settings`, locale: 'pt', plan: 'monthly', amountCents: 690, monthly: true, renewal: true, activeUntil: inDays(3) })
}

for (const [file, mail] of Object.entries(emails)) {
  fs.writeFileSync(path.join(outDir, `${file}.html`), mail.html)
  fs.writeFileSync(path.join(outDir, `${file}.txt`), `Assunto: ${mail.subject}\n\n${mail.text}\n`)
}

console.log(`E-mails gerados em ${outDir}:`)
for (const file of Object.keys(emails)) console.log(`  ${path.join(outDir, `${file}.html`)}`)