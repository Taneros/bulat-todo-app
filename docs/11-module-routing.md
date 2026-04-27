# 11 — Module Deep Dive: Custom Router

> **Goal**: Understand how this app implements client-side routing from scratch — without `react-router`.

---

## 1. Why a Custom Router?

This project builds its own router as a **learning exercise**. Libraries like `react-router` do the same thing under the hood, but writing one yourself teaches:

- How the **Browser History API** works (`pushState`, `popstate` event)
- How **URL matching** works (splitting paths, extracting parameters)
- How React re-renders when the URL changes

---

## 2. The Three Pieces of the Router

| Piece | File | Purpose |
|---|---|---|
| `useRoute` hook | `Router.jsx` | Tracks the current URL path |
| `matchPath` function | `Router.jsx` | Checks if a URL matches a route pattern |
| `Router` component | `Router.jsx` | Renders the matching page component |

---

## 3. How It All Fits Together

```mermaid
graph TB
    A["Browser URL changes"] --> B["useRoute hook detects change"]
    B --> C["Router receives new path"]
    C --> D["Loop through route definitions"]
    D --> E["matchPath(path, routePattern)"]
    E --> F{"Match found?"}
    F -->|Yes| G["Render matched page component<br/>with params"]
    F -->|No| H["Try next route pattern"]
    H --> I{"All routes checked?"}
    I -->|No| E
    I -->|Yes| J["Render wildcard '*' page<br/>(Not Found)"]
```

---

## 4. Code Walkthrough

### 4.1 `useRoute` — The Hook That Tracks URL Changes

```jsx
export const useRoute = () => {
  const [path, setPath] = useState(window.location.pathname)

  useEffect(() => {
    const onLocationChange = () => {
      setPath(window.location.pathname)
    }

    window.addEventListener('popstate', onLocationChange)

    return () => {
      window.removeEventListener('popstate', onLocationChange)
    }
  }, [])

  return path
}
```

**How it works:**

```mermaid
sequenceDiagram
    participant Browser as Browser
    participant Hook as useRoute
    participant State as useState

    Note over Hook: Component mounts
    Hook->>State: Initial path = window.location.pathname
    Hook->>Browser: addEventListener('popstate', handler)

    Note over Browser: URL changes (back/forward)
    Browser->>Hook: 'popstate' event fires
    Hook->>State: setPath(new pathname)
    State-->>Hook: Re-render with new path

    Note over Hook: Component unmounts
    Hook->>Browser: removeEventListener('popstate', handler)
```

| API | What it does |
|---|---|
| `window.location.pathname` | The current URL path — e.g. `/tasks/7` |
| `window.addEventListener('popstate', ...)` | Listens for browser back/forward button clicks |
| `removeEventListener` in cleanup | Prevents memory leaks when component unmounts |

**Important limitation**: The `popstate` event only fires on browser back/forward navigation. It does **NOT** fire when we call `history.pushState()` programmatically. That's why `RouterLink` manually dispatches a `PopStateEvent` (see below).

### 4.2 `matchPath` — URL Pattern Matching

```jsx
const matchPath = (path, route) => {
  const pathParts = path.split('/')
  const routeParts = route.split('/')

  if (pathParts.length !== routeParts.length) {
    return null
  }

  const params = {}

  for (let i = 0; i < routeParts.length; i++) {
    if (routeParts[i].startsWith(':')) {
      const paramName = routeParts[i].slice(1)
      params[paramName] = pathParts[i]
    } else if (routeParts[i] !== pathParts[i]) {
      return null
    }
  }

  return params
}
```

**How it works — example:**

```mermaid
graph TB
    subgraph "Input"
        A["path = '/tasks/7'"]
        B["route = '/tasks/:id'"]
    end
    subgraph "Step 1: Split"
        C["pathParts = ['', 'tasks', '7']"]
        D["routeParts = ['', 'tasks', ':id']"]
    end
    subgraph "Step 2: Check length"
        E["Both have 3 parts ✓"]
    end
    subgraph "Step 3: Loop and compare"
        F["i=0: '' === '' ✓"]
        G["i=1: 'tasks' === 'tasks' ✓"]
        H["i=2: ':id' starts with ':' → param!"]
    end
    subgraph "Step 4: Extract param"
        I["paramName = 'id'<br/>params['id'] = '7'"]
    end
    subgraph "Result"
        J["Return { id: '7' }"]
    end

    A --> C
    B --> D
    C --> E
    D --> E
    E --> F
    E --> G
    E --> H
    H --> I
    I --> J
```

