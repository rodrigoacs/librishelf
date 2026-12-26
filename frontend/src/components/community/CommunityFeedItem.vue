<template>
  <!-- Texto da pessoa (resenha ou comentário ao atualizar a leitura): borrado
       se tiver spoiler, até tocar em "Contém spoiler: mostrar" -->
  <template v-if="text">
    <div class="feed-body">
      <div class="feed-head">
        <ReaderAvatar
          :username="item.username"
          :avatar="item.avatarVersion"
          size="feed"
        />
        <div class="feed-head-text">
          <p class="feed-text">
            <ReaderName
              :username="item.username"
              :is-public="item.isPublic"
            />
            {{ ' ' + t(TEXT_EVENTS[item.type]) + ' ' }}
            <router-link
              v-if="item.isPublic"
              :to="bookLink(book)"
              class="book-link"
            >{{ book.title }}</router-link>
            <strong
              v-else
              class="book-title"
            >{{ book.title }}</strong>
          </p>
          <p class="feed-meta">
            <StarRating
              v-if="item.type === 'review' && book.rating"
              :model-value="book.rating"
              size="sm"
              readonly
            />
            <span v-if="place">{{ place }} ·</span>
            <time :datetime="item.at">{{ ago }}</time>
          </p>
        </div>
        <BookCover
          :book-id="book.bookId"
          :version="book.coverVersion"
          :title="book.title"
          :author="book.authors"
          class="feed-cover head-cover"
          aria-hidden="true"
        />
      </div>
      <div
        class="feed-review"
        :class="{ concealed: spoilerHidden }"
      >
        <p
          ref="textEl"
          class="feed-review-text"
          tabindex="-1"
          :class="{ whole: opened }"
          :aria-hidden="spoilerHidden ? 'true' : undefined"
          :inert="spoilerHidden || undefined"
        >{{ text.body }}{{ text.truncated ? '…' : '' }}</p>
        <button
          v-if="spoilerHidden"
          type="button"
          class="spoiler-btn"
          @click="reveal"
        >
          <i
            class="pi pi-exclamation-triangle"
            aria-hidden="true"
          ></i>
          {{ t('review.showSpoiler') }}
        </button>
      </div>
      <button
        v-if="text.truncated && !spoilerHidden && currentUser"
        type="button"
        class="link-btn"
        @click="openPost(book.post)"
      >{{ t('review.readMore') }}</button>
      <PostActions
        v-if="book.post"
        :post="book.post"
        :opened="opened"
      >
        <IconButton
          v-if="opened && !book.post.mine"
          icon="pi pi-flag"
          :label="t(item.type === 'review' ? 'review.report' : 'comment.report')"
          title
          @click="emit('report')"
        />
      </PostActions>
    </div>
  </template>

  <!-- Listas públicas: quem criou e quando em cima; de cada lista, o nome em
       serifa, as capas em fila (numeradas se for ranking) e a quantidade.
       Várias no mesmo dia ficam lado a lado no mesmo cartão -->
  <template v-else-if="item.type === 'list'">
    <div class="feed-body">
      <div class="feed-head">
        <ReaderAvatar
          :username="item.username"
          :avatar="item.avatarVersion"
          size="feed"
        />
        <div class="feed-head-text">
          <p class="feed-text">
            <ReaderName
              :username="item.username"
              :is-public="item.isPublic"
            />
            {{ ' ' + t('communityView.event_list', { n: item.books.length }, item.books.length) }}
          </p>
          <p class="feed-meta">{{ ago }}</p>
        </div>
      </div>
      <div
        class="feed-lists"
        :class="{ several: item.books.length > 1 }"
      >
        <div
          v-for="entry in item.books.slice(0, LISTS_SHOWN)"
          :key="entry.list.id"
          class="feed-list-block"
        >
          <p class="list-title">
            <router-link
              v-if="item.isPublic"
              :to="{ name: 'public-list', params: { username: item.username, id: entry.list.id } }"
              class="list-link"
            >{{ entry.title }}</router-link>
            <strong
              v-else
              class="book-title"
            >{{ entry.title }}</strong>
          </p>
          <ol
            class="list-covers"
            :class="{ ranked: entry.list.ranked }"
          >
            <li
              v-for="listed in item.books.length > 1 ? entry.list.books.slice(0, COVERS_SHOWN) : entry.list.books"
              :key="listed.bookId"
            >
              <BookCover
                :book-id="listed.bookId"
                :version="listed.coverVersion"
                :title="listed.title"
                class="feed-cover"
              />
              <span
                v-if="entry.list.ranked"
                class="rank"
                aria-hidden="true"
              >{{ listed.position }}</span>
              <span class="sr-only">{{ listed.title }}</span>
            </li>
          </ol>
          <p class="feed-meta">{{ t('communityView.list_books', { n: entry.list.count }, entry.list.count) }}</p>
          <PostActions
            v-if="entry.post"
            :post="entry.post"
            :opened="opened"
          />
        </div>
      </div>
      <p
        v-if="item.books.length > LISTS_SHOWN"
        class="feed-meta"
      >{{ t('communityView.and_more', { n: item.books.length - LISTS_SHOWN }) }}</p>
    </div>
  </template>

  <!-- Leu ou adicionou: um livro ou vários juntos -->
  <template v-else>
    <ReaderAvatar
      :username="item.username"
      :avatar="item.avatarVersion"
      :badge="item.type === 'read' ? 'pi pi-check' : 'pi pi-plus'"
    />
    <div class="feed-body">
      <p class="feed-text">
        <ReaderName
          :username="item.username"
          :is-public="item.isPublic"
        />
        <template v-if="item.books.length === 1">
          {{ ' ' + (item.type === 'read' ? t(book.reread ? 'communityView.event_reread' : 'communityView.event_read') : t('communityView.event_added')) + ' ' }}
          <router-link
            v-if="item.isPublic"
            :to="bookLink(book)"
            class="book-link"
          >{{ book.title }}</router-link>
          <strong
          v-else
          class="book-title"
        >{{ book.title }}</strong>
        </template>
        <template v-else>
          {{ ' ' + t(item.type === 'read' ? 'communityView.event_read_many' : 'communityView.event_added_many', { n: item.books.length }) }}
        </template>
      </p>
      <p
        v-if="item.books.length === 1"
        class="feed-meta"
      >
        <span v-if="book.authors">{{ book.authors }}</span>
        <StarRating
          v-if="item.type === 'read' && book.rating"
          :model-value="book.rating"
          size="sm"
          readonly
          class="feed-rating"
        />
      </p>
      <p
        v-else
        class="feed-meta many"
      >
        <span
          v-for="(entry, index) in item.books.slice(0, MANY_SHOWN)"
          :key="entry.bookId"
          class="many-item"
        ><router-link
            v-if="item.isPublic"
            :to="bookLink(entry)"
            class="book-link small"
          >{{ entry.title }}</router-link><template v-else>{{ entry.title }}</template>{{ manySeparator(index) }}</span>
        <!-- O espaço antes de "e mais" vem do separador acima: espaço solto no
             começo do <span> o compilador do Vue descarta -->
        <span v-if="item.books.length > MANY_SHOWN">{{ t('communityView.and_more', { n: item.books.length - MANY_SHOWN }) }}</span>
      </p>
      <PostActions
        v-if="book.post && item.books.length === 1"
        :post="book.post"
        :opened="opened"
      />
    </div>
    <div
      class="feed-covers"
      :class="{ stack: item.books.length > 1 }"
      aria-hidden="true"
    >
      <BookCover
        v-for="entry in item.books.slice(0, COVERS_SHOWN)"
        :key="entry.bookId"
        :book-id="entry.bookId"
        :version="entry.coverVersion"
        :title="entry.title"
        :author="entry.authors"
        class="feed-cover"
      />
    </div>
  </template>
