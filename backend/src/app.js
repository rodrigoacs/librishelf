import express from 'express'
import cors from 'cors'
import cookieParser from 'cookie-parser'

import libraryRoutes from './routes/library.js'
import authRoutes from './routes/auth.js'
import authorRoutes from './routes/author.js'
import publisherRoutes from './routes/publisher.js'
import tagsRoutes from './routes/tags.js'
import dashboardRoutes from './routes/dashboard.js'
import collectionRoutes from './routes/collection.js'
import personalizationRoutes from './routes/personalization.js'
import backupRoutes from './routes/backups.js'
import isbnRoutes from './routes/isbn.js'
import communityRoutes from './routes/community.js'
import socialRoutes from './routes/social.js'
import uploadsRoutes from './routes/uploads.js'
import avatarRoutes from './routes/avatars.js'
import profileCoverRoutes from './routes/profileCovers.js'
import profilePageRoutes from './routes/profilePage.js'
import metaRoutes from './routes/meta.js'
import emailRoutes from './routes/email.js'
import reviewRoutes from './routes/reviews.js'
import postRoutes from './routes/posts.js'
import moderationRoutes from './routes/moderation.js'
import listRoutes from './routes/lists.js'
import adminRoutes from './routes/admin.js'
import planRoutes from './routes/plan.js'
import webhookRoutes from './routes/webhooks.js'
import cspReportRoutes from './routes/cspReport.js'
import clientErrorRoutes from './routes/clientErrors.js'
import publicMetricsRoutes from './routes/publicMetrics.js'
import onboardingRoutes from './routes/onboarding.js'
import pushRoutes from './routes/push.js'
import errorHandler from './middlewares/errorHandler.js'
import { errorBody } from './utils/httpError.js'
import { corsFor } from './config/corsOptions.js'
import appClient from './middlewares/appClient.js'
import trustProxy from './config/trustProxy.js'

const app = express()

app.set('trust proxy', trustProxy)
app.disable('x-powered-by')

app.use(cors(corsFor))
app.use(appClient)
app.use(express.json())
app.use(cookieParser())

// Capas: só o dono, ou qualquer um quando a biblioteca é pública.
app.use('/uploads', uploadsRoutes)
app.use('/avatars', avatarRoutes)
app.use('/profile-covers', profileCoverRoutes)
app.use('/profile-page', profilePageRoutes)

app.use('/auth', authRoutes)
app.use('/library', libraryRoutes)
app.use('/author', authorRoutes)
app.use('/publisher', publisherRoutes)
app.use('/tags', tagsRoutes)
app.use('/dashboard', dashboardRoutes)
app.use('/collection', collectionRoutes)
app.use('/personalization', personalizationRoutes)
app.use('/backups', backupRoutes)
app.use('/isbn', isbnRoutes)
app.use('/community', communityRoutes)
app.use('/social', socialRoutes)
app.use('/meta', metaRoutes)
app.use('/email', emailRoutes)
app.use('/reviews', reviewRoutes)
app.use('/posts', postRoutes)
app.use('/moderation', moderationRoutes)
app.use('/lists', listRoutes)
app.use('/admin', adminRoutes)
app.use('/plan', planRoutes)
app.use('/onboarding', onboardingRoutes)
app.use('/push', pushRoutes)
app.use('/webhooks', webhookRoutes)
app.use('/csp-report', cspReportRoutes)
app.use('/client-errors', clientErrorRoutes)
app.use('/public-metrics', publicMetricsRoutes)
app.get('/ping', (req, res) => { res.json({ message: 'pong' }) })

// Rota inexistente: JSON com código, como todo erro da API (antes, HTML do Express)
app.use((req, res) => {
  res.status(404).json(errorBody('Rota não encontrada.', 'ROUTE_NOT_FOUND'))
})

app.use(errorHandler)

export default app
