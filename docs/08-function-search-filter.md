# 08 — Data Flow: Search & Filter

> **Goal**: Trace the complete path from "user types in the search field" to "the task list shows only matching results, with search terms highlighted."

---

## 1. Sequence Diagram

```mermaid
sequenceDiagram
    participant User as 👤 User
    participant STF as SearchTaskForm
    participant CTX as TasksContext
    participant UT as useTasks
    participant TL as TodoList
    participant TDI as TodoItem
    participant UTIL as highlight.js

    User->>STF: Types in search field
    STF->>CTX: setSearchQuery(event.target.value)
    CTX->>UT: searchQuery state updates
    UT->>UT: useMemo recalculates filteredTasks
    UT-->>CTX: New context value
    CTX-->>TL: filteredTasks updated
    TL->>TL: Render filteredTasks ?? tasks
    TL-->>TDI: Each TodoItem receives task props
    TDI->>UTIL: highlightCaseInsensitive(title, searchQuery)
    UTIL-->>TDI: HTML with <mark> tags around matches
    TDI->>TDI: Render highlighted title via dangerouslySetInnerHTML
```

---

## 2. Flow Diagram

```mermaid
graph TB
    A["👤 Types in search field"] --> B["onInput event"]
    B --> C["setSearchQuery(event.target.value)"]
    C --> D["searchQuery state updates"]
    D --> E["useMemo dependency changed"]
    E --> F["Recalculate filteredTasks"]
    F --> G{"searchQuery.trim() length > 0?"}
    G -->|No| H["Return null (show all tasks)"]
    G -->|Yes| I["Filter tasks where title includes query"]
    I --> J["Case-insensitive comparison"]
    J --> K["Return filtered array"]
    H --> L["Context re-renders"]
    K --> L
    L --> M["TodoList receives filteredTasks"]
    M --> N{"filteredTasks is null?"}
    N -->|Yes — null| O["Render full tasks array"]
    N -->|No — has value| P{"filteredTasks.length === 0?"}
    P -->|Yes| Q["Show 'Tasks not found'"]
    P -->|No| R["Render filtered list"]
    R --> S["Each TodoItem calls highlightCaseInsensitive"]
    S --> T["Wrap matching text in <mark> tags"]
    T --> U["Render via dangerouslySetInnerHTML"]
```

---

## 3. Code Walkthrough

### 3.1 `SearchTaskForm.jsx` — The Search Input

```jsx
const SearchTaskForm = (props) => {
  const { styles } = props
  const { searchQuery, setSearchQuery } = useContext(TasksContext)

  return (
    <form className={styles.form} onSubmit={(event) => event.preventDefault()}>
      <Field
        id="search-task"
        label="Search task"
        type="search"
        value={searchQuery}
        onInput={(event) => setSearchQuery(event.target.value)}
      />
    </form>
  )
}
```

**Key points:**

| Code | Why |
|---|---|
| `onSubmit={(event) => event.preventDefault()}` | Pressing Enter in a search field inside a `<form>` would normally submit the form and reload the page — we prevent that |
| `type="search"` | Semantic HTML — some browsers add a clear (✕) button on search inputs |
| `value={searchQuery}` | Controlled input — the input always displays what's in state |
| `setSearchQuery(event.target.value)` | Every keystroke updates the search state → triggers re-filter |

### 3.2 `useTasks.js` — The Filtering Logic

```jsx
const [searchQuery, setSearchQuery] = useState('')

const filteredTasks = useMemo(() => {
  const clearSearchQuery = searchQuery.trim().toLowerCase()

  return clearSearchQuery.length > 0
    ? tasks.filter(({ title }) => title.toLowerCase().includes(clearSearchQuery))
    : null
}, [searchQuery, tasks])
```

**Line by line:**

| Code | What it does |
|---|---|
| `searchQuery.trim()` | Removes leading/trailing whitespace — `"  buy  "` → `"buy"` |
| `.toLowerCase()` | Makes comparison case-insensitive — "Buy" and "buy" both match |
| `clearSearchQuery.length > 0` | If the trimmed query is empty, return `null` (meaning "no filter active") |
| `tasks.filter(...)` | Creates a new array with only tasks whose title includes the query |
| `{ title }` | Destructures the task object — same as `(task) => task.title` |
| `title.toLowerCase().includes(...)` | Case-insensitive substring match |
| `: null` | Return `null` when no search is active — signals "show all tasks" |
| `useMemo(..., [searchQuery, tasks])` | Only re-runs the filter when the query or tasks change |

