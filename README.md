# Euflorea

Website for Euflorea, a small Slovak wedding and floral styling studio. Couples planning a wedding browse real weddings and editorial shoots as photo albums, send an inquiry through the contact form and are sent on to Instagram and Facebook. A simple admin lets the studio manage albums, photos and the homepage carousel. Slovak only, mobile first, in the "Herbár" design: warm paper, taped photo prints, plum.

## Documentation

- `PRODUCT.md` — product specification: users, pages, domain, business rules.
- `DESIGN.md` — "Herbár" design system: tokens, typography, components. Follow it for all UI work.
- `CLAUDE.md` + `.ai/rules/` — coding rules and conventions for contributors and AI agents.

## Stack

- PHP 8.5, Laravel 13, MySQL
- Inertia.js v3 + React 19 (React Compiler) + TypeScript, Tailwind CSS v4, ShadCN (Radix), sonner (toasts), lucide-react (admin and form icons only); client-side rendering only (SSR off: `inertia({ ssr: false })` in `vite.config.ts` and `INERTIA_SSR_ENABLED=false`); light theme only
- Laravel Fortify (login, password reset, 2FA; no email verification; registration is off, accounts are created by hand), Laravel Wayfinder (typed routes), Laravel Head (document head)
- `spatie/laravel-data` (DTOs), `spatie/laravel-typescript-transformer` (TS codegen), `spatie/laravel-query-builder` (filtering/sorting), `spatie/laravel-permission` (installed, unused for now: no roles, any logged-in user can do everything)
- `spatie/laravel-medialibrary` (photos and responsive WebP variants), `resend/resend-php` (mail), self-hosted fonts via `@fontsource` (Cormorant Garamond, Jost), `embla-carousel-react` (lightbox swipe)

## Assets

- `resources/images/brand/logo-plum.png` — working logo (wordmark + sprig, transparent). The tagline is rendered as text. `logo-original.jpg` is the client's original, reference only.
- `resources/images/svg/` — source drawings of the line art and icons; used on the site as React components in `resources/js/components/site/icons.tsx`.
- `resources/images/paper-grain.webp` — tiling paper grain; `resources/images/home/` — the "Ako to rastie" background in three WebP widths.
- Photos are content, not code: they are uploaded through the admin and live in the database and `storage/` (include both in server backups).
- Dev: Laravel Boost (AI guidelines + MCP), Laravel IDE Helper (model doc blocks), Debugbar, Checkpoint, Rapidlogin
- Quality: Pest (feature + arch tests), Larastan with banned-code rules, Pint, Vite+ (`vp check`: oxlint + oxfmt)

## Local development

Served by **lerd** at `https://euflorea.test` (`.lerd.yaml`); lerd provides `php`, `composer`, `node` and `npm`. Requires Node 26+.

```bash
# first run
lerd link                    # register the site (HTTPS via .lerd.yaml)
lerd env                     # point .env at lerd's services
composer install
npm install
php artisan migrate --seed   # seeds admin@example.com / password with the "admin" role

composer resetup             # full reinstall + npm install + migrate:fresh --seed

# frontend (lerd serves PHP)
npm run dev                  # Vite dev server / HMR
npm run build                # production build

# codegen — run after backend changes
php artisan wayfinder:generate --with-form   # regenerate @/routes + @/actions (keep --with-form)
php artisan typescript:transform             # regenerate App.Data.* types
composer models                              # regenerate model doc blocks (also runs on composer update)

# tests (MySQL database `euflorea_test`, see phpunit.xml)
php artisan test --compact

# quality (run manually)
composer pint
composer larastan
npm run check                # lint + format check (npm run check:fix to fix)
npm run types:check          # tsc
```

> Wayfinder note: the Vite plugin generates route helpers with `formVariants: true` (`vite.config.ts`). When regenerating from the CLI, always pass `--with-form`, otherwise pages that use `route.form()` (auth/settings) break.

## Production

Hosted on Laravel Forge. Deploy script: `git pull`, `composer install --no-dev` (keeps Rapidlogin, Debugbar and other dev packages off the server), `php artisan optimize`, `npm ci && npm run build`, `php artisan migrate --force`, `php artisan queue:restart`. Keep `optimize` **before** the build: the Wayfinder Vite plugin generates `@/routes` from the app's route list, which comes from the route cache when one exists, so building first reads the previous deploy's stale cache and new routes are missing.

One-time server setup and environment checklist:

- `php artisan storage:link` (photos are served from `/storage`).
- A queue worker (`QUEUE_CONNECTION=database`) for photo conversions and mails, and the scheduler cron (`schedule:run` every minute) for `model:prune`, which deletes inquiries two years after the last contact as the privacy policy promises.
- `CACHE_STORE=database` or `file`, never `array`: the contact form and login rate limits and `queue:restart` live in the cache.
- `APP_ENV=production`, `APP_DEBUG=false`, `APP_URL=https://euflorea.sk`, `SESSION_SECURE_COOKIE=true`, `RAPIDLOGIN_ENABLED=false`.
- Mail: `MAIL_MAILER=resend`, `RESEND_KEY`, `MAIL_FROM_*`, `SITE_CONTACT_RECIPIENT` (see Configuration).
- Security headers (`X-Frame-Options`, `nosniff`, `Referrer-Policy`, and HSTS on secure requests in production) come from the global `SecurityHeaders` middleware; serve the site over HTTPS only.
- PHP `upload_max_filesize` / `post_max_size` of at least 25M / 30M and `imagick` installed.

