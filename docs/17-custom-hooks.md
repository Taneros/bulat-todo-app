# 17 — Custom Hooks Deep Dive

> **Goal**: Understand each custom hook in the project — what it does, how it works, and why it's structured as a hook.

---

## 1. Why Custom Hooks?

Custom hooks extract **reusable logic** out of components. A hook can:

- Use other hooks (`useState`, `useEffect`, `useRef`, etc.)
- Encapsulate stateful logic
- Be composed together (hooks calling hooks)
- Be tested independently

```mermaid
graph TB
    subgraph "Without custom hooks"
        A["Giant component with<br/>100+ lines of state logic"]
    end

    subgraph "With custom hooks"
        B["Small component<br/>calls useTasks()"]
        C["useTasks<br/>handles all state"]
        D["useIncompleteTaskScroll<br/>handles scroll logic"]
    end

    A -.->|refactor| B
    B --> C
    B --> D
```

---

## 2. `useTasks` — The Core Logic Hook

**File**: `entities/todo/model/useTasks.js`
**Used by**: `TasksProvider`

This hook is the **brain** of the app — it manages all task state and operations.

### What it returns

| Return value | Type | Purpose |
|---|---|---|
| `tasks` | Array | All tasks (from reducer) |
| `filteredTasks` | Array or null | Filtered tasks (from useMemo), null = no filter active |
| `addTask` | Function | Create a new task |
| `deleteTask` | Function | Delete one task (with animation) |
| `deleteAllTasks` | Function | Delete all tasks (with confirm) |
| `toggleTaskComplete` | Function | Toggle a task's done status |
| `searchQuery` | String | Current search input value |
| `setSearchQuery` | Function | Update search input |
| `newTaskInputRef` | Ref | Ref to the "new task" input field |
| `disappearingTaskId` | String or null | ID of task currently fading out |
| `appearingTaskId` | String or null | ID of task currently fading in |

### Internal architecture

```mermaid
graph TB
    subgraph "useTasks"
        R["useReducer<br/>tasksReducer, []"]
        S1["useState<br/>searchQuery"]
        S2["useState<br/>disappearingTaskId"]
        S3["useState<br/>appearingTaskId"]
        REF["useRef<br/>newTaskInputRef"]
        M["useMemo<br/>filteredTasks"]
        CB1["useCallback<br/>addTask"]
        CB2["useCallback<br/>deleteTask"]
        CB3["useCallback<br/>deleteAllTasks"]
        CB4["useCallback<br/>toggleTaskComplete"]
        FX["useEffect<br/>initial load + focus"]
    end

    R --> M
    S1 --> M
    R --> CB1
    R --> CB2
    R --> CB3
    R --> CB4
```

### The initial load effect

```jsx
useEffect(() => {
  newTaskInputRef.current.focus()

  tasksAPI.getAll().then((serverTasks) => {
    dispatch({ type: 'SET_ALL', tasks: serverTasks })
  })
}, [])
```

**Execution order on mount:**

```mermaid
sequenceDiagram
    participant Mount as Component Mount
    participant Effect as useEffect
    participant API as tasksAPI
    participant Reducer as tasksReducer

    Mount->>Effect: Run effect (after first render)
    Effect->>Effect: Focus input
    Effect->>API: getAll()
    Note over Effect: Component renders with empty tasks []
    API-->>Effect: [task1, task2, task3]
    Effect->>Reducer: dispatch SET_ALL
    Reducer-->>Effect: tasks = [task1, task2, task3]
    Note over Effect: Component re-renders with loaded tasks
```

---

## 3. `useIncompleteTaskScroll` — Scroll to First Incomplete

**File**: `entities/todo/model/useIncompleteTaskScroll.js`
**Used by**: `TasksProvider`

```jsx
const useIncompleteTaskScroll = (tasks) => {
  const firstIncompleteTaskRef = useRef(null)

  const firstIncompleteTaskId = useMemo(() => {
    const firstIncompleteTask = tasks.find(({ isDone }) => !isDone)
    return firstIncompleteTask?.id ?? null
  }, [tasks])

  return { firstIncompleteTaskRef, firstIncompleteTaskId }
}
```

### Hook composition

