import express from 'express'
import fs from 'fs/promises'
import path from 'path'
import multer from 'multer'
import * as readingService from '../services/readingService.js'
import * as bookPageService from '../services/bookPageService.js'
import * as reviewService from '../services/reviewService.js'
import * as listService from '../services/listService.js'
import * as libraryService from '../services/libraryService.js'
import * as dataService from '../services/dataService.js'
import * as importService from '../services/importService.js'
import { authenticateToken, optionalAuth } from '../middlewares/auth.js'
import * as communityService from '../services/communityService.js'
import { fetchCover } from '../services/openLibraryService.js'
import { validateNumericId } from '../middlewares/validateId.js'
import STATUS from '../utils/statusCodes.js'
import { errorBody } from '../utils/httpError.js'
import UPLOAD_DIR from '../config/uploadDir.js'
import { isValidImage } from '../utils/imageProcessor.js'
import { uploadLimiter, importPreviewLimiter, publicLimiter } from '../middlewares/rateLimiter.js'
import sendError from '../utils/sendError.js'
import logger from '../utils/logger.js'
import { track } from '../utils/metrics.js'

const MAX_UPLOAD_MB = 10
// Campos de texto do multipart (título, autores, anotação...): o padrão do
// multer é 1 MB por campo; o maior campo válido (anotação de 5.000
// caracteres, 30 autores de 200) cabe com folga em 100 KB.
const FIELD_LIMITS = { fieldSize: 100 * 1024, fields: 50, fieldNameSize: 100 }

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 1024 * 1024 * MAX_UPLOAD_MB, files: 1, ...FIELD_LIMITS },
  fileFilter: (req, file, cb) => {
    if (!file.mimetype.startsWith('image/')) {
      return cb(new Error('Apenas arquivos de imagem são permitidos.'))
    }
    cb(null, true)
  }
})

const MAX_CSV_MB = 5

// Importação: um CSV (Goodreads ou Librishelf), em memória.
const csvUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 1024 * 1024 * MAX_CSV_MB, files: 1, ...FIELD_LIMITS },
  fileFilter: (req, file, cb) => {
    const isCsv = /\.csv$/i.test(file.originalname) || /csv|excel|text\/plain/.test(file.mimetype)
    if (!isCsv) return cb(new Error('Envie um arquivo .csv.'))
    cb(null, true)
  }
})

function handleUpload(uploadMiddleware) {
  return (req, res, next) => {
    uploadMiddleware(req, res, (err) => {
      if (err) {
        const isImport = req.path.endsWith('/import')
        if (err.code === 'LIMIT_FILE_SIZE') {
          return res.status(STATUS.BAD_REQUEST).json(isImport
            ? errorBody(`O arquivo pode ter no máximo ${MAX_CSV_MB} MB.`, 'FILE_TOO_LARGE', { max: MAX_CSV_MB })
            : errorBody(`A imagem pode ter no máximo ${MAX_UPLOAD_MB} MB.`, 'IMAGE_TOO_LARGE', { max: MAX_UPLOAD_MB }))
        }
        if (err.code === 'LIMIT_FIELD_VALUE') {
          return res.status(STATUS.BAD_REQUEST).json(errorBody(`O campo '${err.field}' é grande demais.`, 'FIELD_TOO_LONG', { field: err.field, max: FIELD_LIMITS.fieldSize }))
        }
        // Outros limites do multer (campos demais, arquivo a mais...)
        if (err instanceof multer.MulterError) {
          return res.status(STATUS.BAD_REQUEST).json(errorBody('Envio inválido.', 'UPLOAD_INVALID'))
        }
        return res.status(STATUS.BAD_REQUEST).json(errorBody(err.message, isImport ? 'CSV_REQUIRED' : 'IMAGE_ONLY'))
      }
      next()
    })
  }
}

const RANDOM_COVERS_LIMIT = 50
// Nem todo livro tem capa; busca mais candidatos do que exibe.
const RANDOM_COVERS_CANDIDATES = 150

const router = express.Router()

