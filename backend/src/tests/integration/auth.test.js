import request from 'supertest'
import app from '../../app.js'
import { tokenFrom } from '../helpers/authToken.js'
import { clearDatabase, closeDatabase } from '../../utils/db.js'

beforeAll(async () => {
  await clearDatabase()
})

afterAll(async () => {
  await closeDatabase()
})

describe('Auth Endpoints', () => {

  const mockUser = {
    username: 'testuser',
    password: 'estante-7391',
    email: 'test@example.com',
    acceptTerms: true
  }

  it('should register a new user', async () => {
    const res = await request(app)
      .post('/auth/register')
      .send(mockUser)

    expect(res.statusCode).toEqual(201)
    expect(res.body).toHaveProperty('user')
    expect(res.body.user.name).toBe(mockUser.username)
  })

  it('should not register user with duplicate username', async () => {
    const res = await request(app)
      .post('/auth/register')
      .send(mockUser)

    expect(res.statusCode).toEqual(409)
  })

  it('should login with valid credentials', async () => {
    const res = await request(app)
      .post('/auth/login')
      .send(mockUser)

    expect(res.statusCode).toEqual(200)
    expect(res.body).toHaveProperty('user')
    expect(res.body).not.toHaveProperty('token')
    expect(tokenFrom(res)).toEqual(expect.any(String))
    expect(res.headers['set-cookie'].join(';')).toMatch(/HttpOnly/i)
  })

  it.each(['@testuser', 'TestUser', '@TESTUSER', 'TEST@example.com'])('should login as %s', async username => {
    const res = await request(app).post('/auth/login').send({ username, password: mockUser.password })

    expect(res.statusCode).toEqual(200)
    expect(res.body.user.name).toBe(mockUser.username)
  })

  it('diz se o nome de usuário está livre, com o motivo quando não está', async () => {
    const check = async name => (await request(app).get('/auth/username-available').query({ name })).body

    expect(await check('outronome')).toEqual({ available: true })
    expect(await check(' TestUser ')).toMatchObject({ available: false, code: 'USERNAME_TAKEN' })
    expect(await check('com espaço')).toMatchObject({ available: false, code: 'USERNAME_INVALID' })
    expect(await check('admin')).toMatchObject({ available: false, code: 'USERNAME_RESERVED' })
    expect(await check('x'.repeat(51))).toMatchObject({ available: false, code: 'USERNAME_TOO_LONG', params: { max: 50 } })
    expect(await check(mockUser.email)).toMatchObject({ available: false, code: 'USERNAME_INVALID' })
    expect((await request(app).get('/auth/username-available')).body.available).toBe(false)
  })

  it('should reject login with missing credentials as 400', async () => {
    const res = await request(app)
      .post('/auth/login')
      .send({ username: mockUser.username })

    expect(res.statusCode).toEqual(400)
  })

  it('should reject login for unknown user with the same 401 as a wrong password', async () => {
    const res = await request(app)
      .post('/auth/login')
      .send({ username: 'nao-existe', password: 'qualquer123' })

    expect(res.statusCode).toEqual(401)
  })

  it('should reject login with wrong password', async () => {
    const res = await request(app)
      .post('/auth/login')
      .send({
        username: mockUser.username,
        password: 'wrongpassword'
      })

    expect(res.statusCode).toEqual(401)
  })

  it('should reject registration with a password shorter than 8 characters', async () => {
    const res = await request(app)
      .post('/auth/register')
      .send({ acceptTerms: true, username: 'weakpassuser', password: '1234567', email: 'weakpass@example.com' })

    expect(res.statusCode).toEqual(400)
  })

  it('should reject registration with a password that has no letters', async () => {
    const res = await request(app)
      .post('/auth/register')
      .send({ acceptTerms: true, username: 'onlynumbersuser', password: '12345678', email: 'onlynumbers@example.com' })

    expect(res.statusCode).toEqual(400)
  })

  it('should reject registration with a password that has no numbers', async () => {
    const res = await request(app)
      .post('/auth/register')
      .send({ acceptTerms: true, username: 'onlylettersuser', password: 'abcdefgh', email: 'onlyletters@example.com' })

    expect(res.statusCode).toEqual(400)
  })

  it('should accept registration with a password meeting the minimum policy', async () => {
    const res = await request(app)
      .post('/auth/register')
      .send({ acceptTerms: true, username: 'goodpassuser', password: 'lombada7', email: 'goodpass@example.com' })

    expect(res.statusCode).toEqual(201)
  })
})