# 02 — React Fundamentals (Through the Lens of This Project)

> **Goal**: Understand every React concept used in this project — not in abstract, but by looking at **real code** from the app.

---

## 1. Components & JSX

### What is a component?

A React component is a **function that returns UI** (JSX). It receives `props` (inputs) and produces a rendered output.

**Our project — `Button.jsx`:**

```jsx
const Button = (props) => {
  const { children, type = 'button', isDisabled = false, onClick } = props

  return (
    <button type={type} disabled={isDisabled} onClick={onClick}>
      {children}
    </button>
  )
}
```

**Breakdown:**

| Concept | Code | Meaning |
|---|---|---|
| Component | `const Button = (props) => { ... }` | A function that takes props and returns JSX |
| Props | `props.type`, `props.isDisabled` | Inputs passed from the parent |
| Default value | `type = 'button'` | If parent doesn't pass `type`, use `'button'` |
| Children | `{children}` | Whatever the parent puts between `<Button>...</Button>` tags |
| JSX | `<button>...</button>` | Syntax sugar for `React.createElement('button', ...)` |

### JSX is not HTML

JSX looks like HTML but it's **JavaScript**. Key differences:

| HTML | JSX | Reason |
|---|---|---|
| `class="foo"` | `className="foo"` | `class` is a reserved word in JS |
| `for="input"` | `htmlFor="input"` | `for` is a reserved word in JS |
| `<label for>` | `<label htmlFor>` | Same reason |
| `onclick="fn()"` | `onClick={fn}` | Event handlers are JS functions, not strings |
| `<input checked>` | `<input checked={true}>` | Attributes are JS expressions |
| Self-closing: `<br>` | Self-closing: `<br />` | JSX requires closing slash |
| String attributes: `type="text"` | Expression: `type={type}` | Use `{}` for JS variables |

---

## 2. Props — Data Flows Down

### The props pattern in this project

```mermaid
graph TB
    TODO["Todo<br/>passes styles={}"]
    AT["AddTaskForm<br/>receives styles={styles}"]
    ST["SearchTaskForm<br/>receives styles={styles}"]
    TI["TodoInfo<br/>receives styles={styles}"]
    TL["TodoList<br/>receives styles={styles}"]

    TODO -->|"styles={styles}"| AT
    TODO -->|"styles={styles}"| ST
    TODO -->|"styles={styles}"| TI
    TODO -->|"styles={styles}"| TL
```

In this project, the `Todo` widget passes its SCSS module `styles` object down as a prop so child components can use the same CSS class names. This is an **unconventional** pattern — normally each component has its own module. It works here because the Todo widget and its children share a single visual block.

### Props destructuring

Instead of writing `props.className`, `props.id`, `props.title`, we **destructure** in the parameter:

```jsx
// Without destructuring
const TodoItem = (props) => {
  return <li>{props.title}</li>
}

// With destructuring — cleaner
const TodoItem = ({ className = '', id, title, isDone }) => {
  return <li>{title}</li>
}
```

**Default values** are set with `=`: `className = ''` means "if no className prop is passed, use empty string".

### The `...rest` spread pattern

`RouterLink.jsx` uses the **spread operator** to pass through unknown props:

```jsx
const RouterLink = ({ to, children, ...rest }) => {
  const handleClick = (event) => { /* ... */ }
  return <a href={to} onClick={handleClick} {...rest}>{children}</a>
}
```

`...rest` collects every prop *except* `to` and `children` into a single object. Then `{...rest}` spreads them onto the `<a>` element. This lets the parent pass `aria-label`, `className`, etc. without `RouterLink` needing to know about each one.

---

## 3. State — `useState`

### What is state?

State is **data that changes over time** and causes the component to re-render when it changes.

### Local state example — `AddTaskForm`

```jsx
const AddTaskForm = (props) => {
  const [newTaskTitle, setNewTaskTitle] = useState('')
  const [error, setError] = useState('')

  const onInput = (event) => {
    const { value } = event.target
    const clearValue = value.trim()
    const hasOnlySpaces = value.length > 0 && clearValue.length === 0

    setNewTaskTitle(value)
    setError(hasOnlySpaces ? 'The task cannot be empty' : '')
  }
  // ...
}
```

```mermaid
graph TB
    A["User types '   '"] --> B["onInput fires"]
    B --> C["value = '   '"]
    C --> D["clearValue = ''"]
    D --> E["hasOnlySpaces = true"]
    E --> F["setNewTaskTitle('   ')"]
    E --> G["setError('The task cannot be empty')"]
    F --> H["Component re-renders"]
    G --> H
    H --> I["Field shows error message"]
```

**Key points:**

| Concept | Explanation |
|---|---|
| `useState('')` | Initial value is empty string |
| `setNewTaskTitle(value)` | Triggers a re-render with new value |
| Multiple states | A component can have as many `useState` calls as needed |
| State is isolated | `newTaskTitle` belongs only to `AddTaskForm` — no other component sees it |

### `useState` vs plain variables

```jsx
// WRONG — this never causes a re-render
let title = ''
const onInput = (e) => { title = e.target.value }

// RIGHT — React knows to re-render when this changes
const [title, setTitle] = useState('')
const onInput = (e) => { setTitle(e.target.value) }
```

