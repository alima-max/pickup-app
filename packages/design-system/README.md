# Pickup design system

React components and design tokens for Pickup: shadcn/ui primitives on Radix, restyled with Pickup tokens, plus a few product patterns. Published privately to GitHub Packages as `@figma-demos/pickup-design-system`.

## Install

GitHub Packages needs a token even to install, so each app (and its CI) needs one.

1. Create a GitHub personal access token (classic) with the `read:packages` scope. Your account needs access to the figma-demos org.
2. Add an `.npmrc` next to your app's `package.json`. It reads the token from the environment, so the file is safe to commit:

   ```ini
   @figma-demos:registry=https://npm.pkg.github.com
   //npm.pkg.github.com/:_authToken=${NODE_AUTH_TOKEN}
   ```

3. Export the token and install:

   ```bash
   export NODE_AUTH_TOKEN=<your token>
   npm install @figma-demos/pickup-design-system
   ```

The package needs React 19. In GitHub Actions, set `NODE_AUTH_TOKEN` to a token that can read the package. Use `secrets.GITHUB_TOKEN` if the package grants your repository access (package settings, "Manage Actions access"), otherwise use a stored personal access token.

## Add the styles

Import exactly one of the two stylesheets.

**Apps that use Tailwind CSS v4.** In your main CSS file:

```css
@import "tailwindcss";
@import "@figma-demos/pickup-design-system/tailwind.css";
```

This adds the tokens, the theme (colors, `h-control` and the other spacing tokens, radius, shadows), the `type-*` text utilities, dark mode, and base styles, and tells Tailwind to scan the package's components. Your own markup can use the same utilities, such as `bg-primary`, `type-body-medium`, or `size-control`.

**Apps without Tailwind.** Import the prebuilt stylesheet once, for example in your entry file:

```ts
import "@figma-demos/pickup-design-system/styles.css";
```

It contains every class the components use, the tokens as CSS variables (`var(--primary)`, `var(--radius)`), and Tailwind's CSS reset. Everything sits in cascade layers, so your own unlayered CSS takes precedence. That includes broad element rules like `button { … }`, which can override component styles.

**Fonts (optional, either setup).**

```ts
import "@figma-demos/pickup-design-system/fonts.css";
```

This loads Special Gothic, Special Gothic Condensed One, and DM Mono from the package. Their OFL licenses are in `fonts/`. Without it, text falls back to system fonts.

## Use the components

```tsx
import { Button, Card, CardContent } from "@figma-demos/pickup-design-system";

export function Example() {
  return (
    <Card>
      <CardContent className="flex gap-2">
        <Button>Buy now</Button>
        <Button variant="outline">Save</Button>
      </CardContent>
    </Card>
  );
}
```

- **Primitives:** Accordion, Alert, Avatar, Badge, Button, Card, Checkbox, Dialog, Empty, Field, IconButton, Input, InputGroup, Popover, ProgressIndicator, RadioGroup, SearchField, Select, Separator, Sheet, Skeleton, Switch, Tabs, Textarea, and Tooltip. Tooltips need a `TooltipProvider` near the root.
- **Patterns:** EmptyState, PageContainer, PickupLogo, StickyActionBar, and SummaryCard (with SummaryCardImage and SummaryCardBody).
- **`cn`:** merges class names. Use it instead of a plain tailwind-merge so Pickup's spacing tokens (`h-control`, `size-icon`) override correctly.
- **Dark mode:** add the `dark` class to `<html>`.
- **Next.js App Router:** the bundle is marked `"use client"`, so you can import it from server components.

## Develop

The package lives in the pickup-app repo as an npm workspace. The app imports its source directly, so `npm run dev` at the repo root hot-reloads component edits, and `/design-system` shows every component.

- **Build:** `npm run build -w @figma-demos/pickup-design-system` writes `dist/index.js`, `dist/index.d.ts`, and `dist/styles.css`.
- **Check the published shape:** `npm run check -w @figma-demos/pickup-design-system` builds, then runs publint and Are the Types Wrong.
- **Imports:** files in `src/` import each other with relative paths. ESLint rejects `@/` here because that alias points at the app.
- **New shadcn components:** run `npx shadcn@latest add <name> -c packages/design-system`, rewrite the generated `@/` imports as relative paths, and export the component from `src/index.ts`.
- **`css/shadcn.css`:** vendored from shadcn 4.19.1 (MIT). Refresh it from `shadcn/dist/tailwind.css` when new components need newer variants.

## Release

1. Bump the version. Use `patch` for fixes, `minor` for new components or tokens, and `major` for breaking changes:

   ```bash
   npm version minor -w @figma-demos/pickup-design-system --no-git-tag-version
   ```

2. Commit and push to `main`.

The "Publish design system" workflow then publishes the new version to GitHub Packages, tags the commit `design-system-v<version>`, and creates a GitHub release with generated notes. Pushes that leave the version unchanged are skipped. You can also start the workflow from the Actions tab.
