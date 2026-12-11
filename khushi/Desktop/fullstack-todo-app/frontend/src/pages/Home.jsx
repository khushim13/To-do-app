import { useEffect, useState } from "react";
import TaskForm from "../components/TaskForm";
import TaskList from "../components/TaskList";

const THEME_STORAGE_KEY = "todo-app-theme";

const Home = () => {
  const [theme, setTheme] = useState(() => {
    try {
      return localStorage.getItem(THEME_STORAGE_KEY) || "light";
    } catch (_) {
      return "light";
    }
  });

  useEffect(() => {
    document.documentElement.setAttribute("data-theme", theme);
    try {
      localStorage.setItem(THEME_STORAGE_KEY, theme);
    } catch (_) {}
  }, [theme]);

  const toggleTheme = () => {
    setTheme((prev) => (prev === "dark" ? "light" : "dark"));
  };

  return (
    <div className="app-shell">
      <header className="app-topbar">
        <div className="app-brand">
          <span className="app-logo" aria-hidden="true">
            ✓
          </span>
          <div>
            <h1 className="app-title">TaskFlow</h1>
            <p className="app-subtitle">
              Priorities, due dates, recurring schedules &amp; checklists
            </p>
          </div>
        </div>

        <button
          type="button"
          className="theme-toggle-btn"
          onClick={toggleTheme}
          aria-label={`Switch to ${theme === "dark" ? "light" : "dark"} mode`}
        >
          {theme === "dark" ? "☀ Light Mode" : "☾ Dark Mode"}
        </button>
      </header>

      <div className="container">
        <div className="task-form-container">
          <TaskForm />
        </div>

        <div className="divider"></div>

        <div className="task-list-container">
          <TaskList />
        </div>
      </div>
    </div>
  );
};

export default Home;
