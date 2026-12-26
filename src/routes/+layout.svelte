<script lang="ts">
  import { onMount } from "svelte";
  import PrismicPreview from "$lib/components/PrismicPreview.svelte";
  import { page } from "$app/state";
  import { afterNavigate, beforeNavigate } from "$app/navigation";
  import { repositoryName } from "$lib/prismicio";
  import "../app.css";
  import Seo from "$lib/components/Seo.svelte";
  import { composeTitle, DEFAULT_OG_IMAGE, isNoindexPage, NOINDEX_ENFORCED } from "$lib/seo";
  import TransitionOverlay from "$lib/components/TransitionOverlay.svelte";
  import SiteHeader from "$lib/components/SiteHeader.svelte";
  import SiteFooter from "$lib/components/SiteFooter.svelte";
  import { disableSmoothScroll, restoreSmoothScroll } from "$lib/utils/instantNavScroll";

  let { data, children } = $props();

  // Kit's own post-nav scroll (top / hash anchor / popstate restore) runs
  // instantly instead of gliding under app.css's smooth-scroll. See the util.
  beforeNavigate(disableSmoothScroll);
  afterNavigate(restoreSmoothScroll);

  // Proof that the client bundle ran, for tests/hydrated.ts: the server cannot
  // render it.
  onMount(() => {
    document.documentElement.dataset.hydrated = "";
  });
</script>

<!-- Single head source for the whole app. Static routes feed their title
     (and optional description/image) through `page.data`; per-page <svelte:head>
     title overrides would desync og:title, so pages set data, not tags. -->
<Seo
  title={composeTitle(page.data.meta_title || page.data.title)}
  description={page.data.meta_description}
  image={page.data.meta_image || DEFAULT_OG_IMAGE || undefined}
  imageAlt={page.data.meta_image_alt}
  url={page.url}
  noindex={NOINDEX_ENFORCED && isNoindexPage(page.url.pathname, page.data)}
/>
<a
  href="#main-content"
  class="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-100 focus:bg-white focus:text-primary focus:px-4 focus:py-2 focus:rounded focus:shadow"
>
  Skip to main content
</a>
<div class="flex min-h-screen flex-col">
  <SiteHeader tone={page.data.headerTone ?? "dark"} flat={page.data.headerFlat ?? false} />

  <main id="main-content" tabindex="-1" class="flex-1">
    {@render children?.()}
  </main>

  <SiteFooter />
</div>
<TransitionOverlay />
{#if data.isPreviewSession}
  <PrismicPreview {repositoryName} />
{/if}
