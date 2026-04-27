# 01 — FSD Deep Dive: Every Layer Explained

> **Goal**: Understand what each FSD layer does, what lives inside it, and why the import rule matters — using **real files** from this project.

---

## 1. The Golden Rule Recap

```mermaid
graph BT
    shared["shared<br/><i>Lowest</i>"] --> entities["entities"]
    entities --> features["features"]
    features --> widgets["widgets"]
    widgets --> pages["pages"]
    pages --> app["app<br/><i>Highest</i>"]

    style shared fill:#cc5555,color:#fff
    style entities fill:#e09040,color:#fff
    style features fill:#c4c44e,color:#333
    style widgets fill:#7bc67e,color:#fff
    style pages fill:#5ba8a0,color:#fff
    style app fill:#4a90d9,color:#fff
```

> **An arrow means "may import from".** The arrow direction is bottom → top. `app` can import from `pages`, `pages` from `widgets`, etc. **Never the reverse.**

If `shared` imported something from `features`, the diagram would have a backwards arrow — that's a **violation**.

---

## 2. Layer-by-Layer Breakdown

### 2.1 `shared/` — The Foundation

**Purpose**: Code that knows *nothing* about the business domain. It could be copied to any other React project and work unchanged.

| Slice | What it holds | Our project files |
|---|---|---|
| `shared/ui/` | Dumb, generic UI primitives | `Button.jsx`, `Field.jsx`, `RouterLink.jsx` |
| `shared/api/` | Low-level API clients | `tasks/index.js` (fetch wrapper) |
| `shared/hooks/` | Generic, reusable hooks | `useCombinedRefs.js` |
| `shared/utils/` | Pure utility functions | `highlight.js` |
| `shared/assets/` | Static files | SVG icons |

**Key trait**: No `shared/` file ever imports from `entities/`, `features/`, `widgets/`, `pages/`, or `app/`.

**Example — `shared/api/tasks/index.js`:**

```js
const URL = 'http://localhost:3001/tasks'
const headers = { 'Content-Type': 'application/json' }

const tasksAPI = {
  getAll: (signal) => fetch(URL, { signal }).then(r => r.json()),
  add: (task, signal) => fetch(URL, {
    method: 'POST', headers, body: JSON.stringify(task), signal
  }).then(r => r.json()),
  // ...
}
export default tasksAPI
```

Notice: this file just wraps `fetch`. It doesn't know about React, tasks as a "concept", or any component. That's what makes it `shared`.

---

### 2.2 `entities/` — Business Data & Its UI

**Purpose**: The core business entities of the app. An entity knows about *its own* data structure, its state management, and how to render itself — but it knows **nothing** about features or pages.

Our project has one entity: **`todo`**.

```
entities/todo/
├── index.js                  # Barrel export
├── model/                    # State & logic
│   ├── TasksContext.jsx      #   Context + Provider
│   ├── useTasks.js           #   Main hook: useReducer, CRUD handlers
│   ├── useIncompleteTaskScroll.js
│   └── useTasksLocalStorage.js   # (unused — alternative persistence)
└── ui/                       # Entity-specific components
    ├── TodoItem/
    │   ├── TodoItem.jsx
    │   ├── TodoItem.module.scss
    │   └── index.js
    └── TodoList/
        ├── TodoList.jsx
        └── index.js
```

**What `entities/todo` imports:**

```mermaid
graph LR
    subgraph "entities/todo"
        CTX[TasksContext]
        UT[useTasks]
        UIS[TodoItem / TodoList]
    end
    subgraph "shared"
        API[tasksAPI]
        UI[Button / Field / RouterLink]
        HOOK[useCombinedRefs]
        UTIL[highlight]
    end

    CTX --> UT
    UT --> API
    UIS --> UI
    UIS --> UTIL
    UIS --> HOOK
```

Notice: `entities/todo` only imports from `shared/`. It does **not** import from `features/`, `widgets/`, or `pages/`.

