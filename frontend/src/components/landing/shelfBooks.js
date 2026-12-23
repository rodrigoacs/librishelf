/**
 * Livros reais da estante da landing. cover: id da capa na Open Library e nome
 * do arquivo em assets/landing/covers/ (npm run landing:covers no e2e/).
 * height: altura na estante, em px (livros de verdade não são todos iguais);
 * ratio: largura / altura da capa.
 */
export const SHELF_BOOKS = Object.freeze([
  { cover: 12369648, title: 'Torto arado', author: 'Itamar Vieira Junior', height: 236, ratio: 0.66 },
  { cover: 12369845, title: 'A cabeça do santo', author: 'Socorro Acioli', height: 226, ratio: 0.668 },
  { cover: 15027388, title: 'O Hobbit', author: 'J.R.R. Tolkien', height: 244, ratio: 0.643 },
  { cover: 12769759, title: 'Quarto de despejo', author: 'Carolina Maria de Jesus', height: 230, ratio: 0.71 },
  { cover: 15089233, title: 'A hora da estrela', author: 'Clarice Lispector', height: 220, ratio: 0.682 },
  { cover: 13768105, title: 'Grande sertão: veredas', author: 'João Guimarães Rosa', height: 238, ratio: 0.695 },
  { cover: 12369775, title: 'Capitães da areia', author: 'Jorge Amado', height: 228, ratio: 0.668 },
  { cover: 15109351, title: 'A revolução dos bichos', author: 'George Orwell', height: 240, ratio: 0.67 },
  { cover: 12369684, title: 'Cem anos de solidão', author: 'Gabriel García Márquez', height: 232, ratio: 0.692 },
  { cover: 15167286, title: 'Dom Casmurro', author: 'Machado de Assis', height: 218, ratio: 0.652 },
  { cover: 12369687, title: 'Vidas secas', author: 'Graciliano Ramos', height: 230, ratio: 0.692 },
  { cover: 14631316, title: 'Tudo é rio', author: 'Carla Madeira', height: 234, ratio: 0.675 },
  { cover: 15774906, title: 'Duna', author: 'Frank Herbert', height: 242, ratio: 0.698 },
  { cover: 12769849, title: 'Kindred', author: 'Octavia E. Butler', height: 228, ratio: 0.652 }
])
