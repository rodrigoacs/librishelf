import { isLoopback, isPublicHost } from '../../utils/dbHost.js'
import { clearDatabase } from '../../utils/db.js'

describe('endereço do banco', () => {
  it.each(['localhost', '127.0.0.1', '::1'])('%s é esta máquina', host => {
    expect(isLoopback(host)).toBe(true)
    expect(isPublicHost(host)).toBe(false)
  })

  it.each(['db', 'postgres', '10.0.0.5', '172.18.0.2', '192.168.0.10', 'host.docker.internal', undefined])('%s não passa pela internet', host => {
    expect(isLoopback(host)).toBe(false)
    expect(isPublicHost(host)).toBe(false)
  })

  it.each(['203.0.113.10', '172.32.0.1', '2001:db8::1', 'db.exemplo.com'])('%s passa pela internet', host => {
    expect(isPublicHost(host)).toBe(true)
  })
})

describe('clearDatabase', () => {
  const saved = { ...process.env }
  afterEach(() => { process.env = { ...saved } })

  it.each(['203.0.113.10', 'db.exemplo.com', 'db'])('recusa apagar o banco em %s, mesmo com "test" no nome', async host => {
    Object.assign(process.env, { NODE_ENV: 'test', DB_HOST: host, DB_NAME: 'librishelf_test', ALLOW_DESTRUCTIVE_TEST_DB: 'true' })
    await expect(clearDatabase()).rejects.toThrow(/DB_HOST/)
  })

  it('continua exigindo o nome e a autorização', async () => {
    Object.assign(process.env, { NODE_ENV: 'test', DB_HOST: '127.0.0.1', DB_NAME: 'librishelf', ALLOW_DESTRUCTIVE_TEST_DB: 'true' })
    await expect(clearDatabase()).rejects.toThrow(/DB_NAME/)
  })
})
