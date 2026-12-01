# codemap

codemap reads a program and draws it as a map: pages, addresses, code and tables, joined by lines. A person asks for a change on that map, in words or by drawing. An AI coding agent writes the code. codemap then reads the code again, builds it, starts it, tries what the person said must work, and shows what really changed and whether the checks passed. The person accepts or rejects the change. Nothing is accepted by the tool on its own.

It is a prototype. Its first form was shown on two small made-up applications, a library and an order book, with a demo person pressing the buttons. It has not been used on a real project or by a real team, and the pictures below were made from those two samples.

> **This is the public showcase.** It holds the design diagrams and their sources, two screenshots, two sample modules with their tests, the diagram renderer and the licence. The full source is in a private repository. Nothing here runs the whole tool.

## The risk to know about first

To prove a change, codemap builds and starts the code the AI wrote, on the user's own machine, before the user has seen that code. An outside review of the prototype named this as its most serious weakness. A closed box for it, a container with no network and no view of the user's other files, is not built yet. Until it is, the tool is for machines and projects where running that code is acceptable. The architecture diagram below shows what runs where.

## What a client gets

| Need | How codemap meets it |
|---|---|
| See what an AI changed before accepting it | The map is drawn again from the code after the change, so it shows what is really there, not the AI's summary of it. |
| Proof that a change works | After each change the tool builds and runs the tests offline, starts the application, opens its pages in a browser, runs the tries the person wrote, and reports each result. |
| Access that matches what was decided | For each address the tool calls it as nobody and as each role, and says who was let in. A difference from the decision is reported as a failed check. |
| Personal data kept from roles that may not see it | For each column that looks like personal data, the person says which roles may see it. The tool puts a value it can recognise into a throwaway database and looks for the value in what the application shows or sends to each role. So far this is proved on PostgreSQL only, and with hand-written code. |
| A record of every decision | An accepted change becomes one Git commit in the project's own repository. A rejected change is put back as it was. |
| Code the team keeps | The result is an ordinary project in the team's Git. It builds and runs without codemap. |

## How a change is made and checked

![From a request on the map to a change you accept or reject](docs/workflow-change-loop.svg)

A request is made on a box of the map and kept with a copy of the code as it is. Claude Code then writes the change with file tools only: it cannot run a command, so the tool does the building, the starting and the checking itself. The tool hashes the project's files, builds it and runs its tests offline, starts it and calls it, and reads the code again. The map then shows which boxes changed, and each check says what it found.

A failed check waits for the person. The person can ask for the AI to try again with what failed, or choose automatic retries within set limits. Accept refuses if any file changed after the checks ran, so the change that is accepted is the change that was checked. Reject puts the copy back.

The flow stops in two places by design: the tool never accepts a change by itself, and a failed check waits for a person's choice before the AI is started again.

## Reading a program into the map

![From a project folder to the map](docs/workflow-read-into-map.svg)

The reader never runs the project and never changes it. Each stack reader adds classes, methods, addresses and jobs, and every fact keeps the file and line it came from. Tables are read from the migration SQL, pages from the screen code, and links to other systems from the plugin folder. The gaps the reader cannot close are kept as questions for a person.

The reader handles three kinds of application: Java with Spring Boot, Next.js with TypeScript, and Python with FastAPI. The status records say which of these have gone through the change loop with the AI itself writing the code, and which only through a stand-in for the AI. For Python the tool cannot yet install or start the application.

## Architecture

![The parts of codemap, and where code the AI wrote is built and run](docs/architecture.svg)

The map is a page served on the local machine. It calls a small local service, which takes calls from that page only and runs the change program. The change program keeps the project's files and its own copies, builds the project offline, starts the application on a free port of this machine, opens its pages in Chrome, and starts a throwaway database in Docker for the check. The only parts that reach outside the machine are the AI program, which sends the files it reads to its own service, and the two calls a person asks for: the public list of known security faults, and a push to the person's own Git repository. The tool never fetches a database image itself; Docker is told not to pull one.

The AI program and the started application both inherit this machine's environment variables. The tool keeps no password or key of its own, and the Git sign-in used for a push is the person's own. Plugin files name the settings a link needs and never hold a value.

## Screenshots

![The library sample as a map of blocks, with what the reader could not work out](docs/screenshots/map-street-1-blocks.png)

*The library sample from a distance: screens on the left, the addresses, the code in its layers, and the tables on the right.*

![The steps inside one method, read from the code by fixed rules](docs/screenshots/map-street-4-inside-a-method.png)

*What the library's lend method does, step by step. Each step links to its line in the code, and the explanation is made by fixed rules, not by an AI.*

## The stack

Node.js 24 runs the tool directly, with no build step for the tool itself. The map is a Vite web app with React 19 and TypeScript 7. Code is read with tree-sitter parsers for Java, JavaScript and TypeScript. The checks use Maven and Java 25 for Java projects, npm for Next.js projects, Chrome for browser checks, Docker for throwaway PostgreSQL, MySQL and Oracle databases, and Claude Code as the AI coding agent.

## What is built and what is not

Built, in a first form, and shown on the two samples:

- Reading Java with Spring Boot into the map, with the Next.js and Python readers beside it.
- The map: four levels that follow the zoom, search, what is connected to a box, and a list of gaps.
- Asking for a change in words on a box, or by drawing pages, tables, addresses, who may use them, and another system to call. Changing or taking away a field or a column by drawing.
- The checks described above, and the tries a person writes in plain lines.
- Databases: PostgreSQL, MySQL, Oracle and MongoDB, and one in memory for Java.
- Known security faults: the public list compared with the project's libraries on the machine, when a person asks.
- Start time, memory and the time each address takes, measured while the checks run.
- History: one Git commit per accepted change, undo of the last one, named releases, a lock on finished boxes, and a push to the person's own repository on request.
- A package for a server: one file that starts by itself, with a how-to text, for Java only.

Much of the second half of that list was tried with a stand-in for the AI, or with hand-written code, and not yet with the AI itself writing it. The status document says for each feature how far it was tried.

Not built yet: a closed box for the AI's code; real use by a real project or team; Python through the change loop, and an AI really writing a Next.js application; documents and e-signature, a container image, pipelines, deployment, and watching an application after release; more plugins; drawing business rules; and working in a team, with several changes at once or a second person approving a release.

## What is in this repository

| Path | Contents |
|---|---|
| `docs/` | The three diagrams, each as a picture and as the script that draws it, and two screenshots |
| `src/access.ts`, `test/access.test.ts` | Sample: who may use an address, and the check of who is let in |
| `src/olddata.ts`, `test/olddata.test.ts` | Sample: the data a change puts at stake, and what is said about it |
| `tools/diagrams/` | The renderer that draws every diagram from its script, and the shared drawing helpers |

The sample files, with their size and the number of test cases in each test file:

| File | Lines | Test cases |
|---|---:|---:|
| [`src/access.ts`](src/access.ts) | 129 |  |
| [`src/olddata.ts`](src/olddata.ts) | 67 |  |
| [`test/access.test.ts`](test/access.test.ts) | 120 | 7 |
| [`test/olddata.test.ts`](test/olddata.test.ts) | 59 | 4 |

The sample modules are chosen because they hold the decisions that matter most here: who may reach an address, and what a change does to data that already exists. Both are kept whole, with their real paths, and their tests are included. Each sample refers to types in the private model file, which the tests do not need at run time, so each test file runs on its own with `node --test`.

## Licence

All rights reserved. This repository is published for evaluation only; see [LICENSE](LICENSE). The code, documentation and diagrams may not be copied, used or redistributed without written permission from the authors.
