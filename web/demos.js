import { base } from "$app/paths";
import { Component } from "$lib/experiment";

// Use the same profiles and defaults as the component palette. Each demo
// creates a new, editable experiment without requiring external assets.
function component(routine, tag, params) {
    const item = new Component(tag);
    item.exp = routine.exp;
    for (const [key, value] of Object.entries(params)) item.params[key].val = value;
    routine.insertComponent(item, -1);
}

export const demos = [
    {
        id: "TextTiming", label: "Text timing",
        build(exp) {
            const trial = exp.routines[0];
            component(trial, "TextComponent", { name: "fixation", text: "+", stopVal: 0.5 });
            component(trial, "TextComponent", { name: "greeting", text: "Hello, PsychoPy!", startVal: 0.5, stopVal: 1.5 });
        }
    },
    {
        id: "ReactionTime", label: "Reaction time",
        build(exp) {
            const trial = exp.routines[0];
            component(trial, "TextComponent", {
                name: "instructions", text: "Press SPACE when you see GO", stopVal: 2
            });
            component(trial, "TextComponent", {
                name: "targetWord", text: "GO", color: "lime", startVal: 2, stopVal: ""
            });
            component(trial, "KeyboardComponent", {
                name: "response", allowedKeys: "'space'", startVal: 2, stopVal: "", forceEndRoutine: true
            });
        }
    },
    {
        id: "Stroop", label: "Stroop task",
        build(exp) {
            const intro = exp.routines[0];
            intro.settings.params.name.val = "instructions";
            component(intro, "TextComponent", {
                name: "promptText", text: "Identify the ink colour, not the word.\n\nR = red       B = blue\n\nPress SPACE to begin", stopVal: ""
            });
            component(intro, "KeyboardComponent", {
                name: "beginTask", allowedKeys: "'space'", stopVal: "", forceEndRoutine: true
            });
            for (const [name, text, color] of [["congruent", "BLUE", "blue"], ["incongruent", "BLUE", "red"]]) {
                exp.addDefaultRoutine();
                const trial = exp.routines.at(-1);
                trial.settings.params.name.val = name;
                component(trial, "TextComponent", { name: name + "Word", text, color, stopVal: "" });
                component(trial, "KeyboardComponent", {
                    name: name + "Key", allowedKeys: "'r','b'", forceEndRoutine: true, stopVal: "",
                    storeCorrect: true, correctAns: color[0]
                });
            }
        }
    }
];

export function openDemo(demo) {
    window.open(`${base}/builder/?demo=${demo.id}`, "_blank");
}

export async function loadDemo(exp, id) {
    const demo = demos.find(item => item.id === id);
    if (!demo) throw new Error("Unknown experiment demo.");
    await exp.ready;
    exp.file.stem = demo.id;
    exp.file.name = demo.id + ".psyexp";
    exp.settings.params.expName.val = demo.id;
    exp.setPilotMode(true);
    demo.build(exp);
}
