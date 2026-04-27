# 05 — Data Flow: Create Task

> **Goal**: Trace the complete path from "user types a task title and presses Add" to "the new task appears in the list with animation."

---

## 1. Sequence Diagram — Step by Step

```mermaid
sequenceDiagram
    participant User as 👤 User
    participant ATF as AddTaskForm
    participant CTX as TasksContext
    participant UT as useTasks
    participant API as tasksAPI
    participant Server as json-server
    participant R as tasksReducer

    User->>ATF: Types in input field
    ATF->>ATF: onInput → validate (spaces-only check)
    User->>ATF: Clicks "Add" button (or presses Enter)
    ATF->>ATF: handleSubmit → preventDefault
    ATF->>ATF: Check isNewTaskTitleEmpty
    ATF->>CTX: addTask(newTaskTitle, () => setNewTaskTitle(''))
    CTX->>UT: addTask(title, callbackAfterAdding)
    UT->>UT: Create newTask = { title, isDone: false }
    UT->>API: tasksAPI.add(newTask)
    API->>Server: POST /tasks { title, isDone: false }
    Server-->>API: 201 { id: 7, title: "...", isDone: false }
    API-->>UT: addedTask (with server-generated id)
    UT->>R: dispatch({ type: 'ADD', task: addedTask })
    R-->>UT: New state: [...prevTasks, addedTask]
    UT->>UT: callbackAfterAdding() → clears form input
    UT->>UT: setSearchQuery('') → reset any active search
    UT->>UT: newTaskInputRef.current.focus()
    UT->>UT: setAppearingTaskId(addedTask.id)
    Note over UT: CSS animation plays for 400ms
    UT->>UT: setTimeout → setAppearingTaskId(null)
    UT-->>CTX: Context re-renders consumers
    CTX-->>ATF: New tasks array → TodoList renders new TodoItem
```

---

## 2. Flow Diagram — Decision Logic

```mermaid
graph TB
    A["👤 User types in input"] --> B["onInput(event)"]
    B --> C["value = event.target.value"]
    C --> D["clearValue = value.trim()"]
    D --> E{"value.length > 0<br/>AND clearValue.length === 0?"}
    E -->|Yes| F["setError('The task cannot be empty')"]
    E -->|No| G["setError('')"]
    F --> H["setNewTaskTitle(value)"]
    G --> H

    I["👤 User submits form"] --> J["handleSubmit(event)"]
    J --> K["event.preventDefault()"]
    K --> L{"isNewTaskTitleEmpty?<br/>(newTaskTitle.length === 0)"}
    L -->|Yes| M["Do nothing — button is disabled anyway"]
    L -->|No| N["addTask(newTaskTitle, clearCallback)"]

    N --> O["tasksAPI.add({ title, isDone: false })"]
    O --> P["POST /tasks → json-server"]
    P --> Q["Server responds with<br/>{ id, title, isDone: false }"]
    Q --> R["dispatch({ type: 'ADD', task })"]
    R --> S["Reducer: [...state, task]"]
    S --> T["Context re-renders"]
    T --> U["TodoList renders new TodoItem"]
    U --> V["appearingTaskId set → CSS animation"]
    V --> W["400ms later: appearingTaskId = null"]
    W --> X["Animation complete ✓"]

    N --> Y["callbackAfterAdding()"]
    Y --> Z["setNewTaskTitle('') → form clears"]
    Z --> AA["setSearchQuery('') → search resets"]
    AA --> AB["newTaskInputRef.focus() → cursor back in input"]
```

---

## 3. Code Walkthrough — Every Function Involved

### 3.1 `AddTaskForm.jsx` — The UI

```jsx
const AddTaskForm = (props) => {
  const { styles } = props
  const [newTaskTitle, setNewTaskTitle] = useState('')
  const { addTask, newTaskInputRef } = useContext(TasksContext)
  const [error, setError] = useState('')

  const isNewTaskTitleEmpty = newTaskTitle.length === 0

  const handleSubmit = (event) => {
    event.preventDefault()
    if (!isNewTaskTitleEmpty) {
      addTask(newTaskTitle, () => setNewTaskTitle(''))
    }
  }

  const onInput = (event) => {
    const { value } = event.target
    const clearValue = value.trim()
    const hasOnlySpaces = value.length > 0 && clearValue.length === 0
    setNewTaskTitle(value)
    setError(hasOnlySpaces ? 'The task cannot be empty' : '')
  }

  return (
    <form className={styles.form} onSubmit={handleSubmit}>
      <Field
        id="new-task"
        label="New task title"
        value={newTaskTitle}
        error={error}
        onInput={onInput}
        ref={newTaskInputRef}
      />
      <Button type="submit" isDisabled={isNewTaskTitleEmpty}>Add</Button>
    </form>
  )
}
```

