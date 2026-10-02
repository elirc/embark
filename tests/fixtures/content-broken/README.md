# Deliberately broken content

Each folder is a complete, tiny content root with exactly one planted problem. The validator
must reject each one with a clear reason (`tests/unit/validator-broken.test.ts` runs them in
Node; `tests/e2e/check-validator.spec.ts` runs one through the real CLI and browser).

| Folder                   | Planted problem                                              | Pass              |
| ------------------------ | ------------------------------------------------------------ | ----------------- |
| `solution-fails`         | an exercise solution fails its own output check              | execution         |
| `wrong-example-passes`   | a `wrongExample` passes every check                          | execution         |
| `files-after-mismatch`   | a step's `filesAfter` fails its task; last step differs      | execution         |
| `challenge-hidden-fails` | a challenge solution fails a hidden test                     | execution         |
| `predict-wrong`          | a predict exercise's `answer` is not the real output         | execution         |
| `example-throws`         | a glossary example throws at run time                        | execution         |
| `dangling-glossary`      | a lesson lists a glossary term that does not exist           | references        |
| `below-standards`        | a lesson far below the SPEC 6 lesson standard                | standards         |
| `hint-link-dangling`     | an exercise hint links to a glossary term that is missing    | inline Markdown   |
| `option-link-relative`   | a quiz explanation links without a leading `/`               | inline Markdown   |
| `glossary-unlisted`      | prose uses glossary terms the lesson does not list (warning) | glossary coverage |

The inline-Markdown and glossary-coverage trees are checked in
`tests/unit/validator-authoring.test.ts`.