```mermaid
graph TB
    subgraph "useIncompleteTaskScroll"
        REF["useRef(null)"]
        MEMO["useMemo<br/>find first incomplete"]
    end

    subgraph "Returns"
        A["firstIncompleteTaskRef"]
        B["firstIncompleteTaskId"]
    end

    REF --> A
    MEMO --> B
```

**Why a separate hook?** The scroll-to-incomplete logic is a **distinct concern** from CRUD operations. Separating it into its own hook:

- Makes `useTasks` simpler (fewer responsibilities)
- Makes `useIncompleteTaskScroll` testable in isolation
- Follows the Single Responsibility Principle

---

## 4. `useCombinedRefs` — Merging Multiple Refs

**File**: `shared/hooks/useCombinedRefs.js`

```jsx
const useCombinedRefs = (...refs) => {
  return (node) => {
    refs.forEach((ref) => {
      if (!ref) return

      if (typeof ref === 'function') {
        ref(node)
      } else {
        ref.current = node
      }
    })
  }
}

export default useCombinedRefs
```

### The problem it solves

Sometimes a component needs **two refs** on the same DOM element:

```jsx
// Parent passes a ref (e.g., newTaskInputRef)
// Component also has its own internal ref

// Problem: only one ref can be attached to an element
<input ref={??} />
```

### How it works

```mermaid
graph TB
    A["useCombinedRefs(ref1, ref2)"] --> B["Returns callback ref"]
    B --> C["React attaches callback to DOM node"]
    C --> D["Callback iterates over all refs"]
    D --> E{"ref type?"}
    E -->|"Function ref"| F["Call ref(node)"]
    E -->|"Object ref"| G["Set ref.current = node"]
```

**Ref types in React:**

| Type | Example | How to set |
|---|---|---|
| Object ref | `useRef()` → `{ current: null }` | `ref.current = node` |
| Callback ref | `(node) => { ... }` | `ref(node)` — call it as a function |

`useCombinedRefs` handles both types, so it works with any ref regardless of how it was created.

**Current usage**: This hook is defined but **not actually used** in the current codebase. `Field.jsx` receives a single `ref` prop. If we needed the Field to also track its own internal ref (e.g., for auto-resize), `useCombinedRefs` would merge them:

```jsx
// Hypothetical usage in Field.jsx
const internalRef = useRef(null)
const combinedRef = useCombinedRefs(ref, internalRef)

<input ref={combinedRef} />
```

---

## 5. Hook Composition — How They Stack

```mermaid
graph TB
    subgraph "TasksProvider"
        UT["useTasks()"]
        UIS["useIncompleteTaskScroll(tasks)"]
        VAL["useMemo(() => value, [deps])"]
    end

    subgraph "useTasks internals"
        R["useReducer"]
        S["useState x3"]
        M["useMemo x1"]
        CB["useCallback x4"]
        FX["useEffect x1"]
        REF["useRef x1"]
    end

    subgraph "useIncompleteTaskScroll internals"
        REF2["useRef x1"]
        M2["useMemo x1"]
    end

    UT --> R
    UT --> S
    UT --> M
    UT --> CB
    UT --> FX
    UT --> REF
    UIS --> REF2
    UIS --> M2
    UT --> VAL
    UIS --> VAL
```

The `TasksProvider` calls two custom hooks, which themselves call built-in hooks. This is **hook composition** — building complex behavior from simpler pieces.

---

## 6. Rules of Hooks

Custom hooks must follow React's rules:

| Rule | Why | Violation consequence |
|---|---|---|
| Only call hooks at the **top level** | React relies on call order to match state | Hooks lose their state association |
| Never call hooks inside **loops, conditions, or nested functions** | Same reason — order must be consistent | Bugs, crashes, lost state |
| Only call hooks from **React function components or other hooks** | Hooks need the React rendering context | Error: "Hooks can only be called inside a component" |
| Hook name must start with **"use"** | Convention + React's linter plugin recognizes it | Linter won't catch rule violations |

**Example of a violation:**

```jsx
// WRONG — hook inside a condition
if (needsFilter) {
  const filteredTasks = useMemo(() => filter(tasks), [tasks])
}

// CORRECT — always call the hook, conditionally use the result
const filteredTasks = useMemo(() => {
  return needsFilter ? filter(tasks) : tasks
}, [tasks, needsFilter])
```
