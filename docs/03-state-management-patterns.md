# 03 — State Management Patterns

> **Goal**: Understand how state is created, stored, modified, and propagated in this app.

---

## 1. The State Architecture — Big Picture

```mermaid
graph TB
    subgraph "UI Layer — reads state"
        AT[AddTaskForm]
        ST[SearchTaskForm]
        TI[TodoInfo]
        TL[TodoList]
        TDI[TodoItem]
    end

    subgraph "Context — distributes state"
        CTX["TasksContext<br/>useMemo value"]
        PROV["TasksProvider"]
    end

    subgraph "State Layer — owns state"
        UT["useTasks<br/>useReducer + useState"]
        SCROLL["useIncompleteTaskScroll<br/>useRef + useMemo"]
    end

    subgraph "Persistence — saves state"
        API["tasksAPI<br/>fetch → json-server"]
    end

    PROV -->|provides| CTX
    UT -->|feeds| PROV
    SCROLL -->|feeds| PROV
    API -->|reads/writes| UT
    CTX -->|useContext| AT
    CTX -->|useContext| ST
    CTX -->|useContext| TI
    CTX -->|useContext| TL
    CTX -->|useContext| TDI
```

---

## 2. State Ownership — Who Owns What?

### Rule: State lives at the lowest common ancestor

In this app, the **TasksProvider** (inside `TasksPage`) is the single owner of all task-related state. Every component beneath it accesses state through context.

| State variable | Type | Owner | Why here? |
|---|---|---|---|
| `tasks` (array) | `useReducer` | `useTasks` | Central task list — every component needs it |
| `searchQuery` | `useState` | `useTasks` | Controls filtering — shared by SearchTaskForm + TodoList |
| `disappearingTaskId` | `useState` | `useTasks` | Animation state — shared by TodoItem |
| `appearingTaskId` | `useState` | `useTasks` | Animation state — shared by TodoItem |
| `newTaskInputRef` | `useRef` | `useTasks` | Input focus — shared by AddTaskForm |
| `firstIncompleteTaskRef` | `useRef` | `useIncompleteTaskScroll` | Scroll target — shared by TodoItem + Todo widget |
| `newTaskTitle` | `useState` | `AddTaskForm` | Only this form uses it — no need to lift |
| `error` | `useState` | `AddTaskForm` | Only this form uses it |

```mermaid
graph TB
    subgraph "Global state (in Context)"
        T["tasks (reducer)"]
        SQ["searchQuery"]
        DIS["disappearingTaskId"]
        APP["appearingTaskId"]
        NIR["newTaskInputRef"]
        FIR["firstIncompleteTaskRef"]
    end

    subgraph "Local state (component-only)"
        NTT["newTaskTitle"]
        ERR["error"]
    end

    NTT -.->|owned by| ATF["AddTaskForm"]
    ERR -.->|owned by| ATF
```

**Key insight**: `newTaskTitle` and `error` are local to `AddTaskForm` because **no other component needs them**. If another component needed `newTaskTitle`, we'd lift it up to context.

---

## 3. Context API — The Distribution Mechanism

### Step 1: Create the context

```jsx
// TasksContext.jsx
export const TasksContext = createContext({})
```

`createContext({})` creates a context with a default value of `{}`. The default is used when a component calls `useContext(TasksContext)` **outside** any Provider — which shouldn't happen in our app, but it's a safety net.

### Step 2: Create the Provider

```jsx
export const TasksProvider = ({ children }) => {
  const { tasks, filteredTasks, deleteTask, ... } = useTasks()
  const { firstIncompleteTaskRef, firstIncompleteTaskId } = useIncompleteTaskScroll(tasks)

  const value = useMemo(() => ({
    tasks, filteredTasks, deleteTask, deleteAllTasks,
    toggleTaskComplete, searchQuery, setSearchQuery,
    newTaskInputRef, addTask, disappearingTaskId,
    appearingTaskId, firstIncompleteTaskRef, firstIncompleteTaskId,
  }), [tasks, filteredTasks, ...])

  return (
    <TasksContext.Provider value={value}>
      {children}
    </TasksContext.Provider>
  )
}
```

### Step 3: Place the Provider in the tree

```jsx
// TasksPage.jsx
const TasksPage = () => (
  <TasksProvider>
    <Todo />
  </TasksProvider>
)
```

### Step 4: Consume the context

```jsx
// Any descendant component
const { addTask, newTaskInputRef } = useContext(TasksContext)
```

### Context flow diagram

```mermaid
sequenceDiagram
    participant TP as TasksProvider
    participant CTX as TasksContext
    participant UT as useTasks
    participant UI as TodoItem (consumer)

    TP->>UT: Call useTasks()
    UT-->>TP: Return { tasks, addTask, ... }
    TP->>CTX: Provide value={...}
    UI->>CTX: useContext(TasksContext)
    CTX-->>UI: Return current value
    Note over UI: UI reads tasks, calls addTask, etc.
```

