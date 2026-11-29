import type { Load } from "@sveltejs/kit";
import { nombreEdicion, registroConfig } from "$lib/data/registro";

export const load: Load = () => {
    return {
        title: `Registro de delegaciones | ${registroConfig.edicion}`,
        description: `Formulario de registro de delegaciones para ${nombreEdicion}.`
    };
};
