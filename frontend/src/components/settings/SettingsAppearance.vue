<template>
  <!-- Aparência (grátis, neste aparelho): Tema (Automático, Claro, Escuro) e
       a cor de destaque. Paletas e cores extras do Pro ficam em
       Personalização. -->
  <SettingsGroup
    :title="t('settings.groups.appearance')"
    title-id="settings-group-appearance"
  >
    <SettingsRow
      :label="t('theme.title')"
      :value="t(`theme.${themeChoice}`)"
      icon="pi pi-moon"
      tone="dark"
      interactive
      @click="sheet = 'theme'"
    />
    <SettingsRow
      :label="t('theme.accentGroup')"
      :value="colorName(accentColor)"
      icon="pi pi-palette"
      tone="orange"
      interactive
      @click="sheet = 'accent'"
    />

    <template #after>
      <AppDialog
        :visible="sheet === 'theme'"
        size="sm"
        dialog-class="settings-sheet"
        :header="t('theme.title')"
        @update:visible="value => { if (!value) sheet = '' }"
      >
        <div class="sheet-stack">
          <div
            class="choice-list"
            role="radiogroup"
            :aria-label="t('theme.title')"
          >
            <button
              v-for="choice in THEME_CHOICES"
              :key="choice"
              type="button"
              role="radio"
              class="choice"
              :aria-checked="themeChoice === choice"
              @click="setTheme(choice)"
            >
              <span>{{ t(`theme.${choice}`) }}</span>
              <i
                v-if="themeChoice === choice"
                class="pi pi-check"
                aria-hidden="true"
              ></i>
            </button>
          </div>
          <p class="sheet-help">{{ t('theme.autoHelp') }}</p>
        </div>
      </AppDialog>

      <AppDialog
        :visible="sheet === 'accent'"
        size="sm"
        dialog-class="settings-sheet"
        :header="t('theme.accentGroup')"
        @update:visible="value => { if (!value) sheet = '' }"
      >
        <ColorDots
          :model-value="accentColor"
          :colors="ACCENT_COLORS"
          :label="t('theme.accentGroup')"
          @update:model-value="setAccent"
        />
      </AppDialog>
    </template>
  </SettingsGroup>
</template>

<script setup>
import { ref } from 'vue'
import { useI18n } from 'vue-i18n'
import SettingsGroup from './SettingsGroup.vue'
import SettingsRow from './SettingsRow.vue'
import AppDialog from '../ui/AppDialog.vue'
import ColorDots from '../ui/ColorDots.vue'
import { useColorName } from '../../composables/useColorName.js'
import { useTheme, ACCENT_COLORS } from '../../composables/useTheme.js'
import { THEME_CHOICES } from '../../utils/theme.js'

const { t } = useI18n()
const { themeChoice, accentColor, setTheme, setAccent } = useTheme()
const colorName = useColorName()
const sheet = ref('')
</script>

<style scoped>
.choice-list {
  overflow: hidden;
  border-radius: var(--radius-group);
  background: var(--bg-input);
}

.choice {
  display: flex;
  align-items: center;
  justify-content: space-between;
  width: 100%;
  min-height: 46px;
  padding: 0 var(--space-4);
  border: none;
  background: none;
  color: var(--text-primary);
  font: inherit;
  font-size: var(--fs-body);
  text-align: left;
  cursor: pointer;
}

.choice + .choice {
  border-top: 0.5px solid var(--separator);
}

.choice .pi {
  color: var(--main-color);
}

.choice:focus-visible {
  outline: var(--focus-ring);
  outline-offset: -2px;
}
</style>