A plain variable changes in memory but React doesn't know about it. `useState` tells React: "when this value changes, re-render this component."

---

## 4. `useReducer` — Complex State Logic

When state logic involves **multiple related values** or **complex transitions**, `useReducer` is cleaner than multiple `useState` calls.

### Our project — `useTasks.js`

```jsx
const tasksReducer = (state, action) => {
  switch (action.type) {
    case 'SET_ALL': return Array.isArray(action.tasks) ? action.tasks : state
    case 'ADD':     return [...state, action.task]
    case 'TOGGLE_COMPLETE': return state.map(t => t.id === action.id ? { ...t, isDone: action.isDone } : t)
    case 'DELETE':  return state.filter(t => t.id !== action.id)
    case 'DELETE_ALL': return []
    default:        return state
  }
}

const [tasks, dispatch] = useReducer(tasksReducer, [])
```

### Mental model: `useReducer` is like a customer service desk

```mermaid
graph LR
    A["Component<br/>(customer)"] -->|"dispatch({ type: 'ADD', task })<br/>(request form)"| B["reducer<br/>(service desk)"]
    B -->|"new state<br/>(result)"| A
```

| Real-world | Code |
|---|---|
| Customer | A component that wants to change state |
| Request form | `dispatch({ type: 'ADD', task })` — the action object |
| Service desk worker | `tasksReducer` — processes the action |
| Filing cabinet | The `state` array — the current tasks |
| Result | New state returned by the reducer |

### Why `useReducer` here instead of `useState`?

With `useState`, every task operation would need its own setter call and logic scattered across the component:

```jsx
// Messy with useState
const [tasks, setTasks] = useState([])
const addTask = (task) => setTasks(prev => [...prev, task])
const deleteTask = (id) => setTasks(prev => prev.filter(t => t.id !== id))
const toggleTask = (id, isDone) => setTasks(prev => prev.map(t => t.id === id ? {...t, isDone} : t))
// ... more scattered logic
```

With `useReducer`, all state transitions live in **one pure function** — easy to test, easy to reason about.

---

## 5. `useEffect` — Side Effects

### What is a side effect?

A side effect is anything that **reaches outside the React render cycle**: fetching data, subscribing to events, manipulating the DOM, setting timers.

### Our project — initial data load in `useTasks.js`:

```jsx
useEffect(() => {
  newTaskInputRef.current.focus()

  tasksAPI.getAll().then((serverTasks) => {
    dispatch({ type: 'SET_ALL', tasks: serverTasks })
  })
}, []) // ← empty dependency array = run once on mount
```

### Our project — route change listener in `Router.jsx`:

```jsx
useEffect(() => {
  const onLocationChange = () => {
    setPath(window.location.pathname)
  }

  window.addEventListener('popstate', onLocationChange)

  return () => {
    window.removeEventListener('popstate', onLocationChange)
  }
}, [])
```

### The dependency array — when does the effect run?

```mermaid
graph TB
    A["useEffect(callback, deps)"] --> B{What are deps?}
    B -->|"No deps array"| C["Runs after EVERY render"]
    B -->|"Empty array []"| D["Runs ONCE on mount"]
    B -->|"[a, b]"| E["Runs when a or b change"]
```

| Dependency array | When it runs | When it cleans up |
|---|---|---|
| `useEffect(fn)` | After every render | Before every re-run + on unmount |
| `useEffect(fn, [])` | Once on mount | On unmount |
| `useEffect(fn, [a, b])` | On mount + when `a` or `b` change | Before re-run + on unmount |

### The cleanup function

The `return` inside `useEffect` is the **cleanup**. It runs before the next effect execution and on unmount.

```jsx
useEffect(() => {
  window.addEventListener('popstate', handler)  // setup
  return () => window.removeEventListener('popstate', handler)  // cleanup
}, [])
```

**Without cleanup**, every time the component mounts anew, a new listener would pile on — causing memory leaks and duplicate handlers.

---

## 6. `useRef` — Mutable References

### What is a ref?

A ref is a **mutable container** that persists across renders but **does not trigger re-renders** when changed.

### Two uses in this project:

#### Use 1: Accessing DOM elements (imperative focus)

```jsx
const newTaskInputRef = useRef(null)

// Later — imperative DOM operation
newTaskInputRef.current.focus()

// Passed to Field:
<Field ref={newTaskInputRef} ... />
```

#### Use 2: Identifying elements for scroll

```jsx
const firstIncompleteTaskRef = useRef(null)

// Scroll the element into view
firstIncompleteTaskRef.current?.scrollIntoView({ behavior: 'smooth' })

// Attached conditionally to a TodoItem:
<li ref={id === firstIncompleteTaskId ? firstIncompleteTaskRef : null}>
```

### `useRef` vs `useState`

| `useState` | `useRef` |
|---|---|
| Changing value → re-render | Changing `.current` → no re-render |
| For data the UI displays | For data the UI doesn't display |
| Immutable during render | Mutable anytime |
| `const [x, setX] = useState(0)` | `const x = useRef(0)` |

