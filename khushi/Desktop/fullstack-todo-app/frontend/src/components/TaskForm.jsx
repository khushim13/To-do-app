import { useEffect, useRef, useState } from "react";
import { useTask } from "../context/TaskContext";
import {
  DEFAULT_CATEGORIES,
  toastError,
  toastSuccess,
} from "../utils/utils";

const TaskForm = () => {
  const { addTask, categories } = useTask();
  const titleInputRef = useRef(null);

  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [priority, setPriority] = useState("medium");
  const [category, setCategory] = useState("General");
  const [dueDate, setDueDate] = useState("");
  const [recurrence, setRecurrence] = useState("none");
  const [subtaskDraft, setSubtaskDraft] = useState("");
  const [subtasks, setSubtasks] = useState([]);
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const availableCategories =
    categories && categories.length > 0 ? categories : DEFAULT_CATEGORIES;

  // Global keyboard shortcut: press 'n' outside inputs to focus new task title
  useEffect(() => {
    const onKeyDown = (e) => {
      const tag = e.target && e.target.tagName ? e.target.tagName.toLowerCase() : "";
      if (tag === "input" || tag === "textarea" || tag === "select") return;
      if (e.key === "n" && !e.metaKey && !e.ctrlKey && !e.altKey) {
        e.preventDefault();
        if (titleInputRef.current) titleInputRef.current.focus();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  const handleAddStagedSubtask = () => {
    const trimmed = subtaskDraft.trim();
    if (!trimmed) return;
    setSubtasks((prev) => [...prev, trimmed]);
    setSubtaskDraft("");
  };

  const handleRemoveStagedSubtask = (index) => {
    setSubtasks((prev) => prev.filter((_, idx) => idx !== index));
  };

  const handleSubmit = async (e) => {
    if (e) e.preventDefault();

    if (!title.trim()) {
      setError("Task title is required.");
      return;
    }

    setSubmitting(true);
    setError("");

    const result = await addTask({
      title: title.trim(),
      description: description.trim(),
      priority,
      category,
      dueDate: dueDate || null,
      recurrence,
      subtasks,
    });

    setSubmitting(false);

    if (result && result.ok) {
      toastSuccess("Task added successfully!");
      setTitle("");
      setDescription("");
      setPriority("medium");
      setCategory("General");
      setDueDate("");
      setRecurrence("none");
      setSubtaskDraft("");
      setSubtasks([]);
    } else {
      const msg =
        (result && result.error) || "Failed to add task. Please try again.";
      setError(msg);
      toastError(msg);
    }
  };

  const handleFormKeyDown = (e) => {
    if ((e.metaKey || e.ctrlKey) && e.key === "Enter") {
      e.preventDefault();
      handleSubmit();
    }
  };

  return (
    <form
      className="task-form"
      onSubmit={handleSubmit}
      onKeyDown={handleFormKeyDown}
    >
      <div className="task-form-header">
        <h3>Add a Task</h3>
        <span className="shortcut-hint" title="Press N anywhere to jump here">
          Press N
        </span>
      </div>

      <div className="task-form-field task-form-field--full">
        <label htmlFor="task-title">Title *</label>
        <input
          id="task-title"
          ref={titleInputRef}
          type="text"
          placeholder="What needs to be done?"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
        />
      </div>

      <div className="task-form-field task-form-field--full">
        <label htmlFor="task-description">Description</label>
        <textarea
          id="task-description"
          placeholder="Add details, links, or notes (optional)..."
          value={description}
          onChange={(e) => setDescription(e.target.value)}
        />
      </div>

      <div className="task-form-row">
        <div className="task-form-field">
          <label htmlFor="task-priority">Priority</label>
          <select
            id="task-priority"
            value={priority}
            onChange={(e) => setPriority(e.target.value)}
          >
            <option value="low">Low</option>
            <option value="medium">Medium</option>
            <option value="high">High</option>
          </select>
        </div>

        <div className="task-form-field">
          <label htmlFor="task-category">Category</label>
          <select
            id="task-category"
            value={category}
            onChange={(e) => setCategory(e.target.value)}
          >
            {availableCategories.map((cat) => (
              <option key={cat} value={cat}>
                {cat}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div className="task-form-row">
        <div className="task-form-field">
          <label htmlFor="task-due-date">Due Date</label>
          <input
            id="task-due-date"
            type="date"
            value={dueDate}
            onChange={(e) => setDueDate(e.target.value)}
          />
        </div>

        <div className="task-form-field">
          <label htmlFor="task-recurrence">Repeat</label>
          <select
            id="task-recurrence"
            value={recurrence}
            onChange={(e) => setRecurrence(e.target.value)}
          >
            <option value="none">Does not repeat</option>
            <option value="daily">Daily</option>
            <option value="weekly">Weekly</option>
            <option value="monthly">Monthly</option>
          </select>
        </div>
      </div>

      <div className="task-form-field task-form-field--full">
        <label htmlFor="task-subtask-draft">Checklist Subtasks</label>
        <div className="subtask-add-form">
          <input
            id="task-subtask-draft"
            type="text"
            className="subtask-add-input"
            placeholder="Add a step and press +"
            value={subtaskDraft}
            onChange={(e) => setSubtaskDraft(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                handleAddStagedSubtask();
              }
            }}
          />
          <button
            type="button"
            className="subtask-add-btn"
            onClick={handleAddStagedSubtask}
            aria-label="Add subtask step"
          >
            + Add
          </button>
        </div>

        {subtasks.length > 0 && (
          <ul className="staged-subtasks-list">
            {subtasks.map((st, idx) => (
              <li key={`${st}-${idx}`} className="staged-subtask-pill">
                <span>{st}</span>
                <button
                  type="button"
                  onClick={() => handleRemoveStagedSubtask(idx)}
                  aria-label={`Remove ${st}`}
                >
                  ×
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>

      {error && <p className="task-form-error">{error}</p>}

      <button type="submit" className="task-submit-btn" disabled={submitting}>
        {submitting ? "Adding..." : "Add Task"}
      </button>
    </form>
  );
};

export default TaskForm;
