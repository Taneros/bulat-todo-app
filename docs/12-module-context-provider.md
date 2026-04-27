# 12 — Module Deep Dive: TasksContext & TasksProvider

> **Goal**: Understand the Context + Provider pattern that distributes task data and operations to every component.

---

## 1. The Problem Context Solves

Without Context, data must be passed through every intermediate component (**prop drilling**):

```mermaid
graph TB
    A["TasksProvider<br/>(has tasks, addTask, etc.)"] -->|props| B["Todo"]
    B -->|props| C["AddTaskForm"]
    B -->|props| D["TodoList"]
    D -->|props| E["TodoItem 1"]
    D -->|props| F["TodoItem 2"]
    D -->|props| G["TodoItem 3"]

    style A fill:#4a90d9,color:#fff
    style B fill:#ddd
    style D fill:#ddd
```

`Todo` and `TodoList` would need to receive and **forward** every prop they don't use, just so `TodoItem` can access `deleteTask`, `toggleTaskComplete`, etc.

With Context, any descendant can read directly:

```mermaid
graph TB
    A["TasksProvider<br/>(provides context)"] -.->|useContext| C["AddTaskForm"]
    A -.->|useContext| E["TodoItem 1"]
    A -.->|useContext| F["TodoItem 2"]
    A -.->|useContext| G["TodoItem 3"]

    style A fill:#4a90d9,color:#fff
```

---

## 2. The Three-Part Pattern

```mermaid
graph TB
    subgraph "1. Create"
        A["createContext({})"]
    end
    subgraph "2. Provide"
        B["TasksProvider<br/>wraps children"]
    end
    subgraph "3. Consume"
        C["useContext(TasksContext)"]
    end

    A --> B
    B --> C
```

---

## 3. Code Walkthrough

### 3.1 Creating the Context

```jsx
export const TasksContext = createContext({})
```

`createContext({})` creates a context object with two properties:
- `TasksContext.Provider` — the component that provides the value
- `TasksContext` — the object you pass to `useContext()` to read the value

The `{}` is the **default value** — used only when a component calls `useContext(TasksContext)` outside any Provider.

### 3.2 The Provider

```jsx
export const TasksProvider = (props) => {
  const { children } = props

  const {
    tasks, filteredTasks, deleteTask, deleteAllTasks,
    toggleTaskComplete, searchQuery, setSearchQuery,
    newTaskInputRef, addTask, disappearingTaskId,
    appearingTaskId,
  } = useTasks()

  const {
    firstIncompleteTaskRef, firstIncompleteTaskId,
  } = useIncompleteTaskScroll(tasks)

  const value = useMemo(() => ({
    tasks, filteredTasks, deleteTask, deleteAllTasks,
    toggleTaskComplete, searchQuery, setSearchQuery,
    newTaskInputRef, addTask, disappearingTaskId,
    appearingTaskId, firstIncompleteTaskRef, firstIncompleteTaskId,
  }), [
    tasks, filteredTasks, deleteTask, deleteAllTasks,
    toggleTaskComplete, searchQuery, setSearchQuery,
    newTaskInputRef, addTask, disappearingTaskId,
    appearingTaskId, firstIncompleteTaskRef, firstIncompleteTaskId,
  ])

  return (
    <TasksContext.Provider value={value}>
      {children}
    </TasksContext.Provider>
  )
}
```

**Architecture diagram:**

```mermaid
graph TB
    subgraph "TasksProvider"
        subgraph "Hooks (data sources)"
            UT["useTasks()"]
            UIS["useIncompleteTaskScroll(tasks)"]
        end
        subgraph "Aggregation"
            MEMO["useMemo(() => ({...values}), [deps])"]
        end
        subgraph "Distribution"
            PROV["TasksContext.Provider<br/>value={value}"]
        end
    end

    subgraph "Consumers (any descendant)"
        C1["AddTaskForm"]
        C2["SearchTaskForm"]
        C3["TodoInfo"]
        C4["TodoList"]
        C5["TodoItem"]
    end

    UT --> MEMO
    UIS --> MEMO
    MEMO --> PROV
    PROV -.-> C1
    PROV -.-> C2
    PROV -.-> C3
    PROV -.-> C4
    PROV -.-> C5
```