---

## 4. `useReducer` — The State Engine

### Why not just `useState`?

```jsx
// With useState — scattered logic
const [tasks, setTasks] = useState([])
const addTask = (task) => setTasks(prev => [...prev, task])
const deleteTask = (id) => setTasks(prev => prev.filter(t => t.id !== id))
// ... more scattered operations

// With useReducer — all transitions in one place
const [tasks, dispatch] = useReducer(tasksReducer, [])
dispatch({ type: 'ADD', task })
dispatch({ type: 'DELETE', id })
```

The reducer **centralizes** every way the state can change. You can look at `tasksReducer` and see the complete list of possible state transitions.

### The reducer function — pure and predictable

```jsx
const tasksReducer = (state, action) => {
  switch (action.type) {
    case 'SET_ALL':
      return Array.isArray(action.tasks) ? action.tasks : state
    case 'ADD':
      return [...state, action.task]
    case 'TOGGLE_COMPLETE':
      return state.map(task =>
        task.id === action.id ? { ...task, isDone: action.isDone } : task
      )
    case 'DELETE':
      return state.filter(task => task.id !== action.id)
    case 'DELETE_ALL':
      return []
    default:
      return state
  }
}
```

```mermaid
graph TB
    A["dispatch({ type, ...payload })"] --> B["tasksReducer(state, action)"]
    B --> C{action.type}
    C -->|SET_ALL| D["Replace entire array"]
    C -->|ADD| E["Append new task"]
    C -->|TOGGLE_COMPLETE| F["Map: update matching task"]
    C -->|DELETE| G["Filter: remove matching task"]
    C -->|DELETE_ALL| H["Return empty array"]
    C -->|default| I["Return state unchanged"]
    D --> J["New state array"]
    E --> J
    F --> J
    G --> J
    H --> J
    I --> J
    J --> K["Components re-render with new state"]
```

### Immutability — why we never mutate

Every case in the reducer returns a **new array/object**, never modifies the existing one:

| Mutation (WRONG) | Immutable (RIGHT) | Why |
|---|---|---|
| `state.push(task)` | `[...state, task]` | `push` modifies the original array |
| `state[i].isDone = true` | `state.map(t => t.id === id ? {...t, isDone} : t)` | Direct property change mutates |
| `state.splice(i, 1)` | `state.filter(t => t.id !== id)` | `splice` modifies the original array |

React compares state by **reference**. If you mutate the same array, React thinks nothing changed → no re-render.

---

## 5. State Synchronization — Server ↔ Client

This app uses a **fetch-then-dispatch** pattern: the API call completes first, *then* we update local state.

```mermaid
sequenceDiagram
    participant UI as Component
    participant Hook as useTasks
    participant API as tasksAPI
    participant Server as json-server
    participant Reducer as tasksReducer

    Note over UI: User clicks "Add"
    UI->>Hook: addTask(title, callback)
    Hook->>API: add(newTask)
    API->>Server: POST /tasks
    Server-->>API: { id: 7, title: "...", isDone: false }
    API-->>Hook: addedTask (with server-generated id)
    Hook->>Reducer: dispatch({ type: 'ADD', task: addedTask })
    Reducer-->>Hook: New tasks array
    Hook-->>UI: Re-render with new task
```

**Why this order matters**: The server generates the `id`. If we dispatched before the server responded, we'd have no `id` for the new task. By waiting for the API response, we get the real `id` and add the complete task object to state.

### Optimistic vs Pessimistic Updates

This app uses **pessimistic** updates (wait for server → then update UI). An **optimistic** approach would update UI first, then sync with server — faster UX but needs rollback logic on failure.

---

## 6. Local State vs Global State — Decision Framework

```mermaid
graph TB
    A["New state needed"] --> B{"Does any other component need this?"}
    B -->|No| C["Keep it local (useState)"]
    B -->|Yes| D{"Is it entity-level data?"}
    D -->|Yes| E["Put in entity model<br/>(Context + useReducer)"]
    D -->|No| F["Is it a cross-cutting concern?<br/>(theme, locale, auth)"]
    F -->|Yes| G["App-level Context"]
    F -->|No| H["Lift to lowest common ancestor"]
```

### Applied to our project:

| State | Decision | Reason |
|---|---|---|
| `newTaskTitle` | Local to `AddTaskForm` | Only the form reads it |
| `error` | Local to `AddTaskForm` | Only the form displays it |
| `tasks` | Global via Context | TodoList, TodoItem, TodoInfo all read it |
| `searchQuery` | Global via Context | SearchTaskForm writes it, TodoList reads it |
| `disappearingTaskId` | Global via Context | Set by useTasks, read by TodoItem (animation) |