// Mosaico das telas de login/cadastro: só capas de bibliotecas públicas.
router.get('/covers/random', publicLimiter, async (req, res) => {
  try {
    const bookIds = await libraryService.getRandomPublicBookIds(RANDOM_COVERS_CANDIDATES)

    const existing = await Promise.all(bookIds.map(async (id) => {
      const file = `${id}.avif`
      try {
        await fs.access(path.join(UPLOAD_DIR, file))
        return file
      } catch {
        return null
      }
    }))

    res.json(existing.filter(Boolean).slice(0, RANDOM_COVERS_LIMIT))
  } catch (error) {
    logger.error('Erro ao buscar capas aleatórias', { message: error.message })
    res.json([])
  }
})

router.get('/public/u/:username', publicLimiter, async (req, res) => {
  try {
    const { username } = req.params
    const libraryData = await libraryService.getPublicLibraryByUsername(username, req.query)
    res.status(STATUS.OK).json(libraryData)
  } catch (error) {
    sendError(res, error, 'Erro ao buscar biblioteca pública')
  }
})

// Estatísticas do perfil público; quem está logado vê também "em comum" e seguir.
router.get('/public/u/:username/profile', publicLimiter, optionalAuth, async (req, res) => {
  try {
    res.status(STATUS.OK).json(await communityService.publicProfile(req.params.username, req.user?.id))
  } catch (error) {
    sendError(res, error, 'Erro ao buscar perfil público')
  }
})

router.get('/public/u/:username/book/:id', publicLimiter, optionalAuth, validateNumericId(), async (req, res) => {
  try {
    const { username, id } = req.params
    const book = await libraryService.getPublicBook(username, id)

    if (!book) return res.status(STATUS.NOT_FOUND).json(errorBody('Livro não encontrado.', 'BOOK_NOT_FOUND'))

    // Resenha do dono, se quem está vendo pode lê-la (pública ou seguidor)
    book.review = await reviewService.forPublicBook(Number(id), req.user?.id)
    res.status(STATUS.OK).json(book)
  } catch (error) {
    sendError(res, error, 'Erro ao buscar livro público')
  }
})

// Página pública de um livro: obra do Open Library (OL45804W) ou ISBN-13
router.get('/public/books/:key', publicLimiter, optionalAuth, async (req, res) => {
  try {
    res.status(STATUS.OK).json(await bookPageService.get(req.params.key, req.user?.id))
  } catch (error) {
    sendError(res, error, 'Erro ao carregar a página do livro')
  }
})

// Uma resenha pública, pelo link dela
router.get('/public/u/:username/reviews/:id', publicLimiter, optionalAuth, validateNumericId(), async (req, res) => {
  try {
    res.status(STATUS.OK).json(await reviewService.getPublic(req.params.username, req.params.id, req.user?.id))
  } catch (error) {
    sendError(res, error, 'Erro ao carregar a resenha')
  }
})

// Página pública de uma lista (lista pública de biblioteca pública)
router.get('/public/u/:username/lists/:id', publicLimiter, validateNumericId(), async (req, res) => {
  try {
    res.status(STATUS.OK).json({ list: await listService.getPublic(req.params.username, Number(req.params.id)) })
  } catch (error) {
    sendError(res, error, 'Erro ao buscar lista pública')
  }
})

router.use(authenticateToken)

router.get('/', async (req, res) => {
  try {
    const userId = req.user.id
    const booksData = await libraryService.getAllBooksByUser(userId, req.query)
    res.status(STATUS.OK).json(booksData)
  } catch (error) {
    sendError(res, error, 'Erro ao listar biblioteca')
  }
})

// Séries do usuário (filtro e autocompletar). Antes de '/:id'.
router.get('/series', async (req, res) => {
  try {
    res.status(STATUS.OK).json(await libraryService.getSeries(req.user.id))
  } catch (error) {
    sendError(res, error, 'Erro ao listar séries')
  }
})

