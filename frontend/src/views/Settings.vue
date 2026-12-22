<template>
  <!-- Conta: cada grupo é um componente em components/settings/, com as
       próprias folhas. A ordem aqui é a ordem na tela. No celular a tela abre
       como folha (alça, X, título no centro; arrastar para baixo fecha) e a
       barra de abas fica atrás. -->
  <div
    class="settings-shell"
    :class="{ 'as-sheet': phone }"
  >
    <div
      v-if="phone"
      class="sheet-backdrop"
      aria-hidden="true"
    ></div>
    <div
      ref="sheetEl"
      class="page settings-container"
      :class="{ dragging }"
      @pointerdown="phone && $event.pointerType === 'mouse' && drag.onPointerDown($event)"
    >
      <header
        v-if="phone"
        class="sheet-top"
      >
        <span
          class="sheet-handle"
          aria-hidden="true"
        ></span>
        <GlassButton
          icon="pi pi-times"
          class="sheet-close"
          :aria-label="t('common.close')"
          @click="close"
        />
        <h1
          class="sheet-title"
          tabindex="-1"
        >{{ t('settings.title') }}</h1>
      </header>
      <PageHeader
        v-else
        :title="t('settings.title')"
      />
      <div class="settings-content">
        <SettingsAccount />
        <SettingsAppearance />
        <SettingsProfilePage />
        <SettingsPlan />
        <SettingsPersonalization />
        <SettingsBackup />
        <SettingsPrivacy />
        <SettingsPush v-if="SettingsPush && PUSH_AVAILABLE" />
        <SettingsNotifications />
        <SettingsSecurity />
        <SettingsData />
        <SettingsDeleteAccount />
        <!-- Administração (só admin) e Sair, no fim -->
        <GroupedList
          :title="t('menu.logout')"
          hidden-title
        >
          <GroupedRow
            v-if="currentUser?.isAdmin"
            :label="t('menu.admin')"
            icon="pi pi-shield"
            tone="gray"
            :to="{ name: 'admin' }"
          />
          <GroupedRow
            :label="t('menu.logout')"
            danger
            interactive
            @click="signOut"
          />
        </GroupedList>
        <LegalLinks class="legal-links-row" />
      </div>
    </div>
  </div>
</template>

<script setup>
import { defineAsyncComponent, ref, watch, onBeforeUnmount, onMounted } from 'vue'
import { useRouter } from 'vue-router'
import { useI18n } from 'vue-i18n'
import PageHeader from '../components/ui/PageHeader.vue'
import GlassButton from '../components/ui/GlassButton.vue'
import GroupedList from '../components/ui/GroupedList.vue'
import GroupedRow from '../components/ui/GroupedRow.vue'
import LegalLinks from '../components/legal/LegalLinks.vue'
import SettingsAccount from '../components/settings/SettingsAccount.vue'
import SettingsAppearance from '../components/settings/SettingsAppearance.vue'
import SettingsProfilePage from '../components/settings/SettingsProfilePage.vue'
import SettingsPlan from '../components/settings/SettingsPlan.vue'
import SettingsPersonalization from '../components/settings/SettingsPersonalization.vue'
import SettingsBackup from '../components/settings/SettingsBackup.vue'
import SettingsPrivacy from '../components/settings/SettingsPrivacy.vue'
import SettingsNotifications from '../components/settings/SettingsNotifications.vue'
import SettingsSecurity from '../components/settings/SettingsSecurity.vue'
import SettingsData from '../components/settings/SettingsData.vue'
import SettingsDeleteAccount from '../components/settings/SettingsDeleteAccount.vue'
import { PUSH_AVAILABLE } from '../config/app.js'
import { currentUser } from '../services/session.js'
import { setTabBarHidden } from '../services/appNav.js'
import { useIsPhone } from '../composables/useIsPhone.js'
import { useDrag } from '../composables/useDrag.js'
import { useLogout } from '../composables/useLogout.js'
import { shouldComplete } from '../utils/motion.js'

