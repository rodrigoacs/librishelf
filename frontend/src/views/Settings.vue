<template>
  <!-- Conta: o perfil em cima, a lista das seções e a seção aberta
       (?section=). No largo as duas ficam lado a lado; no celular a tela é uma
       folha (alça, X, arrastar para baixo fecha) e a seção entra no lugar da
       lista, com o voltar. Cada grupo é um componente em components/settings/. -->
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
          :icon="section ? 'pi pi-chevron-left' : 'pi pi-times'"
          class="sheet-close"
          :aria-label="section ? t('settings.back') : t('common.close')"
          @click="section ? backToList() : close()"
        />
        <h1
          ref="sheetTitle"
          class="sheet-title"
          tabindex="-1"
        >{{ section ? sectionTitle : t('settings.title') }}</h1>
      </header>
      <PageHeader
        v-else
        :title="t('settings.title')"
      />
      <div
        class="settings-content"
        :class="{ split: !phone }"
      >
        <SettingsProfileCard
          v-if="!phone || !section"
          class="settings-profile"
          @photo="changePhoto"
        />
        <div
          v-if="!phone || !section"
          class="settings-list"
        >
          <!-- Convidar os amigos num toque: por isso vem antes das seções -->
          <GroupedList>
            <GroupedRow
              :label="t('invite.action')"
              :help="t('invite.help')"
              icon="pi pi-share-alt"
              tone="blue"
              interactive
              no-chevron
              @click="invite"
            />
          </GroupedList>
          <SettingsMenu
            :current="phone ? '' : openSection"
            :single="!phone"
            @open="openAt"
          />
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
        <div
          v-if="openSection"
          class="settings-panel"
        >
          <div
            v-if="!phone || publicName"
            class="panel-head"
          >
            <h2
              v-if="!phone"
              ref="panelTitle"
              class="section-title"
              tabindex="-1"
            >{{ sectionTitle }}</h2>
            <router-link
              v-if="publicName"
              :to="{ name: 'public-library', params: { username: publicName } }"
              class="btn btn-secondary btn-sm"
            >
              {{ t('profilePage.view') }}
              <i
                class="pi pi-arrow-up-right"
                aria-hidden="true"
              ></i>
            </router-link>
          </div>
          <SettingsAccount
            v-if="openSection === 'profile'"
            v-model:photo-open="photoOpen"
          />
          <template v-else-if="openSection === 'public'">
            <SettingsProfilePage />
            <SettingsPrivacy />
          </template>
          <template v-else-if="openSection === 'appearance'">
            <SettingsAppearance />
            <SettingsPersonalization />
          </template>
          <template v-else-if="openSection === 'notifications'">
            <SettingsPush v-if="SettingsPush && PUSH_AVAILABLE" />
            <SettingsNotifications />
          </template>
          <SettingsPlan v-else-if="openSection === 'plan'" />
          <SettingsSecurity v-else-if="openSection === 'security'" />
          <template v-else>
            <SettingsData />
            <SettingsBackup />
            <SettingsDeleteAccount />
          </template>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup>
import { computed, defineAsyncComponent, nextTick, provide, ref, watch, onBeforeUnmount, onMounted } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useI18n } from 'vue-i18n'
import PageHeader from '../components/ui/PageHeader.vue'
import GlassButton from '../components/ui/GlassButton.vue'
import GroupedList from '../components/ui/GroupedList.vue'
import GroupedRow from '../components/ui/GroupedRow.vue'
import LegalLinks from '../components/legal/LegalLinks.vue'
import SettingsProfileCard from '../components/settings/SettingsProfileCard.vue'
import SettingsMenu from '../components/settings/SettingsMenu.vue'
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
import { useGoBack } from '../composables/useGoBack.js'
import { useInvite } from '../composables/useInvite.js'
import { useLogout } from '../composables/useLogout.js'
import { shouldComplete } from '../utils/motion.js'
import { sectionFromRoute } from '../utils/settingsSections.js'

// Só no app: o código dos avisos não entra no site (config/app.js)
const SettingsPush = import.meta.env.MODE === 'app'
  ? defineAsyncComponent(() => import('../components/settings/SettingsPush.vue'))
  : null

const { t } = useI18n()
const route = useRoute()
const router = useRouter()
const phone = useIsPhone()
const signOut = useLogout()
const invite = useInvite()

// Seção do endereço; no largo, sem nenhuma, o Perfil já aparece ao lado
const section = computed(() => sectionFromRoute(route))
const openSection = computed(() => section.value ?? (phone.value ? '' : 'profile'))
const sectionTitle = computed(() => (openSection.value ? t(`settings.sections.${openSection.value}`) : ''))
provide('settingsSectionTitle', sectionTitle)
const publicName = computed(() => (openSection.value === 'public' && currentUser.value?.isPublic ? currentUser.value.name : ''))

const sheetTitle = ref(null)
const panelTitle = ref(null)

// No celular cada seção é uma tela (o voltar do aparelho traz a lista); no
// largo só o painel ao lado muda
async function openAt(id) {
  const target = { name: 'settings', query: { section: id } }
  await (phone.value ? router.push(target) : router.replace(target))
  await nextTick()
  if (phone.value) window.scrollTo(0, 0)
  ;(phone.value ? sheetTitle : panelTitle).value?.focus({ preventScroll: true })
}

function backToList() {
  const list = router.resolve({ name: 'settings' }).fullPath
  if (router.options.history.state.back === list) router.back()
  else router.replace(list)
}

const photoOpen = ref(false)
function changePhoto() {
  photoOpen.value = true
  if (openSection.value !== 'profile') openAt('profile')
}

// Folha no celular: a barra de abas fica atrás dela
watch(phone, value => setTabBarHidden('account-sheet', value), { immediate: true })
onBeforeUnmount(() => setTabBarHidden('account-sheet', false))

// Fechar volta para a tela de onde veio (o Início, pelo avatar); aberta por
// link direto, vai para o Início
const close = useGoBack()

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
    if (!done) setOffset(0)
    else if (section.value) {
      setOffset(0)
      backToList()
    } else close()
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

.settings-list,
.settings-panel {
  display: flex;
  flex-direction: column;
  gap: var(--space-5);
  min-width: 0;
}

/* Largo: perfil em cima, a lista e a seção aberta lado a lado */
.split {
  display: grid;
  grid-template-columns: minmax(16rem, 21.25rem) minmax(0, 1fr);
  align-items: start;
  column-gap: var(--space-6);
}

.split .settings-profile {
  grid-column: 1 / -1;
}

.panel-head {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: var(--space-3);
  min-height: 44px;
}

.panel-head h2 {
  margin: 0;
}

.panel-head h2:focus {
  outline: none;
}

/* Termos de uso · Privacidade, no fim da lista */
.legal-links-row {
  min-height: 44px;
  padding: 0 var(--space-4);
  color: var(--text-secondary);
  font-size: var(--fs-md);
}

@media (max-width: 639.98px) {
  .settings-content,
  .settings-list,
  .settings-panel {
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