// Importar livros de um CSV (campo "file"): Goodreads ou o CSV exportado do Librishelf.
router.post('/import', uploadLimiter, handleUpload(csvUpload.single('file')), track('import.csv'), async (req, res) => {
  try {
    const summary = await dataService.importCsv(req.user.id, req.file?.buffer)
    res.status(STATUS.OK).json(summary)
  } catch (error) {
    sendError(res, error, 'Erro ao importar')
  }
})

// Importação em etapas (services/importService.js): arquivo → prévia → começar → relatório
const importRoute = (context, fn, status = STATUS.OK) => async (req, res) => {
  try {
    res.status(status).json(await fn(req))
  } catch (error) {
    sendError(res, error, context)
  }
}

router.get('/imports', importRoute('Erro ao listar importações', req => importService.list(req.user.id)))
router.post('/imports', uploadLimiter, handleUpload(csvUpload.single('file')), track('import.preview'),
  importRoute('Erro ao ler o arquivo', req => importService.createDraft(req.user.id, req.file)))
router.get('/imports/:id', validateNumericId(), importRoute('Erro ao abrir a importação',
  req => importService.get(req.user.id, Number(req.params.id))))
router.post('/imports/:id/preview', importPreviewLimiter, validateNumericId(), importRoute('Erro ao montar a prévia',
  req => importService.preview(req.user.id, Number(req.params.id), req.body ?? {})))
router.post('/imports/:id/start', uploadLimiter, validateNumericId(), track('import.csv'), importRoute('Erro ao começar a importação',
  req => importService.start(req.user.id, Number(req.params.id), req.body ?? {})))
router.delete('/imports/:id', validateNumericId(), importRoute('Erro ao apagar a importação',
  req => importService.remove(req.user.id, Number(req.params.id))))

// Ações em lote: { ids: [1, 2], action: 'status' | 'addTag' | 'removeTag' | 'delete', ... }
router.post('/batch', async (req, res) => {
  try {
    res.status(STATUS.OK).json(await libraryService.batchUpdate(req.user.id, req.body ?? {}))
  } catch (error) {
    sendError(res, error, 'Erro na ação em lote')
  }
})

router.get('/:id', validateNumericId(), async (req, res) => {
  try {
    const { id } = req.params
    // Escopado ao usuário logado: livro de outra pessoa responde 404, igual a inexistente.
    const book = await libraryService.getBookById(id, req.user.id)
    if (!book) return res.status(STATUS.NOT_FOUND).json(errorBody('Livro não encontrado.', 'BOOK_NOT_FOUND'))
    res.status(STATUS.OK).json(book)
  } catch (error) {
    sendError(res, error, 'Erro ao buscar livro')
  }
})

router.post('/', uploadLimiter, handleUpload(upload.single('coverImage')), track(req => (req.file ? 'cover.upload' : null)), track('book.add'), async (req, res) => {
  try {
    // Autores chegam como campo repetido (authors=A&authors=B) ou um só valor.
    const bookData = {
      ...libraryService.normalizeBookInput(req.body ?? {}),
      user_id: req.user.id
    }

    // Valida a imagem ANTES de criar o livro: com imagem inválida a resposta é
    // 400 e nada fica gravado (antes o livro ficava órfão e o usuário duplicava
    // ao tentar de novo).
    if (req.file && !(await isValidImage(req.file.buffer))) {
      return res.status(STATUS.BAD_REQUEST).json(errorBody('Arquivo enviado não é uma imagem válida.', 'IMAGE_INVALID'))
    }

    const newBookId = await libraryService.addNewBook(bookData)

    // Sem arquivo, mas com capa escolhida na busca por ISBN: o servidor baixa
    // do Open Library. Se falhar, o livro fica salvo sem capa.
    const olCoverId = Number(req.body?.olCoverId)
    if (!req.file && Number.isInteger(olCoverId) && olCoverId > 0) {
      try {
        const image = await fetchCover(olCoverId)
        if (image) {
          const coverVersion = await libraryService.storeCover(image, newBookId)
          return res.status(STATUS.CREATED).json({ bookId: newBookId, coverSaved: true, coverVersion })
        }
      } catch (coverError) {
        logger.warn('Capa do Open Library não foi salva', { bookId: newBookId, olCoverId, message: coverError.message })
      }
      return res.status(STATUS.CREATED).json({ bookId: newBookId, coverSaved: false })
    }

    if (req.file) {
      try {
        const coverVersion = await libraryService.storeCover(req.file.buffer, newBookId)
        return res.status(STATUS.CREATED).json({ bookId: newBookId, coverSaved: true, coverVersion })
      } catch (coverError) {
        // Imagem válida mas falhou ao gravar (disco, permissão): o livro fica
        // salvo sem capa e o cliente é avisado.
        logger.error('Livro criado, mas a capa não foi salva', { bookId: newBookId, message: coverError.message })
        return res.status(STATUS.CREATED).json({ bookId: newBookId, coverSaved: false })
      }
    }

    res.status(STATUS.CREATED).json({ bookId: newBookId, coverSaved: false })
  } catch (error) {
    sendError(res, error, 'Erro ao criar livro')
  }
})

