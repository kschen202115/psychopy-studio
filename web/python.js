import { sendOfficialBackendCommand } from "$lib/official/backend.js";
import { collectExperimentResources, conditionResource } from "./resources.js";

// Only implement the Builder calls supported by official_core.handle_command.
// Keep the desktop liaison's response convention for "run" and "try".
export async function send(venv, message, timeout) {
    const [method, ...args] = message.args;
    const kwargs = { ...message.kwargs };
    try {
        if (method === "psychopy.data.utils:importConditions") {
            kwargs.resources = [await conditionResource(kwargs.fileName)];
        }
        const result = await sendOfficialBackendCommand(method, kwargs, { args, timeout });
        return message.command === "try" ? { success: true, result } : result;
    } catch (error) {
        if (message.command === "try") return { success: false, error: error.message };
        throw error;
    }
}

export async function compile(experiment, target) {
    await experiment.ready;
    const psyexpContent = new XMLSerializer().serializeToString(experiment.toXML());
    const psyexpPath = experiment.file.name;
    const outfile = target === "PsychoJS" ? "experiment.js" : "experiment.py";
    const resources = await collectExperimentResources();
    const result = await sendOfficialBackendCommand(`compile${target}`, {
        psyexpContent, psyexpPath, outfile, resources
    });
    if (!result.ok || !result.script) {
        throw new Error(result.blocker || `Failed to compile ${target}.`);
    }
    return result;
}
