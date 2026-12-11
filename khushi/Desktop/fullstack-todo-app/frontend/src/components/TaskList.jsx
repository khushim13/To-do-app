import { useEffect, useRef } from "react";
import { useTask } from "../context/TaskContext";
import TaskItem from "./TaskItem";
import { toastError, toastInfo, toastSuccess } from "../utils/utils";

const TaskList = () => {
  const {
    tasks,
    filteredTasks,
    loading,
    loadError,
    stats,
    categories,
    statusFilter,
    setStatusFilter,
    priorityFilter,
    setPriorityFilter,
    categoryFilter,
    setCategoryFilter,
    dueFilter,
    setDueFilter,
    searchQuery,
    setSearchQuery,
    sortBy,
    setSortBy,
    resetFilters,
    refreshTasks,
    clearCompleted,
  } = useTask();

  const searchInputRef = useRef(null);

  // Press '/' outside inputs to focus search
  useEffect(() => {
    const onKeyDown = (e) => {
      const tag = e.target && e.target.tagName ? e.target.tagName.toLowerCase() : "";
      if (tag === "input" || tag === "textarea" || tag === "select") return;
      if (e.key === "/" && !e.metaKey && !e.ctrlKey && !e.altKey) {
        e.preventDefault();
        if (searchInputRef.current) searchInputRef.current.focus();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  const hasActiveFilters =
    priorityFilter !== "all" ||
    categoryFilter !== "all" ||
    dueFilter !== "all" ||
    searchQuery.trim() !== "";

  const handleClearCompleted = async () => {
    const res = await clearCompleted();
    if (res.ok) {
      toastSuccess(
        `Cleared ${res.deletedCount} completed task${
          res.deletedCount === 1 ? "" : "s"
        }.`
      );
    } else {
      toastError(res.error || "Failed to clear completed tasks.");
    }
  };

  const handleExportJson = () => {
    try {
      const blob = new Blob([JSON.stringify(tasks, null, 2)], {
        type: "application/json",
      });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `tasks-export-${new Date().toISOString().slice(0, 10)}.json`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      toastInfo("Tasks exported as JSON.");
    } catch (_) {
      toastError("Unable to export tasks.");
    }
  };

  const toggleDueFilter = (target) => {
    if (dueFilter === target) {
      setDueFilter("all");
    } else {
      setStatusFilter("active");
      setDueFilter(target);
    }
  };

  return (
    <div className="task-list-wrapper">
      {/* Stats & Overall Progress */}
      <div className="stats-card">
        <div className="stats-pills">
          <button
            type="button"
            className={`stat-pill ${
              statusFilter === "active" && dueFilter === "all"
                ? "stat-pill--selected"
                : ""
            }`}
            onClick={() => {
              setStatusFilter("active");
              setDueFilter("all");
            }}
          >
            <span className="stat-value">{stats.active}</span>
            <span className="stat-label">Active</span>
          </button>

          <button
            type="button"
            className={`stat-pill ${
              statusFilter === "completed" && dueFilter === "all"
                ? "stat-pill--selected"
                : ""
            }`}
            onClick={() => {
              setStatusFilter("completed");
              setDueFilter("all");
            }}
          >
            <span className="stat-value">{stats.completed}</span>
            <span className="stat-label">Done</span>
          </button>

          <button
            type="button"
            className={`stat-pill ${
              dueFilter === "today" ? "stat-pill--selected" : ""
            }`}
            onClick={() => toggleDueFilter("today")}
          >
            <span className="stat-value">{stats.dueToday}</span>
            <span className="stat-label">Today</span>
          </button>

          <button
            type="button"
            className={`stat-pill stat-pill--danger ${
              dueFilter === "overdue" ? "stat-pill--selected" : ""
            }`}
            onClick={() => toggleDueFilter("overdue")}
          >
            <span className="stat-value">{stats.overdue}</span>
            <span className="stat-label">Overdue</span>
          </button>
        </div>

        <div className="overall-progress">
          <div className="overall-progress-meta">
            <span>Completion Progress</span>
            <span>
              {stats.completionRate}% ({stats.completed}/{stats.total})
            </span>
          </div>
          <div
            className="overall-progress-track"
            role="progressbar"
            aria-valuenow={stats.completionRate}
            aria-valuemin={0}
            aria-valuemax={100}
          >
            <div
              className="overall-progress-fill"
              style={{ width: `${stats.completionRate}%` }}
            />
          </div>
        </div>
      </div>

      {/* Tabs & Bulk Actions */}
      <div className="list-toolbar-top">
        <div className="status-tabs" role="tablist" aria-label="Task status">
          <button
            type="button"
            role="tab"
            aria-selected={statusFilter === "active"}
            className={`status-tab ${
              statusFilter === "active" ? "status-tab--active" : ""
            }`}
            onClick={() => setStatusFilter("active")}
          >
            Active ({stats.active})
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={statusFilter === "completed"}
            className={`status-tab ${
              statusFilter === "completed" ? "status-tab--active" : ""
            }`}
            onClick={() => setStatusFilter("completed")}
          >
            Completed ({stats.completed})
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={statusFilter === "all"}
            className={`status-tab ${
              statusFilter === "all" ? "status-tab--active" : ""
            }`}
            onClick={() => setStatusFilter("all")}
          >
            All ({stats.total})
          </button>
        </div>

        <div className="toolbar-actions">
          {stats.completed > 0 && (
            <button
              type="button"
              className="toolbar-action-btn toolbar-action-btn--danger"
              onClick={handleClearCompleted}
            >
              Clear Done
            </button>
          )}
          {stats.total > 0 && (
            <button
              type="button"
              className="toolbar-action-btn"
              onClick={handleExportJson}
              title="Download tasks backup as JSON"
            >
              Export
            </button>
          )}
        </div>
      </div>

      {/* Search, Filter & Sort */}
      <div className="list-controls">
        <div className="search-box">
          <input
            ref={searchInputRef}
            type="text"
            className="search-input"
            placeholder="Search tasks... (press /)"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            aria-label="Search tasks"
          />
          {searchQuery && (
            <button
              type="button"
              className="search-clear-btn"
              onClick={() => setSearchQuery("")}
              aria-label="Clear search"
            >
              ×
            </button>
          )}
        </div>

        <div className="filter-selects">
          <select
            value={priorityFilter}
            onChange={(e) => setPriorityFilter(e.target.value)}
            aria-label="Filter by priority"
          >
            <option value="all">All Priorities</option>
            <option value="high">High</option>
            <option value="medium">Medium</option>
            <option value="low">Low</option>
          </select>

          <select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            aria-label="Filter by category"
          >
            <option value="all">All Categories</option>
            {categories.map((cat) => (
              <option key={cat} value={cat}>
                {cat}
              </option>
            ))}
          </select>

          <select
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value)}
            aria-label="Sort tasks"
          >
            <option value="newest">Newest</option>
            <option value="dueDate">Due Date</option>
            <option value="priority">Priority</option>
            <option value="oldest">Oldest</option>
          </select>
        </div>
      </div>

      {/* Task Items */}
      <div className="task-items-scroll">
        {loading ? (
          <p className="empty-state">Loading tasks...</p>
        ) : loadError ? (
          <div className="empty-state empty-state--error">
            <p>{loadError}</p>
            <button
              type="button"
              className="reset-filters-btn"
              onClick={refreshTasks}
            >
              Retry
            </button>
          </div>
        ) : filteredTasks.length === 0 ? (
          <div className="empty-state">
            <p>
              {hasActiveFilters
                ? "No tasks match your current filters."
                : statusFilter === "completed"
                ? "No completed tasks yet."
                : "No active tasks. Add one on the left!"}
            </p>
            {hasActiveFilters && (
              <button
                type="button"
                className="reset-filters-btn"
                onClick={resetFilters}
              >
                Reset Filters
              </button>
            )}
          </div>
        ) : (
          filteredTasks.map((task) => <TaskItem key={task.id} task={task} />)
        )}
      </div>
    </div>
  );
};

export default TaskList;
