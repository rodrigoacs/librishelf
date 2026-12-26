import { db } from '../../src/database/connection.js'
import { isLoopback } from './dbHost.js'
import logger from './logger.js'

export async function clearDatabase() {
  if (process.env.NODE_ENV !== 'test') return

  const dbName = process.env.DB_NAME || ''
  const looksLikeTestDb = dbName.toLowerCase().includes('test')
  const explicitlyAllowed = process.env.ALLOW_DESTRUCTIVE_TEST_DB === 'true'

  if (!looksLikeTestDb || !explicitlyAllowed) {
    throw new Error(
      '[SAFETY] clearDatabase() recusado. ' +
      `DB_NAME="${dbName}" precisa conter "test" no nome E a variável ` +
      'ALLOW_DESTRUCTIVE_TEST_DB precisa ser "true" no .env carregado. ' +
      'Isso normalmente significa que o .env de PRODUÇÃO está sendo usado ' +
      'para rodar os testes. Confira qual arquivo de env foi carregado ' +
      '(deveria ser backend/src/.env.test, nunca backend/src/.env).'
    )
  }

  // Um nome trocado no servidor de produção apagaria dados reais
  if (!isLoopback(process.env.DB_HOST)) {
    throw new Error(
      '[SAFETY] clearDatabase() recusado: os testes só apagam banco desta máquina. ' +
      'Aponte o DB_HOST do backend/src/.env.test para 127.0.0.1 (docker-compose.local.yml).'
    )
  }

  logger.info('Limpando banco de teste', { dbName })
  await db.query('TRUNCATE TABLE librishelf.books_authors_link, librishelf.books_tags_link, librishelf.books, librishelf.authors, librishelf.publishers, librishelf.tags, librishelf.users RESTART IDENTITY CASCADE')
  // Sem FK para users: o TRUNCATE acima não alcança. As vagas voltam a zero.
  await db.query('TRUNCATE TABLE librishelf.jobs, librishelf.webhook_events, librishelf.error_reports RESTART IDENTITY')
  await db.query("UPDATE librishelf.offers SET slots_used = 0, slots_total = CASE WHEN code IN ('founder_annual', 'founder_lifetime', 'vanguarda') THEN 100 END, starts_at = NULL, ends_at = NULL, active = code NOT IN ('founder_annual', 'founder_lifetime')")
}

export async function closeDatabase() {
  await db.end()
}