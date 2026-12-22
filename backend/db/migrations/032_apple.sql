-- Compra pela App Store. O app manda este código junto da compra
-- (appAccountToken do StoreKit) e a Apple o devolve em cada consulta e aviso:
-- é o que liga a assinatura à conta, sem expor o id nem o e-mail.
--   https://developer.apple.com/documentation/storekit/product/purchaseoption/appaccounttoken(_:)
ALTER TABLE librishelf.users ADD COLUMN IF NOT EXISTS apple_account_token uuid NOT NULL DEFAULT gen_random_uuid();
CREATE UNIQUE INDEX IF NOT EXISTS uq_users_apple_account_token ON librishelf.users (apple_account_token);
