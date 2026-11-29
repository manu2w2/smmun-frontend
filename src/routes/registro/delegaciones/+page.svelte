<script lang="ts">
    import { onMount, tick } from "svelte";
    import { delegationRequest, experiences, fields, levels, todayInMexico, yearsEarlier } from "$lib/registration/delegations";
    import type { RegistrationStatus } from "$lib/registration/delegations";
    import "$lib/styles/our-spark-tokens.css";
    import "$lib/styles/our-spark-typography.css";

    type Person = Record<string, string>;
    type Preference = { committee: string; ids: string[] };
    const steps = ["Modalidad", "Participantes", "Preferencias", "Pago y revisión"];
    const empty = (): Person => Object.fromEntries([...fields.map(([key]) => [key, ""]), ["otherLevel", ""]]);
    const messages: Record<string, string> = {
        invalid_codes: "Revisa los códigos. Deben estar vigentes, ser distintos y pertenecer a la misma delegación oficial.",
        invalid_receipt: "Selecciona un PDF, JPG, PNG o WEBP válido de hasta 10 MB.",
        receipt_required: "Revisa si corresponde adjuntar un comprobante.",
        preferences_changed: "Las opciones del catálogo cambiaron. Revisa tus preferencias.",
        review_changed: "Las condiciones del registro cambiaron. Revisa los datos antes de volver a enviar.",
        ineligible: "Revisa la fecha de nacimiento de cada participante.",
        invalid_field: "Verifica que cada ficha contenga datos válidos y completos.",
        invalid_submission: "Revisa los datos y las aceptaciones antes de volver a enviar.",
        guardian_required: "Confirma la autorización de madre, padre o tutor.",
        rate_limited: "Hubo varios intentos. Espera un minuto y vuelve a intentar.",
        key_conflict: "El envío anterior puede haberse recibido. Consulta con Finanzas antes de presentar otra solicitud.",
        closed: "El Comité Organizador cerró el registro de delegaciones.",
    };
    let step = $state(0);
    let people = $state(1);
    let official = $state(false);
    let responsible = $state(0);
    let participants = $state([empty(), empty()]);
    let codes = $state(["", ""]);
    let verifiedCodes = $state(["", ""]);
    let preferences = $state<Preference[]>([]);
    let status = $state<RegistrationStatus>();
    let busy = $state(true);
    let available = $state(false);
    let error = $state("");
    let reviewNotice = $state("");
    let title = $state<HTMLElement>();
    let errorBox = $state<HTMLElement>();
    let rules = $state(false);
    let privacy = $state(false);
    let accuracy = $state(false);
    let medical = $state(false);
    let guardian = $state(false);
    let receipt = $state<File>();
    let result = $state<{ folio: string; waitlisted: boolean }>();
    let pending: { key: string; body: FormData } | undefined = $state();
    const waiting = $derived(status?.hasCapacity === false);
    const committees = $derived([...new Set(status?.options.map(option => option.committee) ?? [])]);
    const minor = $derived(participants.slice(0, people).some(person =>
        person.birthDate && person.birthDate > yearsEarlier(todayInMexico(), 18)));
    const ageLimit = $derived(status?.startsOn ? yearsEarlier(status.startsOn, 12) : "");
    const optionsFor = (committee: string) => status?.options.filter(option => option.committee === committee) ?? [];
    const paymentRequired = $derived(!official && !waiting);
    const money = new Intl.NumberFormat("es-MX", { style: "currency", currency: "MXN" });

    async function load() {
        const next: RegistrationStatus = await delegationRequest("status?people=" + people);
        const before = status;
        status = next;
        available = true;
        if (before && (before.rulesVersion !== next.rulesVersion || before.privacyVersion !== next.privacyVersion ||
            before.consentVersion !== next.consentVersion)) {
            rules = privacy = medical = guardian = false;
        }
        if (!next.hasCapacity) receipt = undefined;
        if (!next.open) return;
        const valid = preferences.flatMap(choice => {
            const options = next.options.filter(option => option.committee === choice.committee);
            return options.length ? [{ committee: choice.committee,
                ids: choice.ids.filter(id => options.some(option => option.id === id)) }] : [];
        });
        preferences = Array.from({ length: Math.min(3, new Set(next.options.map(option => option.committee)).size) },
            (_, index) => valid[index] ?? { committee: "", ids: [] });
    }

    async function run(action: () => Promise<void>) {
        if (busy && available) return;
        error = "";
        busy = true;
        try { await action(); } catch (failure) {
            const code = failure instanceof Error ? failure.message : "";
            error = messages[code] ?? "No pudimos comunicarnos con el registro. Intenta de nuevo.";
            await tick();
            errorBox?.focus();
        } finally { busy = false; }
    }

    onMount(() => { void run(load); });

    async function go(next: number) {
        step = next;
        await tick();
        title?.focus();
    }

    async function lookup(index: number) {
        const code = codes[index];
        if (verifiedCodes[index] === code) return;
        const person = participants[index];
        const lookup = await delegationRequest("code", {
            method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ code }),
        });
        const parts = String(lookup.name).trim().split(/\s+/);
        person.firstName = parts.slice(0, parts.length > 2 ? parts.length - 2 : 1).join(" ");
        person.lastName = parts.slice(parts.length > 2 ? parts.length - 2 : 1).join(" ");
        verifiedCodes[index] = code;
    }

    function setCommittee(index: number, committee: string) {
        preferences[index] = { committee, ids: [] };
    }

    function validPreferences() {
        return preferences.every(choice => choice.committee &&
            choice.ids.filter(Boolean).length === Math.min(3, optionsFor(choice.committee).length));
    }

    async function advance(event: SubmitEvent) {
        event.preventDefault();
        await run(async () => {
            if (step === 0) {
                await load();
                if (status?.open) await go(1);
            } else if (step === 1) {
                for (const person of participants.slice(0, people)) {
                    if (!person.birthDate || person.birthDate >= ageLimit || person.birthDate > todayInMexico())
                        throw new Error("ineligible");
                }
                if (official && (verifiedCodes.slice(0, people).some((code, index) => !code || code !== codes[index]) ||
                    new Set(codes.slice(0, people)).size !== people)) throw new Error("invalid_codes");
                await go(2);
            } else if (step === 2) {
                await load();
                if (!status?.open) return;
                if (!validPreferences()) throw new Error("preferences_changed");
                await go(3);
            } else {
                await submit();
            }
        });
    }

    async function submit() {
        if (!status?.open || !validPreferences()) throw new Error("preferences_changed");
        if (paymentRequired && (!receipt || !status.amount)) throw new Error("receipt_required");
        if (!pending) {
            const body = new FormData();
            body.set("payload", JSON.stringify({
                participants: participants.slice(0, people), codes: official ? codes.slice(0, people) : [],
                preferences, responsible: people === 1 ? 0 : responsible, startsOn: status.startsOn,
                waitlisted: waiting, amount: status.amount, rulesVersion: status.rulesVersion,
                privacyVersion: status.privacyVersion, consentVersion: status.consentVersion,
                rules, privacy, accuracy, medicalConsent: medical, guardian,
            }));
            if (paymentRequired && receipt) body.set("receipt", receipt);
            pending = { key: crypto.randomUUID(), body };
        }
        try {
            result = await delegationRequest("submit", {
                method: "POST", headers: { "Idempotency-Key": pending.key }, body: pending.body,
            });
            pending = undefined;
            await tick();
            title?.focus();
        } catch (failure) {
            const code = failure instanceof Error ? failure.message : "";
            if (["review_changed", "preferences_changed", "closed", "invalid_codes", "invalid_field",
                "invalid_receipt", "receipt_required", "invalid_submission", "ineligible", "guardian_required"].includes(code)) {
                pending = undefined;
                if (["review_changed", "preferences_changed", "closed"].includes(code)) {
                    await load();
                    reviewNotice = messages[code];
                    await go(validPreferences() ? 3 : 2);
                } else if (["invalid_codes", "invalid_field", "ineligible"].includes(code)) {
                    await go(1);
                }
            }
            throw failure;
        }
    }
