# 00 — Architecture Overview

> **Goal**: Understand the *bird's-eye view* of this Todo App before we zoom into any single file.

---

## 1. What Is Feature-Sliced Design (FSD)?

Feature-Sliced Design is a **project-organisation methodology** for frontend applications. It divides code into horizontal **layers**, each with a clear purpose and a strict **import rule**: a layer may only import from layers *below* it, never from layers above.

```
┌─────────────────────────┐
│  app       → Entry point│
├─────────────────────────┤
│  pages     → Route pages│
├─────────────────────────┤
│  widgets   → Composed UI│
├─────────────────────────┤
│  features  → User actions│
├─────────────────────────┤
│  entities  → Business data│
├─────────────────────────┤
│  shared    → Reusable kit│
└─────────────────────────┘
   ↑ imports flow UP only
```

### Why FSD for this project?

| Problem without FSD | What FSD gives us |
|---|---|
| Files dumped in one folder — hard to find anything | Every file lives in a *named, purposeful* layer |
| Components import each other in circles | Strict one-directional imports prevent circular dependencies |
| Changing one feature breaks another | Features are isolated; shared code lives in `shared` |
| New developer asks "where do I put this?" | The layer hierarchy answers that question for you |

---

## 2. FSD Layer Hierarchy — Our Project

```mermaid
graph TB
    subgraph "FSD Layers"
        A["app<br/><i>Application Layer</i>"]
        B["pages<br/><i>Page Layer</i>"]
        C["widgets<br/><i>Widget Layer</i>"]
        D["features<br/><i>Feature Layer</i>"]
        E["entities<br/><i>Entity Layer</i>"]
        F["shared<br/><i>Shared Layer</i>"]
    end
    A --> B
    B --> C
    C --> D
    D --> E
    E --> F

    style A fill:#4a90d9,color:#fff
    style B fill:#5ba8a0,color:#fff
    style C fill:#7bc67e,color:#fff
    style D fill:#c4c44e,color:#333
    style E fill:#e09040,color:#fff
    style F fill:#cc5555,color:#fff
```

**Import rule (the golden rule of FSD):**

> A layer can only import from layers **below** it.
> `app → pages → widgets → features → entities → shared`

Violating this (e.g. `shared` importing from `features`) creates coupling and defeats the whole purpose.

---

## 3. Directory Structure — Every File Mapped

```
src/
├── app/                          # Application Layer
│   ├── App.jsx                   #   Root component, mounts Router
│   ├── index.js                  #   Barrel export
│   ├── routing/
│   │   ├── Router.jsx            #   Custom client-side router
│   │   └── index.js
│   └── styles/
│       ├── fonts.css
│       ├── globals.css
│       ├── index.js              #   Barrel: imports all CSS files
│       ├── normalize.css
│       ├── utils.css
│       └── variables.css
│
├── pages/                        # Page Layer
│   ├── TasksPage/
│   │   ├── TasksPage.jsx         #   Wraps Todo in TasksProvider
│   │   └── index.js
│   └── TaskPage/
│       ├── TaskPage.jsx          #   Single task detail (route /tasks/:id)
│       └── index.js
│
├── widgets/                      # Widget Layer
│   └── Todo/
│       ├── Todo.jsx              #   Composes features + entities into one block
│       ├── Todo.module.scss
│       └── index.js
│
├── features/                     # Feature Layer
│   ├── add-task/
│   │   ├── AddTaskForm.jsx       #   Form to create a new task
│   │   └── index.js
│   ├── search-task/
│   │   ├── SearchTaskForm.jsx    #   Search input to filter tasks
│   │   └── index.js
│   └── stats/
│       ├── TodoInfo.jsx          #   "Done X from Y" + Delete All button
│       └── index.js
│
├── entities/                     # Entity Layer
│   └── todo/
│       ├── index.js              #   Barrel: exports context, TodoItem, TodoList
│       ├── model/
│       │   ├── TasksContext.jsx   #   React Context + Provider
│       │   ├── useTasks.js       #   Core state & logic hook (useReducer)
│       │   ├── useTasksLocalStorage.js  #   localStorage persistence (unused in current build)
│       │   └── useIncompleteTaskScroll.js  #   Scroll-to-first-incomplete logic
│       └── ui/
│           ├── TodoItem/
│           │   ├── TodoItem.jsx   #   Single task row
│           │   ├── TodoItem.module.scss
│           │   └── index.js
│           └── TodoList/
│               ├── TodoList.jsx   #   List of TodoItems
│               └── index.js
│
├── shared/                       # Shared Layer
│   ├── api/
│   │   └── tasks/
│   │       └── index.js          #   tasksAPI: fetch wrapper for json-server
│   ├── assets/
│   │   └── icons/                #   SVG icons
│   ├── hooks/
│   │   └── useCombinedRefs.js    #   Merges multiple React refs
│   ├── ui/
│   │   ├── Button/
│   │   │   ├── Button.jsx
│   │   │   ├── Button.module.scss
│   │   │   └── index.js
│   │   ├── Field/
│   │   │   ├── Field.jsx
│   │   │   ├── Field.module.scss
│   │   │   └── index.js
│   │   └── RouterLink/
│   │       ├── RouterLink.jsx
│   │       └── index.js
│   └── utils/
│       └── highlight.js          #   Search-highlight utility
│
└── main.jsx                      # Vite entry: createRoot → <App />
```

