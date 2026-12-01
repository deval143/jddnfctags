<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.

## What Lovable manages

Rules outside this block are the project's own. Change the pieces below in
Lovable, not by hand. With the [Lovable MCP](https://mcp.lovable.dev)
connected, `send_message` asks Lovable to do it; otherwise ask the user to
use the editor.

- **Database.** Do not add or edit `supabase/migrations/` or `drizzle/`.
  Ask Lovable to change the schema.
- **Generated files.** Do not edit a file whose header says it is automatically
  generated.
- **AI gateway.** Keep model calls on Lovable's gateway, and keep
  `LOVABLE_API_KEY` out of browser code.
- **Connectors.** Lovable provides native connectors. `list_connectors` shows
  which are enabled; `add_connector` only returns the dashboard link. When a
  connector is enabled, calls go through the connector gateway and need
  `LOVABLE_API_KEY`. When Lovable does not provide one, users can bring their
  own key and store it in Secrets.
- **Secrets.** Lovable manages them. Do not put secret values in the repo.
<!-- LOVABLE:END -->

## Cards app
- Card lookups, activation and "find my login" run in server functions (src/lib/cards.functions.ts) with the admin client; why: owner ids and emails must never reach anonymous visitors.
- Owners read/update their own cards directly via RLS (user_id = auth.uid()); no insert/delete from the client — cards are pre-created inventory.
- Destination links must start with https:// or upi:// (URL_PATTERN in src/lib/cards.ts); why: blocks javascript: redirects.

## Admin
- /admin access = email in ADMIN_EMAILS (src/lib/admin.ts), re-checked in every admin server function (src/lib/admin.functions.ts); why: route guards only hide UI.
- Orders table has RLS with no client policies; read only via admin server functions.

## Orders
- Order amounts are computed server-side from the catalog (orderAmount in src/lib/products.ts); the browser sends product + quantity only, never a price; why: a buyer must not be able to lower what they pay.
- Payment is manual UPI/bank transfer: customer submits a UTR (orders.payment_status pending→awaiting_approval), admin approves/rejects via reviewPayment; payee details live in src/lib/payment.ts; why: built-in card checkout isn't available for this India-based physical-goods seller.