</template>

<script setup>
// Conteúdo de um evento do feed (o <li> é do CommunityFeed): resenha,
// comentário da leitura, lista pública ou "leu/adicionou" um ou vários livros (agrupados por groupFeed).
import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import StarRating from '../StarRating.vue'
import ReaderName from '../ReaderName.vue'
import ReaderAvatar from '../ReaderAvatar.vue'
import BookCover from '../BookCover.vue'
import IconButton from '../form/IconButton.vue'
import PostActions from './PostActions.vue'
import { openPost } from '../../services/posts.js'
import { currentUser } from '../../services/session.js'
import { focusNext } from '../../utils/focusNext.js'
import { progressText } from '../../utils/readingProgress.js'
import { timeAgo } from '../../utils/relativeTime.js'

const props = defineProps({
  item: { type: Object, required: true },
  // Textos com spoiler que a pessoa já mandou mostrar ("review:12")
  shownSpoilers: { type: Set, required: true },
  // Na janela do post: texto inteiro e denunciar à mão
  opened: { type: Boolean, default: false }
})

const emit = defineEmits(['reveal', 'report'])

const { t, locale } = useI18n()

const TEXT_EVENTS = { review: 'communityView.event_review', update: 'communityView.event_update' }
const MANY_SHOWN = 3
const COVERS_SHOWN = 3
const LISTS_SHOWN = 4

