import client, { requestAuth, translateApiError } from './fetchClient.js'
import i18n from '../i18n.js'
import { withMedia } from './appSession.js'
import { API_URL } from '../config/site.js'

const enc = encodeURIComponent

// Token dos links de e-mail: no cabeçalho, fora dos registros de acesso
const withLinkToken = token => ({ headers: { 'X-Link-Token': token } })

/**
 * Monta a query string repetindo o parâmetro para listas (author=A&author=B).
 * Nomes de autor e editora podem ter vírgula, então nunca são juntados com ",".
 */
function toQuery(params = {}) {
  const search = new URLSearchParams()

  for (const [key, value] of Object.entries(params)) {
    if (value === undefined || value === null || value === '') continue
    if (Array.isArray(value)) {
      value.forEach(item => search.append(key, item))
    } else {
      search.append(key, value)
    }
  }

  const query = search.toString()
  return query ? `?${query}` : ''
}

export default {
  // --- Auth / conta ---
  login(credentials) {
    return client.post('/auth/login', credentials)
  },

  logout() {
    return client.post('/auth/logout')
  },

  me() {
    return client.get('/auth/me')
  },

  /** → { available, code?, params?, error? } */
  checkUsername(name) {
    return client.get(`/auth/username-available${toQuery({ name })}`)
  },

  register(userData) {
    return client.post('/auth/register', userData)
  },

  /** Aceite de uma versão nova dos termos (a que o app mostrou). → { version, accepted, acceptedAt } */
  acceptTerms(version) {
    return client.post('/auth/me/terms', { version })
  },

  forgotPassword(email, locale) {
    return client.post('/auth/password/forgot', { email, locale })
  },

  resetPassword(token, newPassword) {
    return client.post('/auth/password/reset', { token, newPassword })
  },

  verifyEmail(token) {
    return client.post('/auth/email/verify', { token })
  },

  resendVerification(locale) {
    return client.post('/auth/email/verify/resend', { locale })
  },

  changePassword(currentPassword, newPassword) {
    return client.put('/auth/password', { currentPassword, newPassword })
  },

  /** Avisos por e-mail: { followEmails?, locale? } */
  setNotifications(prefs) {
    return client.patch('/auth/me/notifications', prefs)
  },

  /** Avisos no celular (só no app): { follows, loans } */
  getPushPreferences() {
    return client.get('/push')
  },

  savePushPreferences(changes) {
    return client.patch('/push', changes)
  },

  registerPushDevice(token, locale) {
    return client.put('/push/device', { token, locale })
  },

  /** Descadastro pelo link do e-mail (sem login). */
  unsubscribe(token) {
    return client.post('/email/unsubscribe', { token })
  },

  resubscribe(token) {
    return client.post('/email/resubscribe', { token })
  },

  /** Troca o e-mail (pede a senha atual); locale = idioma do e-mail de confirmação. */
  changeEmail(email, password, locale) {
    return client.patch('/auth/me/email', { email, password, locale })
  },

  changeUsername(username, password) {
    return client.patch('/auth/me/username', { username, password })
  },

  /** Exportação ('json' ou 'csv') → { blob, filename } */
  exportData(format = 'json') {
    return this.download(`/auth/me/export?format=${format}`, `librishelf.${format}`)
  },

  downloadBackup(id) {
    return this.download(`/backups/${id}/download`, `librishelf-backup-${id}.json.gz`)
  },

  /** Baixa um arquivo da API como Blob, com o nome que o servidor deu. */
  async download(endpoint, fallbackName, { headers } = {}) {
    const auth = requestAuth()
    const response = await fetch(`${API_URL}${endpoint}`, { ...auth, headers: { ...auth.headers, ...headers } })
    if (!response.ok) {
      let message = i18n.global.t('settings.exportFailed')
      try {
        const body = await response.json()
        message = translateApiError(body.code, body.params, body.error || message)
      } catch { /* corpo vazio */ }
      throw new Error(message)
    }
    const disposition = response.headers.get('Content-Disposition') || ''
    const filename = disposition.match(/filename="([^"]+)"/)?.[1] || fallbackName
    return { blob: await response.blob(), filename }
  },

  /** Importa um CSV do Goodreads ou do Librishelf. */
  importBooks(file) {
    const formData = new FormData()
    formData.append('file', file)
    return client.post('/library/import', formData)
  },

  /** Primeiros passos (pacote 42): { status, step, start, books, firstBooks, isPublic, vanguarda } */
  getOnboarding() {
    return client.get('/onboarding')
  },

  /** { status?: pending | skipped | done, step?: start | books | public | finish, start?: import | scan | search } */
  updateOnboarding(changes) {
    return client.patch('/onboarding', changes)
  },

  /** Qualquer combinação de { isPublic, showInCommunity, showActivity, allowIndexing }. */
  setPrivacy(settings) {
    return client.patch('/auth/me/visibility', settings)
  },

  deleteAccount(password) {
    return client.delete('/auth/me', { password })
  },

  // --- Livros ---
  getBooks(queryParams = {}, config = {}) {
    return client.get(`/library${toQuery(queryParams)}`, config)
  },

  getBookById(id) {
    return client.get(`/library/${id}`)
  },

  createBook(formData) {
    return client.post('/library', formData)
  },

  updateBook(id, bookData) {
    return client.put(`/library/${id}`, bookData)
  },

  deleteBook(id) {
    return client.delete(`/library/${id}`)
  },

  updateCover(id, formData) {
    return client.post(`/library/${id}/cover`, formData)
  },

  /** readDate: 'YYYY-MM-DD' no fuso da pessoa (padrão: hoje no servidor). */
  markAsRead(id, readDate) {
    return client.patch(`/library/${id}/read`, readDate ? { readDate } : undefined)
  },

  markAsUnread(id) {
    return client.delete(`/library/${id}/read`)
  },

  /** status: 'none' | 'want' | 'reading' | 'read'; date opcional ('YYYY-MM-DD', no fuso da pessoa). */
  setReadingStatus(id, status, date) {
    return client.patch(`/library/${id}/status`, date ? { status, date } : { status })
  },

  // --- Listas ---
  /** Minhas listas; com bookId, cada uma vem com hasBook. */
  getLists(bookId) {
    return client.get(`/lists${bookId ? `?book=${bookId}` : ''}`)
  },

  /** { title, description?, isPublic?, ranked?, bookId? } */
  /** → { starters: [{ id: 'want' | 'year', count, year? }] } */
  getListStarters() {
    return client.get('/lists/starters')
  },

  createList(list) {
    return client.post('/lists', list)
  },

  getList(id) {
    return client.get(`/lists/${id}`)
  },

  updateList(id, changes) {
    return client.patch(`/lists/${id}`, changes)
  },

  deleteList(id) {
    return client.delete(`/lists/${id}`)
  },

  addToList(id, bookId) {
    return client.post(`/lists/${id}/items`, { bookId })
  },

  removeFromList(id, bookId) {
    return client.delete(`/lists/${id}/items/${bookId}`)
  },

  /** Todos os livros da lista, na ordem nova. */
  reorderList(id, bookIds) {
    return client.put(`/lists/${id}/order`, { bookIds })
  },

  getPublicList(username, id) {
    return client.get(`/library/public/u/${enc(username)}/lists/${id}`)
  },

  /** Página pública de um livro: key = obra do Open Library ou ISBN-13. */
  getBookPage(key) {
    return client.get(`/library/public/books/${enc(key)}`)
  },

  /** → { review, indexable } */
  getPublicReview(username, id) {
    return client.get(`/library/public/u/${enc(username)}/reviews/${id}`)
  },

  // --- Resenhas ---
  getReview(bookId) {
    return client.get(`/library/${bookId}/review`)
  },

  /** { body, hasSpoiler, visibility: 'public' | 'followers' } */
  saveReview(bookId, review) {
    return client.put(`/library/${bookId}/review`, review)
  },

  deleteReview(bookId) {
    return client.delete(`/library/${bookId}/review`)
  },

  likeReview(reviewId, liked) {
    return liked ? client.post(`/reviews/${reviewId}/like`, {}) : client.delete(`/reviews/${reviewId}/like`)
  },

  // --- Posts da comunidade (type: review | list | read | update) ---
  /** → { event, comments } */
  getPost({ type, id }) {
    return client.get(`/posts/${type}/${id}`)
  },

  likePost({ type, id }, liked) {
    return liked ? client.post(`/posts/${type}/${id}/like`, {}) : client.delete(`/posts/${type}/${id}/like`)
  },

  addComment({ type, id }, { body, hasSpoiler }) {
    return client.post(`/posts/${type}/${id}/comments`, { body, hasSpoiler })
  },

  deleteComment(id) {
    return client.delete(`/posts/comments/${id}`)
  },

  /** kind: comment | update; reason: spoiler | offensive | spam | other */
  reportPost(kind, id, reason, note) {
    return client.post(`/posts/reports/${kind}/${id}`, { reason, note })
  },

  /** O que a pessoa escreveu ao atualizar a leitura do livro. */
  getReadingUpdates(bookId) {
    return client.get(`/library/${bookId}/updates`)
  },

  deleteReadingUpdate(bookId, id) {
    return client.delete(`/library/${bookId}/updates/${id}`)
  },

  adminCommentReports(status = 'open') {
    return client.get(`/admin/comment-reports${toQuery({ status })}`)
  },

  /** kind: comment | update; action: keep | hide */
  adminModerateComment(kind, id, action) {
    return client.post(`/admin/comments/${kind}/${id}/${action}`)
  },

  /** reason: 'spoiler' | 'offensive' | 'spam' | 'other' */
  reportReview(reviewId, reason, note) {
    return client.post(`/reviews/${reviewId}/report`, { reason, note })
  },

  // --- Foto de perfil ---
  /** blob já recortado (quadrado); visibility: everyone | followers | nobody */
  uploadAvatar(blob, visibility) {
    const formData = new FormData()
    formData.append('avatar', blob, 'avatar.jpg')
    if (visibility) formData.append('visibility', visibility)
    return client.put('/auth/me/avatar', formData)
  },

  removeAvatar() {
    return client.delete('/auth/me/avatar')
  },

  setAvatarVisibility(visibility) {
    return client.patch('/auth/me/avatar', { visibility })
  },

  /** reason: offensive | impersonation | spam | other */
  reportBio(username, reason, note) {
    return client.post(`/profile-page/u/${encodeURIComponent(username)}/bio/report`, { reason, note })
  },

  getProfilePage() {
    return client.get('/profile-page')
  },

  /** Visitas da página pública por dia (Pro: page_visits). */
  getPageVisits(days = 30) {
    return client.get(`/profile-page/visits${toQuery({ days })}`)
  },

  /**
   * Métricas da página pública (visit, share, invite_register, invite_login).
   * Nunca atrapalha a tela: erro aqui é ignorado.
   */
  trackPublicPage(username, event) {
    return client.post(`/public-metrics/u/${enc(username)}`, { event }).catch(() => {})
  },

  saveBio(bio) {
    return client.put('/profile-page/bio', { bio })
  },

  saveFavorites(bookIds) {
    return client.put('/profile-page/favorites', { bookIds })
  },

  adminBioReports(status = 'open') {
    return client.get(`/admin/bio-reports${toQuery({ status })}`)
  },

  adminModerateBio(userId, action) {
    return client.post(`/admin/bios/${userId}/${action}`)
  },

  reportAvatar(username, reason, note) {
    return client.post(`/avatars/${encodeURIComponent(username)}/report`, { reason, note })
  },

  getAvatarModeration(token) {
    return client.get('/moderation/avatar', withLinkToken(token))
  },

  /** A foto mesmo oculta (o token só vale para a versão denunciada) → Blob */
  async getAvatarModerationImage(token) {
    return (await this.download('/moderation/avatar/image', 'avatar.jpg', withLinkToken(token))).blob
  },

  /** action: keep | remove */
  moderateAvatarByLink(token, action) {
    return client.post(`/moderation/avatar/${action}`, {}, withLinkToken(token))
  },

  // Moderação pelo link do e-mail de denúncia (sem login)
  getModeration(token) {
    return client.get('/moderation/review', withLinkToken(token))
  },

  moderateReview(token, hide) {
    return client.post(`/moderation/review/${hide ? 'hide' : 'show'}`, {}, withLinkToken(token))
  },

  // --- Leituras (histórico) e progresso ---
  getReadings(id) {
    return client.get(`/library/${id}/readings`)
  },

  /** { startedOn?, finishedOn?, rating? } — sem finishedOn = em andamento. */
  addReading(id, reading) {
    return client.post(`/library/${id}/readings`, reading)
  },

  updateReading(id, readingId, fields) {
    return client.patch(`/library/${id}/readings/${readingId}`, fields)
  },

  deleteReading(id, readingId) {
    return client.delete(`/library/${id}/readings/${readingId}`)
  },

  /** { page?, percent?, totalPages? } → { reading, pageCount } */
  setProgress(id, progress) {
    return client.patch(`/library/${id}/progress`, progress)
  },

  getSeries() {
    return client.get('/library/series')
  },

  /** Ações em vários livros: { ids, action: 'status' | 'addTag' | 'removeTag' | 'delete', status?, date?, tag? } */
  batchBooks(body) {
    return client.post('/library/batch', body)
  },

  /** kind: 'author' | 'publisher' | 'tags'. Renomeia (um nome em from) ou mescla vários em `to`. */
  mergeNames(kind, from, to) {
    return client.post(`/${kind}/merge`, { from, to })
  },

  setRating(id, rating) {
    return client.patch(`/library/${id}/rating`, { rating })
  },

  // --- ISBN (Open Library, sempre via servidor) ---
  lookupIsbn(isbn, via, { signal } = {}) {
    return client.get(`/isbn/${enc(isbn)}${toQuery({ via })}`, { signal })
  },

  /** size 'M' = miniatura (lista da busca por título). */
  isbnCoverUrl(coverId, size) {
    return withMedia(`${API_URL}/isbn/cover/${coverId}${size === 'M' ? '?size=M' : ''}`)
  },

  /** Busca por título/autor no Open Library → { results, total }. */
  searchBooks(query, lang, { signal } = {}) {
    const params = new URLSearchParams({ q: query, lang: lang || 'pt' })
    return client.get(`/isbn/search?${params}`, { signal })
  },

  // --- Comunidade ---
  getBookCommunity(id) {
    return client.get(`/community/books/${id}`)
  },

  getPublicProfile(username) {
    return client.get(`/library/public/u/${enc(username)}/profile`)
  },

  findReaders(q = '') {
    return client.get(`/community/readers${toQuery({ q })}`)
  },

  /** Resenhas públicas recentes, no formato do feed (para o feed vazio). */
  getRecentReviews() {
    return client.get('/community/recent-reviews')
  },

  getRecommendations() {
    return client.get('/community/recommendations')
  },

  /** Copia um livro da comunidade para a minha estante como "Quero ler". */
  wantFromCommunity(bookId) {
    return client.post(`/community/books/${bookId}/want`)
  },

  // --- Seguir / feed ---
  /** kinds = 'all': inclui resenhas e listas públicas (o feed da Comunidade). */
  getFeed(page = 1, kinds) {
    return client.get(`/social/feed${toQuery({ page, kinds })}`)
  },

  /** → { items: [{ kind, at, unread, people, actors, post?, body? }] } */
  getActivity() {
    return client.get('/social/activity')
  },

  markActivitySeen() {
    return client.post('/social/activity/seen', {})
  },

  getConnections() {
    return client.get('/social/connections')
  },

  getPendingRequestsCount() {
    return client.get('/social/requests/count')
  },

  follow(username) {
    return client.post(`/social/follow/${enc(username)}`)
  },

  unfollow(username) {
    return client.delete(`/social/follow/${enc(username)}`)
  },

  getBlocked() {
    return client.get('/social/blocks')
  },

  block(username) {
    return client.post(`/social/blocks/${enc(username)}`)
  },

  unblock(username) {
    return client.delete(`/social/blocks/${enc(username)}`)
  },

  acceptRequest(username) {
    return client.post(`/social/requests/${enc(username)}/accept`)
  },

  rejectRequest(username) {
    return client.delete(`/social/requests/${enc(username)}`)
  },

  removeFollower(username) {
    return client.delete(`/social/followers/${enc(username)}`)
  },

  // --- Autores, editoras, categorias e painel ---
  getAuthors(publishers = []) {
    return client.get(`/author${toQuery({ publishers })}`)
  },

  getPublishers(authors = []) {
    return client.get(`/publisher${toQuery({ authors })}`)
  },

  getTags() {
    return client.get('/tags')
  },

  // Sem ano: o do aparelho (o servidor está em UTC; em 31/12 à noite já é o ano seguinte lá)
  getDashboardStats(year = new Date().getFullYear()) {
    return client.get(`/dashboard/stats${toQuery({ year })}`)
  },

  setReadingGoal(year, target) {
    return client.put('/dashboard/goal', { year, target })
  },

  deleteReadingGoal(year) {
    return client.delete(`/dashboard/goal/${year}`)
  },

  /** "Seu ano em livros" (retrospectiva do ano). */
  getYearInBooks(year) {
    return client.get(`/dashboard/year/${year}${toQuery({ current: new Date().getFullYear() })}`)
  },

  /** Todos os livros terminados no ano (escolher os da imagem dos stories). */
  getBooksOfYear(year) {
    return client.get(`/dashboard/year/${year}/books`)
  },

  // --- Backup automático (Pro); baixar é sempre permitido ---
  getBackups() {
    return client.get('/backups')
  },

  saveBackupSettings(changes) {
    return client.put('/backups/settings', changes)
  },

  requestBackup() {
    return client.post('/backups/run', {})
  },

  deleteBackup(id) {
    return client.delete(`/backups/${id}`)
  },

  // --- Personalização (Pro); voltar ao padrão é sempre permitido ---
  savePersonalization(changes) {
    return client.put('/personalization', changes)
  },

  resetPersonalization(item) {
    return client.delete(`/personalization/${item}`)
  },

  uploadProfileCoverImage(file) {
    const formData = new FormData()
    formData.append('image', file, file.name || 'capa.jpg')
    return client.put('/personalization/cover-image', formData)
  },

  getPersonalizationCovers() {
    return client.get('/personalization/covers')
  },

  // --- Coleção: empréstimos (grátis) e exemplar (Pro) ---
  getBookCollection(bookId) {
    return client.get(`/collection/books/${bookId}`)
  },

  getLoans(status = 'open') {
    return client.get(`/collection/loans${toQuery({ status })}`)
  },

  getCollectionSummary() {
    return client.get('/collection/summary')
  },

  lendBook(bookId, loan) {
    return client.post(`/collection/books/${bookId}/loan`, loan)
  },

  updateLoan(loanId, loan) {
    return client.patch(`/collection/loans/${loanId}`, loan)
  },

  returnLoan(loanId, returnedOn) {
    return client.post(`/collection/loans/${loanId}/return`, returnedOn ? { returnedOn } : {})
  },

  /** Desfaz a devolução. */
  reopenLoan(loanId) {
    return client.delete(`/collection/loans/${loanId}/return`)
  },

  deleteLoan(loanId) {
    return client.delete(`/collection/loans/${loanId}`)
  },

  setLoanReminder(loanId, remind) {
    return client.put(`/collection/loans/${loanId}/reminder`, { remind })
  },

  saveBookCopy(bookId, copy) {
    return client.put(`/collection/books/${bookId}/copy`, copy)
  },

  uploadCopyPhoto(bookId, file) {
    const formData = new FormData()
    formData.append('photo', file, file.name || 'foto.jpg')
    return client.post(`/collection/books/${bookId}/photos`, formData)
  },

  deleteCopyPhoto(bookId, photoId) {
    return client.delete(`/collection/books/${bookId}/photos/${photoId}`)
  },

  // --- Estatísticas avançadas (Pro) ---
  getProCompare(periods) {
    return client.get(`/dashboard/pro/compare${toQuery(periods)}`)
  },

  getProPace(year) {
    return client.get(`/dashboard/pro/pace${toQuery({ year })}`)
  },

  getProOverYears(dimension) {
    return client.get(`/dashboard/pro/over-years${toQuery({ dimension })}`)
  },

  getProChart(params) {
    return client.get(`/dashboard/pro/chart${toQuery(params)}`)
  },

  // --- Público ---
  getRandomCovers() {
    return client.get('/library/covers/random')
  },

  getPublicLibrary(username, params = {}) {
    return client.get(`/library/public/u/${enc(username)}${toQuery(params)}`)
  },

  getPublicBook(username, id) {
    return client.get(`/library/public/u/${enc(username)}/book/${id}`)
  },

  // --- Plano (Pro) ---
  getOffers() {
    return client.get('/plan/offers')
  },

  /** Landing: { slotsLeft } da Vanguarda (0 = acabou, null = sem limite) */
  getVanguardaSlots() {
    return client.get('/plan/vanguarda')
  },

  startTrial() {
    return client.post('/plan/trial', {})
  },

  checkout(offer) {
    return client.post('/plan/checkout', { offer })
  },

  /** Compra no iPhone: { accountToken } ou o motivo de não poder comprar agora */
  startApplePurchase() {
    return client.post('/plan/apple/start')
  },

  confirmApplePurchase(transactionId) {
    return client.post('/plan/apple/sync', { transactionId })
  },

  checkoutStatus(reference) {
    return client.get(`/plan/checkout/${encodeURIComponent(reference)}`)
  },

  syncCheckout(reference, paymentId) {
    return client.post(`/plan/checkout/${encodeURIComponent(reference)}/sync`, { paymentId })
  },

  cancelSubscription() {
    return client.post('/plan/subscription/cancel', {})
  },

  planPayments() {
    return client.get('/plan/payments')
  },

  /** Desistência da compra em até 7 dias → { refundedAt, plan, entitlementRevoked, subscriptionCanceled } */
  withdrawPayment(id) {
    return client.post(`/plan/payments/${id}/withdraw`, {})
  },

  // --- Importação em etapas ---
  importCreate(file) {
    const formData = new FormData()
    formData.append('file', file)
    return client.post('/library/imports', formData)
  },

  importPreview(id, mapping) {
    return client.post(`/library/imports/${id}/preview`, { mapping })
  },

  importStart(id, { includeWant, mapping }) {
    return client.post(`/library/imports/${id}/start`, { includeWant, mapping })
  },

  importStatus(id) {
    return client.get(`/library/imports/${id}`)
  },

  importList() {
    return client.get('/library/imports')
  },

  importDelete(id) {
    return client.delete(`/library/imports/${id}`)
  },

  // --- Área administrativa (só admin; as rotas pedem a senha a cada 30 min sem uso) ---
  adminSession() {
    return client.get('/admin/session')
  },

  adminUnlock(password) {
    return client.post('/admin/unlock', { password })
  },

  adminLock() {
    return client.post('/admin/lock', {})
  },

  adminStats() {
    return client.get('/admin/stats')
  },

  /** status: 'open' | 'hidden' | 'all' */
  adminReports(status = 'open') {
    return client.get(`/admin/reports${toQuery({ status })}`)
  },

  adminReview(id) {
    return client.get(`/admin/reviews/${id}`)
  },

  adminModerateReview(id, hide) {
    return client.post(`/admin/reviews/${id}/${hide ? 'hide' : 'show'}`, {})
  },

  /** Fotos de perfil denunciadas. status: 'open' | 'hidden' | 'all' */
  adminAvatarReports(status = 'open') {
    return client.get(`/admin/avatar-reports${toQuery({ status })}`)
  },

  adminAvatar(userId) {
    return client.get(`/admin/avatars/${userId}`)
  },

  /** action: keep | remove */
  adminModerateAvatar(userId, action) {
    return client.post(`/admin/avatars/${userId}/${action}`, {})
  },

  /** { q?, status?: 'all' | 'suspended', page?, limit? } */
  adminUsers(params = {}) {
    return client.get(`/admin/users${toQuery(params)}`)
  },

  adminSuspendUser(id, password, reason) {
    return client.post(`/admin/users/${id}/suspend`, { password, reason })
  },

  adminReactivateUser(id, password) {
    return client.post(`/admin/users/${id}/reactivate`, { password })
  },

  adminUser(id) {
    return client.get(`/admin/users/${id}`)
  },

  adminResendVerification(id) {
    return client.post(`/admin/users/${id}/resend-verification`, {})
  },

  adminUsage() {
    return client.get('/admin/usage')
  },

  adminPublicPages(days = 30) {
    return client.get(`/admin/public-pages${toQuery({ days })}`)
  },

  /** Cadastros por campanha (utm) nos últimos `days` dias (pacote 63). */
  adminCampaigns(days = 30) {
    return client.get(`/admin/campaigns${toQuery({ days })}`)
  },

  adminSystem() {
    return client.get('/admin/system')
  },

  adminEmailTest() {
    return client.post('/admin/email/test', {})
  },

  adminModerationInsights() {
    return client.get('/admin/moderation/insights')
  },

  adminActions(params = {}) {
    return client.get(`/admin/actions${toQuery(params)}`)
  },

  // Erros (pacote 37): { status: open|resolved|all, source, page, limit }
  adminErrors(params = {}) {
    return client.get(`/admin/errors${toQuery(params)}`)
  },

  adminResolveError(id) {
    return client.post(`/admin/errors/${id}/resolve`, {})
  },

  // Monetização: Pro de uma conta, pagamentos, ofertas, webhooks e fila
  adminUserBilling(id) {
    return client.get(`/admin/users/${id}/billing`)
  },

  adminGrantPro(id, { kind, days, note }) {
    return client.post(`/admin/users/${id}/pro`, { kind, days, note })
  },

  adminRevokePro(entitlementId, note = null) {
    return client.post(`/admin/entitlements/${entitlementId}/revoke`, { note })
  },

  adminPayments(params = {}) {
    return client.get(`/admin/payments${toQuery(params)}`)
  },

  adminRefundPayment(id, note = null) {
    return client.post(`/admin/payments/${id}/refund`, { note })
  },

  adminOffers() {
    return client.get('/admin/offers')
  },

  adminUpdateOffer(code, changes) {
    return client.patch(`/admin/offers/${encodeURIComponent(code)}`, changes)
  },

  adminWebhooks(params = {}) {
    return client.get(`/admin/webhooks${toQuery(params)}`)
  },

  adminReprocessWebhook(id) {
    return client.post(`/admin/webhooks/${id}/reprocess`, {})
  },

  adminJobs() {
    return client.get('/admin/jobs')
  }
}
