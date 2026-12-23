<template>
  <AuthLayout
    :subtitle="t('login.header')"
  >
    <div class="header">
      <h1>{{ t('login.welcome') }}</h1>
    </div>

    <form
      @submit.prevent="handleLogin"
      class="auth-form"
      novalidate
    >
      <div class="field">
        <TextField
          id="login-user"
          v-model="username"
          :label="t('login.user')"
          :hint="t('login.userHint')"
          autocomplete="username"
          :input-attrs="{ autocapitalize: 'none', spellcheck: 'false' }"
        />
      </div>

      <div class="field">
        <PasswordField
          id="login-password"
          v-model="password"
          :label="t('login.password')"
          autocomplete="current-password"
        />
      </div>

      <AppButton
        type="submit"
        :label="t('login.login')"
        class="btn-primary w-full btn-lg"
        :loading="loading"
      />
      <router-link
        :to="{ name: 'forgot-password' }"
        class="link-btn tall forgot-link"
      >{{ t('login.forgot') }}</router-link>
    </form>

    <div class="signup">
      <p>{{ t('login.newUser') }}</p>
      <router-link
        :to="{ name: 'register', query: route.query }"
        class="btn btn-secondary btn-outlined w-full signup-link"
      >{{ t('login.createAccount') }}</router-link>
    </div>

    <div class="footer">
      <LegalLinks class="muted-link" />
    </div>
  </AuthLayout>
</template>

<script setup>
import PasswordField from '../components/form/PasswordField.vue'
import TextField from '../components/form/TextField.vue'
import { ref } from 'vue'
import { useRouter, useRoute } from 'vue-router'
import { useToast } from '../services/toast.js'
import AppButton from '../components/ui/AppButton.vue'
import { useI18n } from 'vue-i18n'
import AuthLayout from '../components/AuthLayout.vue'
import { login } from '../services/session.js'
import { safeRedirect } from '../router/index.js'
import LegalLinks from '../components/legal/LegalLinks.vue'

const { t } = useI18n()
const router = useRouter()
const route = useRoute()
const toast = useToast()

const username = ref('')
const password = ref('')
const loading = ref(false)

async function handleLogin() {
  if (!username.value.trim() || !password.value) {
    toast.add({ severity: 'warn', detail: t('login.fillFields'), life: 3000 })
    return
  }

  loading.value = true

  try {
    await login({ username: username.value.trim(), password: password.value })

    // Sem toast de boas-vindas: a tela de Início já mostra que entrou
    router.replace(safeRedirect(route.query.redirect))
  } catch (error) {
    // 401 = credenciais; qualquer outro (429 do rate limit, 5xx) mostra a
    // mensagem do servidor em vez de "credenciais inválidas".
    const detail = error.status === 401 ? t('login.invalidCreds') : (error.message || t('login.invalidCreds'))
    toast.add({ severity: 'error', detail, life: 4000 })
  } finally {
    loading.value = false
  }
}
</script>

<style scoped>
.forgot-link {
  align-self: center;
}

.signup {
  display: flex;
  flex-direction: column;
  gap: var(--space-3);
  margin-top: var(--space-5);
  padding-top: var(--space-5);
  border-top: 1px solid var(--separator);
  color: var(--text-secondary);
  font-size: var(--fs-sm);
  text-align: center;
}

.signup p {
  margin: 0;
}

.signup-link.btn {
  color: var(--text-primary);
}
</style>