const book = computed(() => props.item.books[0])
// "há 2 horas" (cartões de texto e de lista)
const ago = computed(() => (props.item.at ? timeAgo(props.item.at, { locale: locale.value }) : ''))
// O que a pessoa escreveu: event.review ou event.update
const text = computed(() => book.value[props.item.type === 'update' ? 'update' : 'review'])
const spoilerKey = computed(() => `${props.item.type}:${text.value?.id}`)
const spoilerHidden = computed(() => Boolean(text.value?.hasSpoiler) && !props.shownSpoilers.has(spoilerKey.value))
const place = computed(() => (props.item.type === 'update' ? progressText(text.value, t) : ''))

// O botão sai da tela ao mostrar: o foco segue no texto
const textEl = ref(null)
function reveal() {
  emit('reveal', spoilerKey.value)
  focusNext(textEl)
}

function bookLink(entry) {
  return { name: 'public-library', params: { username: props.item.username }, query: { book: entry.bookId } }
}

// Entre os livros mostrados, vírgula; depois do último, espaço se vier "e mais N"
function manySeparator(index) {
  const shown = Math.min(props.item.books.length, MANY_SHOWN)
  if (index < shown - 1) return ', '
  return props.item.books.length > MANY_SHOWN ? ' ' : ''
}
</script>

<style scoped>
/* .feed-body e a linha (.feed-item) estão no CommunityFeed, que usa os dois
   também no esqueleto */
.feed-covers {
  display: flex;
  flex-shrink: 0;
}

.feed-cover {
  width: 48px;
  box-shadow: var(--shadow-2);
}

/* Vários livros: capas sobrepostas, como uma pilha */
.feed-covers.stack .feed-cover + .feed-cover {
  margin-left: -22px;
}

.feed-covers.stack .feed-cover {
  border: 2px solid var(--bg-app);
}

.feed-cover :deep(.title) {
  font-size: 0;
}

.feed-text {
  margin: 0;
  color: var(--text-primary);
  line-height: 1.45;
}

.feed-meta {
  margin: 0.2rem 0 0;
  color: var(--text-secondary);
  font-size: var(--fs-sm);
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: var(--space-1);
}

/* Cartão de lista: avatar de 32 px, "@usuario criou uma lista" e "há 2
   horas" em cima; o nome da lista em serifa 19 */
.feed-head {
  display: flex;
  align-items: center;
  gap: var(--space-3);
}

.feed-head-text {
  flex: 1;
  min-width: 0;
}

.head-cover {
  flex: none;
  align-self: flex-start;
}

.feed-review-text.whole {
  display: block;
  overflow: visible;
  white-space: pre-line;
}