router.put('/:id', validateNumericId(), async (req, res) => {
  try {
    const { id } = req.params
    const bookInfo = req.body ?? {}
    const userId = req.user.id

    await libraryService.updateBookDetails(id, userId, bookInfo)

    // Devolve o livro atualizado para o frontend trocar o item na lista sem
    // recarregar tudo.
    const book = await libraryService.getBookById(id, userId)
    res.status(STATUS.OK).json({ message: 'Livro atualizado com sucesso.', book })
  } catch (error) {
    sendError(res, error, 'Erro ao atualizar livro')
  }
})

router.post('/:id/cover', validateNumericId(), uploadLimiter, handleUpload(upload.single('coverImage')), track('cover.upload'), async (req, res) => {
  try {
    const { id } = req.params
    const userId = req.user.id

    if (!req.file) {
      return res.status(STATUS.BAD_REQUEST).json(errorBody('Nenhuma imagem enviada.', 'IMAGE_REQUIRED'))
    }

    await libraryService.checkBookOwnership(id, userId)

    // Versão nova da capa; a prévia da biblioteca pública (mosaico) também muda
    const coverVersion = await libraryService.storeCover(req.file.buffer, id)

    logger.info('Capa processada (jpg + avif)', { bookId: id, userId })

    res.status(STATUS.OK).json({ message: 'Capa atualizada com sucesso.', coverVersion })
  } catch (error) {
    sendError(res, error, 'Erro no upload de capa')
  }
})

router.delete('/:id', validateNumericId(), async (req, res) => {
  try {
    const { id } = req.params
    const userId = req.user.id

    await libraryService.deleteBook(id, userId)

    res.status(STATUS.NO_CONTENT).send()
  } catch (error) {
    sendError(res, error, 'Erro ao deletar livro')
  }
})

// Nota rápida direto no detalhe do livro, sem entrar em modo de edição.
router.patch('/:id/rating', validateNumericId(), async (req, res) => {
  try {
    const rating = await libraryService.setRating(req.params.id, req.user.id, req.body?.rating)
    res.status(STATUS.OK).json({ rating })
  } catch (error) {
    sendError(res, error, 'Erro ao salvar nota')
  }
})

router.patch('/:id/read', validateNumericId(), async (req, res) => {
  try {
    const userId = req.user.id
    const state = await libraryService.markBookAsRead(req.params.id, userId, req.body?.readDate)
    res.status(STATUS.OK).json({ message: 'Livro marcado como lido.', ...state })
  } catch (error) {
    sendError(res, error, 'Erro ao marcar livro como lido')
  }
})

router.delete('/:id/read', validateNumericId(), async (req, res) => {
  try {
    const userId = req.user.id
    const state = await libraryService.markBookAsUnread(req.params.id, userId)
    res.status(STATUS.OK).json({ message: 'Livro marcado como não lido.', ...state })
  } catch (error) {
    sendError(res, error, 'Erro ao marcar livro como não lido')
  }
})