</script>

<svelte:head>
    <title>Registro de delegaciones | SMMUN 2027</title>
    <meta name="description" content="Formulario de registro de delegaciones para SMMUN 2027 Our Spark." />
</svelte:head>

<section class="our-spark registration">
    <div class="shell">
        <header>
            <img src="/brand/logos/primary.png" alt="SMMUN" width="56" height="51" />
            <div><p class="edition">Our Spark · SMMUN 2027</p><h1>Registro de delegaciones</h1></div>
        </header>
        {#if error}<p class="message problem" role="alert" tabindex="-1" bind:this={errorBox}>{error}</p>{/if}
        {#if result}
            <h2 tabindex="-1" bind:this={title}>Solicitud recibida</h2>
            <p>Tu folio es <strong class="folio">{result.folio}</strong>. Guárdalo para cualquier consulta con Finanzas.</p>
            {#if result.waitlisted}<p class="message">Tu inscripción quedó en lista de espera.</p>{/if}
            <p>El acuse se enviará a quien presentó la inscripción. La asignación se comunicará después de su confirmación.</p>
            <a href="/registro/">Volver a convocatorias</a>
        {:else if !available}
            {#if busy}<p role="status">Consultando el registro…</p>
            {:else}<button onclick={() => run(load)}>Reintentar</button>{/if}
        {:else if !status?.open}
            <h2>Registro de delegaciones cerrado</h2>
            <a href="/registro/">Volver a convocatorias</a>
        {:else}
            <p class="progress">Paso {step + 1} de {steps.length}</p>
            <h2 tabindex="-1" bind:this={title}>{steps[step]}</h2>
            {#if reviewNotice}<p class="message" role="status">{reviewNotice}</p>{/if}
            {#if waiting && step >= 2}
                <p class="message" role="status">En este momento no hay cupo para tu modalidad. Si envías el formulario, tu inscripción quedará en lista de espera.
                    {official ? "Tu pago colectivo seguirá acreditado." : "No necesitas pagar ni adjuntar un comprobante. Finanzas te contactará si surge una vacante."}</p>
            {/if}
            {#if pending}
                <p>Si el envío se interrumpió, puedes reintentar la misma solicitud para recuperar el folio.</p>
                <button disabled={busy} onclick={() => run(submit)}>Reintentar envío</button>
            {:else}
                <form onsubmit={advance}>
                    <fieldset disabled={busy}>
                        {#if step === 0}
                            <div class="grid">
                                <label>¿Cuántas personas se inscriben?
                                    <select bind:value={people}><option value={1}>Individual</option><option value={2}>Codelegación</option></select>
                                </label>
                                <label>¿Cómo participan?
                                    <select bind:value={official}><option value={false}>Por cuenta propia</option><option value={true}>Delegación oficial</option></select>
                                </label>
                            </div>
                        {:else if step === 1}
                            <p>La participación requiere estudiar secundaria o un nivel superior y cumplir 12 años antes del inicio del modelo.</p>
                            {#each participants.slice(0, people) as person, index (index)}
                                <fieldset>
                                    <legend>Participante {index + 1}</legend>
                                    {#if official}
                                        <label>Código individual
                                            <input required maxlength="128" autocomplete="off" bind:value={codes[index]}
                                                onchange={() => { if (/^[A-Za-z0-9_-]{16,128}$/.test(codes[index])) void run(() => lookup(index)); }} />
                                        </label>
                                        <button class="secondary" type="button" onclick={() => run(() => lookup(index))}>Validar código</button>
                                        {#if verifiedCodes[index] && verifiedCodes[index] === codes[index]}<p role="status">Código validado. Puedes corregir el nombre.</p>{/if}
                                    {/if}
                                    <div class="grid">
                                        {#each fields as [key, label, type] (key)}
                                            <label>{label}
                                                {#if type === "select"}
                                                    <select bind:value={person[key]} required>
                                                        <option value="">Selecciona una opción</option>
                                                        {#each key === "level" ? levels : experiences as option (option)}
                                                            <option value={option}>{option}</option>
                                                        {/each}
                                                    </select>
                                                {:else if type === "textarea"}
                                                    <textarea bind:value={person[key]} placeholder="Escribe NA si no aplica" maxlength="1000" required></textarea>
                                                {:else}
                                                    <input {type} bind:value={person[key]} maxlength="1000" required />
                                                {/if}
                                            </label>
                                            {#if key === "level" && person.level === "Otro equivalente"}
                                                <label>Nombre del nivel educativo<input bind:value={person.otherLevel} maxlength="1000" required /></label>
                                            {/if}
                                        {/each}
                                    </div>
                                </fieldset>
                            {/each}
                            {#if people === 2}
                                <label>¿Quién presenta la inscripción y recibe los correos?
                                    <select bind:value={responsible}><option value={0}>Participante 1</option><option value={1}>Participante 2</option></select>
                                </label>
                            {/if}
                        {:else if step === 2}
                            {#if committees.length === 0}
                                <p>Por ahora no hay comités seleccionables. El equipo revisará tu solicitud de forma manual.</p>
                            {:else}
                                <p>Ordénalos por preferencia. Dentro de cada comité selecciona hasta tres representaciones.</p>
                                {#each preferences as choice, index (index)}
                                    <fieldset>
                                        <legend>Preferencia {index + 1}</legend>
                                        <label>Comité
                                            <select value={choice.committee} required onchange={event => setCommittee(index, event.currentTarget.value)}>
                                                <option value="">Selecciona un comité</option>
                                                {#each committees as committee (committee)}
                                                    <option value={committee} disabled={preferences.some((other, j) => j !== index && other.committee === committee)}>{committee}</option>
                                                {/each}
                                            </select>
                                        </label>
                                        {#each optionsFor(choice.committee).slice(0, 3) as _, rank (rank)}
                                            <label>Representación {rank + 1}
                                                <select bind:value={choice.ids[rank]} required>
                                                    <option value="">Selecciona una representación</option>
                                                    {#each optionsFor(choice.committee) as option (option.id)}
                                                        <option value={option.id} disabled={choice.ids.some((id, j) => j !== rank && id === option.id)}>{option.name}</option>
                                                    {/each}
                                                </select>
                                            </label>
                                        {/each}
                                    </fieldset>
                                {/each}
                            {/if}
                        {:else}
                            <h3>Resumen</h3>
                            <p>{people === 1 ? "Individual" : "Codelegación"} · {official ? "Delegación oficial" : "Independiente"}</p>
                            <ul>
                                {#each participants.slice(0, people) as person, index (index)}
                                    <li>{person.firstName} {person.lastName}{index === (people === 1 ? 0 : responsible) ? " · Recibe el acuse" : ""}</li>
                                {/each}
                                {#each preferences as choice (choice.committee)}
                                    <li>{choice.committee} · {choice.ids.map(id => optionsFor(choice.committee).find(option => option.id === id)?.name).join(", ")}</li>
                                {/each}
                            </ul>
                            {#if paymentRequired}
                                {#if status.amount}
                                    <p>Importe de la inscripción <strong>{money.format(status.amount / 100)} MXN</strong></p>
                                    <p class="instructions">{status.instructions}</p>
                                    <label>Comprobante de pago
                                        <input type="file" accept=".pdf,.jpg,.jpeg,.png,.webp" required={!receipt}
                                            onchange={event => { receipt = event.currentTarget.files?.[0]; }} />
                                    </label>
                                    <p>{receipt?.name ?? "PDF, JPG, PNG o WEBP de hasta 10 MB."}</p>
                                {:else}
                                    <p>La tarifa todavía no está disponible. Contacta a <a href={"mailto:" + status.financeEmail}>Finanzas</a>.</p>
                                {/if}
                            {/if}
                            <div class="checks">
                                <label><input type="checkbox" bind:checked={rules} required />Acepto el <a href={status.rulesUrl} target="_blank" rel="noopener">reglamento</a>.</label>
                                <label><input type="checkbox" bind:checked={privacy} required />Acepto el <a href={status.privacyUrl} target="_blank" rel="noopener">aviso de privacidad</a>.</label>
                                <label><input type="checkbox" bind:checked={accuracy} required />Confirmo que los datos son correctos.</label>
                                <label><input type="checkbox" bind:checked={medical} required />{status.medicalConsent}</label>
                                {#if minor}<label><input type="checkbox" bind:checked={guardian} required />{status.guardianConsent}</label>{/if}
                            </div>
                        {/if}
                        <div class="actions">
                            {#if step > 0}<button type="button" class="secondary" onclick={() => go(step - 1)}>Atrás</button>{/if}
                            <button type="submit" disabled={step === 3 && paymentRequired && !status.amount}>{step === 3 ? "Enviar inscripción" : "Continuar"}</button>
                        </div>
                    </fieldset>
                </form>
            {/if}
            {#if busy}<p role="status">Procesando…</p>{/if}
        {/if}
    </div>
</section>

<style>
    .registration { background: var(--color-background); color: white; padding: clamp(1rem, 5vw, 4rem); font-family: var(--font-primary); }
    .shell { max-width: 54rem; margin: auto; }
    header { display: flex; gap: 1rem; align-items: center; border-bottom: 2px solid var(--brand-cyan); margin-bottom: 2rem; padding-bottom: 1rem; }
    header img { object-fit: contain; }
    .edition { margin: 0; color: var(--brand-yellow); }
    h1 { font-size: clamp(1.65rem, 4vw, 2.65rem); margin: 0; }
    h2 { margin-bottom: 1rem; }
    .progress { color: var(--color-text-secondary); margin-bottom: .35rem; }
    fieldset { min-inline-size: 0; border: 0; padding: 0; }
    fieldset fieldset { background: var(--color-surface); padding: 1rem; border: 1px solid var(--color-input-border); border-radius: .5rem; margin: 1rem 0; }
    legend { float: none; width: auto; font-size: 1.15rem; font-weight: 700; padding-inline: .4rem; }
    .grid { display: grid; gap: .75rem 1rem; grid-template-columns: repeat(auto-fit, minmax(min(100%, 19rem), 1fr)); }
    label { display: block; margin: .5rem 0; }
    label > :is(input:not([type="checkbox"]), textarea, select) { display: block; width: 100%; margin-top: .3rem; background: var(--color-surface-elevated); color: white; border: 1px solid var(--color-input-border); border-radius: .35rem; min-height: 2.75rem; padding: .5rem; color-scheme: dark; }
    textarea::placeholder { color: var(--color-text-secondary); }
    .checks { display: grid; gap: .25rem; margin-block: 1.25rem; }
    .checks input { margin-right: .5rem; accent-color: var(--brand-cyan); }
    .actions { display: flex; flex-wrap: wrap; gap: .75rem; margin-top: 1.25rem; }
    button { background: var(--brand-yellow); color: var(--brand-indigo); min-height: 2.75rem; padding: .55rem 1rem; border: 1px solid transparent; border-radius: .35rem; font-weight: 700; }
    button:disabled { opacity: .6; }
    button.secondary { background: transparent; color: var(--brand-cyan); border-color: currentColor; }
    a { color: var(--brand-cyan); text-decoration: underline; }
    :focus-visible { outline: 2px solid var(--brand-cyan); outline-offset: 3px; }
    .message { padding: .8rem 1rem; background: var(--color-surface); border-inline-start: 4px solid var(--brand-yellow); }
    .problem { border-color: var(--brand-coral); }
    .folio { overflow-wrap: anywhere; }
    .instructions { white-space: pre-wrap; }
</style>
