# 09 — Data Flow: Delete All Tasks

> **Goal**: Trace the complete path from "user clicks 'Delete all'" to "every task is removed from the list and the server."

---

## 1. Sequence Diagram

```mermaid
sequenceDiagram
    participant User as 👤 User
    participant TI as TodoInfo
    participant CTX as TasksContext
    participant UT as useTasks
    participant API as tasksAPI
    participant Server as json-server
    participant R as tasksReducer

    User->>TI: Clicks "Delete all" button
    TI->>CTX: deleteAllTasks()
    CTX->>UT: deleteAllTasks()
    UT->>UT: confirm('Are you sure?')
    alt User cancels
        UT-->>UT: isConfirmed = false → do nothing
    else User confirms
        UT->>API: tasksAPI.deleteAll(tasks)
        API->>Server: DELETE /tasks/1
        API->>Server: DELETE /tasks/2
        API->>Server: DELETE /tasks/3
        Note over API: Promise.all — waits for ALL deletes
        Server-->>API: All responses received
        API-->>UT: Promise resolves
        UT->>R: dispatch({ type: 'DELETE_ALL' })
        R-->>UT: New state: []
        UT-->>CTX: Context re-renders
        CTX-->>TI: "There are no tasks yet"
    end
```

---

## 2. Flow Diagram

```mermaid
graph TB
    A["👤 Click 'Delete all'"] --> B["deleteAllTasks()"]
    B --> C["confirm('Are you sure?')"]
    C --> D{"User confirms?"}
    D -->|No| E["Do nothing — tasks stay"]
    D -->|Yes| F["tasksAPI.deleteAll(tasks)"]
    F --> G["Loop: tasks.map(task => tasksAPI.delete(task.id))"]
    G --> H["Promise.all([<br/>DELETE /tasks/1,<br/>DELETE /tasks/2,<br/>DELETE /tasks/3<br/>)"]
    H --> I["All DELETE requests complete"]
    I --> J["dispatch({ type: 'DELETE_ALL' })"]
    J --> K["Reducer: return []"]
    K --> L["tasks = []"]
    L --> M["Context re-renders"]
    M --> N["TodoList: hasTasks = false"]
    N --> O["'There are no tasks yet'"]
```

---

## 3. Code Walkthrough

### 3.1 `TodoInfo.jsx` — The "Delete All" Button

```jsx
const TodoInfo = (props) => {
  const { styles } = props
  const { tasks, deleteAllTasks } = useContext(TasksContext)

  const total = tasks.length
  const hasTasks = total > 0
  const done = useMemo(() => {
    return tasks.filter(({ isDone }) => isDone).length
  }, [tasks])

  return (
    <div className={styles.info}>
      <div className={styles.totalTasks}>Done {done} from {total}</div>
      {hasTasks && (
        <button className={styles.deleteAllButton} type="button" onClick={deleteAllTasks}>
          Delete all
        </button>
      )}
    </div>
  )
}
```

**Key points:**

| Code | What it does |
|---|---|
| `useMemo(() => tasks.filter(...), [tasks])` | Counts completed tasks — recalculates only when `tasks` changes |
| `{hasTasks && (...)}` | Conditional rendering — "Delete all" button only appears when there are tasks |
| `onClick={deleteAllTasks}` | Calls the handler directly — no arrow function wrapper needed because no arguments are passed |

**Why `useMemo` for counting?**

`tasks.filter()` runs on every render without `useMemo`. With 100+ tasks, this is wasteful. `useMemo` caches the count and only recalculates when `tasks` actually changes.

### 3.2 `useTasks.js` — The deleteAllTasks Handler

```jsx
const deleteAllTasks = useCallback(() => {
  const isConfirmed = confirm('Are you sure you want to delete all?')

  if (isConfirmed) {
    tasksAPI.deleteAll(tasks)
      .then(() => dispatch({ type: 'DELETE_ALL' }))
  }
}, [tasks])
```

**Key points:**

| Code | What it does |
|---|---|
| `confirm('...')` | Browser's built-in confirmation dialog — returns `true` or `false` |
| `if (isConfirmed)` | Guard clause — if user cancels, nothing happens |
| `tasksAPI.deleteAll(tasks)` | Sends delete requests for every task |
| `.then(() => dispatch(...))` | Only clears local state after all server deletes succeed |
| `[tasks]` in dependency array | `deleteAllTasks` recreates when `tasks` changes — because it reads the current `tasks` array |

**Why does `deleteAllTasks` depend on `[tasks]`?**

The handler reads `tasks` to know *what* to delete. If `tasks` changed (e.g., a new task was added) but `deleteAllTasks` was still the old version, it would miss the new task. The dependency ensures the handler always has the current task list.

### 3.3 `tasksAPI.deleteAll()` — Batch Deletion

```jsx
deleteAll: (tasks, signal) => {
  return Promise.all(
    tasks.map(({ id }) => tasksAPI.delete(id, signal))
  )
}
```

**`Promise.all()` explained:**

```mermaid
graph TB
    A["Promise.all([<br/>delete(1),<br/>delete(2),<br/>delete(3)<br/>])"]
    A --> B["DELETE /tasks/1 ←→ Server"]
    A --> C["DELETE /tasks/2 ←→ Server"]
    A --> D["DELETE /tasks/3 ←→ Server"]
    B --> E["All 3 resolve"]
    C --> E
    D --> E
    E --> F[".then() fires — all deletions done"]
```

| Concept | Explanation |
|---|---|
| `tasks.map(({ id }) => ...)` | Loops over every task, destructures `id`, calls `delete` for each |
| `Promise.all([...])` | Waits for **all** promises to resolve before proceeding |
| If any promise rejects | `Promise.all` rejects immediately — the `.then()` in `deleteAllTasks` doesn't run |

**Important**: `Promise.all` is **all-or-nothing**. If one DELETE fails, the entire batch is considered failed, and the local state won't be cleared. This could lead to a state/server mismatch — a pitfall worth noting.

### 3.4 The Reducer — `DELETE_ALL` case

```jsx
case 'DELETE_ALL':
  return []
```

The simplest reducer case — just return an empty array. All tasks are gone.

---

## 4. `confirm()` — The Browser's Built-In Dialog

```js
const isConfirmed = confirm('Are you sure you want to delete all?')
```

```mermaid
graph TB
    A["confirm() called"] --> B["Browser shows dialog"]
    B --> C{"User clicks"}
    C -->|OK| D["Returns true"]
    C -->|Cancel| E["Returns false"]
    D --> F["Proceed with deletion"]
    E --> G["Do nothing"]
```

**Pros and cons of `confirm()`:**

| Pro | Con |
|---|---|
| Built into the browser — no code needed | The dialog looks different in every browser |
| Always blocks execution — synchronous | Can't be styled with CSS |
| Simple — one line of code | Some browsers allow users to suppress them |

In a production app, you'd typically build a custom modal component for this.