**Key syntax notes:**

| Syntax | What it means |
|---|---|
| `event.preventDefault()` | Stops the browser's default form submission (page reload) |
| `() => setNewTaskTitle('')` | An arrow function passed as a callback — called *after* the task is added |
| `isDisabled={isNewTaskTitleEmpty}` | Disabled button when input is empty — prevents empty submissions |
| `value={newTaskTitle}` | **Controlled input** — React owns the input's value, not the DOM |

### 3.2 `useTasks.js` — The Logic

```jsx
const addTask = useCallback((title, callbackAfterAdding) => {
  const newTask = { title, isDone: false }

  tasksAPI.add(newTask).then((addedTask) => {
    dispatch({ type: 'ADD', task: addedTask })

    callbackAfterAdding()
    setSearchQuery('')
    newTaskInputRef.current.focus()

    setAppearingTaskId(addedTask.id)
    setTimeout(() => { setAppearingTaskId(null) }, 400)
  })
}, [])
```

**What happens in order:**

1. Build a `newTask` object with `title` and `isDone: false` (no `id` yet — the server generates it)
2. Call `tasksAPI.add()` → sends POST request
3. **Wait** for server response (`.then(...)`)
4. `dispatch({ type: 'ADD', task: addedTask })` → reducer appends the task (now with `id`) to the array
5. `callbackAfterAdding()` → tells `AddTaskForm` to clear its input
6. `setSearchQuery('')` → resets any active search so the new task is visible
7. `newTaskInputRef.current.focus()` → puts cursor back in the input for rapid task entry
8. `setAppearingTaskId(addedTask.id)` → triggers CSS "appear" animation
9. `setTimeout(400ms)` → clears animation state after it finishes

### 3.3 `tasksAPI.add()` — The API Call

```jsx
add: (task, signal) => {
  return fetch(URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(task),
    signal,
  }).then((response) => response.json())
}
```

| Part | What it does |
|---|---|
| `fetch(URL, ...)` | Makes an HTTP request to `http://localhost:3001/tasks` |
| `method: 'POST'` | Creates a new resource (REST convention) |
| `headers` | Tells the server we're sending JSON |
| `body: JSON.stringify(task)` | Converts the JS object `{"title":"Buy milk","isDone":false}` to a JSON string |
| `.then(r => r.json())` | Parses the server's JSON response into a JS object |

### 3.4 The Reducer — `ADD` case

```jsx
case 'ADD':
  return [...state, action.task]
```

The spread operator `[...state, action.task]` creates a **new array** containing all existing tasks plus the new one. The old array is untouched — this is **immutability**.

---

## 4. Controlled vs Uncontrolled Input

This form uses a **controlled input** pattern:

```mermaid
graph LR
    A["User types 'a'"] --> B["onInput fires"]
    B --> C["setNewTaskTitle('a')"]
    C --> D["State updates to 'a'"]
    D --> E["Re-render"]
    E --> F["Input displays 'a'<br/>value={newTaskTitle}"]
```

The input's `value` is always set from React state. React is the **single source of truth** for what the input displays. This lets us:
- Validate on every keystroke (`hasOnlySpaces` check)
- Disable the button based on input length
- Clear the input programmatically (`setNewTaskTitle('')`)

---

## 5. The Callback Pattern — Why `addTask` Takes a Callback

```jsx
addTask(newTaskTitle, () => setNewTaskTitle(''))
```

Why not just clear the input inside `addTask`? Because `addTask` lives in `useTasks` (entity layer) and `newTaskTitle` is local state of `AddTaskForm` (feature layer). `useTasks` **cannot** and **should not** access feature-local state.

The callback pattern solves this: `AddTaskForm` says "call this function when you're done," and `useTasks` calls it at the right moment (after the API responds).

```mermaid
graph LR
    subgraph "Feature: AddTaskForm"
        A["Owns newTaskTitle state"]
        B["Passes clearCallback"]
    end
    subgraph "Entity: useTasks"
        C["Receives clearCallback"]
        D["Calls it after API responds"]
    end

    A --> B --> C --> D
    D -->|"() => setNewTaskTitle('')"| A
```
