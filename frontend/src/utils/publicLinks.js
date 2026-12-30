import { SITE_URL } from '../config/app.js'
import { slugify } from './slug.js'

/**
 * Endereços públicos para compartilhar. O ?ref= diz de que tipo de link veio
 * quem se cadastra depois (backend/src/utils/utm.js → REF_SOURCES); a página
 * tira da barra de endereço ao abrir.
 */
const link = (username, rest, ref) => `${SITE_URL}/u/${encodeURIComponent(username)}${rest}${rest.includes('?') ? '&' : '?'}ref=${ref}`

/** Convite para o Librishelf: a página inicial, que não é de ninguém. */
export const inviteLink = () => `${SITE_URL}/?ref=leitor-convite`

export const profileLink = username => link(username, '', 'leitor-perfil')
export const bookLink = (username, bookId) => link(username, `?book=${bookId}`, 'leitor-livro')
export const reviewLink = (username, reviewId) => link(username, `/reviews/${reviewId}`, 'leitor-resenha')
export const bookPageLink = ({ key, title }) => {
  const slug = slugify(title)
  return `${SITE_URL}/book/${key}${slug ? `/${slug}` : ''}?ref=leitor-pagina`
}
export const listLink = (username, { id, title }) => {
  const slug = slugify(title)
  return link(username, `/lists/${id}${slug ? `/${slug}` : ''}`, 'leitor-lista')
}
