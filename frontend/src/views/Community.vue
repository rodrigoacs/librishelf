<template>
  <div class="page community-container">
    <PullRefresh :state="pull" />
    <PageHeader
      :title="t('communityView.title')"
      :subtitle="t('communityView.subtitle')"
      subtitle-wide
      divider
    >
      <!-- "Encontrar leitores" abre numa janela (folha no celular) -->
      <template #actions>
        <ActivityButton
          v-model:open="activityOpen"
          @followers="activeTab = 'followers'"
        />
        <PageAction
          :label="t('home.findReaders')"
          icon="pi pi-user-plus"
          round
          aria-haspopup="dialog"
          @click="discoverOpen = true"
        />
      </template>
    </PageHeader>
    <div class="community-content">

      <div
        v-if="!joined"
        class="notice join-notice"
        role="note"
      >
        <i
          class="pi pi-info-circle"
          aria-hidden="true"
        ></i>
        <span class="join-text">{{ t('communityView.join_text') }}</span>
        <AppButton
          :label="t('settings.community.toggle')"
          class="btn-sm btn-primary"
          :loading="joining"
          @click="askJoin"
        />
      </div>

      <AppTabs
        v-model="activeTab"
        :tabs="tabs"
        segmented
        :label="t('communityView.title')"
      />

      <section
        v-show="activeTab === 'feed'"
        id="panel-feed"
        role="tabpanel"
        aria-labelledby="tab-feed"
        class="panel"
      >
        <FollowRequests
          v-if="connections.requests.length"
          :people="connections.requests"
          :busy="busy"
          :expanded="route.query.tab === 'requests'"
          @accept="name => act(name, () => api.acceptRequest(name), 'communityView.accepted')"
          @reject="name => act(name, () => api.rejectRequest(name), 'communityView.rejected')"
        />
        <CommunityFeed
          ref="feed"
          @followed="onFollowed"
        />
      </section>

      <section
        v-show="activeTab === 'following'"
        id="panel-following"
        role="tabpanel"
        aria-labelledby="tab-following"
        class="panel"
      >
        <PeopleList
          v-bind="connectionsState"
          :people="connections.following"
          empty-icon="pi pi-users"
          :empty-title="t('communityView.no_following')"
          @retry="loadConnections()"
        >
          <template #meta="{ person }">
            <template v-if="person.status === 'pending'">{{ t('communityView.pending') }}</template>
          </template>
          <template #actions="{ person }">
            <AppButton
              :label="followLabel(person)"
              :aria-label="`${followLabel(person)} @${person.username}`"
              class="btn-sm btn-outlined"
              :class="{ 'btn-secondary': person.status }"
              :loading="busy === person.username"
              @click="toggleFollow(person, $event.currentTarget)"
            />
          </template>
        </PeopleList>
      </section>

      <section
        v-show="activeTab === 'followers'"
        role="tabpanel"
        aria-labelledby="tab-followers"
        id="panel-followers"
        class="panel"
      >
        <PeopleList
          v-bind="connectionsState"
          :people="connections.followers"
          empty-icon="pi pi-users"
          :empty-title="t('communityView.no_followers')"
          @retry="loadConnections()"
        >
          <template #actions="{ person }">
            <AppButton
              :label="t('communityView.remove')"
              class="btn-sm btn-outlined btn-danger"
              :loading="busy === person.username"
              @click="confirmRemove(person.username)"
            />
          </template>
        </PeopleList>
      </section>
    </div>

    <AppDialog
      v-model:visible="discoverOpen"
      :header="t('home.findReaders')"
    >
      <CommunityDiscover
        :active="discoverOpen"
        @followed="onFollowed"
      />
    </AppDialog>
  </div>
</template>

<script setup>
import { ref, computed, onMounted, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useI18n } from 'vue-i18n'
import { useToast } from '../services/toast.js'
import { useConfirm } from '../services/confirm.js'
import api from '../services/api.js'
import { focusNext } from '../utils/focusNext.js'
import { refreshPendingRequests } from '../services/social.js'
import { openPost, parsePostRef } from '../services/posts.js'
import { usePullToRefresh } from '../composables/usePullToRefresh.js'
import { onReturn } from '../composables/useKeptScreen.js'
import { useJoinCommunity } from '../composables/useJoinCommunity.js'
import PageHeader from '../components/ui/PageHeader.vue'
import PullRefresh from '../components/ui/PullRefresh.vue'
import AppTabs from '../components/ui/AppTabs.vue'
import AppButton from '../components/ui/AppButton.vue'
import AppDialog from '../components/ui/AppDialog.vue'
import PageAction from '../components/ui/PageAction.vue'
import ActivityButton from '../components/community/ActivityButton.vue'
import FollowRequests from '../components/community/FollowRequests.vue'
import CommunityFeed from '../components/community/CommunityFeed.vue'
import CommunityDiscover from '../components/community/CommunityDiscover.vue'
import PeopleList from '../components/community/PeopleList.vue'

const { t } = useI18n()
const toast = useToast()
const confirm = useConfirm()

const route = useRoute()
const router = useRouter()
// ?tab=requests (aviso do Início) abre o feed com os pedidos à mostra
const activeTab = ref('feed')
// ?tab=discover (link do Início) abre direto a janela de Encontrar leitores
const discoverOpen = ref(false)
// ?tab=activity (aviso no celular) abre os avisos
const activityOpen = ref(false)

function applyQueryTab() {
  const asked = route.query.tab
  if (asked) activeTab.value = ['following', 'followers'].includes(asked) ? asked : 'feed'
  if (asked === 'discover') discoverOpen.value = true
  if (asked === 'activity') activityOpen.value = true
  openAskedPost()
}