**The barrel file (`entities/todo/index.js`):**

```js
export { TasksContext, TasksProvider } from './model/TasksContext'
export { default as TodoItem } from './ui/TodoItem'
export { default as TodoList } from './ui/TodoList'
```

This is called a **barrel export** — it re-exports the entity's public API from a single entry point. Consumers write:

```js
import { TasksContext, TodoItem, TodoList } from '@/entities/todo'
```

instead of digging into internal paths. If the internal structure changes, only the barrel file needs updating.

---

### 2.3 `features/` — User Actions

**Purpose**: A feature is a **single user action** that involves one or more entities. Features import from `entities/` (to read/write entity state) and `shared/` (for UI primitives).

Our project has three features:

| Feature | User action | Files |
|---|---|---|
| `add-task` | Create a new task | `AddTaskForm.jsx` |
| `search-task` | Filter tasks by text | `SearchTaskForm.jsx` |
| `stats` | View completion count, delete all | `TodoInfo.jsx` |

```mermaid
graph LR
    subgraph "features"
        AT[add-task<br/>AddTaskForm]
        ST[search-task<br/>SearchTaskForm]
        SI[stats<br/>TodoInfo]
    end
    subgraph "entities"
        CTX[TasksContext]
    end
    subgraph "shared"
        FLD[Field]
        BTN[Button]
    end

    AT --> CTX
    ST --> CTX
    SI --> CTX
    AT --> FLD
    AT --> BTN
    ST --> FLD
```

**Key trait**: A feature does **not** import from other features, and never from `widgets/` or `pages/`.

Why? Because features should be independently composable. If `add-task` imported from `search-task`, you couldn't use the add form without also bundling the search form — they'd be coupled.

---

### 2.4 `widgets/` — Composed UI Blocks

**Purpose**: A widget **composes** features and entities into a cohesive UI block that a page can simply drop in.

Our project has one widget: **`Todo`**.

```mermaid
graph TB
    subgraph "widgets/Todo"
        W[Todo.jsx]
    end
    subgraph "features"
        AT[AddTaskForm]
        ST[SearchTaskForm]
        TI[TodoInfo]
    end
    subgraph "entities"
        TL[TodoList]
        CTX[TasksContext]
    end
    subgraph "shared"
        BTN[Button]
    end

    W --> AT
    W --> ST
    W --> TI
    W --> TL
    W --> CTX
    W --> BTN
```

`Todo.jsx` is essentially a **layout file**:

```jsx
const Todo = () => {
  const { firstIncompleteTaskRef } = useContext(TasksContext)

  return (
    <div className={styles.todo}>
      <h1 className={styles.title}>To Do List</h1>
      <AddTaskForm styles={styles} />
      <SearchTaskForm styles={styles} />
      <TodoInfo styles={styles} />
      <Button onClick={() => firstIncompleteTaskRef.current?.scrollIntoView({ behavior: 'smooth' })}>
        Show first incomplete task
      </Button>
      <TodoList styles={styles} />
    </div>
  )
}
```

It doesn't contain business logic — it **arranges** features and entities on the screen.

---

### 2.5 `pages/` — Route-Level Components

**Purpose**: A page is what the router renders for a given URL. Its job is to **assemble** widgets and provide any page-level providers.

| Page | Route | What it renders |
|---|---|---|
| `TasksPage` | `/` | `<TasksProvider>` wrapping `<Todo />` |
| `TaskPage` | `/tasks/:id` | Single task detail view |

```mermaid
graph TB
    subgraph "pages"
        TP[TasksPage]
        SP[TaskPage]
    end
    subgraph "widgets"
        TD[Todo]
    end
    subgraph "entities"
        PROV[TasksProvider]
    end

    TP --> PROV
    TP --> TD
```

**Why does `TasksPage` wrap `Todo` in `TasksProvider`?** Because the Context Provider needs to sit *above* every component that reads from the context. The page is the right place — it's the outermost component for that route.

