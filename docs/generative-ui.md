# Generative UI

The copilot can put a card in the conversation instead of only text. The model does not send HTML or code. It sends one JSON object from a fixed catalog, the client checks the shape, and React renders a stock shadcn component.

## What we considered

**OpenUI** (the project James named, from Weights & Biases) turns a description into UI source: HTML, React, or a live preview you iterate on. It is a design tool, not a runtime you embed in this PWA. Shipping it would mean executing generated code in the browser. That is the wrong trust boundary for a technician's phone.

**Vercel AI SDK** maps model tool calls to React components. It fits a server-rendered chat and pulls in a larger client. This app calls Gemini from the browser and has no server, so the SDK's transport is extra machinery for the same idea: a tool result becomes a component.

**A2UI-style specs** are the fit. The agent emits a small declarative document. The client owns every component. Unknown fields are dropped.

## What we ship

`src/logic/genui.ts` accepts only `choices`, `checklist`, `form`, `readings`, `record`, `confirm`, and `card`. `validateSpec` returns null for anything else, including a type of `html`. `GenView` renders the object with Button, Card, and Input.

Without an API key, `scriptedSpec` returns a heat-pump checklist or a static-pressure form for those prompts. With a key, Gemini is asked for the same JSON and the reply is parsed and validated. If parsing fails, the scripted card is used, then plain text.

Taps on a generated card come back into the conversation as ordinary messages (`Checked: …`, form values, `Yes`). Those messages can be logged like anything else the tech typed. The card cannot run scripts or change a record by itself.

## Tradeoffs

The catalog is small on purpose. A new kind of card means a new branch in the validator and the renderer, not a new prompt. The model can be wrong inside a label, but it cannot invent a component. OpenUI would look more flexible and would be harder to keep safe offline.