// Status de leitura: { status: 'none' | 'want' | 'reading' | 'read', date?: 'YYYY-MM-DD' }
router.patch('/:id/status', validateNumericId(), async (req, res) => {
  try {
    const result = await libraryService.setReadingStatus(req.params.id, req.user.id, req.body?.status, req.body?.date)
    res.status(STATUS.OK).json(result)
  } catch (error) {
    sendError(res, error, 'Erro ao mudar o status de leitura')
  }
})

// --- Resenha do livro (pública ou para seguidores) ---

router.get('/:id/review', validateNumericId(), async (req, res) => {
  try {
    res.status(STATUS.OK).json({ review: await reviewService.getOwn(Number(req.params.id), req.user.id) })
  } catch (error) {
    sendError(res, error, 'Erro ao buscar resenha')
  }
})

// { body, hasSpoiler?, visibility?: 'public' | 'followers' }
router.put('/:id/review', validateNumericId(), async (req, res) => {
  try {
    res.status(STATUS.OK).json({ review: await reviewService.save(Number(req.params.id), req.user.id, req.body ?? {}) })
  } catch (error) {
    sendError(res, error, 'Erro ao salvar resenha')
  }
})

router.delete('/:id/review', validateNumericId(), async (req, res) => {
  try {
    await reviewService.remove(Number(req.params.id), req.user.id)
    res.status(STATUS.OK).json({ review: null })
  } catch (error) {
    sendError(res, error, 'Erro ao apagar resenha')
  }
})

// --- Leituras (histórico, releituras) e progresso ---

router.get('/:id/readings', validateNumericId(), async (req, res) => {
  try {
    res.status(STATUS.OK).json({ readings: await readingService.listReadings(Number(req.params.id), req.user.id) })
  } catch (error) {
    sendError(res, error, 'Erro ao listar leituras')
  }
})

// { startedOn?, finishedOn?, rating? } — sem finishedOn = leitura em andamento
router.post('/:id/readings', validateNumericId(), async (req, res) => {
  try {
    res.status(STATUS.CREATED).json(await readingService.addReading(Number(req.params.id), req.user.id, req.body ?? {}))
  } catch (error) {
    sendError(res, error, 'Erro ao registrar leitura')
  }
})

router.patch('/:id/readings/:readingId', validateNumericId(), validateNumericId('readingId'), async (req, res) => {
  try {
    res.status(STATUS.OK).json(await readingService.updateReading(Number(req.params.id), req.user.id, Number(req.params.readingId), req.body ?? {}))
  } catch (error) {
    sendError(res, error, 'Erro ao alterar leitura')
  }
})

router.delete('/:id/readings/:readingId', validateNumericId(), validateNumericId('readingId'), async (req, res) => {
  try {
    res.status(STATUS.OK).json(await readingService.deleteReading(Number(req.params.id), req.user.id, Number(req.params.readingId)))
  } catch (error) {
    sendError(res, error, 'Erro ao apagar leitura')
  }
})

router.get('/:id/updates', validateNumericId(), async (req, res) => {
  try {
    res.status(STATUS.OK).json({ updates: await readingService.listUpdates(Number(req.params.id), req.user.id) })
  } catch (error) {
    sendError(res, error, 'Erro ao listar comentários da leitura')
  }
})

router.delete('/:id/updates/:updateId', validateNumericId(), validateNumericId('updateId'), async (req, res) => {
  try {
    await readingService.deleteUpdate(Number(req.params.id), req.user.id, Number(req.params.updateId))
    res.status(STATUS.NO_CONTENT).send()
  } catch (error) {
    sendError(res, error, 'Erro ao excluir comentário da leitura')
  }
})

// { page?, percent?, totalPages?, comment?, hasSpoiler? } na leitura em andamento
router.patch('/:id/progress', validateNumericId(), async (req, res) => {
  try {
    res.status(STATUS.OK).json(await readingService.setProgress(Number(req.params.id), req.user.id, req.body ?? {}))
  } catch (error) {
    sendError(res, error, 'Erro ao salvar o progresso')
  }
})

export default router