.feed-head .feed-meta {
  margin: 0;
  font-size: var(--fs-footnote);
}

.list-title {
  margin: var(--space-3) 0 0;
  font-family: var(--font-display);
  font-size: 1.1875rem;
  font-weight: 700;
  line-height: 1.25;
  overflow-wrap: anywhere;
}

.list-link {
  color: var(--text-primary);
  text-decoration: none;
}

.list-link:hover {
  color: var(--main-color);
  text-decoration: underline;
}

.list-covers {
  display: flex;
  gap: var(--space-3);
  margin: var(--space-3) 0 0;
  padding: 8px 8px 0 0;
  list-style: none;
  overflow: hidden;
}

.feed-lists.several {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(100%, 9rem), 1fr));
  gap: 0 var(--space-4);
}

.feed-list-block {
  display: flex;
  flex-direction: column;
  min-width: 0;
}

/* Título em uma ou duas linhas: as capas ficam alinhadas embaixo */
.feed-list-block .list-covers {
  margin-top: auto;
  padding-top: var(--space-3);
}

.feed-lists .feed-meta {
  margin-top: var(--space-2);
}

.feed-lists.several .list-title {
  font-size: var(--fs-body);
}

@media (max-width: 639.98px) {
  .several .list-covers {
    gap: 0;
  }

  .several .list-covers li + li {
    margin-left: -8px;
  }

  .several .list-covers li .rank {
    right: auto;
    left: 2px;
  }
}

.feed-rating {
  margin-left: var(--space-2);
}

/* Título do livro em serifa forte (o @nome já é o link colorido); sem
   link (leitor privado), o mesmo texto num <strong> */
.book-link,
.book-title {
  color: var(--text-primary);
  font-family: var(--font-display);
  text-decoration: none;
  font-weight: 600;
}

.book-link:hover {
  color: var(--main-color);
  text-decoration: underline;
}

.feed-meta.many {
  display: block;
}

.many-item {
  white-space: normal;
}

.book-link.small {
  font-weight: 500;
  color: var(--text-secondary);
}

.feed-review {
  position: relative;
  margin-top: var(--space-2);
}

.feed-review-text {
  display: -webkit-box;
  margin: 0;
  overflow: hidden;
  color: var(--text-primary);
  line-height: 1.5;
  -webkit-line-clamp: 4;
  -webkit-box-orient: vertical;
  user-select: text;
}

.feed-review-text:focus:not(:focus-visible) {
  outline: none;
}

.feed-review-text:focus-visible {
  outline: var(--focus-ring);
  outline-offset: var(--focus-offset);
  border-radius: var(--radius-sm);
}

.feed-review.concealed .feed-review-text {
  filter: blur(6px);
  opacity: 0.55;
  user-select: none;
}

.spoiler-btn {
  position: absolute;
  inset: 0;
  margin: auto;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: var(--space-2);
  width: fit-content;
  height: fit-content;
  min-height: 44px;
  padding: 0 var(--space-4);
  border: 1px solid var(--border-color);
  border-radius: var(--radius-pill);
  background: var(--bg-input);
  color: var(--text-primary);
  font: inherit;
  font-size: var(--fs-sm);
  font-weight: 600;
  cursor: pointer;
}

.spoiler-btn .pi {
  color: var(--warning);
}

.list-covers li {
  position: relative;
  flex: 0 0 auto;
}

/* Capas de 52 × 78 */
.list-covers .feed-cover {
  width: 52px;
}

.rank {
  position: absolute;
  top: -6px;
  right: -6px;
  display: grid;
  place-items: center;
  min-width: 20px;
  height: 20px;
  padding: 0 4px;
  border-radius: var(--radius-pill);
  background: var(--main-solid);
  color: var(--on-main);
  font-size: var(--fs-2xs);
  font-weight: 700;
  box-shadow: 0 0 0 2px var(--bg-panel);
}

.list-covers li:first-child .rank {
  right: -4px;
}
</style>
