import React, {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import {
  BrowserRouter,
  Link,
  NavLink,
  useLocation,
  useNavigate,
} from "react-router-dom";
import {
  Activity,
  AlertTriangle,
  ArrowRight,
  Bell,
  Box,
  ChevronDown,
  Code2,
  Copy,
  Database,
  Eye,
  FileWarning,
  FolderPlus,
  Ghost,
  HelpCircle,
  LayoutDashboard,
  Menu,
  MoreHorizontal,
  PackagePlus,
  Search,
  Settings as SettingsIcon,
  ShieldCheck,
  SlidersHorizontal,
  Sun,
  Moon,
  Terminal,
  Users,
  X,
  Route,
  BarChart3,
  Send,
  Plus,
  LockKeyhole,
  UserPlus,
} from "lucide-react";
import { AreaChart, Area, ResponsiveContainer, Tooltip } from "recharts";
import "./styles/app.css";
import "./styles/mvp.css";
import "./styles/landing-extensions.css";
import "./styles/dashboard-additions.css";
import "./styles/landing-corrections.css";
import "./styles/type-treatment.css";

const demo = {
  project: {
    name: "E-commerce API",
    env: "Production",
    id: "proj_8f2a91",
    requests: "128,450",
    endpoints: 24,
    active: 18,
    zombies: 4,
    ghosts: 7,
  },
  endpoints: [
    ["GET", "/api/users", "12,450", "Active", "2 min ago"],
    ["POST", "/api/users", "4,820", "Active", "8 min ago"],
    ["GET", "/api/products", "24,500", "Active", "1 min ago"],
    ["GET", "/api/orders", "8,200", "Active", "5 min ago"],
    ["DELETE", "/api/legacy-orders", "0", "Potentially Unused", "62 days ago"],
    ["GET", "/api/old-reports", "3", "Low Traffic", "41 days ago"],
  ],
  ghosts: [
    [
      "legacyUserId",
      "POST /api/users",
      "Query",
      "120",
      "0",
      "Potentially unused",
    ],
    ["oldCategory", "GET /api/products", "Query", "340", "2", "Review needed"],
    [
      "deprecatedFlag",
      "POST /api/orders",
      "Body",
      "90",
      "0",
      "Potentially unused",
    ],
  ],
  traffic: [12, 18, 15, 28, 24, 36, 32, 44, 40, 52, 47, 61].map(
    (requests, i) => ({
      name: [
        "Dec 1",
        "Dec 3",
        "Dec 5",
        "Dec 7",
        "Dec 9",
        "Dec 11",
        "Dec 13",
        "Dec 15",
        "Dec 17",
        "Dec 19",
        "Dec 21",
        "Today",
      ][i],
      requests,
    }),
  ),
};
const AppContext = createContext();
const useApp = () => useContext(AppContext);
function AppProvider({ children }) {
  const [dark, setDark] = useState(
    localStorage.getItem("specter-theme") === "dark",
  );
  const [mode, setMode] = useState("empty");
  const [projects, setProjects] = useState(() =>
    JSON.parse(localStorage.getItem("specter-projects") || "[]"),
  );
  useEffect(() => {
    document.documentElement.classList.toggle("dark", dark);
    localStorage.setItem("specter-theme", dark ? "dark" : "light");
  }, [dark]);
  useEffect(
    () => localStorage.setItem("specter-projects", JSON.stringify(projects)),
    [projects],
  );
  return (
    <AppContext.Provider
      value={{ dark, setDark, mode, setMode, projects, setProjects, demo }}
    >
      {children}
    </AppContext.Provider>
  );
}
function Brand() {
  return (
    <Link className="brand" to="/">
      <Ghost size={27} />
      <span>
        Specter<span>API</span>
      </span>
    </Link>
  );
}
function Theme() {
  const { dark, setDark } = useApp();
  return (
    <button
      className="icon-btn"
      aria-label="Toggle theme"
      onClick={() => setDark(!dark)}
    >
      {dark ? <Sun /> : <Moon />}
    </button>
  );
}
function Landing() {
  const nav = useNavigate();
  const [sent, setSent] = useState(false);
  const [open, setOpen] = useState(false);
  const submit = (e) => {
    e.preventDefault();
    if (e.currentTarget.checkValidity()) setSent(true);
  };
  return (
    <div className="landing">
      <header className="landing-nav">
        <Brand />
        <button className="mobile-menu icon-btn" onClick={() => setOpen(!open)}>
          {open ? <X /> : <Menu />}
        </button>
        <nav className={open ? "show" : ""}>
          <a href="#features">Features</a>
          <a href="#how">How it works</a>
          <a href="#contact">Contact</a>
        </nav>
        <div className="nav-actions">
          <Theme />
          <button className="button dark-button" onClick={() => nav("/login")}>
            Sign In / Login
          </button>
        </div>
      </header>
      <main>
        <section className="hero section">
          <div className="beam b1" />
          <div className="beam b2" />
          <div className="hero-copy">
            <p className="eyebrow">
              <Activity /> Runtime API intelligence
            </p>
            <h1>SPECTER</h1>
            <div className="tower">
              <div className="beacon" />
              <div className="spire" />
              <div className="tower-base" />
            </div>
            <h2>Zombie Endpoint &amp; Ghost-Parameter Detector</h2>
            <p>
              Find unused API endpoints and obsolete request parameters through
              real runtime traffic.
            </p>
            <div className="row">
              <button className="button primary" onClick={() => nav("/login")}>
                Get Started <ArrowRight />
              </button>
              <a className="button outline" href="#features">
                Explore Features
              </a>
            </div>
          </div>
          <div className="network">⌁ ─────── ◇ ─────── ◌</div>
        </section>
        <section id="features" className="section features">
          <div className="section-head">
            <p className="eyebrow">What Specter sees</p>
            <h2>Clarity for the APIs you ship.</h2>
            <p>
              Evidence, not assumptions. Every signal is grounded in observed
              traffic.
            </p>
          </div>
          <div className="feature-grid">
            {[
              [
                AlertTriangle,
                "Zombie Endpoint Detection",
                "Identify potentially unused routes, track inactivity, and review historical traffic.",
              ],
              [
                Ghost,
                "Ghost Parameter Detection",
                "Compare observed request fields against fields your code actually accesses.",
              ],
              [
                Activity,
                "Runtime API Monitoring",
                "Discover Express routes and track endpoint usage over time.",
              ],
              [
                ShieldCheck,
                "Evidence-Based Analysis",
                "Understand precisely why a route or field was flagged.",
              ],
            ].map(([I, t, d]) => (
              <article className="card feature" key={t}>
                <I />
                <h3>{t}</h3>
                <p>{d}</p>
                <span>
                  Inspect signal <ArrowRight />
                </span>
              </article>
            ))}
          </div>
        </section>
        <section id="how" className="section how">
          <div className="section-head">
            <p className="eyebrow">Four simple steps</p>
            <h2>Observe. Understand. Clean up safely.</h2>
          </div>
          <div className="how-grid">
            <div className="steps">
              {[
                "Connect your Express application",
                "Install the SpecterAPI middleware",
                "Collect and analyze API usage",
                "Discover potential cleanup candidates",
              ].map((x, i) => (
                <div className="step" key={x}>
                  <b>0{i + 1}</b>
                  <span>{x}</span>
                </div>
              ))}
            </div>
            <div className="code card">
              <div>
                <span>terminal</span>
                <button
                  className="icon-btn"
                  onClick={() =>
                    navigator.clipboard.writeText(
                      "npm install @specterapi/express",
                    )
                  }
                >
                  <Copy />
                </button>
              </div>
              <code>
                <i>$</i> npm install @specterapi/express
                <br />
                <br />
                <em>import</em> specter <em>from</em> '@specterapi/express';
                <br />
                <br />
                app.use(specter({"{"} projectId: <strong>'proj_8f2a91'</strong>{" "}
                {"}"}));
              </code>
            </div>
          </div>
        </section>
        <section id="contact" className="section contact">
          <div className="contact-copy">
            <p className="eyebrow">Contact</p>
            <h2>Let’s make your API a little less haunted.</h2>
            <p>
              Questions, feedback, or a collaboration in mind? We’d love to hear
              from you.
            </p>
            <a href="mailto:hello@specterapi.dev">hello@specterapi.dev</a>
          </div>
          <form className="card contact-form" onSubmit={submit}>
            <div className="form-row">
              <label>
                Name
                <input required placeholder="Your name" />
              </label>
              <label>
                Email
                <input required type="email" placeholder="you@company.com" />
              </label>
            </div>
            <label>
              Subject
              <input required placeholder="How can we help?" />
            </label>
            <label>
              Message
              <textarea required placeholder="Tell us a little more…" />
            </label>
            {sent ? (
              <p className="success">
                Message received — we’ll be in touch shortly.
              </p>
            ) : (
              <button className="button primary">
                Send message <ArrowRight />
              </button>
            )}
          </form>
        </section>
      </main>
      <footer>
        <Brand />
        <p>Runtime observability for the APIs you inherit and build.</p>
        <small>© 2026 SpecterAPI. Built for curious developers.</small>
      </footer>
    </div>
  );
}
function Login() {
  const nav = useNavigate();
  const [err, setErr] = useState("");
  return (
    <main className="login">
      <div className="login-card card">
        <Brand />
        <p className="eyebrow">Application entry</p>
        <h1>Welcome back.</h1>
        <p>Explore SpecterAPI with a local demo workspace.</p>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (e.currentTarget.checkValidity()) nav("/app");
          }}
        >
          <label>
            Email
            <input type="email" required placeholder="you@company.com" />
          </label>
          <label>
            Password
            <input
              type="password"
              required
              minLength="4"
              placeholder="••••••••"
            />
          </label>
          {err && <p>{err}</p>}
          <button className="button primary">
            Enter workspace <ArrowRight />
          </button>
        </form>
        <button className="text-button" onClick={() => nav("/app")}>
          Continue with demo access
        </button>
        <Link to="/signup">Create a demo account</Link>
        <Link to="/forgot-password">Forgot password?</Link>
        <Link to="/">← Back to landing page</Link>
      </div>
    </main>
  );
}
const menu = [
  ["Dashboard", "/app", LayoutDashboard],
  ["Projects", "/app/projects", Box],
  ["Add Project", "/app/add-project", Plus],
  ["Endpoints", "/app/endpoints", Activity],
  ["Ghost Parameters", "/app/ghost-parameters", Ghost],
  ["Activity", "/app/activity", BarChart3],
  ["Settings", "/app/settings", SettingsIcon],
];
function DashboardLayout() {
  const { mode, setMode } = useApp();
  const [mobile, setMobile] = useState(false);
  const loc = useLocation(),
    nav = useNavigate();
  let title = menu.find((x) => x[1] === loc.pathname)?.[0] || "Dashboard";
  return (
    <div className="dash">
      <aside className={mobile ? "open" : ""}>
        <Brand />
        <button className="close icon-btn" onClick={() => setMobile(false)}>
          <X />
        </button>
        <div className="side-menu">
          {menu.map(([n, p, I]) => (
            <NavLink
              end={p === "/app"}
              onClick={() => setMobile(false)}
              key={p}
              to={p}
            >
              <I />
              {n}
            </NavLink>
          ))}
        </div>
        <div className="side-bottom">
          <button
            className="sidebar-action"
            onClick={() =>
              alert(
                "Documentation will be connected when backend docs are available.",
              )
            }
          >
            <HelpCircle /> Help
          </button>
          <Theme />
          <button className="sidebar-action" onClick={() => nav("/")}>
            <X /> Logout
          </button>
        </div>
      </aside>
      <div className="dash-main">
        <header className="topbar">
          <button
            className="icon-btn hamburger"
            onClick={() => setMobile(true)}
          >
            <Menu />
          </button>
          <div>
            <p className="breadcrumb">
              Workspace / <span>{title}</span>
            </p>
            <h1>{title}</h1>
          </div>
          <div className="top-actions">
            <div className="preview">
              <button
                className={mode === "empty" ? "active" : ""}
                onClick={() => setMode("empty")}
              >
                Hide Demo Data
              </button>
              <button
                className={mode === "demo" ? "active" : ""}
                onClick={() => setMode("demo")}
              >
                Show Demo Data
              </button>
            </div>
            <button className="project-select">
              <span className="dot" />{" "}
              {mode === "demo" ? "E-commerce API" : "No project"}{" "}
              <ChevronDown />
            </button>
            <button
              className="icon-btn"
              onClick={() => alert("No new notifications.")}
            >
              <Bell />
            </button>
            <div className="avatar">NK</div>
          </div>
        </header>
        {mode === "demo" && (
          <div className="demo-banner">
            <Eye /> DEMO DATA — Your actual workspace remains unchanged.
          </div>
        )}
        <Content page={title} />
      </div>
    </div>
  );
}
function Empty({ icon: Icon = Database, title, children, action }) {
  return (
    <div className="empty card">
      <div className="empty-icon">
        <Icon />
      </div>
      <h2>{title}</h2>
      <p>{children}</p>
      {action && (
        <button className="button primary" onClick={action}>
          <FolderPlus /> Add Your First Project
        </button>
      )}
    </div>
  );
}
function Metric({ name, value, icon: Icon, trend }) {
  return (
    <article className="metric card">
      <div>
        <p>{name}</p>
        <h2>{value}</h2>
        {trend && <small>{trend}</small>}
      </div>
      <span>
        <Icon />
      </span>
    </article>
  );
}
function Content({ page }) {
  const { mode } = useApp();
  const isDemo = mode === "demo";
  if (page === "Dashboard") return <Overview demoMode={isDemo} />;
  if (page === "Projects") return <Projects demoMode={isDemo} />;
  if (page === "Add Project") return <AddProject />;
  if (page === "Activity") return <ActivityPage demoMode={isDemo} />;
  if (page === "Settings") return <Settings />;
  return (
    <TablePage
      type={page === "Endpoints" ? "endpoints" : "ghosts"}
      demoMode={isDemo}
    />
  );
}
function AddProject() {
  const nav = useNavigate();
  const { setProjects } = useApp();
  const [created, setCreated] = useState(false);
  const submit = (e) => {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    setProjects((items) => [
      ...items,
      {
        name: form.get("name"),
        env: form.get("environment"),
        id: `proj_${Date.now().toString(36)}`,
        endpoints: 0,
        requests: "0",
        description: form.get("description"),
      },
    ]);
    setCreated(true);
  };
  return (
    <div className="page">
      <div className="page-title">
        <div>
          <h2>Add project</h2>
          <p>
            Set up an Express.js application. Integration stays pending until
            backend services are connected.
          </p>
        </div>
      </div>
      {created ? (
        <Empty icon={ShieldCheck} title="Project created">
          Your project is saved locally with a Not Connected status. Add
          middleware once the backend integration is ready.
          <button
            className="button primary"
            onClick={() => nav("/app/projects")}
          >
            View projects
          </button>
        </Empty>
      ) : (
        <form className="card project-form" onSubmit={submit}>
          <label>
            Project name
            <input name="name" required placeholder="Storefront API" />
          </label>
          <label>
            Description
            <textarea
              name="description"
              placeholder="What does this API power?"
            />
          </label>
          <label>
            Repository URL <small>(optional)</small>
            <input
              name="repository"
              type="url"
              placeholder="https://github.com/org/repo"
            />
          </label>
          <label>
            Framework
            <select name="framework">
              <option>Express.js</option>
            </select>
          </label>
          <label>
            Environment
            <select name="environment">
              <option>Development</option>
              <option>Staging</option>
              <option>Production</option>
            </select>
          </label>
          <label>
            Project URL <small>(optional)</small>
            <input
              name="url"
              type="url"
              placeholder="https://api.example.com"
            />
          </label>
          <button className="button primary">
            <Plus /> Create project
          </button>
        </form>
      )}
    </div>
  );
}
function ActivityPage({ demoMode }) {
  const { demo } = useApp();
  if (!demoMode)
    return (
      <div className="page">
        <div className="page-title">
          <div>
            <h2>Activity</h2>
            <p>
              Runtime observations will appear after your project is connected.
            </p>
          </div>
        </div>
        <Empty icon={Activity} title="No request activity yet">
          Connect an Express.js project to begin collecting aggregated API
          activity.
        </Empty>
      </div>
    );
  return (
    <div className="page">
      <div className="page-title">
        <div>
          <h2>Activity</h2>
          <p>DEMO DATA · Observed request activity for E-commerce API.</p>
        </div>
      </div>
      <div className="card traffic">
        <div className="card-title">
          <p>Requests over time</p>
          <span>DEMO DATA</span>
        </div>
        <ResponsiveContainer width="100%" height={260}>
          <AreaChart data={demo.traffic}>
            <Area
              type="monotone"
              dataKey="requests"
              stroke="#239c7b"
              fill="#54c7a2"
              fillOpacity=".2"
              strokeWidth={3}
            />
            <Tooltip />
          </AreaChart>
        </ResponsiveContainer>
      </div>
      <article className="card recent">
        <div className="card-title">
          <p>Recently observed endpoints</p>
        </div>
        {demo.endpoints.slice(0, 3).map((row) => (
          <div className="activity" key={row[1]}>
            <span className="pulse" />
            <p>
              {row[0]} {row[1]}
              <small>
                {row[2]} total hits · {row[4]}
              </small>
            </p>
          </div>
        ))}
      </article>
    </div>
  );
}
function Overview({ demoMode }) {
  const { demo } = useApp();
  const nav = useNavigate();
  if (!demoMode)
    return (
      <div className="page overview">
        <div className="welcome card">
          <p className="eyebrow">Welcome to SpecterAPI</p>
          <h2>Your API observability starts here.</h2>
          <p>
            Connect your first Express application to begin discovering
            endpoints, tracking traffic, and detecting potentially unused API
            routes.
          </p>
          <button
            className="button primary"
            onClick={() => nav("/app/projects")}
          >
            <FolderPlus /> Add Your First Project
          </button>
        </div>
        <div className="metrics">
          {[
            ["Projects", "0", Box],
            ["Endpoints", "0", Activity],
            ["Zombie Endpoints", "0", AlertTriangle],
            ["Ghost Parameters", "0", Ghost],
          ].map(([n, v, i]) => (
            <Metric key={n} name={n} value={v} icon={i} />
          ))}
        </div>
        <div className="split">
          <Empty icon={Activity} title="No traffic to chart">
            Traffic appears here after your middleware observes requests.
          </Empty>
          <Empty icon={ShieldCheck} title="No detections yet">
            We’ll surface evidence once sufficient monitoring history exists.
          </Empty>
        </div>
      </div>
    );
  return (
    <div className="page overview">
      <div className="metrics">
        {[
          [
            "Requests observed",
            demo.project.requests,
            Activity,
            "↑ 12.6% vs last week",
          ],
          [
            "Active endpoints",
            demo.project.active,
            Activity,
            "75% of discovered",
          ],
          [
            "Potential zombies",
            demo.project.zombies,
            AlertTriangle,
            "Need your review",
          ],
          ["Ghost parameters", demo.project.ghosts, Ghost, "2 new this week"],
        ].map(([n, v, i, t]) => (
          <Metric key={n} name={n} value={v} icon={i} trend={t} />
        ))}
      </div>
      <div className="overview-grid">
        <article className="card traffic">
          <div className="card-title">
            <div>
              <p>Traffic overview</p>
              <small>Requests across E-commerce API</small>
            </div>
            <span>Last 21 days</span>
          </div>
          <ResponsiveContainer width="100%" height={210}>
            <AreaChart data={demo.traffic}>
              <defs>
                <linearGradient id="violet" x1="0" y1="0" x2="0" y2="1">
                  <stop stopColor="#a78bfa" stopOpacity=".5" />
                  <stop offset="1" stopColor="#a78bfa" stopOpacity="0" />
                </linearGradient>
              </defs>
              <Tooltip />
              <Area
                type="monotone"
                dataKey="requests"
                stroke="#a78bfa"
                fill="url(#violet)"
                strokeWidth={3}
              />
            </AreaChart>
          </ResponsiveContainer>
        </article>
        <article className="card detection">
          <div className="card-title">
            <p>Detection summary</p>
            <AlertTriangle />
          </div>
          <div className="donut">
            {demo.project.zombies + demo.project.ghosts}
            <small>signals</small>
          </div>
          <p>
            <b>4</b> endpoints and <b>7</b> parameters deserve a closer look.
          </p>
          <Link to="/app/zombies">
            Review detections <ArrowRight />
          </Link>
        </article>
      </div>
      <article className="card recent">
        <div className="card-title">
          <p>Recent activity</p>
          <Link to="/app/endpoints">View all</Link>
        </div>
        {[
          "GET /api/products received 1,245 requests",
          "Potential zombie detected: DELETE /api/legacy-orders",
          "Ghost parameter observed: legacyUserId",
        ].map((x, i) => (
          <div className="activity" key={x}>
            <span className="pulse" />
            <p>
              {x}
              <small>{i + 2} hours ago</small>
            </p>
            <MoreHorizontal />
          </div>
        ))}
      </article>
    </div>
  );
}
function Projects({ demoMode }) {
  const [modal, setModal] = useState(false);
  const { projects, setProjects, demo } = useApp();
  let list = demoMode ? [demo.project, ...projects] : projects;
  return (
    <div className="page">
      <div className="page-title">
        <div>
          <h2>Projects</h2>
          <p>Connect applications and monitor their runtime API behavior.</p>
        </div>
        <button className="button primary" onClick={() => setModal(true)}>
          <FolderPlus /> Add project
        </button>
      </div>
      {list.length === 0 ? (
        <Empty
          icon={Box}
          title="No projects connected yet"
          action={() => setModal(true)}
        >
          Connect an Express application and SpecterAPI will begin discovering
          its endpoints automatically.
        </Empty>
      ) : (
        <div className="project-grid">
          {list.map((p) => (
            <article className="card project" key={p.id}>
              <div className="project-icon">
                <Box />
              </div>
              <div>
                <span className="status">
                  {p.id === demo.project.id
                    ? "DEMO DATA · Connected"
                    : "Not Connected"}
                </span>
                <h3>{p.name}</h3>
                <p>
                  {p.env} · {p.id}
                </p>
              </div>
              <div className="project-info">
                <span>{p.endpoints} endpoints</span>
                <span>{p.requests} requests</span>
                <span>
                  {p.id === demo.project.id
                    ? "Active just now"
                    : "Backend integration pending"}
                </span>
              </div>
            </article>
          ))}
        </div>
      )}
      {modal && <ProjectModal close={() => setModal(false)} />}
    </div>
  );
}
function ProjectModal({ close }) {
  const [step, setStep] = useState(1),
    [name, setName] = useState("");
  const { setProjects } = useApp();
  const finish = () => {
    setProjects((x) => [
      ...x,
      {
        name: name || "New API",
        env: "Development",
        id: "proj_local_01",
        endpoints: 0,
        requests: "0",
      },
    ]);
    close();
  };
  return (
    <div className="modal-backdrop">
      <div className="modal card">
        <button className="icon-btn modal-close" onClick={close}>
          <X />
        </button>
        <p className="eyebrow">Set up project · {step}/3</p>
        {step === 1 ? (
          <>
            <h2>Project details</h2>
            <label>
              Project name
              <input
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="My Express API"
              />
            </label>
            <label>
              Environment
              <select>
                <option>Development</option>
                <option>Staging</option>
                <option>Production</option>
              </select>
            </label>
            <button className="button primary" onClick={() => setStep(2)}>
              Continue <ArrowRight />
            </button>
          </>
        ) : step === 2 ? (
          <>
            <h2>Install the middleware</h2>
            <div className="install">
              <code>npm install @specterapi/express</code>
              <button
                className="icon-btn"
                onClick={() =>
                  navigator.clipboard.writeText(
                    "npm install @specterapi/express",
                  )
                }
              >
                <Copy />
              </button>
            </div>
            <p>
              Add your generated Project ID <code>proj_local_01</code> to your
              Express middleware configuration.
            </p>
            <button className="button primary" onClick={() => setStep(3)}>
              I’ve installed it <ArrowRight />
            </button>
          </>
        ) : (
          <>
            <h2>Ready for traffic</h2>
            <p>
              Once your application receives requests, endpoints will appear
              here. You can return anytime to check connection health.
            </p>
            <div className="waiting">
              <span className="pulse" /> Waiting for first request
            </div>
            <button className="button primary" onClick={finish}>
              Finish setup
            </button>
          </>
        )}
      </div>
    </div>
  );
}
function TablePage({ type, demoMode }) {
  const { demo } = useApp();
  const [query, setQuery] = useState("");
  const labels = {
    endpoints: [
      "Endpoints",
      "No endpoints discovered yet",
      "Endpoints appear automatically after your middleware integration receives traffic.",
    ],
    zombies: [
      "Zombie Endpoints",
      "No potentially unused endpoints have been identified yet",
      "SpecterAPI needs application traffic and sufficient monitoring history before it can identify potentially unused routes.",
    ],
    ghosts: [
      "Ghost Parameters",
      "No ghost parameters detected",
      "Request observations and access instrumentation are required before detection.",
    ],
  }[type];
  let rows =
    type === "endpoints"
      ? demo.endpoints
      : type === "zombies"
        ? demo.endpoints.filter((x) => x[3] !== "Active")
        : demo.ghosts;
  rows = rows.filter((r) =>
    r.join(" ").toLowerCase().includes(query.toLowerCase()),
  );
  if (!demoMode)
    return (
      <div className="page">
        <div className="page-title">
          <div>
            <h2>{labels[0]}</h2>
            <p>Evidence-backed signals from your production traffic.</p>
          </div>
        </div>
        <Empty
          icon={
            type === "ghosts"
              ? Ghost
              : type === "zombies"
                ? AlertTriangle
                : Activity
          }
          title={labels[1]}
        >
          {labels[2]}
        </Empty>
      </div>
    );
  let heads =
    type === "ghosts"
      ? ["Parameter", "Endpoint", "Location", "Observed", "Accessed", "Status"]
      : ["Method", "Route", "Total requests", "Status", "Last seen"];
  return (
    <div className="page">
      <div className="page-title">
        <div>
          <h2>{labels[0]}</h2>
          <p>Evidence-backed signals from your production traffic.</p>
        </div>
        <div className="filters">
          <label className="search">
            <Search />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search…"
            />
          </label>
          <button className="button outline">
            <SlidersHorizontal /> Filters
          </button>
        </div>
      </div>
      <div className="table-card card">
        <table>
          <thead>
            <tr>
              {heads.map((x) => (
                <th key={x}>{x}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((r, i) => (
              <tr
                key={i}
                onClick={() =>
                  alert(
                    `Details for ${r[1] || r[0]}\n\nThis detail view would include request history, observed/accessed fields, and detection evidence.`,
                  )
                }
              >
                {r.map((x, j) => (
                  <td key={j}>
                    {j === 0 && type !== "ghosts" ? (
                      <span className={"method " + x}>{x}</span>
                    ) : j === (type === "ghosts" ? 5 : 3) ? (
                      <span className="status">{x}</span>
                    ) : (
                      x
                    )}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
        {rows.length === 0 && (
          <p className="no-results">No results match your search.</p>
        )}
      </div>
    </div>
  );
}
function Settings() {
  const { dark, setDark } = useApp();
  const [threshold, setThreshold] = useState(60);
  return (
    <div className="page settings">
      <div className="page-title">
        <div>
          <h2>Settings</h2>
          <p>Manage your workspace and detection preferences.</p>
        </div>
      </div>
      {[
        ["General", "Appearance and workspace defaults"],
        ["Detection", "Tune the signals SpecterAPI uses"],
        ["Integration", "Your local development credentials"],
        ["Data", "Monitoring and retention preferences"],
      ].map(([name, desc], i) => (
        <section className="card setting" key={name}>
          <div>
            <h3>{name}</h3>
            <p>{desc}</p>
          </div>
          {i === 0 ? (
            <label className="switch-label">
              Dark appearance{" "}
              <button
                className={"switch " + (dark ? "on" : "")}
                onClick={() => setDark(!dark)}
              >
                <i />
              </button>
            </label>
          ) : i === 1 ? (
            <label>
              Zombies inactive for{" "}
              <div className="range">
                <input
                  type="range"
                  min="30"
                  max="180"
                  value={threshold}
                  onChange={(e) => setThreshold(e.target.value)}
                />
                <span>{threshold} days</span>
              </div>
            </label>
          ) : i === 2 ? (
            <div className="install">
              <code>sk_live_•••••••••9812</code>
              <button
                className="icon-btn"
                onClick={() =>
                  alert("A fresh placeholder key would be generated here.")
                }
              >
                <Copy />
              </button>
            </div>
          ) : (
            <label className="switch-label">
              Store request metadata{" "}
              <button className="switch on">
                <i />
              </button>
            </label>
          )}
        </section>
      ))}
    </div>
  );
}
function LandingExtension() {
  const [sent, setSent] = useState(false);
  const features = [
    [
      AlertTriangle,
      "Zombie Endpoint Detection",
      "Identify potentially unused API endpoints by observing real application traffic over time.",
    ],
    [
      Ghost,
      "Ghost Parameter Detection",
      "Discover request parameters that are no longer observed or appear to be obsolete.",
    ],
    [
      Activity,
      "API Traffic Monitoring",
      "Monitor observed API requests and understand which endpoints are actively being used.",
    ],
    [
      BarChart3,
      "Endpoint Activity Insights",
      "View endpoint usage, request frequency and last-observed activity.",
    ],
    [
      Route,
      "Legacy Route Discovery",
      "Identify undocumented and potentially forgotten API routes.",
    ],
    [
      LayoutDashboard,
      "Developer-Friendly Dashboard",
      "Manage projects, explore findings and understand your API activity from one place.",
    ],
  ];
  const steps = [
    [
      Plus,
      "Add Your Project",
      "Add your Express.js application to SpecterAPI.",
    ],
    [
      Code2,
      "Integrate the Middleware",
      "Integrate the SpecterAPI middleware into your backend application to observe incoming API requests.",
    ],
    [
      Activity,
      "Collect API Activity",
      "The middleware observes endpoint usage and request/response keys and sends aggregated observations for analysis.",
    ],
    [
      Eye,
      "Discover Hidden Issues",
      "Explore potentially unused endpoints, ghost parameters and API activity through your dashboard.",
    ],
  ];
  return (
    <div className="landing-extension">
      <nav className="section-nav" aria-label="Landing sections">
        <a href="#features">Features</a>
        <a href="#how-it-works">How It Works</a>
        <a href="#contact">Contact</a>
      </nav>
      <section id="features" className="extension-section">
        <header>
          <span>01 · Discover</span>
          <h2>
            <span className="heading-light">Everything You Need to</span>
            <span className="heading-violet">Uncover Hidden APIs.</span>
          </h2>
          <p>
            Get visibility into your backend endpoints, identify potentially
            unused functionality and discover hidden request parameters.
          </p>
        </header>
        <div className="extension-features">
          {features.map(([Icon, title, copy]) => (
            <article key={title}>
              <Icon />
              <h3>{title}</h3>
              <p>{copy}</p>
            </article>
          ))}
        </div>
      </section>
      <section id="how-it-works" className="extension-section workflow">
        <header>
          <span>02 · Workflow</span>
          <h2>
            <span className="heading-light">How SpecterAPI</span>
            <span className="heading-violet">Works.</span>
          </h2>
          <p>
            From connecting your application to discovering hidden API
            behaviour.
          </p>
        </header>
        <div className="workflow-steps">
          {steps.map(([Icon, title, copy], index) => (
            <article key={title}>
              <div className="step-number">0{index + 1}</div>
              <Icon />
              <h3>{title}</h3>
              <p>{copy}</p>
            </article>
          ))}
        </div>
        <p className="workflow-note">
          This describes the intended workflow. Live monitoring will become
          available after backend integration.
        </p>
      </section>
      <section id="contact" className="extension-section contact-section">
        <div className="contact-intro">
          <span>03 · Contact</span>
          <h2>
            <span className="heading-light">Have Questions?</span>
            <span className="heading-violet">Let’s Connect.</span>
          </h2>
          <p>
            Have feedback, suggestions or questions about SpecterAPI? Get in
            touch.
          </p>
        </div>
        <form
          className="extension-contact"
          onSubmit={(event) => {
            event.preventDefault();
            if (event.currentTarget.checkValidity()) setSent(true);
          }}
        >
          <label>
            Name
            <input name="name" required placeholder="Your name" />
          </label>
          <label>
            Email
            <input
              name="email"
              type="email"
              required
              placeholder="you@example.com"
            />
          </label>
          <label>
            Subject
            <input
              name="subject"
              required
              placeholder="What can we help with?"
            />
          </label>
          <label>
            Message
            <textarea
              name="message"
              required
              placeholder="Share your question or feedback…"
            />
          </label>
          {sent ? (
            <p className="demo-success">
              Thanks — this demo form is complete. No message has been sent
              because backend delivery is not connected yet.
            </p>
          ) : (
            <button className="extension-button">
              Send Message <Send />
            </button>
          )}
        </form>
      </section>
      <footer className="extension-footer">
        <div className="footer-meta">
          <small>© 2026 SpecterAPI</small>
          <nav>
            <a href="#features">Features</a>
            <a href="#how-it-works">How It Works</a>
            <a href="#contact">Contact</a>
          </nav>
        </div>
        <a
          href="#top"
          onClick={(event) => {
            event.preventDefault();
            window.scrollTo({ top: 0, behavior: "smooth" });
          }}
          className="footer-wordmark"
        >
          SpecterAPI
        </a>
      </footer>
    </div>
  );
}
function MvpLanding() {
  const { dark, setDark } = useApp();
  const nav = useNavigate();
  const frame = React.useRef(null);
  const attach = () => {
    const doc = frame.current?.contentDocument;
    if (!doc) return;
    doc
      .querySelectorAll(
        'a[href="#features"],a[href="#how-it-works"],a[href="#contact"],a[href="#"]',
      )
      .forEach((link) =>
        link.addEventListener("click", (event) => {
          event.preventDefault();
          const id = link.getAttribute("href");
          if (id === "#") window.scrollTo({ top: 0, behavior: "smooth" });
          else
            document.querySelector(id)?.scrollIntoView({ behavior: "smooth" });
        }),
      );
    doc
      .querySelector("#theme-toggle")
      ?.addEventListener("click", () => setDark(!dark));
    doc.querySelectorAll("button").forEach((button) => {
      if (/sign in|get started/i.test(button.textContent))
        button.addEventListener("click", () => nav("/login"));
    });
  };
  return (
    <>
      <div id="top">
        <iframe
          ref={frame}
          onLoad={attach}
          className="mvp-frame"
          title="SpecterAPI MVP"
          src={
            dark ? "/specterapi-mvp-dark.html" : "/specterapi-mvp-light.html"
          }
        />
      </div>
      <LandingExtension />
    </>
  );
}
function SignUp() {
  const nav = useNavigate();
  const [done, setDone] = useState(false);
  return (
    <main className="login">
      <div className="login-card card">
        <Brand />
        <p className="eyebrow">Create workspace</p>
        <h1>Start exploring clearly.</h1>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (e.currentTarget.checkValidity()) setDone(true);
          }}
        >
          <label>
            Name
            <input required placeholder="Your name" />
          </label>
          <label>
            Email
            <input type="email" required placeholder="you@company.com" />
          </label>
          <label>
            Password
            <input
              type="password"
              minLength="4"
              required
              placeholder="At least 4 characters"
            />
          </label>
          {done ? (
            <button
              className="button primary"
              type="button"
              onClick={() => nav("/app")}
            >
              Continue to dashboard <ArrowRight />
            </button>
          ) : (
            <button className="button primary">
              Create demo account <UserPlus />
            </button>
          )}
        </form>
        <Link to="/login">Already have an account? Sign in</Link>
      </div>
    </main>
  );
}
function ForgotPassword() {
  const nav = useNavigate();
  const [done, setDone] = useState(false);
  return (
    <main className="login">
      <div className="login-card card">
        <Brand />
        <p className="eyebrow">Account recovery</p>
        <h1>Reset your password.</h1>
        <p>
          Enter your email to simulate a password reset. No email is sent in
          this frontend demo.
        </p>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (e.currentTarget.checkValidity()) setDone(true);
          }}
        >
          <label>
            Email
            <input type="email" required placeholder="you@company.com" />
          </label>
          {done ? (
            <p className="success">
              Demo reset request recorded. Backend delivery is pending.
            </p>
          ) : (
            <button className="button primary">
              Request reset <LockKeyhole />
            </button>
          )}
        </form>
        <button className="text-button" onClick={() => nav("/login")}>
          Back to sign in
        </button>
      </div>
    </main>
  );
}
function Root() {
  let loc = useLocation();
  return (
    <AppProvider>
      {loc.pathname.startsWith("/app") ? (
        <DashboardLayout />
      ) : loc.pathname === "/login" ? (
        <Login />
      ) : loc.pathname === "/signup" ? (
        <SignUp />
      ) : loc.pathname === "/forgot-password" ? (
        <ForgotPassword />
      ) : (
        <MvpLanding />
      )}
    </AppProvider>
  );
}
export default function App() {
  return (
    <BrowserRouter>
      <Root />
    </BrowserRouter>
  );
}