---

### 2.6 `app/` — The Application Shell

**Purpose**: The top-level configuration: global styles, routing setup, the root component.

```
app/
├── App.jsx          # Imports styles, defines routes, renders Router
├── index.js         # Barrel
├── routing/
│   ├── Router.jsx   # Custom router component
│   └── index.js
└── styles/
    ├── fonts.css
    ├── globals.css
    ├── index.js     # Imports all CSS files in order
    ├── normalize.css
    ├── utils.css
    └── variables.css
```

**App.jsx — the root:**

```jsx
import '@/app/styles'
import Router from '@/app/routing'
import { TasksPage, TaskPage } from '@/pages'

const routes = {
  '/': TasksPage,
  '/tasks/:id': TaskPage,
  '*': () => <div>Not Found</div>,
}

const App = () => <Router routes={routes} />
export default App
```

The `app` layer imports from `pages` (the route map) and `shared` (via styles). It never reaches deeper than `pages`.

---

## 3. Full Dependency Map — All Imports Visualized

```mermaid
graph TB
    subgraph app["app/"]
        APP[App.jsx]
        ROUTER[Router.jsx]
        STYLES[styles/]
    end
    subgraph pages["pages/"]
        TP[TasksPage]
        SP[TaskPage]
    end
    subgraph widgets["widgets/"]
        TODO[Todo]
    end
    subgraph features["features/"]
        AT[AddTaskForm]
        ST[SearchTaskForm]
        TI[TodoInfo]
    end
    subgraph entities["entities/todo"]
        CTX[TasksContext<br/>TasksProvider]
        UT[useTasks]
        UIS[TodoItem]
        UILL[TodoList]
        SCROLL[useIncompleteTaskScroll]
    end
    subgraph shared["shared/"]
        API[tasksAPI]
        BTN[Button]
        FLD[Field]
        RL[RouterLink]
        HOOK[useCombinedRefs]
        UTIL[highlight]
    end

    APP --> ROUTER
    APP --> STYLES
    APP --> TP
    APP --> SP
    TP --> TODO
    TODO --> AT
    TODO --> ST
    TODO --> TI
    TODO --> UIS
    TODO --> CTX
    TODO --> BTN
    AT --> CTX
    AT --> FLD
    AT --> BTN
    ST --> CTX
    ST --> FLD
    TI --> CTX
    CTX --> UT
    CTX --> SCROLL
    UIS --> CTX
    UIS --> RL
    UIS --> UTIL
    UILL --> CTX
    UILL --> UIS
    UT --> API
```

**Trace any arrow — it always points downward** (from a higher layer to a lower one). That's FSD working correctly.

---

## 4. Barrel Exports — The Public API Pattern

Every FSD slice has an `index.js` that re-exports its public interface. This is crucial:

| Without barrel | With barrel |
|---|---|
| `import TodoItem from '@/entities/todo/ui/TodoItem/TodoItem'` | `import { TodoItem } from '@/entities/todo'` |
| Coupled to internal file structure | Internal restructuring doesn't break consumers |
| Import paths are long and fragile | Import paths are short and stable |

**Rule of thumb**: Always import from the barrel (`index.js`), never from internal paths.

---

## 5. Common Beginner Mistakes with FSD

| Mistake | Why it's wrong | Fix |
|---|---|---|
| Putting a component in `shared/ui/` that imports from `entities/` | `shared` must be domain-agnostic | Move it to the appropriate `features/` or `entities/` slice |
| Two features importing each other | Creates circular dependency | Extract shared logic to `entities/` or `shared/` |
| A page directly rendering a `shared/ui/Button` | Pages should compose widgets, not raw primitives (minor violation, acceptable for simple apps) | Go through a widget or feature |
| Skipping barrel exports | Fragile imports, harder refactoring | Always add `index.js` with re-exports |