| Code | What it does |
|---|---|
| `path.split('/')` | Splits `"/tasks/7"` into `["", "tasks", "7"]` |
| `routeParts[i].startsWith(':')` | Detects a dynamic segment (parameter) |
| `.slice(1)` | Removes the `:` prefix — `":id"` becomes `"id"` |
| `params[paramName] = pathParts[i]` | Stores the actual value — `params.id = "7"` |
| `return null` | No match — tell the Router to try the next route |

### 4.3 `Router` — The Component

```jsx
const Router = (props) => {
  const { routes } = props
  const path = useRoute()

  for (const route in routes) {
    const params = matchPath(path, route)

    if (params) {
      const Page = routes[route]
      return <Page params={params} />
    }
  }

  const NotFound = routes['*']
  return <NotFound />
}
```

**The `routes` prop — defined in `App.jsx`:**

```jsx
const routes = {
  '/': TasksPage,
  '/tasks/:id': TaskPage,
  '*': () => <div>Not Found</div>,
}
```

**The `for...in` loop:**

```mermaid
graph TB
    A["path = '/tasks/7'"] --> B["Check route '/'"]
    B --> C["matchPath('/tasks/7', '/')"]
    C --> D{"pathParts.length !== routeParts.length<br/>3 !== 1 → null"}
    D -->|"No match"| E["Check route '/tasks/:id'"]
    E --> F["matchPath('/tasks/7', '/tasks/:id')"]
    F --> G["Return { id: '7' }"]
    G --> H["Render TaskPage with params={id:'7'}"]
```

**Key insight**: The `for...in` loop tries each route pattern in order. The **first** match wins. If no route matches, the `'*'` wildcard catches everything.

### 4.4 `RouterLink` — Programmatic Navigation

```jsx
const RouterLink = ({ to, children, ...rest }) => {
  const handleClick = (event) => {
    event.preventDefault()
    window.history.pushState({}, '', to)
    window.dispatchEvent(new PopStateEvent('popstate'))
  }

  return <a href={to} onClick={handleClick} {...rest}>{children}</a>
}
```

**Why we need `dispatchEvent`:**

```mermaid
sequenceDiagram
    participant User as 👤 User
    participant RL as RouterLink
    participant History as Browser History API
    participant useRoute as useRoute hook

    User->>RL: Clicks link
    RL->>RL: event.preventDefault() — no page reload
    RL->>History: pushState({}, '', '/tasks/7')
    Note over History: URL changes to /tasks/7<br/>but NO popstate event fires!
    RL->>useRoute: dispatchEvent(new PopStateEvent('popstate'))
    useRoute->>useRoute: onLocationChange fires
    useRoute->>useRoute: setPath('/tasks/7')
    useRoute->>useRoute: Re-render → Router shows TaskPage
```

| API | What it does |
|---|---|
| `event.preventDefault()` | Stops the `<a>` tag from doing a full page reload |
| `history.pushState({}, '', to)` | Changes the URL in the address bar without reloading |
| `dispatchEvent(new PopStateEvent('popstate'))` | Manually triggers the listener that `useRoute` set up |

---

## 5. What This Router Doesn't Handle

A production router (like `react-router`) handles many more cases:

| Feature | Our router | react-router |
|---|---|---|
| Nested routes | No | Yes |
| Query parameters (`?q=search`) | No | Yes |
| Route guards (auth) | No | Yes |
| Lazy loading pages | No | Yes |
| Scroll restoration | No | Yes |
| 404 handling | Basic (`*`) | Full |

Our router is **minimal by design** — it demonstrates the core concept without overwhelming the learner.
