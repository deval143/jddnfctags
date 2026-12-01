# Jddnfctags

*"Build a smart NFC card and QR standee activation web app similar to tinydabba.com. Use Supabase for authentication (Google Sign-In) and database storage. Create a cards table with columns: id, card_id (unique text like QB4098), user_id (nullable), is_activated (boolean, default false), link_type (Google Review, WhatsApp, UPI, Instagram, Custom), and target_url.

Build 4 pages:

Home / Storefront: Clean landing page showcasing Google Review Cards, Digital Business Cards, and QR Standees in INR (₹) with a 'Buy Now' button and an 'Activate Card' CTA.

Dynamic Redirect Route (/c/:cardId): When visited, check the database for card_id. If is_activated is true, immediately redirect to target_url. If false, redirect to /activate?code=:cardId. If not found, show an 'Invalid Card ID' message.

Activate Page (/activate): Step 1: Sign in with Google. Step 2: Enter the Card ID (auto-filled if passed in URL), choose link type, and paste destination URL. Submitting marks is_activated = true and links it to the logged-in user. Also include a 'Find My Login' lookup box that takes a card_id and displays the masked email of the owner.

User Dashboard (/dashboard): Shows all cards owned by the logged-in user and lets them edit the target_url or toggle active status anytime."*

This project was built with [Lovable](https://lovable.dev).

**Live app**: https://jddnfctags.lovable.app

## Build with Lovable

Continue developing this project in the [Lovable editor](https://lovable.dev/projects/12701f96-f7af-4762-8061-01c62b7e56f4).

- **Ship faster**: describe what you want to build and Lovable handles the code.
- **Stay in sync**: every change made in Lovable is committed straight to this repository.
- **Full ownership**: this code is yours. Push to `main` on GitHub and your changes sync back into Lovable, ready for your next prompt.

## Development

Prefer working locally? You need Node.js and npm — [install with nvm](https://github.com/nvm-sh/nvm#installing-and-updating).

```sh
git clone <this-repository-url>
cd <repository-name>
npm i
npm run dev
```