## Photos

- Every photo uploaded in the admin goes through `App\Actions\Albums\AddPhotoToAlbum`: EXIF orientation applied, metadata stripped, long edge capped at 3000px, stored as the private original on the `originals` disk (`storage/app/originals`). The media library then writes WebP conversions (`web` with responsive widths, `thumb` for the admin) to the `public` disk. Conversions are queued: run a queue worker in production (`QUEUE_CONNECTION=sync` locally runs them inline).
- The admin uploads photos as they are (up to 25 MB each), so PHP needs `upload_max_filesize` / `post_max_size` of at least 25M / 30M (lerd's default is 2M / 8M; set in `~/.local/share/lerd/php/8.5/98-user.ini`, and on the server).

## SEO and head

Controllers describe the page with `laravel/head` (`Head::title('Galéria')->description(…)`); defaults, icons and `noindex` outside production are in `AppServiceProvider::configureHead()`. The root view renders them with `@head`, so crawlers and link previews get real tags without SSR, and `ServerHead` (public layout) mirrors them on client-side navigation. `robots.txt` and `sitemap.xml` are routes (`SeoController`).

## Configuration

`config/site.php`: Instagram/Facebook URLs (`SITE_INSTAGRAM_*`, `SITE_FACEBOOK_*`; a profile without a URL is hidden), the public orders email, contact people, inquiry recipient and confirmation mail (`SITE_CONTACT_*`), and the data controller shown on the privacy page (`GDPR_OPERATOR_NAME`, `_ADDRESS`, `_COMPANY_ID`, `_EMAIL`).

Mail goes through Resend in production (`MAIL_MAILER=resend`, `RESEND_KEY`, `MAIL_FROM_ADDRESS` on the Resend-verified domain, which is not euflorea.sk; inquiry mails reply-to the couple). Locally `MAIL_MAILER=log`.

## Architecture

### Requests, DTOs and TypeScript

Every action that takes input type-hints a FormRequest (`app/Http/Requests/{Module}`), which validates and authorizes. Its `toData()` method maps `$this->validated()` to a `spatie/laravel-data` DTO, and the controller works only with that DTO from there on — it never reads raw request input or type-hints `Illuminate\Http\Request`.

DTOs live in `app/Data/{Module}`, carry no validation, and are also what controllers return from `Inertia::render`. Each is annotated `#[TypeScript]` and compiled to ambient `App.Data.{Module}.*` types in `resources/js/generated/generated.d.ts` by `php artisan typescript:transform` (config in `app/Providers/TypeScriptTransformerServiceProvider.php`). React pages use those types rather than re-declaring interfaces.

Caveat: laravel-data's bundled `DataTypeScriptTransformer` targets typescript-transformer v2 and breaks on v3, so the project uses the v3-native `AttributedClassTransformer` plus Carbon → `string` type replacements.

### Toasts

Controllers flash toasts with `Inertia::flash('toast', ['type' => 'success', 'message' => __('…')])`; the `useFlashToast` hook renders them with sonner. Failed writes are caught, logged, and flashed as `error` toasts. Exception: photo uploads go through `useHttp` (no Inertia visit), so `photo-manager` calls sonner's `toast.success` itself once per batch; reordering and moving photos between albums stay silent.

### Forms

Forms use Inertia's `<Form>` with Wayfinder `.form()` helpers. While submitting, the contents are wrapped in `<fieldset disabled={processing}>` and the submit button shows a spinner.

### Listing pages

Index pages use `spatie/laravel-query-builder` for search, filtering, and sorting with `paginate(20)`. An `Index{Model}Request` validates the query params; the controller returns DTO rows, a pagination `meta` block, the filter options, and the active `filters`/`sort`. The React page mirrors that state to the URL (`router.get` with `preserveState`/`replace`), debounces only the search box (300ms), and applies filters/sort/pagination instantly.

### Migrations

Migrations never reference app classes (models, enums, …). Data inserted by a migration uses `DB::table(...)` and hardcoded values, so each migration stays an immutable, dependency-free snapshot. Seeders may use models and factories.

### Strict Eloquent

Models are not unguarded. Outside production, `Model::shouldBeStrict()` makes lazy loading, reading unselected attributes, and mass assigning non-fillable attributes throw; in production, lazy loading is logged as a warning instead.

### Architecture tests

`tests/Unit/ArchTest.php` enforces the conventions above: FormRequests extend `FormRequest`, are suffixed `Request` and expose `toData()`; controllers never use the raw request; DTOs extend `Data` with `#[TypeScript]`; models use `HasFactory` and declare `#[Fillable]`.