### 3.3 Why `null` Instead of the Full Array?

```jsx
// filteredTasks is either:
// null  → "no search active, show everything"
// []    → "search active, but nothing matches"
// [...]  → "search active, here are the matches"
```

`TodoList` uses this distinction:

```jsx
const isEmptyFilteredTasks = filteredTasks?.length === 0

if (!hasTasks) return <div>There are no tasks yet</div>
if (hasTasks && isEmptyFilteredTasks) return <div>Tasks not found</div>
```

| `filteredTasks` value | What the user sees |
|---|---|
| `null` | Full task list |
| `[]` (empty array) | "Tasks not found" message |
| `[task1, task2]` | Filtered list |

### 3.4 `TodoList.jsx` — Rendering Filtered or Full List

```jsx
{(filteredTasks ?? tasks).map((task) => (
  <TodoItem className={styles.item} key={task.id} {...task} />
))}
```

**The nullish coalescing operator `??`:**

| Expression | Result |
|---|---|
| `null ?? tasks` | `tasks` (full list — no filter active) |
| `[...] ?? tasks` | `[...]` (filtered list — filter active) |

`??` returns the right side **only** when the left side is `null` or `undefined`. This is different from `||` which would also trigger on empty arrays (falsy values).

**Why `??` and not `||`?**

```jsx
// With || — WRONG for this case
filteredTasks || tasks
// If filteredTasks = [], [] is falsy → shows full tasks list (bug!)

// With ?? — CORRECT
filteredTasks ?? tasks
// If filteredTasks = [], [] is NOT null/undefined → shows empty filtered list (correct)
```

### 3.5 `highlight.js` — Search Term Highlighting

```jsx
const escapeHTML = (unsafeString) => {
  return unsafeString
    .replaceAll(/&/g, '&amp;')
    .replaceAll(/</g, '&lt;')
    .replaceAll(/>/g, '&gt;')
    .replaceAll(/"/g, '&quot;')
    .replaceAll(/'/g, '&#39;')
}

const escapeRegExp = (unsafeString) => {
  return unsafeString.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

export const highlightCaseInsensitive = (text, query) => {
  const safeText = escapeHTML(text)
  const queryFormatted = query.trim()

  if (queryFormatted.length === 0) return safeText

  const pattern = new RegExp(escapeRegExp(queryFormatted), 'ig')
  return safeText.replace(pattern, '<mark>$&</mark>')
}
```

**Step by step:**

```mermaid
graph TB
    A["text = 'Buy groceries'<br/>query = 'buy'"] --> B["escapeHTML(text)"]
    B --> C["safeText = 'Buy groceries'<br/>(no special chars here, but safe)"]
    C --> D["queryFormatted = 'buy'"]
    D --> E["escapeRegExp('buy')"]
    E --> F["pattern = /buy/ig<br/>i = case-insensitive<br/>g = global (all matches)"]
    F --> G["safeText.replace(pattern, '<mark>$&</mark>')"]
    G --> H["'Buy groceries' →<br/>'<mark>Buy</mark> groceries'"]
    H --> I["Rendered with <mark> tag<br/>= highlighted yellow"]
```

**Why escape HTML first?**

If the task title contained `<script>alert('xss')</script>`, we'd be injecting raw HTML into the page. `escapeHTML` converts `<` to `&lt;`, `>` to `&gt;`, etc. — preventing XSS attacks.

**Why escape the regex?**

If the user types `.*+?` in the search box, those are special regex characters. `escapeRegExp` adds backslashes before them so they're treated as literal characters, not regex operators.

**What is `$&`?**

In a `.replace()` callback string, `$&` refers to the **entire matched substring**. So if the regex matched `"Buy"`, `<mark>$&</mark>` becomes `<mark>Buy</mark>`.

### 3.6 `TodoItem.jsx` — Rendering Highlighted HTML

```jsx
const highlightedTitle = highlightCaseInsensitive(title, searchQuery)

<span dangerouslySetInnerHTML={{ __html: highlightedTitle }} />
```

**`dangerouslySetInnerHTML`** — React's way to insert raw HTML. The name is a warning: it's "dangerous" because it can expose your app to XSS attacks if the HTML isn't sanitized. That's why we run `escapeHTML()` first — it ensures no malicious tags survive.

**Why not just use `{highlightedTitle}`?** Because `highlightedTitle` is a string like `"<mark>Buy</mark> groceries"`. If we rendered it with `{}`, React would display the raw HTML tags as text: `<mark>Buy</mark> groceries` instead of **Buy** groceries.
