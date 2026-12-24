<template>
  <!-- Avisos no celular (só no app das lojas) -->
  <SettingsGroup
    :title="t('settings.push.title')"
    title-id="settings-group-push"
    anchor="settings-push"
  >
    <SettingsRow
      v-if="status !== 'granted'"
      :label="t('settings.push.enable')"
      :help="status === 'denied' ? t('settings.push.denied') : t('settings.push.enableHelp')"
      icon="pi pi-bell"
      tone="red"
      :interactive="status === 'prompt'"
      :loading="asking"
      @click="enable"
    />
    <SettingsRow
      v-for="option in status === 'granted' && prefs ? OPTIONS : []"
      :key="option"
      :label="t(`settings.push.${option}`)"
      :help="t(`settings.push.${option}Help`)"
      :label-for="`settings-push-${option}`"
      :help-id="`settings-push-${option}-help`"
    >
      <template #trailing>
        <AppSwitch
          :input-id="`settings-push-${option}`"
          :model-value="prefs[option]"
          :disabled="saving"
          :aria-describedby="`settings-push-${option}-help`"
          @update:model-value="value => save(option, value)"
        />
      </template>
    </SettingsRow>
  </SettingsGroup>
</template>

<script setup>
import { onMounted, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import SettingsGroup from './SettingsGroup.vue'
import SettingsRow from './SettingsRow.vue'
import AppSwitch from '../ui/AppSwitch.vue'
import api from '../../services/api.js'
import { useToast } from '../../services/toast.js'
import { enablePush, pushStatus } from '../../services/native/push.js'

const OPTIONS = ['follows', 'activity', 'loans']

const { t } = useI18n()
const toast = useToast()

const status = ref('prompt')
const prefs = ref(null)
const asking = ref(false)
const saving = ref(false)

const fail = error => toast.add({ severity: 'error', detail: error.message })

async function enable() {
  if (status.value !== 'prompt') return
  asking.value = true
  try {
    status.value = await enablePush()
  } catch (error) {
    fail(error)
  } finally {
    asking.value = false
  }
}

async function save(option, value) {
  saving.value = true
  try {
    prefs.value = await api.savePushPreferences({ [option]: value })
  } catch (error) {
    fail(error)
  } finally {
    saving.value = false
  }
}

onMounted(async () => {
  try {
    [status.value, prefs.value] = await Promise.all([pushStatus(), api.getPushPreferences()])
  } catch (error) {
    fail(error)
  }
})
</script>
