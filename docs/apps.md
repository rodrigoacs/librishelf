# Apps iOS e Android

Os apps são o frontend empacotado com o [Capacitor](https://capacitorjs.com/docs)
em `frontend/android` e `frontend/ios`. O código é o mesmo do site; o que é só do
app fica em `src/services/native/`, `src/config/app.js` e no modo `app` do Vite
(`.env.app`). As fichas das lojas estão em `docs/lojas/`.

| | |
|---|---|
| Identificador | `com.librishelf.app` (não muda depois de publicado) |
| Versão | `version` do `frontend/package.json` |
| Android | número do build = `maior × 10000 + menor × 100 + correção` |
| iOS | número do build dado pelo Codemagic |
| Venda do Pro | iPhone: App Store. Android: não vende, só reconhece. Site: Mercado Pago |

## Compilar

Precisa de Node 24, JDK 21 e Android SDK. `JAVA_HOME` e `ANDROID_HOME` apontam para eles.

```bash
cd frontend
npm run build:app                        # web + projetos nativos, API de produção
cd android && ./gradlew assembleDebug    # app/build/outputs/apk/debug/app-debug.apk
```

Com a API local (só o APK de depuração aceita http):

```bash
npm run build:app:local                  # http://localhost:3050
cd android && ./gradlew installDebug && adb reverse tcp:3050 tcp:3050
```

O GitHub Actions (`apps.yml`) compila os dois a cada mudança no frontend, sem assinar.

## Antes de publicar

1. **Deploy do backend** com as migrations 031 e 032. Sem ele o app não entra na conta.
2. **Contas:** Apple Developer (US$ 99 por ano) e Google Play Console (US$ 25, uma vez).
   No Google, conta pessoal nova precisa de um teste fechado com 12 pessoas por 14
   dias seguidos ([regra](https://support.google.com/googleplay/android-developer/answer/14151465)).
3. **Termos:** revisar com o advogado a venda pela Apple (reembolso e cancelamento são feitos por ela).

## Android

**Chave de assinatura.** Uma vez só. Guarde o arquivo e a senha fora do computador:

```bash
keytool -genkeypair -v -keystore ~/librishelf-upload.jks -alias librishelf \
  -keyalg RSA -keysize 4096 -validity 10000
```

`frontend/android/keystore.properties` (fora do git):

```properties
storeFile=/caminho/librishelf-upload.jks
storePassword=...
keyAlias=librishelf
keyPassword=...
```

**Pacote da loja:** `npm run build:app && cd android && ./gradlew bundleRelease` gera
`app/build/outputs/bundle/release/app-release.aab`. Envie no Play Console, em Teste fechado.

**Avisos:** no Firebase, crie o projeto e o app Android `com.librishelf.app`.
1. `google-services.json` em `frontend/android/app/`.
2. `VITE_ANDROID_PUSH=true` no `.env.app`. Sem o arquivo do passo 1, ligar isto fecha o app.
3. Contas de serviço → gerar chave: `FCM_PROJECT_ID`, `FCM_CLIENT_EMAIL` e `FCM_PRIVATE_KEY` no `.env` do backend.

## iPhone, sem Mac

1. No Apple Developer, crie o identificador `com.librishelf.app` com **Push
   Notifications**, **Associated Domains** e **In-App Purchase**.
2. No App Store Connect, crie o app e uma chave da API (Usuários e acesso → Integrações), papel App Manager.
3. No [Codemagic](https://docs.codemagic.io/yaml-quick-start/building-an-ionic-app/), ligue o
   repositório, cadastre a chave com o nome `librishelf` e gere o certificado e o perfil de App Store.
4. Rode o fluxo **iPhone (TestFlight)** do `codemagic.yaml`. São 250 minutos grátis por mês em conta pessoal.
5. Instale pelo TestFlight.

**Avisos:** Keys → Apple Push Notifications service. `APNS_KEY`, `APNS_KEY_ID` e `APNS_TEAM_ID` no backend.

**Compra:**
1. Assine o contrato de apps pagos e preencha banco e impostos (App Store Connect → Negócios).
2. Crie o grupo de assinatura com `com.librishelf.app.pro.monthly` (R$ 6,90) e
   `com.librishelf.app.pro.annual` (R$ 49,90).
3. Usuários e acesso → Integrações → Compra no app: `APPLE_IAP_KEY`, `APPLE_IAP_KEY_ID` e `APPLE_IAP_ISSUER_ID`.
4. Notificações do servidor, versão 2, produção e sandbox:
   `https://librishelf.com/api/webhooks/apple`.
5. `APPLE_SANDBOX=true` durante o TestFlight **e a revisão**: o revisor compra no
   ambiente de teste. Com isso ligado, quem testa ganha Pro sem pagar. Desligue depois da aprovação.

As chaves ficam em uma linha, com `\n` no lugar das quebras.

## Links de librishelf.com que abrem no app

Crie os dois arquivos em `frontend/public/.well-known/` e faça o deploy. O nginx já
serve a pasta; enquanto não existirem, os links abrem no navegador.

`apple-app-site-association` (sem extensão; troque `TEAMID`):

```json
{
  "applinks": {
    "details": [{
      "appIDs": ["TEAMID.com.librishelf.app"],
      "components": [{ "/": "/api/*", "exclude": true }, { "/": "*" }]
    }]
  }
}
```

`assetlinks.json` (a impressão SHA-256 está no Play Console, em Integridade do app → Assinatura):

```json
[{
  "relation": ["delegate_permission/common.handle_all_urls"],
  "target": {
    "namespace": "android_app",
    "package_name": "com.librishelf.app",
    "sha256_cert_fingerprints": ["AA:BB:..."]
  }
}]
```

## Versão nova

1. Suba `version` no `frontend/package.json` e gere os dois pacotes.
2. Mudou a API de um jeito que quebra apps antigos? Só depois de a versão nova estar
   nas lojas, ponha `APP_MIN_VERSION` no backend: quem tem uma anterior vê a tela de atualizar.
3. `VITE_APP_STORE_URL` no `.env.app` precisa do endereço da ficha para o botão dessa tela no iPhone.

## Imagens

`npm run brand:apps` (ícones) e `npm run store:shots` (telas e destaque das lojas,
em `e2e/.tmp/store/`), os dois em `e2e/`.