---

## 4. How the App Boots Up

```mermaid
sequenceDiagram
    participant Vite as Vite Dev Server
    participant main as main.jsx
    participant App as App.jsx
    participant Styles as styles/index.js
    participant Router as Router.jsx
    participant Page as TasksPage

    Vite->>main: Load entry point
    main->>App: render <App />
    App->>Styles: Import global CSS
    App->>Router: Render <Router routes={...} />
    Router->>Router: Read window.location.pathname
    Router->>Page: Match "/" → <TasksPage />
    Page->>Page: Wrap in <TasksProvider>
    Page->>Page: Render <Todo /> widget
```

**Step-by-step:**

1. **`main.jsx`** — Vite's entry. Calls `createRoot(document.getElementById("root")).render(<App />)`.
2. **`App.jsx`** — Imports global styles, defines the route map `{ "/": TasksPage, "/tasks/:id": TaskPage, "*": NotFound }`, renders `<Router>`.
3. **`Router.jsx`** — Reads the current URL, matches it against route patterns, renders the matching page component.
4. **`TasksPage`** — The only page that matters right now. Wraps the `<Todo />` widget in `<TasksProvider>` so the entire widget tree has access to task state.
5. **`Todo` widget** — Composes the features (`AddTaskForm`, `SearchTaskForm`, `TodoInfo`) and entity UI (`TodoList`) into a single layout.

---

## 5. Key Architectural Decisions

| Decision | Why? |
|---|---|
| **Custom router** instead of `react-router` | Learning exercise — understand how routing works under the hood |
| **`useReducer` + Context** instead of Redux | Keeps the dependency list small; the app is simple enough that Context suffices |
| **json-server** as a fake REST API | Simulates a real backend without writing one; teaches async flow |
| **SCSS Modules** for styling | Scoped class names — no global namespace collisions |
| **Barrel `index.js` files** | Clean imports: `import { TodoItem } from '@/entities/todo'` instead of deep paths |
| **Path alias `@/`** | Vite config maps `@` → `./src`, so imports read as `@/entities/todo` instead of `../../../entities/todo` |

---

## 6. Reading Order

These docs are numbered for a reason. Read them in order:

1. **00 — Architecture Overview** ← you are here
2. **01 — FSD Deep Dive** — each layer in detail
3. **02 — React Fundamentals** — hooks, JSX, component model
4. **03 — State Management Patterns** — Context, useReducer, state flow
5. **04 — Data Flow Overview** — how data moves through the app
6. **05–10** — individual function data-flow diagrams
7. **11–15** — module deep dives
8. **16–19** — advanced topics
9. **20–21** — quick reference & glossary
