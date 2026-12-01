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
        <div
          class="accent-dots"
          role="radiogroup"
          :aria-label="t('theme.accentGroup')"
        >
          <button
            v-for="color in ACCENT_COLORS"
            :key="color"
            type="button"
            role="radio"
            class="accent-dot"
            :class="{ active: accentColor === color }"
            :style="{ '--dot': `rgb(var(--${color}-solid-rgb))` }"
            :aria-label="colorName(color)"
            :aria-checked="accentColor === color"
            @click="setAccent(color)"
          ></button>
        </div>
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
import { useTheme, ACCENT_COLORS } from '../../composables/useTheme.js'
import { THEME_CHOICES } from '../../utils/theme.js'

const { t } = useI18n()
const { themeChoice, accentColor, setTheme, setAccent } = useTheme()
const sheet = ref('')

// "azul" → "Azul" (os nomes das cores também entram no meio de frases)
function colorName(color) {
  const name = t(`theme.colors.${color}`)
  return name.charAt(0).toLocaleUpperCase() + name.slice(1)
}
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

.choice:focus-visible,
.accent-dot:focus-visible {
  outline: var(--focus-ring);
  outline-offset: -2px;
}

.accent-dots {
  display: flex;
  flex-wrap: wrap;
  gap: var(--space-1);
}

/* Bolinha de 28 px num alvo de 44; a escolhida ganha um anel */
.accent-dot {
  width: 44px;
  height: 44px;
  border: none;
  border-radius: 50%;
  background: radial-gradient(circle closest-side, var(--dot) 13px, transparent 14px);
  cursor: pointer;
}

.accent-dot.active {
  background:
    radial-gradient(circle closest-side, var(--dot) 11px, transparent 11.5px, transparent 13px, var(--text-primary) 13.5px, var(--text-primary) 15px, transparent 15.5px);
}
</style>