// Só no app: o código dos avisos não entra no site (config/app.js)
const SettingsPush = import.meta.env.MODE === 'app'
  ? defineAsyncComponent(() => import('../components/settings/SettingsPush.vue'))
  : null

const { t } = useI18n()
const router = useRouter()
const phone = useIsPhone()
const signOut = useLogout()

// Folha no celular: a barra de abas fica atrás dela
watch(phone, value => setTabBarHidden('account-sheet', value), { immediate: true })
onBeforeUnmount(() => setTabBarHidden('account-sheet', false))

// Fechar volta para a tela de onde veio (o Início, pelo avatar); aberta por
// link direto, vai para o Início
function close() {
  if (router.options.history.state.back) router.back()
  else router.push({ name: 'home' })
}

// Arrastar para baixo (com a folha no topo) fecha; solta antes, ela volta
const sheetEl = ref(null)
const dragging = ref(false)

function setOffset(px) {
  if (sheetEl.value) sheetEl.value.style.transform = px > 0 ? `translate3d(0, ${px}px, 0)` : ''
}

// O toque vai por Touch Events (useDrag.bindTouch): a folha também rola
// (pan-y), e por Pointer Events o navegador cancelaria o arrasto
const drag = useDrag({
  axis: 'y',
  forwardOnly: true,
  // Só com a página no topo, fora de campos e controles próprios e fora das
  // folhas abertas por cima (o toque nelas sobe até aqui)
  canStart: event => phone.value && window.scrollY <= 0 && !event.target.closest?.('input, textarea, select, [role="slider"], dialog'),
  onStart: () => { dragging.value = true },
  onMove: distance => setOffset(Math.max(0, distance)),
  onEnd: ({ distance, velocity, cancelled }) => {
    dragging.value = false
    const done = !cancelled && distance > 0 && shouldComplete({ distance, velocity, size: window.innerHeight })
    if (done) close()
    else setOffset(0)
  }
})

let unbindTouch = null
onMounted(() => { unbindTouch = drag.bindTouch(sheetEl.value) })
onBeforeUnmount(() => unbindTouch?.())
</script>

<style scoped>
.settings-content {
  display: flex;
  flex-direction: column;
  gap: var(--space-5);
}

/* Termos de uso · Privacidade, no fim da Conta */
.legal-links-row {
  min-height: 44px;
  padding: 0 var(--space-4);
  color: var(--text-secondary);
  font-size: var(--fs-md);
}

@media (max-width: 639.98px) {
  .settings-content {
    gap: var(--space-4);
  }
}

/* Folha (celular): fundo escurecido em cima, cantos arredondados, alça e o
   X em vidro à esquerda com "Conta" no centro */
.as-sheet {
  position: relative;
  padding-top: calc(var(--safe-top, 0px) + var(--space-3));
}

.sheet-backdrop {
  position: fixed;
  inset: 0;
  background: rgba(0, 0, 0, 0.45);
}

.as-sheet .settings-container {
  position: relative;
  min-height: calc(100dvh - var(--safe-top, 0px) - var(--space-3));
  border-radius: var(--radius-lg) var(--radius-lg) 0 0;
  transition: transform var(--dur-medium) var(--ease-spring);
  touch-action: pan-y;
}

.as-sheet .settings-container.dragging {
  transition: none;
}

.sheet-top {
  position: relative;
  display: flex;
  align-items: center;
  justify-content: center;
  min-height: 44px;
  margin: 0 0 var(--space-5);
  padding-top: var(--space-5);
}

.sheet-handle {
  position: absolute;
  top: var(--space-2);
  left: 50%;
  width: 36px;
  height: 5px;
  border-radius: var(--radius-pill);
  background: var(--text-muted);
  opacity: 0.5;
  transform: translateX(-50%);
}

.sheet-close {
  position: absolute;
  left: 0;
}

.sheet-title {
  margin: 0;
  font-size: var(--fs-body);
  font-weight: 600;
}

@media (prefers-reduced-motion: reduce) {
  .as-sheet .settings-container {
    transition: none;
  }
}
</style>
