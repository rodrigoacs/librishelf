<template>
  <!-- Ano de publicação e ISBN do livro aberto -->
  <GroupedRow
    v-if="book.pubdate"
    :label="t('bookDialog.publishedLabel')"
    :value="String(book.pubdate.getFullYear())"
  />
  <GroupedRow
    v-if="book.isbn"
    label="ISBN"
    :value="book.isbn"
  />
</template>

<script setup>
import { useI18n } from 'vue-i18n'
import GroupedRow from '../ui/GroupedRow.vue'

defineProps({
  // Livro no formato do BookDialog (pubdate em Date)
  book: { type: Object, required: true }
})
const { t } = useI18n()
</script>
