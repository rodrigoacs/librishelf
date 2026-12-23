<template>
  <div class="landing-shelf">
    <ul
      ref="list"
      class="books h-scroll"
      :aria-label="t('landing.shelf.label')"
      @keydown.right.prevent="move(1)"
      @keydown.left.prevent="move(-1)"
    >
      <li
        v-for="(book, index) in SHELF_BOOKS"
        :key="book.cover"
        class="slot"
        :class="{ lent: index === lent?.index }"
        :style="{ '--h': `${book.height}px`, '--ratio': book.ratio }"
      >
        <div
          v-if="index === lent?.index"
          class="slip"
        >
          <strong>{{ book.title }}</strong>
          <span>{{ t('landing.shelf.lentTo', { who: lent.loan.who }) }}</span>
          <dl>
            <div>
              <dt>{{ t('landing.shelf.since') }}</dt>
              <dd>{{ dayMonth(lent.loan.since, 'short') }}</dd>
            </div>
            <div>
              <dt>{{ t('landing.shelf.until') }}</dt>
              <dd>{{ dayMonth(lent.loan.until, 'short') }}</dd>
            </div>
          </dl>
          <span
            class="state"
            :class="{ late: lent.loan.lateDays }"
          >
            {{ lent.loan.lateDays ? t('landing.shelf.late', lent.loan.lateDays) : t('landing.shelf.onTime') }}
            <!-- Volta de caneta em cima do atraso -->
            <svg
              v-if="lent.loan.lateDays"
              viewBox="0 0 100 40"
              preserveAspectRatio="none"
              aria-hidden="true"
            >
              <path
                vector-effect="non-scaling-stroke"
                d="M14 9C40 0 88 1 96 17c6 15-30 21-54 20C16 36 0 28 4 17 8 8 34 3 66 5"
              />
            </svg>
          </span>
          <button
            type="button"
            class="back"
            :tabindex="index === current ? 0 : -1"
            @click="giveBack"
          >{{ t('landing.shelf.giveBack') }}</button>
        </div>
        <button
          v-else
          type="button"
          class="book"
          :tabindex="index === current ? 0 : -1"
          :aria-label="t('landing.shelf.lend', { title: book.title, author: book.author })"
          @click="lend(index)"
        >
          <LandingCover
            :book="book"
            :eager="index < 7"
          />
        </button>
      </li>
    </ul>
    <div
      class="plank"
      aria-hidden="true"
    ></div>
    <p
      class="hint"
      role="status"
    >{{ message || t('landing.shelf.hint') }}</p>
  </div>
</template>

