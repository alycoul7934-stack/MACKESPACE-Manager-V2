# MackeSpace Boutique

## Routes
- `/boutique`: public customer catalog, cart, delivery details and checkout.
- The root route remains the private MackeSpace Manager.

## Supabase
The storefront reads only the public `store_catalog` view. Orders, order items and payment records are private to the owner through row-level security. Public checkout is handled by the `store-checkout` Edge Function; the browser never receives the service-role key or CinetPay credentials.

## CinetPay activation
Set these Edge Function secrets in Supabase Project Settings → Edge Functions → Secrets:
- `CINETPAY_API_KEY`: CinetPay API key for the Mali account.
- `CINETPAY_API_PASSWORD`: CinetPay API password for the Mali account.

Use CinetPay sandbox credentials first (`sk_test_`); the function selects `api.cinetpay.net` for test keys and `api.cinetpay.co` for live keys. Switch to live credentials only after successful sandbox tests. The checkout uses XOF and the PUSH payment channel. CinetPay payment notifications are checked against the provider API before an order is marked paid. Repeated notifications are idempotent.

## Store operation
1. Add products in Manager → Produits & stocks.
2. Enter the sale price, available stock, category and public image URL.
3. Share the public `/boutique` link with customers.
4. A paid order appears in Manager → Commandes en ligne.
5. Update its delivery status after confirming the payment.

Delivery fees are currently zero in checkout; agree and configure the delivery-fee rule before public launch.