// ?post=review-12 (aviso no celular): abre os comentários do post. Sai da URL
// antes, para o voltar e o recarregar não abrirem de novo
async function openAskedPost() {
  const post = parsePostRef(route.query.post)
  if (!post) return
  await router.replace({ query: { ...route.query, post: undefined } })
  openPost(post)
}
applyQueryTab()
const feed = ref(null)
const connections = ref({ following: [], followers: [], requests: [] })
const connectionsLoading = ref(true)
const connectionsLoaded = ref(false)
const connectionsError = ref(false)
const busy = ref('')

// Os pedidos ficam em cima do feed, não numa aba
const tabs = computed(() => [
  { key: 'feed', label: t('communityView.tab_feed') },
  { key: 'following', label: t('communityView.tab_following') },
  { key: 'followers', label: t('communityView.tab_followers') }
])

// Seguindo, seguidores e pedidos carregam juntos (uma chamada só)
const connectionsState = computed(() => ({
  skeleton: connectionsLoading.value && !connectionsLoaded.value,
  error: connectionsError.value,
  retrying: connectionsLoading.value
}))

async function loadConnections({ silent = false } = {}) {
  connectionsLoading.value = true
  try {
    connections.value = await api.getConnections()
    connectionsLoaded.value = true
    connectionsError.value = false
  } catch {
    // Sem nada carregado: erro na própria aba (antes, só um toast e a aba
    // dizia "ninguém"); com dados na tela, mantém e avisa
    if (silent) return
    if (connectionsLoaded.value) toast.add({ severity: 'error', detail: t('communityView.load_error'), life: 4000 })
    else connectionsError.value = true
  } finally {
    connectionsLoading.value = false
  }
}

async function act(username, request, successKey) {
  busy.value = username
  try {
    await request()
    if (successKey) toast.add({ severity: 'success', detail: t(successKey, { name: username }), life: 3000 })
    await loadConnections()
    refreshPendingRequests({ force: true })
    feed.value.load()
  } catch (error) {
    toast.add({ severity: 'error', detail: error.message, life: 4000 })
  } finally {
    busy.value = ''
  }
}

function followLabel({ status }) {
  if (!status) return t('profile.follow')
  return status === 'pending' ? t('profile.cancel_request') : t('communityView.unfollow')
}

// Deixar de seguir vale na hora, sem perguntar: a pessoa continua na lista com
// "Seguir" no lugar, para desfazer, até a tela ser atualizada
async function toggleFollow(person, button) {
  const { username } = person
  busy.value = username
  try {
    if (person.status) {
      await api.unfollow(username)
      person.status = null
    } else {
      person.status = (await api.follow(username)).status
      toast.add({ severity: 'success', detail: t(person.status === 'accepted' ? 'discover.followed' : 'discover.requested', { name: username }), life: 3000 })
    }
    feed.value.load()
  } catch (error) {
    toast.add({ severity: 'error', detail: error.message, life: 4000 })
  } finally {
    busy.value = ''
    // Desabilitado enquanto carrega, o botão perde o foco do teclado
    if (document.activeElement === document.body) focusNext({ value: button })
  }
}

// Participar: diz o que passa a aparecer antes de ligar
const { joined, joining, setJoined } = useJoinCommunity()

function askJoin() {
  confirm.require({
    header: t('settings.community.toggle'),
    message: t('communityView.join_confirm'),
    icon: 'pi pi-users',
    acceptLabel: t('communityView.join'),
    rejectLabel: t('common.cancel'),
    rejectClass: 'btn-text btn-secondary',
    accept: join
  })
}

async function join() {
  try {
    await setJoined(true)
    toast.add({ severity: 'success', detail: t('settings.community.on'), life: 3000 })
  } catch (error) {
    toast.add({ severity: 'error', detail: error.message, life: 4000 })
  }
}

// Seguiu alguém: quem aceita na hora já tem o que mostrar no feed
function onFollowed() {
  loadConnections()
  if (discoverOpen.value) followedInDialog = true
}

let followedInDialog = false
watch(discoverOpen, open => {
  if (open || !followedInDialog) return
  followedInDialog = false
  feed.value?.load()
})

function confirmRemove(username) {
  confirm.require({
    message: t('communityView.remove_confirm', { name: username }),
    header: t('bookDialog.confirm'),
    icon: 'pi pi-exclamation-triangle',
    acceptClass: 'btn-danger',
    rejectClass: 'btn-text btn-secondary',
    acceptLabel: t('communityView.remove'),
    rejectLabel: t('common.cancel'),
    accept: () => act(username, () => api.removeFollower(username))
  })
}

// Puxar para atualizar (celular): feed, pedidos e quem segue
const pull = usePullToRefresh(async () => {
  await Promise.all([feed.value.load(), loadConnections()])
  refreshPendingRequests({ force: true })
})

// Voltou para a Comunidade, que ficou na memória: atualiza por trás
onReturn(() => {
  applyQueryTab()
  feed.value?.refresh()
  loadConnections({ silent: true })
  refreshPendingRequests({ force: true })
})

onMounted(async () => {
  await Promise.all([feed.value.load(), loadConnections()])
  refreshPendingRequests({ force: true })
})
</script>

<style scoped>
/* Visual do aviso em main.css (.notice) */
.notice {
  margin: 0 0 var(--space-5);
}

.join-notice {
  flex-wrap: wrap;
  align-items: center;
}

.join-text {
  flex: 1 1 14rem;
}

.panel {
  display: flex;
  flex-direction: column;
  gap: var(--space-4);
}
</style>
