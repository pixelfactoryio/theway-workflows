# Code Lens: AI Slop

Find the marks of generated code and docs that add noise without value:

- Comments that restate the code, narrate obvious steps, or tell the history of the change ("now", "previously", "used to") instead of the why.
- Doc comments longer than what they document; the same explanation repeated in comments and docs.
- Defensive checks for impossible states, re-validation of already validated input, error wrapping that adds nothing, errors that can never occur.
- Dead code: unused functions, parameters, fields or exports, values assigned and never read, parameters threaded through layers and ignored. Confirm with a search that nothing else uses it.
- Near-duplicate functions and inconsistent names for the same thing.
- Docs and examples that are padded, repeat themselves across sections, or describe implementation trivia users do not need.

Each finding quotes the noise briefly and says what to do: delete, shorten to a given wording, or merge with a named place.
