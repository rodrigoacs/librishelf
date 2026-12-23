/**
 * Livros reais da conta dos prints (landing, posts e lojas): edições em
 * português com a capa publicada na Open Library, conferidas uma a uma em
 * 2026-12-23. Do mais antigo na estante para o mais novo.
 *
 * cover: id da capa (https://openlibrary.org/dev/docs/api/covers)
 * read:  há quantos dias terminou · page: página atual de quem está lendo ·
 * want:  quero ler · nenhum dos três: só na estante
 *
 * Leitora, notas e datas são inventadas. Resenha não entra: opinião inventada
 * sobre livro real pareceria de verdade.
 */
const BR = 'Literatura brasileira'
const SCIFI = 'Ficção científica'
const CLASSIC = 'Clássico'
const FANTASY = 'Fantasia'
const TRANSLATED = 'Literatura estrangeira'
const ESSAY = 'Não ficção'

export const REAL_BOOKS = [
  { cover: 14849956, title: 'O Hobbit', author: 'J.R.R. Tolkien', publisher: 'HarperCollins', year: 2019, pages: 336, tag: FANTASY, read: 980, rating: 5 },
  { cover: 15283196, title: 'Macunaíma', author: 'Mário de Andrade', publisher: 'Nova Fronteira', year: 2013, pages: 240, tag: BR, read: 900, rating: 4 },
  { cover: 12369687, title: 'Vidas secas', author: 'Graciliano Ramos', publisher: 'Record', year: 2019, pages: 176, tag: BR, read: 860, rating: 5 },
  { cover: 12372777, title: 'O alquimista', author: 'Paulo Coelho', publisher: 'Paralela', year: 2017, pages: 208, tag: BR, read: 810, rating: 3 },
  { cover: 14540965, title: 'Sapiens', author: 'Yuval Noah Harari', publisher: 'Companhia das Letras', year: 2020, pages: 472, tag: ESSAY, read: 760, rating: 4 },
  { cover: 13666597, title: 'Dois irmãos', author: 'Milton Hatoum', publisher: 'Companhia das Letras', year: 2000, pages: 266, tag: BR, read: 700, rating: 5 },
  { cover: 12374535, title: 'O sol é para todos', author: 'Harper Lee', publisher: 'José Olympio', year: 2015, pages: 364, tag: TRANSLATED, read: 640, rating: 5 },
  { cover: 14631343, title: 'Memórias póstumas de Brás Cubas', author: 'Machado de Assis', publisher: 'Penguin-Companhia', year: 2014, pages: 368, tag: CLASSIC, read: 590, rating: 5 },
  { cover: 15138040, title: 'Olhai os lírios do campo', author: 'Erico Verissimo', publisher: 'Companhia das Letras', year: 2005, pages: 288, tag: BR, read: 540, rating: 4 },
  { cover: 12370331, title: 'O amor nos tempos do cólera', author: 'Gabriel García Márquez', publisher: 'Record', year: 2016, pages: 432, tag: TRANSLATED, read: 500, rating: 4 },
  { cover: 15249723, title: 'Crime e castigo', author: 'Fiódor Dostoiévski', publisher: 'Editora 34', year: 2016, pages: 592, tag: CLASSIC, read: 460, rating: 5 },
  { cover: 15156101, title: 'Quincas Borba', author: 'Machado de Assis', publisher: 'Principis', year: 2019, pages: 240, tag: CLASSIC, read: 420, rating: 4 },
  { cover: 15283986, title: 'Gabriela, cravo e canela', author: 'Jorge Amado', publisher: 'Companhia das Letras', year: 2008, pages: 424, tag: BR },
  { cover: 15162048, title: 'O pequeno príncipe', author: 'Antoine de Saint-Exupéry', publisher: 'Nova Leitura', year: 2025, pages: 96, tag: TRANSLATED, read: 345, rating: 4 },
  { cover: 12369735, title: 'Água viva', author: 'Clarice Lispector', publisher: 'Rocco', year: 2019, pages: 96, tag: BR, read: 322, rating: 4 },
  { cover: 12385395, title: 'O nome da rosa', author: 'Umberto Eco', publisher: 'Record', year: 2018, pages: 592, tag: TRANSLATED, read: 300, rating: 4 },
  { cover: 15283966, title: 'Dona Flor e seus dois maridos', author: 'Jorge Amado', publisher: 'Companhia das Letras', year: 2008, pages: 488, tag: BR },
  { cover: 9164825, title: 'O alienista', author: 'Machado de Assis', publisher: 'Antofágica', year: 2019, pages: 304, tag: CLASSIC, read: 268, rating: 5 },
  { cover: 10341811, title: 'Fahrenheit 451', author: 'Ray Bradbury', publisher: 'Biblioteca Azul', year: 2012, pages: 216, tag: SCIFI, read: 250, rating: 4 },
  { cover: 15088486, title: 'Orgulho e preconceito', author: 'Jane Austen', publisher: 'Penguin-Companhia', year: 2011, pages: 576, tag: CLASSIC, read: 226, rating: 5 },
  { cover: 14618040, title: 'Ensaio sobre a cegueira', author: 'José Saramago', publisher: 'Companhia das Letras', year: 2020, pages: 312, tag: TRANSLATED, read: 208, rating: 5 },
  { cover: 14928172, title: 'Frankenstein', author: 'Mary Shelley', publisher: 'Antofágica', year: 2023, pages: 328, tag: CLASSIC, read: 190, rating: 4 },
  { cover: 14636887, title: 'Ideias para adiar o fim do mundo', author: 'Ailton Krenak', publisher: 'Companhia das Letras', year: 2019, pages: 85, tag: ESSAY, read: 176, rating: 5 },
  { cover: 12369775, title: 'Capitães da areia', author: 'Jorge Amado', publisher: 'Companhia das Letras', year: 2008, pages: 280, tag: BR, read: 160, rating: 4 },
  { cover: 15136107, title: 'Véspera', author: 'Carla Madeira', publisher: 'Record', year: 2021, pages: 280, tag: BR, read: 146, rating: 4 },
  { cover: 12769849, title: 'Kindred', author: 'Octavia E. Butler', publisher: 'Morro Branco', year: 2019, pages: 432, tag: SCIFI, read: 130, rating: 5 },
  { cover: 9221228, title: 'A metamorfose', author: 'Franz Kafka', publisher: 'Antofágica', year: 2019, pages: 232, tag: CLASSIC, read: 112, rating: 4 },
  { cover: 15283051, title: 'Neuromancer', author: 'William Gibson', publisher: 'Aleph', year: 2003, pages: 320, tag: SCIFI, want: true },
  { cover: 11405157, title: 'O conto da aia', author: 'Margaret Atwood', publisher: 'Rocco', year: 2017, pages: 368, tag: SCIFI, read: 90, rating: 4 },
  { cover: 12769862, title: 'O avesso da pele', author: 'Jeferson Tenório', publisher: 'Companhia das Letras', year: 2020, pages: 192, tag: BR, read: 78, rating: 5 },
  { cover: 15204638, title: 'Um defeito de cor', author: 'Ana Maria Gonçalves', publisher: 'Record', year: 2006, pages: 951, tag: BR, want: true },
  { cover: 15129594, title: 'O Senhor dos Anéis: A Sociedade do Anel', author: 'J.R.R. Tolkien', publisher: 'HarperCollins', year: 2019, pages: 576, tag: FANTASY, want: true },
  { cover: 15017403, title: '1984', author: 'George Orwell', publisher: 'Aleph', year: 2021, pages: 400, tag: SCIFI, read: 64, rating: 5 },
  { cover: 14834499, title: 'Salvar o fogo', author: 'Itamar Vieira Junior', publisher: 'Todavia', year: 2023, pages: 320, tag: BR, want: true },
  { cover: 15167286, title: 'Dom Casmurro', author: 'Machado de Assis', publisher: 'Penguin-Companhia', year: 2016, pages: 400, tag: CLASSIC, read: 48, rating: 5 },
  { cover: 12769759, title: 'Quarto de despejo', author: 'Carolina Maria de Jesus', publisher: 'Ática', year: 2019, pages: 200, tag: BR, read: 36, rating: 5 },
  { cover: 13768105, title: 'Grande sertão: veredas', author: 'João Guimarães Rosa', publisher: 'Companhia de Bolso', year: 2021, pages: 560, tag: BR, want: true },
  { cover: 12369684, title: 'Cem anos de solidão', author: 'Gabriel García Márquez', publisher: 'Record', year: 2019, pages: 448, tag: TRANSLATED, want: true },
  { cover: 15109351, title: 'A revolução dos bichos', author: 'George Orwell', publisher: 'Aleph', year: 2021, pages: 160, tag: CLASSIC, read: 24, rating: 4 },
  { cover: 14631316, title: 'Tudo é rio', author: 'Carla Madeira', publisher: 'Record', year: 2021, pages: 210, tag: BR, read: 15, rating: 5 },
  { cover: 12369845, title: 'A cabeça do santo', author: 'Socorro Acioli', publisher: 'Companhia das Letras', year: 2014, pages: 176, tag: BR, want: true },
  { cover: 15089233, title: 'A hora da estrela', author: 'Clarice Lispector', publisher: 'Rocco', year: 2020, pages: 88, tag: BR, read: 6, rating: 5 },
  { cover: 15774906, title: 'Duna', author: 'Frank Herbert', publisher: 'Aleph', year: 2017, pages: 680, tag: SCIFI, page: 503 },
  { cover: 12369648, title: 'Torto arado', author: 'Itamar Vieira Junior', publisher: 'Todavia', year: 2019, pages: 264, tag: BR, page: 148 }
]

/** Listas da mesma conta (títulos dos livros, na ordem). */
export const REAL_LISTS = [
  { title: 'Brasileiros para reler', isPublic: true, books: ['Torto arado', 'A hora da estrela', 'Dom Casmurro', 'Vidas secas', 'Capitães da areia', 'Quarto de despejo'] },
  { title: 'Ficção científica', isPublic: true, books: ['Duna', 'Kindred', '1984', 'Fahrenheit 451', 'O conto da aia', 'Neuromancer'] },
  { title: 'Para ler nas férias', isPublic: false, books: ['Grande sertão: veredas', 'Cem anos de solidão', 'A cabeça do santo', 'Salvar o fogo'] }
]
