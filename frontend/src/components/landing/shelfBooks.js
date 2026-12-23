/**
 * Livros reais da landing. cover: id da capa na Open Library e nome do arquivo
 * em assets/landing/covers/ (npm run landing:covers no e2e/).
 * height: altura na estante, em px (livros de verdade não são todos iguais);
 * ratio: largura / altura da capa.
 */

/** Prateleira de cima do herói: os do momento. */
export const TRENDING_BOOKS = Object.freeze([
  { cover: 15774906, title: 'Duna', author: 'Frank Herbert', height: 240, ratio: 0.698 },
  { cover: 12370285, title: 'A canção de Aquiles', author: 'Madeline Miller', height: 228, ratio: 0.685 },
  { cover: 15283298, title: 'Neuromancer', author: 'William Gibson', height: 236, ratio: 0.675 },
  { cover: 15267548, title: 'É assim que acaba', author: 'Colleen Hoover', height: 230, ratio: 0.645 },
  { cover: 12390530, title: 'Corte de espinhos e rosas', author: 'Sarah J. Maas', height: 242, ratio: 0.698 },
  { cover: 15101574, title: 'O Silmarillion', author: 'J.R.R. Tolkien', height: 238, ratio: 0.63 },
  { cover: 12716038, title: 'Vermelho, branco e sangue azul', author: 'Casey McQuiston', height: 226, ratio: 0.668 }
])

/** Prateleira de baixo: os clássicos. */
export const CLASSIC_BOOKS = Object.freeze([
  { cover: 15167286, title: 'Dom Casmurro', author: 'Machado de Assis', height: 218, ratio: 0.65 },
  { cover: 15089233, title: 'A hora da estrela', author: 'Clarice Lispector', height: 222, ratio: 0.68 },
  { cover: 15027388, title: 'O Hobbit', author: 'J.R.R. Tolkien', height: 244, ratio: 0.642 },
  { cover: 12769759, title: 'Quarto de despejo', author: 'Carolina Maria de Jesus', height: 230, ratio: 0.708 },
  { cover: 13768105, title: 'Grande sertão: veredas', author: 'João Guimarães Rosa', height: 238, ratio: 0.695 },
  { cover: 8458608, title: 'Eu, robô', author: 'Isaac Asimov', height: 226, ratio: 0.665 },
  { cover: 15109351, title: 'A revolução dos bichos', author: 'George Orwell', height: 240, ratio: 0.665 }
])

/** Todos, com o que só aparece na prévia da página pública. */
export const LANDING_BOOKS = Object.freeze([
  { cover: 12369648, title: 'Torto arado', author: 'Itamar Vieira Junior', height: 236, ratio: 0.657 },
  ...TRENDING_BOOKS,
  ...CLASSIC_BOOKS
])