### 3.3 The `useMemo` on the Context Value — Critical for Performance

```jsx
const value = useMemo(() => ({
  tasks, filteredTasks, deleteTask, /* ... */
}), [tasks, filteredTasks, deleteTask, /* ... */])
```

**Why is this `useMemo` essential?**

```mermaid
graph TB
    A["TasksProvider re-renders"] --> B{"value memoized?"}
    B -->|"Yes — useMemo"| C{"Any dependency changed?"}
    C -->|No| D["Same object reference"]
    D --> E["Consumers skip re-render ✓"]
    C -->|Yes| F["New object reference"]
    F --> G["All consumers re-render"]
    B -->|"No — raw object"| H["New object every render"]
    H --> I["ALL consumers re-render<br/>every time ✗"]
```

Without `useMemo`, every time `TasksProvider` re-renders, a **new** `{ tasks, addTask, ... }` object would be created. Even if nothing changed, every consumer would re-render because the object reference is new.

---

## 4. What Each Consumer Reads from Context

| Consumer | What it reads | What it calls (writes) |
|---|---|---|
| `AddTaskForm` | `newTaskInputRef` | `addTask()` |
| `SearchTaskForm` | `searchQuery` | `setSearchQuery()` |
| `TodoInfo` | `tasks` | `deleteAllTasks()` |
| `TodoList` | `tasks`, `filteredTasks` | — |
| `TodoItem` | `firstIncompleteTaskRef`, `firstIncompleteTaskId`, `disappearingTaskId`, `appearingTaskId`, `searchQuery` | `deleteTask()`, `toggleTaskComplete()` |
| `Todo` widget | `firstIncompleteTaskRef` | — (reads ref for scroll) |

```mermaid
graph TB
    subgraph "Context Value"
        V1["tasks"]
        V2["filteredTasks"]
        V3["addTask"]
        V4["deleteTask"]
        V5["deleteAllTasks"]
        V6["toggleTaskComplete"]
        V7["searchQuery"]
        V8["setSearchQuery"]
        V9["newTaskInputRef"]
        V10["disappearingTaskId"]
        V11["appearingTaskId"]
        V12["firstIncompleteTaskRef"]
        V13["firstIncompleteTaskId"]
    end

    subgraph "Consumers"
        ATF["AddTaskForm"]
        STF["SearchTaskForm"]
        TI["TodoInfo"]
        TL["TodoList"]
        TDI["TodoItem"]
        TD["Todo"]
    end

    V3 --> ATF
    V9 --> ATF
    V7 --> STF
    V8 --> STF
    V1 --> TI
    V5 --> TI
    V1 --> TL
    V2 --> TL
    V4 --> TDI
    V6 --> TDI
    V7 --> TDI
    V10 --> TDI
    V11 --> TDI
    V12 --> TDI
    V13 --> TDI
    V12 --> TD
```

---

## 5. The `deleteAllTasks` Bug

There's a subtle bug in the current `TasksContext.jsx`:

```jsx
const value = useMemo(() => ({
  // ...
  deleteAllTasks:     // ← notice: no value after the colon!
  toggleTaskComplete, // ← this becomes the value for deleteAllTasks
  // ...
}), [...])
```

The `deleteAllTasks:` line has **no value assigned** — it's just a label. JavaScript interprets this as:

```js
deleteAllTasks: toggleTaskComplete
```

So `deleteAllTasks` in context is actually `toggleTaskComplete`! The "Delete all" button is calling `toggleTaskComplete` instead of `deleteAllTasks`.

**Fix:**

```jsx
const value = useMemo(() => ({
  // ...
  deleteAllTasks,       // ← shorthand property (correct)
  toggleTaskComplete,   // ← shorthand property
  // ...
}), [...])
```

Or explicitly:

```jsx
deleteAllTasks: deleteAllTasks,
```

This is a great example of how a single missing comma/colon can introduce a hard-to-spot bug in JavaScript.
