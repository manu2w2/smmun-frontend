<script lang="ts">
    import type { Snippet } from "svelte";
    import TituloRegistro from "$lib/components/TituloRegistro.svelte";
    import "$lib/styles/our-spark-tokens.css";
    import "$lib/styles/our-spark-typography.css";
    import "$lib/styles/registration-page.css";

    let { title, children }: { title: string; children: Snippet } = $props();
</script>

<div class="our-spark registration-page">
    <TituloRegistro compact text={title} edition="SMMUN 2027 · Our Spark" tagline="" />
    <div class="registration-content">
        {#if import.meta.env.VITE_STAGING}<p role="note"><strong>Registro de prueba.</strong> Usa datos y comprobantes ficticios.</p>{/if}
        {@render children()}
    </div>
</div>