---

## 7. `useMemo` — Memoized Computation

### What it does

`useMemo` **caches** the result of a calculation. It only recomputes when its dependencies change.

### Our project — filtered tasks in `useTasks.js`:

```jsx
const filteredTasks = useMemo(() => {
  const clearSearchQuery = searchQuery.trim().toLowerCase()

  return clearSearchQuery.length > 0
    ? tasks.filter(({ title }) => title.toLowerCase().includes(clearSearchQuery))
    : null
}, [searchQuery, tasks])
```

```mermaid
graph TB
    A["Component renders"] --> B{"searchQuery or tasks changed?"}
    B -->|Yes| C["Re-run filter logic"]
    B -->|No| D["Return cached result"]
    C --> E["New filteredTasks"]
    D --> F["Same filteredTasks reference"]
```

### Our project — Context value in `TasksContext.jsx`:

```jsx
const value = useMemo(() => ({
  tasks, filteredTasks, deleteTask, deleteAllTasks,
  toggleTaskComplete, searchQuery, setSearchQuery,
  newTaskInputRef, addTask, disappearingTaskId,
  appearingTaskId, firstIncompleteTaskRef, firstIncompleteTaskId,
}), [tasks, filteredTasks, deleteTask, /* ... */])
```

**Why memoize the context value?** If the value object were created fresh every render, every consumer of `TasksContext` would re-render on *every* Provider render — even if nothing changed. `useMemo` ensures the object reference stays stable until something actually changes.

---

## 8. `useCallback` — Memoized Functions

### What it does

`useCallback` caches a **function reference**. Without it, a new function object is created on every render.

### Our project — task operations in `useTasks.js`:

```jsx
const deleteTask = useCallback((taskId) => {
  tasksAPI.delete(taskId).then(() => {
    setDisappearingTaskId(taskId)
    setTimeout(() => {
      dispatch({ type: 'DELETE', id: taskId })
      setDisappearingTaskId(null)
    }, 400)
  })
}, [])

const toggleTaskComplete = useCallback((taskId, isDone) => {
  tasksAPI.toggleComplete(taskId, isDone).then(() => {
    dispatch({ type: 'TOGGLE_COMPLETE', id: taskId, isDone })
  })
}, [])
```

### `useMemo` vs `useCallback`

| `useMemo` | `useCallback` |
|---|---|
| Caches a **value** | Caches a **function** |
| `useMemo(() => compute(a), [a])` | `useCallback((x) => doThing(x), [a])` |
| Result = computed value | Result = stable function reference |

Mnemonic: `useCallback(fn, deps)` is equivalent to `useMemo(() => fn, deps)`.

---

## 9. `memo` — Component-Level Memoization

### What it does

`React.memo()` wraps a component so it **skips re-rendering** if its props haven't changed.

### Our project — `TodoItem.jsx`:

```jsx
const TodoItem = (props) => {
  // ... render logic
}

export default memo(TodoItem)
```

### Our project — `TodoList.jsx`:

```jsx
const TodoList = (props) => {
  // ... render logic
}

export default memo(TodoList)
```

```mermaid
graph TB
    A["Parent re-renders"] --> B{"Child props changed?"}
    B -->|Yes| C["Child re-renders"]
    B -->|No| D{"Is child wrapped in memo?"}
    D -->|Yes| E["SKIP re-render ✓"]
    D -->|No| F["Re-render anyway ✗"]
```

**Why memo `TodoItem`?** The list might have 50+ items. When one item's checkbox changes, we don't want all 50 to re-render — only the one that changed.

---

## 10. `useContext` — Accessing Shared State

### The pattern

```mermaid
graph TB
    PROV["TasksProvider<br/>(provides value)"]
    C1["AddTaskForm<br/>useContext(TasksContext)"]
    C2["SearchTaskForm<br/>useContext(TasksContext)"]
    C3["TodoInfo<br/>useContext(TasksContext)"]
    C4["TodoItem<br/>useContext(TasksContext)"]
    C5["TodoList<br/>useContext(TasksContext)"]

    PROV --> C1
    PROV --> C2
    PROV --> C3
    PROV --> C4
    PROV --> C5
```

Instead of passing props through 3–4 levels (prop drilling), any component inside `<TasksProvider>` can read the context directly:

```jsx
const { addTask, newTaskInputRef } = useContext(TasksContext)
```

**Trade-off**: Context is convenient but **every consumer re-renders when the context value changes**. That's why we `useMemo` the context value — to minimize unnecessary re-renders.

---

## 11. Custom Hooks

### What is a custom hook?

A function whose name starts with `use` and that calls other hooks inside. It extracts reusable logic out of a component.

### Our project's custom hooks:

| Hook | Purpose | Used by |
|---|---|---|
| `useTasks` | Manages task CRUD, search, animation state | `TasksProvider` |
| `useIncompleteTaskScroll` | Finds first incomplete task, manages ref | `TasksProvider` |
| `useCombinedRefs` | Merges multiple refs into one callback ref | `Field.jsx` (not currently, but available) |

We'll deep-dive each hook in **17-custom-hooks.md**.
