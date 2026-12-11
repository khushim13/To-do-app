import {
  createContext,
  useState,
  useContext,
  useEffect,
  useMemo,
  useCallback,
} from "react";
import {
  fetchTasks,
  addTask as addTaskApi,
  updateTask as updateTaskApi,
  markTaskAsDone as markTaskAsDoneApi,
  deleteTask as deleteTaskApi,
  clearCompletedTasks as clearCompletedApi,
  addSubtask as addSubtaskApi,
  updateSubtask as updateSubtaskApi,
  deleteSubtask as deleteSubtaskApi,
} from "../services/taskService";
import {
  DEFAULT_CATEGORIES,
  isTaskDueToday,
  isTaskOverdue,
} from "../utils/utils";

const TaskContext = createContext();

const PRIORITY_RANK = {
  high: 0,
  medium: 1,
  low: 2,
};

export const TaskProvider = ({ children }) => {
  const [tasks, setTasks] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");

  // Filters & sorting
  const [statusFilter, setStatusFilter] = useState("active");
  const [priorityFilter, setPriorityFilter] = useState("all");
  const [categoryFilter, setCategoryFilter] = useState("all");
  const [dueFilter, setDueFilter] = useState("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [sortBy, setSortBy] = useState("newest");

  const refreshTasks = useCallback(async () => {
    try {
      setLoading(true);
      setLoadError("");
      const data = await fetchTasks({ status: "all" });
      setTasks(Array.isArray(data) ? data : []);
    } catch (error) {
      setLoadError(error.message || "Failed to load tasks");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refreshTasks();
  }, [refreshTasks]);

  // Add a task (supports object payload or legacy (title, description) args)
  const handleAddTask = async (titleOrPayload, maybeDescription) => {
    try {
      const payload =
        typeof titleOrPayload === "string"
          ? { title: titleOrPayload, description: maybeDescription }
          : titleOrPayload;

      const newTask = await addTaskApi(payload);
      if (newTask) {
        setTasks((prevTasks) => [newTask, ...prevTasks]);
        return { ok: true, task: newTask };
      }
      return { ok: false, error: "Failed to add task." };
    } catch (error) {
      return { ok: false, error: error.message };
    }
  };

  // Edit / update task
  const handleUpdateTask = async (id, updates) => {
    try {
      const updated = await updateTaskApi(id, updates);
      setTasks((prev) =>
        prev.map((task) => (task.id === id ? updated : task))
      );
      return { ok: true, task: updated };
    } catch (error) {
      return { ok: false, error: error.message };
    }
  };

  // Toggle completed state (supports recurring task spawn)
  const handleToggleTaskDone = async (id, completed = true) => {
    try {
      const result = await markTaskAsDoneApi(id, completed);
      if (!result) return { ok: false, error: "Failed to update task." };

      const { nextTask, ...updatedTask } = result;
      setTasks((prev) => {
        const replaced = prev.map((t) => (t.id === id ? updatedTask : t));
        if (nextTask && !replaced.some((t) => t.id === nextTask.id)) {
          return [nextTask, ...replaced];
        }
        return replaced;
      });

      return { ok: true, task: updatedTask, nextTask: nextTask || null };
    } catch (error) {
      return { ok: false, error: error.message };
    }
  };

  // Legacy-friendly markDone wrapper returning boolean
  const handleMarkDone = async (id) => {
    const res = await handleToggleTaskDone(id, true);
    return res.ok;
  };

  // Delete single task
  const handleDeleteTask = async (id) => {
    try {
      await deleteTaskApi(id);
      setTasks((prev) => prev.filter((t) => t.id !== id));
      return { ok: true };
    } catch (error) {
      return { ok: false, error: error.message };
    }
  };

  // Clear all completed tasks
  const handleClearCompleted = async () => {
    try {
      const res = await clearCompletedApi();
      setTasks((prev) => prev.filter((t) => !t.completed));
      return { ok: true, deletedCount: res.deletedCount || 0 };
    } catch (error) {
      return { ok: false, error: error.message };
    }
  };

  // Subtask operations
  const handleAddSubtask = async (taskId, title) => {
    try {
      const created = await addSubtaskApi(taskId, title);
      setTasks((prev) =>
        prev.map((t) =>
          t.id === taskId
            ? { ...t, subtasks: [...(t.subtasks || []), created] }
            : t
        )
      );
      return { ok: true, subtask: created };
    } catch (error) {
      return { ok: false, error: error.message };
    }
  };

  const handleToggleSubtask = async (taskId, subtaskId, completed) => {
    try {
      const updated = await updateSubtaskApi(taskId, subtaskId, { completed });
      setTasks((prev) =>
        prev.map((t) =>
          t.id === taskId
            ? {
                ...t,
                subtasks: (t.subtasks || []).map((st) =>
                  st.id === subtaskId ? updated : st
                ),
              }
            : t
        )
      );
      return { ok: true, subtask: updated };
    } catch (error) {
      return { ok: false, error: error.message };
    }
  };

  const handleDeleteSubtask = async (taskId, subtaskId) => {
    try {
      await deleteSubtaskApi(taskId, subtaskId);
      setTasks((prev) =>
        prev.map((t) =>
          t.id === taskId
            ? {
                ...t,
                subtasks: (t.subtasks || []).filter(
                  (st) => st.id !== subtaskId
                ),
              }
            : t
        )
      );
      return { ok: true };
    } catch (error) {
      return { ok: false, error: error.message };
    }
  };

  const resetFilters = useCallback(() => {
    setStatusFilter("active");
    setPriorityFilter("all");
    setCategoryFilter("all");
    setDueFilter("all");
    setSearchQuery("");
    setSortBy("newest");
  }, []);

  const categories = useMemo(() => {
    const set = new Set(DEFAULT_CATEGORIES);
    tasks.forEach((t) => {
      if (t.category && t.category.trim()) {
        set.add(t.category.trim());
      }
    });
    return Array.from(set);
  }, [tasks]);

  const stats = useMemo(() => {
    const total = tasks.length;
    const completed = tasks.filter((t) => t.completed).length;
    const active = total - completed;
    const overdue = tasks.filter((t) => isTaskOverdue(t)).length;
    const dueToday = tasks.filter((t) => isTaskDueToday(t)).length;
    const completionRate = total > 0 ? Math.round((completed / total) * 100) : 0;

    return { total, active, completed, overdue, dueToday, completionRate };
  }, [tasks]);

  const filteredTasks = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();

    const matched = tasks.filter((task) => {
      if (statusFilter === "active" && task.completed) return false;
      if (statusFilter === "completed" && !task.completed) return false;

      if (priorityFilter !== "all" && task.priority !== priorityFilter) {
        return false;
      }

      if (
        categoryFilter !== "all" &&
        (task.category || "General") !== categoryFilter
      ) {
        return false;
      }

      if (dueFilter === "overdue" && !isTaskOverdue(task)) return false;
      if (dueFilter === "today" && !isTaskDueToday(task)) return false;

      if (q) {
        const inTitle = (task.title || "").toLowerCase().includes(q);
        const inDesc = (task.description || "").toLowerCase().includes(q);
        const inCat = (task.category || "").toLowerCase().includes(q);
        const inSubtasks = (task.subtasks || []).some((st) =>
          (st.title || "").toLowerCase().includes(q)
        );
        if (!inTitle && !inDesc && !inCat && !inSubtasks) return false;
      }

      return true;
    });

    const sorted = [...matched];
    sorted.sort((a, b) => {
      if (sortBy === "oldest") {
        return (
          new Date(a.createdAt || 0).getTime() -
            new Date(b.createdAt || 0).getTime() || a.id - b.id
        );
      }

      if (sortBy === "dueDate") {
        if (a.dueDate && b.dueDate && a.dueDate !== b.dueDate) {
          return a.dueDate.localeCompare(b.dueDate);
        }
        if (a.dueDate && !b.dueDate) return -1;
        if (!a.dueDate && b.dueDate) return 1;
      }

      if (sortBy === "priority") {
        const diff =
          (PRIORITY_RANK[a.priority] ?? 1) - (PRIORITY_RANK[b.priority] ?? 1);
        if (diff !== 0) return diff;
      }

      return (
        new Date(b.createdAt || 0).getTime() -
          new Date(a.createdAt || 0).getTime() || b.id - a.id
      );
    });

    return sorted;
  }, [
    tasks,
    statusFilter,
    priorityFilter,
    categoryFilter,
    dueFilter,
    searchQuery,
    sortBy,
  ]);

  return (
    <TaskContext.Provider
      value={{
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
        addTask: handleAddTask,
        updateTask: handleUpdateTask,
        toggleTaskDone: handleToggleTaskDone,
        markDone: handleMarkDone,
        deleteTask: handleDeleteTask,
        clearCompleted: handleClearCompleted,
        addSubtask: handleAddSubtask,
        toggleSubtask: handleToggleSubtask,
        deleteSubtask: handleDeleteSubtask,
      }}
    >
      {children}
    </TaskContext.Provider>
  );
};

export const useTask = () => useContext(TaskContext);
