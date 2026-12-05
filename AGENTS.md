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
- "Find my login" is a static hint only; no lookup returns any checkout email, even masked; why: phone+UTR guessing must not reveal buyer emails.
- Card lookups, activation and "find my login" run in server functions (src/lib/cards.functions.ts) with the admin client; why: owner ids and emails must never reach anonymous visitors.
- Owners read/update their own cards directly via RLS (user_id = auth.uid()); no insert/delete from the client — cards are pre-created inventory.
- Destination links must start with https:// or upi:// (URL_PATTERN in src/lib/cards.ts); why: blocks javascript: redirects.

## Admin
- /admin access = email in ADMIN_EMAILS (src/lib/admin.ts), re-checked in every admin server function (src/lib/admin.functions.ts); why: route guards only hide UI.
- Orders table has RLS with no client policies; full rows are read only via checked admin server functions, and there is no anonymous order lookup: order status, Card IDs and shipping appear only in signed-in My Orders (verified checkout email); why: phone+UTR must not reveal another buyer's order.

## Orders
- Order amounts are computed server-side from the catalog (orderAmount in src/lib/products.ts); the browser sends product + quantity only, never a price; why: a buyer must not be able to lower what they pay.
- Checkout submits shipping fields and UTR together with no assigned cards; reviewPayment calls the service-role-only review_order_payment RPC to lock the order, reserve inventory, generate shortages and approve atomically; why: repeated or concurrent approvals must never duplicate assignments.
- Order-assigned cards can be activated only by a verified account matching the checkout email; why: publicly tracked Card IDs are identifiers, not proof of ownership.
- Approved-card owner emails are set inside the assignment transaction; verified-email linking and manual activation use service-only atomic RPCs, with ordinary reads still under owner RLS; why: email matches must not permit card takeovers or expose other buyers.
- Root session context owns the only auth subscriber and consumes a fixed dashboard return marker after Google login; why: public activation and navigation share consistent session state without protected OAuth callbacks.
- Dashboard and activation share the account-card controls and query; why: approved cards and link changes stay consistent across both screens.
- QR links use the shared published-site constant QR_BASE_URL (src/lib/admin.ts): it is the Batch Generator's default Base Domain and the base for admin and customer QR downloads; why: editor-preview URLs must not be printed on shipped cards, and the field stays editable for a future custom domain.
- Admin assignment and approval lock the order and enforce its quantity, counting existing cards; admin_unassign_card returns only unactivated, unowned cards to stock atomically; why: concurrent actions must not overassign or revoke customer-owned cards.
- Customers edit their UTR only via editMyPayment, matched to their verified email and only before approval; shipping tracking links must be https; why: no order takeover or script links.
- Stock cards with no order, owner email or owner cannot be activated (activate_owned_card); why: signed-in users must not claim unsold inventory — assign gift cards to an order or email first.
- Admins cannot approve orders whose checkout email is an admin email, with amount ≤ 0, without a UTR, or (manual orders) priced below catalog; why: no free inventory via alternate emails.
- Admin order/card deletion uses service-only RPCs admin_delete_order (releases unactivated cards to stock, activated cards keep owner) and admin_delete_card (also strips it from orders); why: deletes must not orphan or leak cards.
- Customer "find by Order ID" filters only the signed-in user's own My Orders; there is no public Order ID lookup; why: order IDs are shown on screen and are not proof of ownership.

## Products
- Catalog lives in the products table (public reads active rows only); admin writes via admin-checked server functions; prices for orders come from it via orderAmount(catalog, ...); why: admin edits prices without code, buyers can't set them.
- Product photos stay private as "storage:<path>"; storefront images use a no-store endpoint that checks active status on every request, admin previews use the same endpoint (hidden products show no photo); no signed storage links anywhere; uploads must pass a magic-byte check (src/lib/image-bytes.ts); why: hiding products must revoke photo access and only real images are stored.

## QR exports
- Use qr-layout for count-fitted A4 PDF geometry and shared CardQrDialog for admin downloads; why: codes, labels and printable margins must remain consistent.

## Order exports
- Generate order PDF and XLSX files client-side only from selected rows already returned by checked admin reads; why: exports must preserve existing access checks and never introduce a public order endpoint.
- Use write-excel-file/browser for XLSX; why: avoid ExcelJS's vulnerable dependencies.