<script setup>
import { nextTick, onMounted, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { useDateTag } from '../../composables/useDateTag.js'
import { exampleLoan } from '../../utils/landingDemo.js'
import { SHELF_BOOKS } from './shelfBooks.js'
import LandingCover from './LandingCover.vue'

/**
 * Estante do herói: tocar num livro o empresta (sai da estante e fica a
 * ficha) e "Devolver" desfaz. Uma parada só no Tab; as setas andam entre os
 * livros. É um exemplo: nada é gravado.
 */
const FIRST_LENT = 3

const { t } = useI18n()
const tag = useDateTag()
const list = ref(null)
const lent = ref({ index: FIRST_LENT, loan: exampleLoan(0) })
const current = ref(FIRST_LENT)
const message = ref('')
let turn = 1

const dayMonth = (date, month) => date.toLocaleDateString(tag.value, { day: 'numeric', month })

async function focusSlot(index, options) {
  current.value = index
  await nextTick()
  list.value.children[index].querySelector('button').focus(options)
}

function move(step) {
  const next = current.value + step
  // No largo só aparecem os livros que cabem: os escondidos não têm largura
  if (list.value.children[next]?.offsetWidth) focusSlot(next)
}

function lend(index) {
  const loan = exampleLoan(turn++)
  lent.value = { index, loan }
  // Mês por extenso: o abreviado em português termina em ponto, como a frase
  message.value = t('landing.shelf.lentStatus', { title: SHELF_BOOKS[index].title, who: loan.who, date: dayMonth(loan.until, 'long') })
  return focusSlot(index, { preventScroll: true })
}

function giveBack() {
  const { index } = lent.value
  lent.value = null
  message.value = t('landing.shelf.backStatus', { title: SHELF_BOOKS[index].title })
  return focusSlot(index, { preventScroll: true })
}

onMounted(() => {
  // No celular a ficha ficaria fora da vista: começa com ela no meio
  const { clientWidth, children } = list.value
  const { offsetLeft, offsetWidth } = children[FIRST_LENT]
  if (offsetLeft + offsetWidth > clientWidth) list.value.scrollLeft = offsetLeft - (clientWidth - offsetWidth) / 2
})
</script>

<style scoped>
/* Ficha de papel: as mesmas cores nos dois temas */
.landing-shelf {
  --paper: #f7f4ea;
  --ink: #1c1c1e;
  --pen: #b3261e;
}

.books {
  position: relative;
  display: flex;
  align-items: flex-end;
  justify-content: safe center;
  gap: var(--space-3);
  height: 17.5rem;
  margin: 0;
  padding: 0 var(--edge, var(--page-pad-x));
  list-style: none;
}

.slot {
  flex: none;
  width: calc(var(--h) * var(--ratio));
  height: var(--h);
}

.slot.lent {
  width: 11.75rem;
}

.book {
  display: block;
  width: 100%;
  height: 100%;
  padding: 0;
  border: 0;
  background: none;
  cursor: pointer;
  transition: transform var(--dur-medium) var(--ease-standard);
}

.book:hover {
  transform: translateY(calc(-1 * var(--space-2)));
}

/* Anel para dentro: a faixa rola e cortaria o de fora */
.book:focus-visible {
  outline: var(--focus-ring);
  outline-offset: -3px;
}

.slip {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  box-sizing: border-box;
  height: 100%;
  padding: var(--space-3) var(--space-4) var(--space-4);
  background: var(--paper);
  box-shadow: 0 0 0 1px rgba(28, 28, 30, 0.15), var(--shadow-2);
  color: var(--ink);
  font-size: var(--fs-footnote);
  line-height: 1.35;
  transform: rotate(-1.5deg);
  transform-origin: bottom;
  animation: drop var(--dur-long) var(--ease-enter) both;
}

.slip strong {
  font-family: var(--font-display);
  font-size: var(--fs-body);
  line-height: 1.15;
}

.slip dl {
  width: 100%;
  margin: var(--space-2) 0 0;
}

.slip dl > div {
  display: flex;
  justify-content: space-between;
  padding: var(--space-1) 0;
  border-top: 1px solid rgba(28, 28, 30, 0.2);
}

.slip dd {
  margin: 0;
  font-weight: 600;
}

.state {
  position: relative;
  padding: var(--space-1) 0;
  font-weight: 700;
}

.state.late {
  margin-left: var(--space-1);
  padding-inline: var(--space-2);
  color: var(--pen);
}

.state svg {
  position: absolute;
  inset: -2px -4px;
  width: calc(100% + 8px);
  height: calc(100% + 4px);
  overflow: visible;
  fill: none;
  stroke: var(--pen);
  stroke-width: 2;
  stroke-linecap: round;
}

.back {
  width: 100%;
  min-height: 2.75rem;
  margin-top: auto;
  border: 0;
  border-radius: var(--radius-md);
  background: var(--ink);
  color: var(--paper);
  font: inherit;
  font-weight: 600;
  cursor: pointer;
}

.back:focus-visible {
  outline: 3px solid var(--main-solid);
  outline-offset: 2px;
}

.plank {
  height: var(--space-3);
  border-top: 1px solid var(--border-hover);
  background: var(--bg-input);
}

.hint {
  margin: var(--space-3) 0 0;
  padding: 0 var(--edge, var(--page-pad-x));
  color: var(--text-secondary);
  font-size: var(--fs-subhead);
}

/* No largo a estante fica na largura do conteúdo, só com livros inteiros:
   6 a partir de 1024 px e 7 a partir de 1280 px (cabem com a ficha aberta) */
@media (min-width: 1024px) {
  .landing-shelf {
    margin-inline: var(--edge, 0px);
  }

  .books {
    justify-content: space-between;
    padding: 0;
    overflow: visible;
  }

  .slot {
    flex: 0 1 auto;
    min-width: 0;
  }

  .slot.lent {
    flex-shrink: 0;
    width: 11.25rem;
  }

  .slot:nth-child(n + 7) {
    display: none;
  }

  .hint {
    padding: 0;
  }
}

@media (min-width: 1280px) {
  .slot:nth-child(7) {
    display: block;
  }
}

@keyframes drop {
  from {
    opacity: 0;
    transform: translateY(calc(-1 * var(--space-8)));
  }
}

@media (prefers-reduced-motion: reduce) {
  .slip {
    animation: none;
  }

  .book {
    transition: none;
  }
}
</style>
